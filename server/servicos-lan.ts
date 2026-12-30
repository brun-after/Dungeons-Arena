import { isDeepStrictEqual } from 'node:util';
import { contextoDaArena } from '../src/arena/contexto-arena';
import { versaoDoConteudo } from '../src/arena/protocolo';
import { BALANCE_PADRAO } from '../src/core/contexto';
import { ehObjeto } from '../src/core/validar';
import { lerAcaoDoMundo } from '../src/mundo/acoes';
import { lerFichaDoMundo } from '../src/mundo/ficha-mundo';
import { reservaDoMercado } from '../src/mundo/mercado';
import { executarTroca } from '../src/mundo/troca';
import { JORNADA } from '../src/mundo/ultimo-sino';
import { atender } from '../supabase/functions/mundo-lan/protocolo';
import type { CoordenadorDoMundo } from './coordenador-mundo';
import type { Lote } from './lotes-mundo';
import { avisoDoMercado } from './mundo-servicos';

type Dados = Record<string,unknown>;
const regras=BALANCE_PADRAO.mundo.mercado;
function exigir(ok: unknown): asserts ok {
  if (!ok) throw new Error('ficha');
}

export function validarLote(c:CoordenadorDoMundo, lote:Lote) {
  exigir(lote.fichas.length>0 && lote.fichas.length<=10);
  const fichas=new Map(lote.fichas.map(f=>[f.identidade,f.ficha]));
  exigir(fichas.size===lote.fichas.length);
  for (const f of fichas.values()) {
    const lida=lerFichaDoMundo(f,c.reino);
    exigir(lida && lida.vilaSalva===f.vilaSalva && (!f.sino || lida.sino));
    exigir(lida.acampamentos?.length===(f.acampamentos?.length??0) && (!f.acampamento || lida.acampamento));
    for (const bau of [f.banco,f.bauResgate,...[f.acampamento,...f.acampamentos??[]].flatMap(a=>[a?.caixa,a?.compartilhado?.bau])]) {
      if (!bau) continue;
      exigir(Number.isSafeInteger(bau.ouro) && bau.ouro>=0);
      exigir(new Set(bau.itens.map(i=>i.invId)).size===bau.itens.length);
      exigir(bau.itens.every(i=>Number.isSafeInteger(i.qtd) && i.qtd>0 && c.conteudo.itens.has(i.itemId)));
    }
  }
  for (const x of lote.livros) {
    const l=x.livro;
    exigir(Number.isInteger(l.etapa) && l.etapa>=(x.anterior?.etapa??0) && l.etapa<=JORNADA.length);
    exigir(new Set(l.membros.map(([id])=>id)).size===l.membros.length);
    const previos=new Set(x.anterior?.membros.map(([id])=>id));
    exigir(l.membros.every(([id])=>previos.has(id) || fichas.has(id)));
  }
  for (const t of lote.trocas) {
    const [a,b]=structuredClone(t.antes);
    exigir(a && b && t.ids.length===2 && t.ids[0]!==t.ids[1] && t.troca.aberta);
    for (const [i,lado] of [t.troca.a,t.troca.b].entries()) {
      const f=fichas.get(t.ids[i]??'');
      exigir(f && f.personagem.bolsa.personagemId===t.antes[i]?.personagemId && lado.confirmou);
      exigir(lerAcaoDoMundo({a:'troca',op:'oferecer',itens:lado.itens,ouro:lado.ouro,cobra:lado.cobra}));
    }
    exigir(!executarTroca(contextoDaArena(),t.troca,a,b) && isDeepStrictEqual([a,b],t.depois));
  }
  for (const p of lote.pedidos) {
    const acao=lerAcaoDoMundo(p.acao);
    exigir(acao?.a==='mercado' && acao.op!=='listar' && p.debito && fichas.has(p.identidade));
    const bolsa=structuredClone(p.debito.antes);
    const reserva=reservaDoMercado(bolsa,acao,regras);
    exigir(typeof reserva!=='string' && isDeepStrictEqual(reserva,p.reserva) && isDeepStrictEqual(bolsa,p.debito.depois));
    p.acao=acao;
    p.nome=fichas.get(p.identidade)?.personagem.nome??'';
  }
}

// A Edge Function não aceita estas operações. A VM verifica o envelope antes de
// consultar a loja ou tratar fichas. O cliente nunca escolhe a identidade no quadro.
export function servirLan(req:Request, c:CoordenadorDoMundo, rpc:(args:Dados)=>Promise<Dados>) {
  return atender(req,{
    usuario:()=>Promise.reject(new Error('login')),
    rpc:async args=>{
      const p=args.p;
      exigir(ehObjeto(p));
      if (p.acao==='config') return rpc(args);
      if (p.conteudo!==versaoDoConteudo()) throw new Error('versao');
      if (p.acao==='integrar') {
        exigir(ehObjeto(p.lote));
        validarLote(c,p.lote as unknown as Lote);
        p.lote.regras=regras;
      }
      if (p.acao==='entrar') await c.prepararAcampamentos();
      const r=await rpc(args);
      if (p.acao==='entrar') {
        const ficha=lerFichaDoMundo(r.ficha,c.reino);
        exigir(ficha);
        c.acampados.delete(ficha.personagem.bolsa.personagemId);
        if (ficha.sino?.expedicao) c.sino.esquecer(ficha.sino.expedicao);
      }
      if (p.acao!=='quadro') return r;
      const acao=lerAcaoDoMundo(p.pedido);
      exigir(typeof r.quem==='string' && acao?.a==='mercado' && acao.op==='listar');
      return {aviso:await avisoDoMercado(c,r.quem,acao.pagina,acao.busca)};
    },
  },true);
}
