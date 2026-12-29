import { chromium } from 'playwright';
import { build } from 'esbuild';
import { lerMensagemCliente } from '../../src/arena/protocolo';
import { ehObjeto } from '../../src/core/validar';
import { conectarMundo, type PedidoDoMundo } from '../../src/plataforma/transporte-colyseus';
import type { PersistenciaLan } from './persistencia';
import type { Pedir } from './nuvem';

type Canal = Awaited<ReturnType<typeof conectarMundo>>;
type Entrada = Awaited<ReturnType<PersistenciaLan['receber']>>;
interface Par {
  entrada?: Entrada; jogo?: Canal; codigo?: string; saiu?: boolean; viajando?: boolean; fila: Promise<void>;
}
interface Pagina {
  aceitar(id: string, oferta: string): Promise<string>;
  enviar(id: string, texto: string): void;
}
const locais = new Set(['grupo','camerasParty','chat','banco','bancoOuro','missao','portal','entrarVila','niveisCidades','renascer','destinosRetorno']);
export function permitido(texto: string) {
  const r = lerMensagemCliente(texto);
  if (!r.ok || r.msg.t === 'pedirCertificado') return false;
  if (r.msg.t !== 'acaoMundo') return true;
  const a = r.msg.acao;
  return locais.has(a.a) || ['mercado','troca','sino','acampar','manter','fila','acampamento','acampamentos','remessa','entregador','cargueiro'].includes(a.a);
}

export async function iniciarPonte(pedir: Pedir, dados: PersistenciaLan, porta: number, pronto: (id: string) => Promise<boolean>) {
  const script = await build({ entryPoints:['tools/lan/rtc.ts'], bundle:true, write:false, format:'iife', platform:'browser' });
  const browser = await chromium.launch({ args:['--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling'] });
  const pagina = await browser.newPage();
  const pares = new Map<string,Par>();
  const enviar = (id: string, t: string) => pagina.evaluate(([i,m]:[string,string]) => {
    (window as unknown as Pagina).enviar(i,m);
  },[id,t] as [string,string]).catch(() => undefined);

  async function fechar(par: Par) {
    const jogo = par.jogo;
    delete par.jogo;
    await jogo?.encerrar();
  }
  async function terminar(id: string, par: Par) {
    par.saiu = true;
    await fechar(par);
    if (par.entrada && !await pronto(par.entrada.conta + '#' + String(par.entrada.slot))) return false;
    await dados.soltar(id);
    pares.delete(id);
    return true;
  }
  async function tratar(id: string, par: Par, texto: string) {
    if (texto === 'sair') { await terminar(id,par); return; }
    if (par.saiu) return;
    if (texto.startsWith('entrar:')) {
      const req: unknown = JSON.parse(texto.slice(7));
      if (!ehObjeto(req) || typeof req.id !== 'string' || !/^[a-f0-9-]{36}$/.test(req.id) || !ehObjeto(req.pedido)) return;
      const codigo = req.id;
      const o = req.pedido;
      try {
        if (par.jogo || typeof o.lugar !== 'string') throw new Error('pedido');
        const e = par.entrada ??= await dados.receber(id);
        const pedido: PedidoDoMundo = { lugar:o.lugar, slot:e.slot, nascer:'centro' };
        if (typeof o.bilhete === 'string') {
          pedido.bilhete = o.bilhete;
          if (typeof o.instancia === 'string') pedido.instancia = o.instancia;
        }
        par.codigo = codigo;
        const jogo = await conectarMundo('ws://127.0.0.1:' + String(porta),e.senha,pedido);
        par.jogo = jogo;
        jogo.aoMudar(s => {
          if (s === 'encerrada' && par.jogo === jogo) void enviar(id,codigo + ':queda');
        });
        await enviar(id,codigo + ':ok');
        par.viajando = false;
        jogo.transporte.aoReceber(msg => {
          if (msg.includes('"trocarSala"')) {
            const aviso = JSON.parse(msg) as { t: string; aviso?: { tipo?: string } };
            if (aviso.t === 'mundo' && aviso.aviso?.tipo === 'trocarSala') par.viajando = true;
          }
          void enviar(id,codigo + ':' + msg);
        });
      } catch (erro) {
        const motivo = erro instanceof Error && ['ja_jogando','expedicao','sem_personagem','bilhete_invalido'].includes(erro.message) ? erro.message : 'lan';
        await enviar(id,codigo + ':erro:' + motivo);
      }
    } else if (par.codigo && texto === 'fechar:' + par.codigo) {
      const codigo = par.codigo;
      await fechar(par);
      if (!par.viajando && !await terminar(id,par)) {
        await enviar(id,codigo + ':pendente');
        return;
      }
      await enviar(id,codigo + ':fim');
    } else if (par.jogo && par.codigo && texto.startsWith(par.codigo + ':')) {
      const msg = texto.slice(par.codigo.length + 1);
      if (permitido(msg)) par.jogo.transporte.enviar(msg);
    }
  }
  await pagina.exposeFunction('entregar',(id: string, t: string) => {
    const par = pares.get(id);
    if (!par) return;
    par.fila = par.fila.then(() => tratar(id,par,t)).catch(() => { console.warn('Operação LAN recusada ou pendente.'); });
  });
  await pagina.addScriptTag({ content:script.outputFiles[0]?.text ?? '' });
  async function pulso() {
    if (!browser.isConnected()) throw new Error('Ponte desconectada');
    const { ofertas } = await pedir('pulso', { ativos:dados.ativos });
    for (const [id,par] of pares) if (par.saiu) {
      await par.fila;
      if (pares.has(id)) await terminar(id,par);
    }
    if (!Array.isArray(ofertas)) throw new Error('Pulso inválido');
    await Promise.all(ofertas.map(async (o: unknown) => {
      if (!ehObjeto(o) || typeof o.id !== 'string' || typeof o.oferta !== 'string' || pares.has(o.id)) return;
      const id = o.id;
      pares.set(id,{fila:Promise.resolve()});
      try {
        const resposta = await pagina.evaluate(([i,sdp]:[string,string]) => (window as unknown as Pagina).aceitar(i,sdp),[id,o.oferta] as [string,string]);
        await pedir('responder',{id,resposta});
      } catch (erro) {
        console.warn('Convite não conectado.', erro instanceof Error ? erro.message.slice(0,100) : '');
        pares.delete(id);
        await pedir('sair',{id}).catch(() => undefined);
      }
    }));
  }
  return {
    pulso,
    async encerrar() {
      for (const [id,par] of pares) {
        await par.fila;
        await terminar(id,par).catch(() => { console.error('Não foi possível confirmar o último salvamento.'); });
      }
      await browser.close();
    },
  };
}
