// O que segue com o personagem na troca de sala do Mundo (marco 41, 14/11/2026, D-169). A sala de chegada recria o
// personagem pela ficha (a bolsa), então tudo que vivia só na entidade voltava ao começo a cada região: a vida e a mana
// cheias, as recargas prontas, os efeitos (bons e ruins) sumidos, a mecânica de movimento escolhida voltando à primeira
// da lista, a fúria, a carga da ultimate. Aqui fica o retrato disso, com os prazos guardados como o tempo que falta:
// - na saída, cada tick absoluto vira "daqui a tantos ticks";
// - na chegada, volta a ser absoluto no relógio da sala nova, descontado o tempo da viagem (`decorridoTicks`), então
//   as contagens seguem correndo durante a troca, como se fosse um lugar só.
// A origem de um efeito que não viaja (o monstro que envenenou) vira `ORIGEM_DE_FORA`: na sala nova ninguém tem esse
// id, e nenhum outro personagem leva o crédito. Puro, com clone explícito (sem ida e volta por JSON).

import { retomarForma } from '../combat/druida/formas';
import { recargasDeItensAoViajar } from '../progression/recargas-itens';
import { temFuria } from '../combat/furia';
import type { EstadoGuerreiro } from '../combat/guerreiro/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { BuffArmado, EfeitoAtivo, Entidade, EstadoArmas } from '../entities/entidade';
import type { EntidadeId } from '../core/comandos';

/** A origem dos efeitos de quem ficou na sala de antes. */
export const ORIGEM_DE_FORA = 'de_fora';

/** O prazo sem fim (a invocação sem prazo, o companheiro): nunca é deslocado. */
const SEM_PRAZO = Number.MAX_SAFE_INTEGER / 2;

export interface EstadoQueViaja {
  /** A proteção começa no relógio do destino, sem descontar a viagem. */
  saiuDaDungeon?: true;
  descanso?: Entidade["descanso"];
  hp: number;
  mana: number;
  /** Ticks que faltam de cada recarga, pelo id da habilidade. */
  recargas: Record<string, number>;
  recargasItens?: Record<string, number>;
  /** Os efeitos ativos, com os ticks relativos à saída. */
  efeitos: EfeitoAtivo[];
  buffsArmados: BuffArmado[];
  /** A mecânica de movimento escolhida e as cargas gastas (ticks relativos); o modo em curso termina na troca. */
  movimento: { ativo: string; cargas: Record<string, number[]> } | null;
  /** Marco 61 (D-223): a forma do Druida (o corpo, o doador, a última usada) e a Forma Primordial (relativa à saída). */
  forma?: {
    corpo: Entidade['formaCorpo']; doador: Entidade['formaDoador']; ultima: Entidade['formaUltima'];
    quimeras?: Entidade['quimerasSeguidas']; gigante: number | null; desde?: number; ate?: number | null; pausa?: number;
  };
  furia?: Entidade['furia'];
  /** 26/12/2026 (D-254): a postura do Guerreiro, a aura e o que falta do efeito dela. */
  postura?: Pick<EstadoGuerreiro, 'postura' | 'aura' | 'proxima' | 'efeitoAte' | 'efeitoDesde'>;
  cargaUltimate?: number;
  /** D-205 (25/11/2026): o básico automático desligado segue desligado na troca de região. */
  autoAtaque?: false;
  encarnacao?: Entidade['encarnacao'];
  encarnacaoAteTick?: number;
  encarnacaoUltimoTick?: number;
  encarnacaoDupla?: string;
  encarnacaoDuplaAteTick?: number;
  /** Marco 62 (D-225): a sobrecarga do Mago viaja com a encarnação (a cheia recomeça a contar na chegada). */
  sobrecarga?: number;
  favoritasHorda?: readonly number[];
  composicaoHorda?: number;
  formacaoHorda?: Entidade['formacaoHorda'];
  armas?: EstadoArmas;
  refugio: boolean;
  /** D-218: o filtro de loot do jogador. */
  filtroLoot?: import('../progression/filtro-loot').FiltroDeLoot;
}

/** O tick absoluto `t` como relativo a `base` (o prazo sem fim fica como está). */
const relativo = (t: number, base: number) => (t >= SEM_PRAZO ? t : t - base);
/** O relativo `r` de volta a absoluto, com a viagem descontada. */
const absoluto = (r: number, base: number) => (r >= SEM_PRAZO ? r : r + base);

/** O efeito com os ticks relativos a `base` (`ida`) ou de volta a absolutos (`!ida`). */
function deslocarEfeito(f: EfeitoAtivo, base: number, ida: boolean, origem: (id: EntidadeId) => EntidadeId): EfeitoAtivo {
  const t = (x: number) => (ida ? relativo(x, base) : absoluto(x, base));
  return {
    ...f,
    ...(f.interno && { interno: { ...f.interno } }),
    ateTick: t(f.ateTick),
    // O periódico que já ia pulsar pulsa logo na chegada (0 é "não periódico").
    proximoTick: f.proximoTick > 0 ? (ida ? Math.max(1, f.proximoTick - base) : f.proximoTick + base) : 0,
    inicioTick: t(f.inicioTick),
    origemId: origem(f.origemId),
  };
}

function deslocarFuria(f: NonNullable<Entidade['furia']>, base: number, ida: boolean): NonNullable<Entidade['furia']> {
  const t = (x: number) => (ida ? relativo(x, base) : absoluto(x, base));
  return { ...f, ultimoTick: t(f.ultimoTick), ...(f.frenesiAteTick !== undefined && { frenesiAteTick: t(f.frenesiAteTick) }) };
}

/** Só a escolha e o prazo do efeito viajam; os campos e o Impulso ficam na sala de antes. */
function deslocarPostura(g: NonNullable<EstadoQueViaja['postura']>, passo: number): NonNullable<EstadoQueViaja['postura']> {
  const { postura, aura, proxima, efeitoAte, efeitoDesde } = g;
  return { postura, aura, proxima, ...(efeitoAte !== undefined && { efeitoAte: efeitoAte + passo, efeitoDesde: (efeitoDesde ?? efeitoAte) + passo }) };
}

function deslocarArmas(a: EstadoArmas, base: number, ida: boolean): EstadoArmas {
  const t = (x: number) => (ida ? relativo(x, base) : absoluto(x, base));
  return {
    ...a,
    ...(a.poderes && { poderes: Object.fromEntries(Object.entries(a.poderes).map(([slot, p]) =>
      [slot, { ...p, ate: t(p.ate), acoes: [] }])) }),
    ...(a.elementoAteTick !== undefined && { elementoAteTick: t(a.elementoAteTick) }),
    ...(a.ripostaAteTick !== undefined && { ripostaAteTick: t(a.ripostaAteTick) }),
  };
}

/**
 * O retrato de `e` na saída da sala. `daComitiva` diz quem viaja junto (a origem dos efeitos postos por eles segue
 * apontando para eles; o resto vira `ORIGEM_DE_FORA`). A trégua da passagem não viaja: a sala nova a dá de novo.
 */
export function recolherBagagem(estado: EstadoJogo, e: Entidade, daComitiva: ReadonlySet<EntidadeId> = new Set()): EstadoQueViaja {
  const base = estado.tick;
  const prefixo = `${e.id}_`;
  const recargasItens = recargasDeItensAoViajar(e.recargasItens, base, 0);
  const recargas: Record<string, number> = {};
  for (const [chave, fim] of Object.entries(estado.recargas)) if (chave.startsWith(prefixo) && fim > base) recargas[chave.slice(prefixo.length)] = fim - base;
  // D-253: a ponta da corda não viaja; a recarga da skill, que esperava por ela, começa na saída.
  for (const f of e.flechasProntas ?? []) if (recargas[f.id] !== undefined && f.recarga >= 0) recargas[f.id] = f.recarga;
  const origem = (id: EntidadeId) => (id === e.id ? e.id : daComitiva.has(id) ? id : ORIGEM_DE_FORA);
  const mc = e.movimentoClasse;
  const cargas: Record<string, number[]> = {};
  if (mc) for (const [id, lista] of Object.entries(mc.cargas)) cargas[id] = lista.filter((t) => t > base).map((t) => t - base);
  return {
    ...(e.descanso && { descanso: { ...e.descanso, fim: e.descanso.fim - base } }),
    hp: e.hp,
    mana: e.mana,
    recargas,
    ...(recargasItens && { recargasItens }),
    efeitos: e.efeitos.filter((f) => f.ateTick > base && f.tipo !== 'tregua').map((f) => deslocarEfeito(f, base, true, origem)),
    buffsArmados: e.buffsArmados.map((b) => ({ efeito: { ...b.efeito }, ateTick: relativo(b.ateTick, base) })),
    movimento: mc ? { ativo: mc.ativo, cargas } : null,
    ...((e.formaCorpo || e.formaUltima) && { forma: {
      corpo: e.formaCorpo ?? null, doador: e.formaDoador ?? null, ultima: e.formaUltima ?? null,
      ...(e.quimerasSeguidas && { quimeras: e.quimerasSeguidas }),
      gigante: e.giganteAteTick ? relativo(e.giganteAteTick, base) : null,
      ...(e.formaPrazoDesdeTick != null && { desde: relativo(e.formaPrazoDesdeTick, base) }),
      ...(e.formaPausaTick !== undefined && { pausa: relativo(e.formaPausaTick, base) }),
      ate: e.formaAteTick != null ? relativo(e.formaAteTick, base) : null,
    } }),
    ...(e.furia && { furia: deslocarFuria(e.furia, base, true) }),
    ...(e.guerreiro && { postura: deslocarPostura(e.guerreiro, -base) }),
    ...(e.cargaUltimate !== undefined && { cargaUltimate: e.cargaUltimate }),
    ...(!e.autoAtaque && { autoAtaque: false as const }),
    ...(e.encarnacao !== undefined && { encarnacao: e.encarnacao }),
    ...(e.encarnacaoAteTick !== undefined && { encarnacaoAteTick: relativo(e.encarnacaoAteTick, base) }),
    ...(e.encarnacaoUltimoTick !== undefined && { encarnacaoUltimoTick: relativo(e.encarnacaoUltimoTick, base) }),
    ...(e.encarnacaoDupla !== undefined && { encarnacaoDupla: e.encarnacaoDupla }),
    ...(e.encarnacaoDuplaAteTick !== undefined && { encarnacaoDuplaAteTick: relativo(e.encarnacaoDuplaAteTick, base) }),
    ...(e.favoritasHorda && { favoritasHorda: [...e.favoritasHorda] }),
    ...(e.composicaoHorda !== undefined && { composicaoHorda: e.composicaoHorda }),
    ...(e.formacaoHorda && { formacaoHorda: e.formacaoHorda }),
    ...(e.sobrecarga !== undefined && { sobrecarga: e.sobrecarga }),
    ...(e.armas && { armas: deslocarArmas(e.armas, base, true) }),
    refugio: e.refugio,
    ...(e.filtroLoot && { filtroLoot: { ...e.filtroLoot } }),
  };
}

/**
 * Na sala de chegada: põe o retrato em `e` (já recriado pela ficha). `decorridoTicks` é o tempo da viagem; `origem`
 * traduz os ids da comitiva antiga para os novos. A vida e a mana não passam do máximo de agora.
 */
export function aplicarBagagem(estado: EstadoJogo, ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade, b: EstadoQueViaja, decorridoTicks: number, origem: (id: EntidadeId) => EntidadeId = (id) => id): void {
  const viagem = Math.max(0, Math.floor(decorridoTicks));
  const base = estado.tick - viagem;
  const recargasItens = recargasDeItensAoViajar(b.recargasItens, viagem, estado.tick);
  if (recargasItens) e.recargasItens = recargasItens;
  else delete e.recargasItens;
  if (b.descanso && b.descanso.fim + base > estado.tick) e.descanso = { ...b.descanso, fim: b.descanso.fim + base };
  const vivoAinda = (t: number) => t > estado.tick;
  e.hp = Math.max(1, Math.min(e.hpMax, b.hp));
  e.mana = Math.max(0, Math.min(e.manaMax, b.mana));
  for (const [hab, falta] of Object.entries(b.recargas)) {
    const fim = base + falta;
    if (vivoAinda(fim)) estado.recargas[`${e.id}_${hab}`] = fim;
  }
  const deFora = (id: EntidadeId) => (id === ORIGEM_DE_FORA ? ORIGEM_DE_FORA : origem(id));
  const voltaram = b.efeitos.map((f) => deslocarEfeito(f, base, false, deFora))
    .filter((f) => vivoAinda(f.ateTick) && !(b.saiuDaDungeon && f.habilidadeId === 'chegada_mundo'));
  e.efeitos = [...e.efeitos.filter((f) => !voltaram.some((v) => v.tipo === f.tipo)), ...voltaram];
  e.buffsArmados = b.buffsArmados.map((x) => ({ efeito: { ...x.efeito }, ateTick: absoluto(x.ateTick, base) })).filter((x) => vivoAinda(x.ateTick));
  if (b.movimento) {
    const liberado = (ctx.conteudo.movimentos.get(e.bolsa?.classeId ?? e.classeId ?? '') ?? []).some((m) => m.id === b.movimento?.ativo);
    const cargas: Record<string, number[]> = {};
    for (const [id, lista] of Object.entries(b.movimento.cargas)) cargas[id] = lista.map((r) => r + base).filter(vivoAinda);
    e.movimentoClasse = { ...(e.movimentoClasse ?? { ativo: b.movimento.ativo, cargas: {} }), ativo: liberado ? b.movimento.ativo : (e.movimentoClasse?.ativo ?? b.movimento.ativo), cargas };
  }
  if (b.forma) {
    e.formaCorpo = b.forma.corpo ?? null;
    e.formaDoador = b.forma.doador ?? null;
    e.formaUltima = b.forma.ultima ?? null;
    e.quimerasSeguidas = b.forma.quimeras ?? null;
    e.formaDesdeTick = base;
    e.formaPrazoDesdeTick = e.formaCorpo ? absoluto(b.forma.desde ?? 0, base) : null;
    if (b.forma.pausa !== undefined) e.formaPausaTick = absoluto(b.forma.pausa, base);
    else delete e.formaPausaTick;
    e.giganteAteTick = b.forma.gigante === null ? null : absoluto(b.forma.gigante, base);
    e.formaAteTick = b.forma.ate === undefined || b.forma.ate === null ? null : absoluto(b.forma.ate, base);
    // A sela não viaja entre salas. Retoma na partida para descontar também a viagem.
    retomarForma(e, base);
  }
  if (b.furia) e.furia = deslocarFuria(b.furia, base, false);
  if (b.postura && temFuria(e)) e.guerreiro = deslocarPostura(b.postura, base);
  if (b.cargaUltimate !== undefined) e.cargaUltimate = b.cargaUltimate;
  if (b.autoAtaque === false) e.autoAtaque = false;
  if (b.encarnacao !== undefined) e.encarnacao = b.encarnacao;
  if (b.encarnacaoAteTick !== undefined) e.encarnacaoAteTick = absoluto(b.encarnacaoAteTick, base);
  if (b.encarnacaoUltimoTick !== undefined) e.encarnacaoUltimoTick = absoluto(b.encarnacaoUltimoTick, base);
  if (b.encarnacaoDupla !== undefined) e.encarnacaoDupla = b.encarnacaoDupla;
  if (b.encarnacaoDuplaAteTick !== undefined) e.encarnacaoDuplaAteTick = absoluto(b.encarnacaoDuplaAteTick, base);
  if (b.favoritasHorda) e.favoritasHorda = [...b.favoritasHorda];
  if (b.composicaoHorda !== undefined) e.composicaoHorda = b.composicaoHorda;
  if (b.formacaoHorda) e.formacaoHorda = b.formacaoHorda;
  if (b.sobrecarga !== undefined) {
    e.sobrecarga = b.sobrecarga;
    e.sobrecargaCheiaTick = b.sobrecarga >= 100 ? base : null;
  }
  if (b.armas) e.armas = { ...(e.armas ?? b.armas), ...deslocarArmas(b.armas, base, false) };
  e.refugio = b.refugio;
  if (b.filtroLoot) e.filtroLoot = { ...b.filtroLoot };
}
