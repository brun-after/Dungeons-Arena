import { receitasPocoes } from '../progression/receitas-pocao';
import { mostruario } from '../progression/abastecimento';
import { catalogoLoot, temaDe } from '../progression/origens-loot';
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
  return sortearEstoqueDaDungeon(conteudo,reino,{id:reino.id,nivel},0,{basicos:4});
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
  return lista.filter(id=>{
    const item=ctx.conteudo.itens.get(id);
    return !!item && item.valorBase>0 && item.tipo!=='equipamento' && !item.ensina && item.raridade!=='lendario';
  }).sort((a,b)=>hashTexto(`${rodada}/${loja.objetoId}/${a}`)-hashTexto(`${rodada}/${loja.objetoId}/${b}`)).slice(0,r.quantidade);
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
export function sortearEstoqueDaDungeon(conteudo: Conteudo, territorio: Reino, dungeon: { id: string; nivel: number; boss?: string }, rodada: number, r: Pick<RegrasLojaDungeon, 'basicos'>): string[] {
  const s = `${dungeon.id}/${rodada}`;
  const embaralhar = (lista: readonly string[], nome: string) => [...lista].sort((a, b) => hashTexto(`${s}/${nome}/${a}`) - hashTexto(`${s}/${nome}/${b}`) || a.localeCompare(b));
  const todos = [...conteudo.itens.values()];
  const suprimento = (i:Item) => i.valorBase>0 && i.nivelMinimo<=dungeon.nivel && i.tipo==='consumivel'
    && !i.progressao && i.raridade!=='lendario' && i.raridade!=='ultima' && !i.id.startsWith('elixir_');
  const regional = new Set(Object.values(territorio.lojas).flat());
  const basicos = todos.filter(i=>suprimento(i) && (regional.has(i.id)||/^pocao_(vida|mana)/.test(i.id))).map(i=>i.id);
  const receitas = todos.filter(i=>i.dropavel && i.tipo==='receita' && i.nivelMinimo<=dungeon.nivel &&
    i.raridade!=='lendario' && (dungeon.nivel>10||i.raridade!=='epico')).map(i=>i.id);
  const {livros,escolas} = catalogoLoot({conteudo});
  const tema = temaDe(dungeon.boss ?? '')?.escola;
  const locais = escolas.get(tema ?? '') ?? livros;
  return [...new Set(['pergaminho_retorno', ...['pocao_vida','pocao_mana',...embaralhar(basicos.filter(id=>!['pocao_vida','pocao_mana'].includes(id)),'basicos')].slice(0,r.basicos),
    ...mostruario(conteudo,s,dungeon.nivel,'dungeon'),
    ...embaralhar(receitas,'receitas').slice(0,2),
    ...embaralhar(locais.map(i=>i.id),'local').slice(0,1)])].filter(id=>conteudo.itens.has(id));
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
  const regionais=new Set(Object.values(ctx.modo.materiaisDeInimigos ?? {}).flatMap(ms=>ms.map(m=>m.itemId)));
  for (const o of objetos) {
    if (o.tipo !== 'loja' || o.ref === null) continue;
    if (o.ref === 'noturno') o.abertura = rodada;
    if (o.ref==='errante' && o.abertura!==rodada) {
      o.abertura=rodada;
      o.baseLoja ??= [...o.itens];
      const chave = o.objetoId+'/'+String(rodada);
      const moldes=[...ctx.conteudo.moldes.values()].filter(m=>!m.cai.chefes && !m.resultado.ascender && (m.cai.presets.length || m.cai.dimensoes.length))
        .map(m=>'receita_'+m.id).filter(id=>{
          const item=ctx.conteudo.itens.get(id);
          return item && item.valorBase>0 && item.nivelMinimo<=n && ['incomum','raro'].includes(item.raridade);
        }).sort((a,b)=>hashTexto(chave+a)-hashTexto(chave+b));
      const distantes = [...ctx.conteudo.itens.values()].filter(i=>i.tipo==='material' && !i.id.startsWith('sobrevida_') && i.valorBase>0 && i.raridade==='raro' && !i.progressao)
        .map(i=>i.id).sort((a,b)=>hashTexto(chave+a)-hashTexto(chave+b));
      o.itens = [...new Set([...o.baseLoja.filter(id=>ctx.conteudo.itens.get(id)?.tipo!=='equipamento'),
        ...mostruario(ctx.conteudo,chave,n,'errante'),...distantes.sort((a,b)=>Number(regionais.has(a))-Number(regionais.has(b))).slice(0,2),...moldes.slice(0,1)])];
    }
    if (o.abertura !== rodada && ['alquimista','ferreiro','mercado','mercador'].includes(o.ref)) {
      o.abertura = rodada;
      const sortear = (ids: string[], n: number) => {
        const peso = (id: string) => hashTexto([o.objetoId,rodada,id].join('/'));
        return ids.sort((a,b) => peso(a)-peso(b)).slice(0,n);
      };
      const itens = [...ctx.conteudo.itens.values()];
      const ids = (f: (i: Item) => boolean) => itens.filter(f).map(i => i.id);
      if (o.ref === 'alquimista') {
        const receitas = ids(i => i.tipo === 'receita' && !!i.pocaoEnsinada);
        const metadeLocal=(lista:string[],vagas:number)=>{
          const locais=sortear(lista.filter(id=>receitasPocoes.get(id.replace(/^receita_/,''))?.ingredientes.some(i=>regionais.has(i.id))),vagas/2);
          return [...locais,...sortear(lista.filter(id=>!locais.includes(id)),vagas-locais.length)];
        };
        o.itens = [...new Set(['pocao_vida','pocao_mana','pocao_vida_maior','pocao_mana_maior',SEIVA_SAGRADA,
          ...metadeLocal(receitas.map(id => id.slice(8)),10),...metadeLocal(receitas,8),...sortear(ids(i => i.id.startsWith('elixir_') && i.id !== SEIVA_SAGRADA),6)])];
      } else {
        o.baseLoja ??= [...o.itens];
        if (o.ref === 'mercado') o.baseLoja = [...new Set([...o.baseLoja,'pergaminho_retorno','pergaminho_entregador','montaria_de_aluguel'])];
        const base = o.baseLoja.filter(id=>ctx.conteudo.itens.get(id)?.tipo!=='equipamento');
        const materiais = ids(i=>i.tipo==='material' && !i.id.startsWith('sobrevida_') && i.valorBase>0 && i.nivelMinimo<=n &&
          (i.raridade==='comum'||i.raridade==='incomum') && !base.includes(i.id));
        o.itens = [...new Set([...base,...(o.ref==='ferreiro' ? mostruario(ctx.conteudo,o.objetoId+'/'+String(rodada),n,'vila') : sortear(materiais,materiais.length).sort((a,b)=>Number(regionais.has(b))-Number(regionais.has(a))).slice(0,6))])];
      }
    }
    if (!oficioComVitrine(r, o)) continue;
    if (o.vitrine === r.lojas.perfilVila && o.rodadaVitrine === rodada && o.nivelVitrine === n) continue;
    o.vitrine = r.lojas.perfilVila;
    o.rodadaVitrine = rodada;
    o.nivelVitrine = n;
  }
}
