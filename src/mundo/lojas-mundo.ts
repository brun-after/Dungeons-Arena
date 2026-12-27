import { diaDoCiclo, duracaoDoCiclo } from './ciclo';
import { SEIVA_SAGRADA } from '../progression/elixires';
// 02/11/2026: oferta temporária sem RNG de combate; dungeons têm estoque superior ao das vilas.
import type { Conteudo } from '../core/conteudo';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import { hashTexto } from '../core/rng';
import { ticksDe } from '../core/tempo';
import type { Reino } from './reino';
import type { Item } from '../progression/itens';
import { oficioComVitrine } from '../progression/vitrine';

export function estoqueDeDungeon(conteudo: Conteudo, reino: Reino, nivel: number): string[] {
  const raros=[...conteudo.itens.values()].filter(i=>i.raridade==='raro'&&i.valorBase>0&&i.id!=='chave_cripta');
  const avancados=nivel>=30?['couraca_trono','manto_abismo','livro_explosao_sagrado','runa_de_fusao','tomo_potencial']:['couraca_expedicao','capa_sombria','anel_do_eco','aceleracao_mente_rara','essencia_fogo','essencia_gelo'];
  return [...new Set([...Object.values(reino.lojas).flat(), 'pergaminho_retorno',...avancados,...raros.slice(0,8).map(i=>i.id)])];
}

export function ofertasDoMundo(estado: EstadoJogo, ctx: ContextoSimulacao, loja: ObjetoNoMundo): string[] {
  if(!ctx.fase.exterior || loja.ref === 'alquimista' || loja.ref === 'errante') return [];
  const r=ctx.balance.mundo.ofertas;
  const periodo=ticksDe(r.periodoS*1000), duracao=ticksDe(r.duracaoS*1000);
  // A origem é compartilhada pelo servidor na mesma sala; nunca usa Date.now no núcleo.
  const deslocamento=hashTexto(`${estado.faseId}/${loja.objetoId}`)%periodo;
  const tempo=estado.tick+deslocamento;
  if(tempo%periodo>=duracao) return [];
  const lista=ctx.fase.id.includes('eclipse_')?r.avancadas:r.centrais;
  const rodada=Math.floor(tempo/periodo);
  return [...lista].sort((a,b)=>hashTexto(`${rodada}/${loja.objetoId}/${a}`)-hashTexto(`${rodada}/${loja.objetoId}/${b}`)).slice(0,r.quantidade);
}

type RegrasLojaDungeon = ContextoSimulacao['balance']['mundo']['lojaDungeon'];
const DIA_MS = 86_400_000;

type RelogioDasLojas = Pick<ContextoSimulacao['balance']['mundo'], 'ciclo' | 'lojaDungeon'>;

/** Vilas e dungeons compartilham a mesma virada ao amanhecer, inclusive entre salas e reinícios. */
export function rodadaDaLoja(agoraMs: number, mundo: RelogioDasLojas): number {
  return Math.floor(diaDoCiclo(agoraMs, mundo.ciclo) / mundo.lojaDungeon.periodoDias);
}

export function fimDaRodada(rodada: number, mundo: RelogioDasLojas): number {
  return (rodada + 1) * mundo.lojaDungeon.periodoDias * duracaoDoCiclo(mundo.ciclo);
}

/** A população de referência do lote continua semanal para preservar o histórico de contas ativas. */
export function semanaDeAtividade(agoraMs: number, r: RegrasLojaDungeon): number {
  const dia = Math.floor((agoraMs + r.fusoHoras * 3_600_000) / DIA_MS);
  // 01/01/1970 foi uma quinta (dia da semana 4).
  const primeiro = (r.inicioSemanaAtivos + 7 - 4) % 7;
  return Math.floor((dia - primeiro) / 7);
}

/** Cada dungeon sorteia o próprio estoque a partir do id e da rodada. */
export function sortearEstoqueDaDungeon(conteudo: Conteudo, territorio: Reino, dungeon: { id: string; nivel: number }, rodada: number, r: RegrasLojaDungeon): string[] {
  const s = `${dungeon.id}/${rodada}`;
  const chance = (nome: string, pct: number) => hashTexto(`${s}/${nome}`) % 10_000 < pct * 100;
  const embaralhar = (lista: readonly string[], nome: string) => [...lista].sort((a, b) => hashTexto(`${s}/${nome}/${a}`) - hashTexto(`${s}/${nome}/${b}`) || a.localeCompare(b));
  const vendavel = (i: Item) => i.valorBase > 0 && !i.id.startsWith('elixir_') && i.tipo !== 'chave' && i.nivelMinimo <= dungeon.nivel + r.nivelFolga;
  const daRaridade = (raridade: Item['raridade']) => [...conteudo.itens.values()].filter((i) => i.raridade === raridade && vendavel(i)).map((i) => i.id);
  const vila = [...new Set(Object.values(territorio.lojas).flat())].filter((id) => { const i = conteudo.itens.get(id); return !!i && vendavel(i); });
  const raros = embaralhar(daRaridade('raro'), 'raro');
  const qtdRaros = r.raros + (chance('raroExtra', r.raroExtraChancePct) ? 1 : 0);
  return [...new Set([
    'pergaminho_retorno',
    ...embaralhar(vila, 'vila').slice(0, r.basicos),
    ...embaralhar(daRaridade('incomum'), 'incomum').slice(0, r.incomuns),
    ...raros.slice(0, qtdRaros),
    ...(chance('epico', r.epicoChancePct) ? embaralhar(daRaridade('epico'), 'epico').slice(0, 1) : []),
    ...(chance('lendario', r.lendarioChancePct) ? embaralhar(daRaridade('lendario'), 'lendario').slice(0, 1) : []),
  ])].filter((id) => conteudo.itens.has(id));
}

/** Estoque, saldo e vitrine de armaduras mudam juntos. */
export function aplicarEstoqueDaDungeon(objetos: ObjetoNoMundo[], ctx: ContextoSimulacao, territorio: Reino, dungeon: { id: string; nivel: number }, rodada: number, lote?: import('../progression/estoques').ObterLote): void {
  const itens = sortearEstoqueDaDungeon(ctx.conteudo, territorio, dungeon, rodada, ctx.balance.mundo.lojaDungeon);
  for (const o of objetos) {
    if (o.tipo !== 'loja') continue;
    o.itens = [...itens];
    if (o.lote?.rodada !== rodada) o.lote = lote?.(dungeon.id+'/'+o.objetoId,rodada) ?? { ativos:0, vendidos:{},rodada };
    o.vitrine = ctx.conteudo.sorteio.lojas.perfilDungeon;
    o.rodadaVitrine = rodada;
    o.nivelVitrine = dungeon.nivel;
  }
}

/** A sala publica a rodada para o cliente e só refaz o estoque na virada. */
export function marcarVitrinesDaVila(objetos: ObjetoNoMundo[], ctx: ContextoSimulacao, rodada: number, nivel: readonly [number, number]): void {
  const r = ctx.conteudo.sorteio;
  const n = Math.max(1, Math.round((nivel[0] + nivel[1]) / 2));
  for (const o of objetos) {
    if (o.tipo !== 'loja' || o.ref === null) continue;
    if (o.ref === 'noturno') o.abertura = rodada;
    if (o.abertura !== rodada && ['alquimista','ferreiro','mercado','mercador'].includes(o.ref)) {
      o.abertura = rodada;
      const sortear = (ids: string[], n: number) => {
        const peso = (id: string) => hashTexto([o.objetoId,rodada,id].join('/'));
        return ids.sort((a,b) => peso(a)-peso(b)).slice(0,n);
      };
      const itens = [...ctx.conteudo.itens.values()];
      const ids = (f: (i: Item) => boolean) => itens.filter(f).map(i => i.id);
      if (o.ref === 'alquimista') {
        const receitas = ids(i => i.tipo === 'receita');
        o.itens = [...new Set(['pocao_vida','pocao_mana','pocao_vida_maior','pocao_mana_maior',SEIVA_SAGRADA,
          ...sortear(receitas.map(id => id.slice(8)),10),...sortear(receitas,8),...sortear(ids(i => i.id.startsWith('elixir_') && i.id !== SEIVA_SAGRADA),6)])];
      } else {
        o.baseLoja ??= [...o.itens];
        if (o.ref === 'mercado') o.baseLoja = [...new Set([...o.baseLoja,'pergaminho_retorno','pergaminho_entregador','montaria_de_aluguel'])];
        const tipo = o.ref === 'ferreiro' ? 'equipamento' : 'material';
        o.itens = [...new Set([...o.baseLoja,...sortear(ids(i => i.tipo === tipo && i.dropavel && i.valorBase > 0 && i.nivelMinimo <= n+5 && i.raridade !== 'ultima'),5)])];
      }
    }
    if (!oficioComVitrine(r, o)) continue;
    if (o.vitrine === r.lojas.perfilVila && o.rodadaVitrine === rodada && o.nivelVitrine === n) continue;
    o.vitrine = r.lojas.perfilVila;
    o.rodadaVitrine = rodada;
    o.nivelVitrine = n;
  }
}
