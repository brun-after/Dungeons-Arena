import { versaoDoConteudo } from '../arena/protocolo';
import type { ConexaoArena, EstadoDaConexao, PedidoDoMundo, PersonagemDoMundo } from './transporte-colyseus';
import { canalLan } from './canal-lan';

export function salaLan(busca: string): string | null {
  const p = new URLSearchParams(busca);
  if (p.get('jogo') !== 'mundo' || !p.has('lan')) return null;
  const id = p.get('lan');
  if (!id || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) || p.getAll('lan').length !== 1) return '';
  return id;
}
// O OAuth pode voltar à raiz permitida pelo projeto. Só a aba que iniciou o login retoma o convite.
const volta = 'dungeon:retorno-lan';
export function guardarVoltaLan(sala: string | null) {
  if (sala) sessionStorage.setItem(volta, JSON.stringify({ sala, ate: Date.now()+600000 }));
  else sessionStorage.removeItem(volta);
}
export function retomarLan() {
  try {
    const salvo = sessionStorage.getItem(volta);
    if (!salvo) return;
    sessionStorage.removeItem(volta);
    const { sala, ate } = JSON.parse(salvo) as { sala: string; ate: number };
    const busca = '?jogo=mundo&lan=' + sala;
    if (ate > Date.now() && salaLan(busca) === sala) history.replaceState(null, '', busca);
  } catch { /* Uma aba sem armazenamento mantém a rota recebida. */ }
}
const esperar = (ms: number) => new Promise<void>(r => setTimeout(r,ms));
let versao: string | undefined;
async function pedir(token: string, acao: string, dados: Record<string,unknown> = {}) {
  const sala = salaLan(location.search);
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (!sala || !base || token.startsWith('local:')) throw new Error('login');
  const r = await fetch(base + '/functions/v1/mundo-lan', {
    method:'POST', headers:{ 'content-type':'application/json', authorization:'Bearer ' + token },
    body: JSON.stringify({ ...dados, sala, acao, conteudo: versao ??= versaoDoConteudo() }),
    redirect:'error', cache:'no-store', signal: AbortSignal.timeout(10000),
  });
  const resultado = await r.json() as { motivo?: string; autorizar?: boolean; esperar?: boolean; personagens?: PersonagemDoMundo[]; id?: string; resposta?: string };
  if (!r.ok) throw new Error(resultado.motivo ?? 'recusado');
  return resultado;
}

export async function selecionarLan(el: HTMLElement, token: string, jogar: (slot: number) => void) {
  const status = document.createElement('p');
  status.setAttribute('role','status');
  status.textContent = 'Verificando o convite da partida privada…';
  el.append(status);
  function opcao(rotulo: string, fazer: () => void) {
    const botao = document.createElement('button');
    botao.className = 'botao-menu';
    botao.textContent = rotulo;
    botao.onclick = fazer;
    el.append(botao);
  }
  try {
    const r = await pedir(token,'listar');
    if (r.autorizar) {
      status.textContent = 'Autorize somente se você acabou de iniciar a partida neste computador.';
      opcao('Autorizar este Mundo privado', () => {
        void pedir(token,'aprovar').then(() => { location.reload(); }).catch(() => { status.textContent = 'Não foi possível autorizar a partida.'; });
      });
    } else if (r.esperar) {
      status.textContent = 'O anfitrião ainda precisa autorizar a partida.';
      opcao('Verificar novamente', () => { location.reload(); });
    } else if (r.personagens?.length) {
      status.textContent = 'Mundo privado · Combate local e progresso sincronizado. O mercado é compartilhado com a Web. Escolha um personagem.';
      for (const p of r.personagens) opcao(p.nome + ' · ' + p.classeId + ' · Nível ' + String(p.nivel), () => { jogar(p.slot); });
    } else status.textContent = 'Crie um personagem no Mundo público antes de entrar na LAN.';
  } catch (e) {
    status.textContent = e instanceof Error && e.message === 'versao' ? 'O PC e o navegador precisam da mesma versão do jogo.' :
      'Convite indisponível. Confira se a partida está aberta e use o link mais recente.';
  }
}

type Conexao = Omit<ConexaoArena,'fase'>;
let atual: { pc: RTCPeerConnection; canal: RTCDataChannel; enviar: (t: string) => void; ouvir: (t: string) => void; queda: () => void; slot: number } | undefined;
async function abrir(token: string, slot: number) {
  const pc = new RTCPeerConnection({ iceServers: [] });
  const canal = pc.createDataChannel('mundo');
  const estado: NonNullable<typeof atual> = {
    pc, canal, slot, ouvir: () => undefined, queda: () => undefined,
    enviar: canalLan(canal, t => {
      if (t.startsWith('?')) estado.enviar(t);
      else estado.ouvir(t);
    }),
  };
  try {
    const oferta = await pc.createOffer();
    await pc.setLocalDescription(oferta);
    // Somente o anfitrião divulga endereços. Não há servidor TURN ou STUN externo.
    const r = await pedir(token,'oferecer',{ slot, oferta: oferta.sdp });
    const inicio = Date.now();
    for (;;) {
      if (Date.now() - inicio > 30000) throw new Error('sem_resposta');
      await esperar(900);
      const { resposta } = await pedir(token,'resposta',{ id:r.id });
      if (!resposta) continue;
      await pc.setRemoteDescription({ type:'answer', sdp:resposta });
      break;
    }
    while (canal.readyState !== 'open') {
      if (Date.now() - inicio > 42000 || pc.connectionState === 'failed') throw new Error('wifi');
      await esperar(40);
    }
    canal.onclose = () => { if (atual === estado) atual = undefined; pc.close(); estado.queda(); };
    window.addEventListener('pagehide', () => { estado.enviar('sair'); pc.close(); },{once:true});
    return estado;
  } catch (erro) { pc.close(); throw erro; }
}

export async function conectarLan(token: string, pedido: PedidoDoMundo): Promise<Conexao> {
  if (!pedido.slot) throw new Error('slot');
  const estado = atual ??= await abrir(token, pedido.slot);
  if (estado.slot !== pedido.slot) throw new Error('slot');
  const ouvintes: ((e: EstadoDaConexao) => void)[] = [];
  const fila: string[] = [];
  let receber: ((t:string) => void) | undefined;
  const id = crypto.randomUUID();
  let pendente = false;
  let sair: ((confirmado: boolean) => void) | undefined;
  let fim: Promise<void> | undefined;
  const encerrar = () => fim ??= new Promise<void>(resolve => {
    const timer = setTimeout(() => { sair?.(false); }, 12000);
    sair = confirmado => {
      clearTimeout(timer);
      pendente = !confirmado;
      sair = undefined;
      resolve();
    };
    estado.enviar('fechar:' + id);
  });
  await new Promise<void>((resolve,reject) => {
    const timer = setTimeout(() => { reject(new Error('lan')); }, 30000);
    estado.queda = () => {
      clearTimeout(timer);
      reject(new Error('lan'));
      sair?.(false);
      if (!fim) for (const fn of ouvintes) fn('encerrada');
    };
    estado.ouvir = t => {
      if (!t.startsWith(id + ':')) return;
      const msg = t.slice(id.length + 1);
      if (msg === 'ok') { clearTimeout(timer); resolve(); }
      else if (msg === 'queda') estado.canal.close();
      else if (msg === 'fim' || msg === 'pendente') sair?.(msg === 'fim');
      else if (msg.startsWith('erro:')) { clearTimeout(timer); reject(new Error(msg.slice(5))); }
      else if (receber) receber(msg);
      else fila.push(msg);
    };
    estado.enviar('entrar:' + JSON.stringify({ id, pedido }));
  });
  return {
    get salvamentoPendente() { return pendente; },
    codigo:id, encerrar, aoMudar: fn => { ouvintes.push(fn); }, derrubar: () => { estado.canal.close(); },
    transporte: {
      enviar: t => { estado.enviar(id + ':' + t); },
      aoReceber: fn => { receber = fn; for (const t of fila.splice(0)) fn(t); },
      fechar: () => { void encerrar(); },
    },
  };
}
