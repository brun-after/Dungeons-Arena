import { iniciarViagem } from '../progression/viagem';
// A ficha do personagem do Mundo (marco 29, 30/10/2026, D-128): o que o servidor guarda na tabela
// `personagens_mundo` (coluna `ficha`). O personagem é separado da campanha (slots próprios, nível 1 ao criar) e o
// cliente nunca manda a ficha: o servidor a carrega e a usa como verdade. Ao carregar, a progressão passa pela
// mesma conferência da campanha em grupo (`conferirPersonagem`), como um sanity check. Puro.
// Marco 30 (30/10/2026, D-129): a ficha ganha o baú do banco (fora da mochila: a morte não leva) e as missões do
// quadro (as aceitas, com o progresso, e as feitas por dia). A versão 1 lê com os dois vazios.

import { migrarCreditoMana } from '../save/migracao-mana';
import { migrarXpDaFicha } from '../save/migracao-xp';
import { reequiparArqueiro } from '../save/migracao-arqueiro';
import { conteudoOficial } from '../core/conteudo';
import { curvaDoMundo } from './curva-do-mundo';
import { lerTipoDeSelo } from './selos';
import { ehMagiaDaFogueira } from './magias-fogueira';
import { atualizarItensDaBolsa, itemAtual } from '../progression/itens-retirados';
import { INTERVALO_KIT } from '../progression/kits-de-classe';
import { lerPersonalizacao } from './barracas';
import type { AcampamentoDaFicha } from './acampamento-sala';
import { BALANCE_PADRAO, type ContextoSimulacao } from '../core/contexto';
import { lerMissaoDoMundo, type MissaoDoMundo } from './missoes-mundo';
import { ehObjeto, Leitor } from '../core/validar';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import { criarJogador } from '../entities/fabrica';
import { pedidoDoPersonagem, type PedidoDePersonagem } from '../coop/personagem';
import type { Reino } from './reino';
import type { ProgressoMasmorras } from './avisos';

export const VERSAO_FICHA_MUNDO = 5;
export const SLOTS_BASE_MUNDO = 5;
export const MAX_SLOTS_MUNDO = 10;

export function limiteDeSlotsMundo(valor: unknown): number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= SLOTS_BASE_MUNDO && valor <= MAX_SLOTS_MUNDO
    ? valor : SLOTS_BASE_MUNDO;
}
export const MAX_NOME_MUNDO = 24;

import { lerSino, type RegistroSino } from './ultimo-sino';
export interface FichaDoMundo {
  /** Última entrada em jogo. Gravações de acampamento e edições do nome não contam. */
  jogadoEm?: number;
  reputacao?: Record<string, number>;
  /** Ajuda em combate, em unidades inteiras, por vila responsável. */
  ajudasNpc?: Record<string, number>;
  /** Mortes de NPCs ainda não reparadas, por região da vítima. */
  penalidadesNpc?: Record<string, number>;
  passesReais?: Record<string, number>;
  sino?: RegistroSino | undefined;
  mortesDungeon?: Record<string, number>;
  /** 08/11/2026 (D-138): quantas vezes o personagem derrubou o chefe de cada masmorra (o XP dele cai pela metade). */
  chefesDungeon?: Record<string, number>;
  /** Entrou na sala. Revelar uma entrada escondida só conta como descoberta. */
  masmorrasVisitadas: string[];
  versao: number;
  personagem: PedidoDePersonagem;
  /** A região da vila onde salvou por último: é onde entra (e renasce) quem saiu sem salvar. */
  vilaSalva: string;
  /** Os lugares descobertos: regiões visitadas e estruturas encontradas (os destinos do portal e a névoa do mapa). */
  descobertas: string[];
  /** Masmorra -> hora (ms, relógio do servidor) em que a recompensa volta a valer para o personagem. */
  recargas: Record<string, number>;
  /** Hora (ms) em que o portal volta a ficar livre para o personagem. */
  portalLivreEm: number;
  tochaMagicaLivreEm?: number;
  /** Marco 30: o baú do banco (os mesmos itens da mochila, com o próprio invId) e o ouro guardado. */
  bauResgate?: { itens: ItemNaMochila[]; ouro: number; origens: string[] };
  banco: { itens: ItemNaMochila[]; ouro: number };
  /** Marco 30: as missões aceitas (o progresso e o dia em que foram aceitas) e o dia em que cada uma foi entregue. */
  missoes: { ativas: MissaoAtiva[]; feitas: Record<string, number>; kitsRecebidos?: number[] };
  /** Marco 44 (15/11/2026, D-178): a fogueira acesa onde renasce e a caixa dela (mundo/acampamento-sala.ts). */
  acampamento?: AcampamentoDaFicha;
  resgates?: import('./resgate-saque').Resgate[];
  acampamentos?: AcampamentoDaFicha[];
  /** D-217: a barraca no acampamento de outro membro da party (onde renasce quem não tem acampamento próprio ativo). */
  barraca?: import('./acampamento-party').Mescla;
  ultimaAbertura?: number;
}

export interface MissaoAtiva {
  contrato?: MissaoDoMundo;
  inicio?: number;
  concluidaEm?: number;
  quedas?: number;
  regiao?: string;
  id: string;
  progresso: number;
  /** O dia (desde a época, no relógio do servidor) em que foi aceita. */
  dia: number;
}

// Inclui baús de grupo ampliados e depósitos de acampamentos antigos acima do limite de entrada.
const MAX_ITENS_BANCO = 10_000;
const MAX_MISSOES = 50;

function lerItens(v: unknown, limite = MAX_ITENS_BANCO): ItemNaMochila[] {
  if (!Array.isArray(v)) return [];
  const itens: ItemNaMochila[] = [];
  for (const x of v.slice(0, limite)) {
    if (!ehObjeto(x) || typeof x.invId !== 'string' || typeof x.itemId !== 'string' || typeof x.qtd !== 'number' || !Number.isInteger(x.qtd) || x.qtd < 1) continue;
    itens.push({ invId: x.invId, itemId: itemAtual(x.itemId), qtd: x.qtd, ref: typeof x.ref === 'string' ? x.ref : null });
  }
  return itens;
}

const inteiroNaoNegativo = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

function lerContagens(v: unknown, locais: readonly { id: string }[]): Record<string, number> {
  if (!ehObjeto(v)) return {};
  return Object.fromEntries(locais.flatMap(({ id }) => {
    const n = v[id];
    return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? [[id, n]] : [];
  }));
}

function lerMissoes(v: unknown): FichaDoMundo['missoes'] {
  const o = ehObjeto(v) ? v : {};
  const ativas: MissaoAtiva[] = [];
  for (const x of Array.isArray(o.ativas) ? o.ativas.slice(0, MAX_MISSOES) : []) {
    if (!ehObjeto(x) || typeof x.id !== 'string') continue;
    const ativa: MissaoAtiva = { id: x.id, progresso: inteiroNaoNegativo(x.progresso), dia: inteiroNaoNegativo(x.dia) };
    if (typeof x.regiao === 'string') ativa.regiao = x.regiao;
    if (x.contrato) {
      const leitor = new Leitor('contrato');
      const contrato = lerMissaoDoMundo(leitor, x.contrato);
      if (contrato.id !== x.id || leitor.erros.length) continue;
      Object.assign(ativa, { contrato, inicio: inteiroNaoNegativo(x.inicio), quedas: inteiroNaoNegativo(x.quedas) });
      if (typeof x.concluidaEm === 'number') ativa.concluidaEm = inteiroNaoNegativo(x.concluidaEm);
    }
    ativas.push(ativa);
  }
  const feitas: Record<string, number> = {};
  if (ehObjeto(o.feitas)) for (const [k, x] of Object.entries(o.feitas).slice(-500)) feitas[k] = inteiroNaoNegativo(x);
  // Os marcos são permanentes e independem da rotação diária e do limite de contratos.
  const kits = new Set<number>();
  if (Array.isArray(o.kitsRecebidos)) for (const n of o.kitsRecebidos) {
    if (typeof n === 'number' && n > 0 && n <= 999 && n % INTERVALO_KIT === 0) kits.add(n);
  }
  return { ativas, feitas, ...(kits.size && { kitsRecebidos: [...kits] }) };
}

const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** D-217: o ponto no acampamento de outro membro (a mescla e a barraca). */
function lerMescla(v: unknown): import('./acampamento-party').Mescla | undefined {
  if (!ehObjeto(v) || typeof v.dono !== 'string' || typeof v.grupo !== 'string' || typeof v.regiao !== 'string') return undefined;
  return { dono: v.dono, grupo: v.grupo, regiao: v.regiao, x: Math.trunc(numero(v.x)), y: Math.trunc(numero(v.y)) };
}

/** D-217: o campo só entra quando há valor (com `exactOptionalPropertyTypes`, ausente não é undefined). */
function comMescla<K extends string>(chave: K, m: import('./acampamento-party').Mescla | undefined): Partial<Record<K, import('./acampamento-party').Mescla>> {
  return m ? ({ [chave]: m } as Partial<Record<K, import('./acampamento-party').Mescla>>) : {};
}

/** D-217: o que é da party no acampamento (acessos, cotas, barracas e mesclados); o que vier torto some. */
function lerDaParty(c: Record<string, unknown>): Partial<NonNullable<AcampamentoDaFicha['compartilhado']>> {
  const texto = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80;
  const acessos = ehObjeto(c.acessos) ? Object.fromEntries(Object.entries(c.acessos).filter((e): e is [string, 'bau' | 'gestao'] => e[1] === 'bau' || e[1] === 'gestao')) : {};
  const cotas = ehObjeto(c.cotas) ? Object.fromEntries(Object.entries(c.cotas).flatMap(([quem, v]) => ehObjeto(v) ? [[quem, Object.fromEntries(Object.entries(v).flatMap(([k, n]) => inteiroNaoNegativo(n) > 0 ? [[k, inteiroNaoNegativo(n)]] : []))]] : [])) : {};
  const barracas = (Array.isArray(c.barracas) ? c.barracas : []).flatMap((b) => ehObjeto(b) && texto(b.dono) && typeof b.nome === 'string' ? [{ estilo: lerPersonalizacao(b.estilo), dono: b.dono, nome: b.nome.slice(0, 40), dx: Math.max(-32, Math.min(32, Math.trunc(numero(b.dx)))), dy: Math.max(-32, Math.min(32, Math.trunc(numero(b.dy)))) }] : []);
  const mesclados = (Array.isArray(c.mesclados) ? c.mesclados : []).filter(texto);
  const contas = ehObjeto(c.contas) ? Object.fromEntries(Object.entries(c.contas)
    .filter((e): e is [string, string] => texto(e[1]) && !!acessos[e[0]])) : {};
  return { acessos, cotas, barracas, mesclados, contas, ...(texto(c.nomeParty) && { nomeParty: c.nomeParty }) };
}

/** Marco 44 (D-178): o acampamento guardado (o que vier torto some; a caixa segue as regras do banco). */
function lerAcampamento(v: unknown, reino: Reino): { acampamento?: AcampamentoDaFicha } {
  if (!ehObjeto(v) || typeof v.regiao !== 'string' || !reino.regioes.some((r) => r.id === v.regiao)) return {};
  const caixa = ehObjeto(v.caixa) ? v.caixa : {};
  const compartilhado = v.compartilhado;
  const selos = (Array.isArray(v.selos) ? v.selos : []).flatMap(s => {
    if (!ehObjeto(s)) return [];
    const tipo = lerTipoDeSelo(s.tipo);
    const original = s.tipo === 'vigilia' ? 'erva_lunar' : s.tipo === 'guarda' ? 'minerio_ferro' : s.tipo === 'bastiao' ? 'cristal_arcano' : s.materialOriginal;
    const materialOriginal = tipo === 'fortaleza' && typeof original === 'string' && ['erva_lunar', 'minerio_ferro', 'cristal_arcano'].includes(original) ? original : undefined;
    return tipo ? [{ tipo, ...(materialOriginal && { materialOriginal }), ...(typeof s.inicio === 'number' && { inicio: numero(s.inicio) }), vida: Math.max(0, numero(s.vida)), ate: numero(s.ate) }] : [];
  });
  const dropsNoChao = (Array.isArray(v.dropsNoChao) ? v.dropsNoChao : []).flatMap(d => {
    if (!ehObjeto(d) || typeof d.itemId !== 'string' || inteiroNaoNegativo(d.qtd) < 1 || (d.ateMs !== null && typeof d.ateMs !== 'number')) return [];
    return [{ itemId: itemAtual(d.itemId), qtd: inteiroNaoNegativo(d.qtd), ref: typeof d.ref === 'string' ? d.ref : null, ateMs: d.ateMs === null ? null : numero(d.ateMs) }];
  });
  return { acampamento: {
    ...(v.individual === true && { individual: true }),
    lonaDono: lerPersonalizacao(v.lonaDono),
    ...(ehMagiaDaFogueira(v.magiaFogueira) && { magiaFogueira: v.magiaFogueira }),
    ...(Array.isArray(v.espalhados) && { espalhados: v.espalhados.flatMap(d => {
      if (!ehObjeto(d) || (d.itemId !== null && typeof d.itemId !== 'string') || !inteiroNaoNegativo(d.qtd)) return [];
      return [{ itemId: d.itemId, ref: typeof d.ref === 'string' ? d.ref : null, qtd: inteiroNaoNegativo(d.qtd),
        ate: inteiroNaoNegativo(d.ate), x: Math.trunc(numero(d.x)), y: Math.trunc(numero(d.y)) }];
    }) }),
    ...(dropsNoChao.length > 0 && { dropsNoChao }),
    ...(typeof v.nivelFogueira === 'number' && { nivelFogueira: Math.max(1, numero(v.nivelFogueira)) }),
    ...(typeof v.simuladoAteMs === 'number' && { simuladoAteMs: numero(v.simuladoAteMs) }),
    ...(ehObjeto(v.xpAusente) && { xpAusente: { instante: numero(v.xpAusente.instante), valor: inteiroNaoNegativo(v.xpAusente.valor) } }),
    ...(ehObjeto(v.posicaoCaixa) && { posicaoCaixa: { x: Math.max(-2, Math.min(2, Math.trunc(numero(v.posicaoCaixa.x)))), y: Math.max(-2, Math.min(2, Math.trunc(numero(v.posicaoCaixa.y)))) } }), selos, grau: inteiroNaoNegativo(v.grau), circulo: v.circulo === undefined ? 12 : Math.max(0, numero(v.circulo)), dia: numero(v.dia),
    ...(ehObjeto(compartilhado) && typeof compartilhado.grupo === 'string' && {
      compartilhado: { grupo: compartilhado.grupo, usuarios: Array.isArray(compartilhado.usuarios) ? compartilhado.usuarios.filter((u): u is string => typeof u === 'string') : [],
        ...(ehObjeto(compartilhado.bau) && { bau: { itens: lerItens(compartilhado.bau.itens), ouro: inteiroNaoNegativo(compartilhado.bau.ouro) } }), ...lerDaParty(compartilhado) },
    }), ...comMescla('mesclado', lerMescla(v.mesclado)), regiao: v.regiao, x: Math.trunc(numero(v.x)), y: Math.trunc(numero(v.y)), ateMs: numero(v.ateMs), acesoAteMs: numero(v.acesoAteMs), caixa: { itens: lerItens(caixa.itens), ouro: inteiroNaoNegativo(caixa.ouro) } } };
}

/** O personagem novo do Mundo: nível 1 da classe, na vila de início do reino. */
export function fichaNova(ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, reino: Reino, classeId: string, nome: string, personagemId: string): FichaDoMundo | null {
  const classe = ctx.conteudo.classes.get(classeId);
  if (!classe) return null;
  const e = criarJogador(classe, 'novo', 0, 0, ctx.balance);
  e.nome = nome.trim().slice(0, MAX_NOME_MUNDO) || classe.nome;
  if (e.bolsa) {
    e.bolsa.personagemId = personagemId;
    iniciarViagem(e.bolsa);
  }
  const personagem = pedidoDoPersonagem(e);
  if (!personagem) return null;
  return {
    versao: VERSAO_FICHA_MUNDO,
    personagem,
    vilaSalva: reino.inicio,
    descobertas: [`regiao:${reino.inicio}`],
    masmorrasVisitadas: [],
    recargas: {},
    portalLivreEm: 0,
    banco: { itens: [], ouro: 0 },
    missoes: { ativas: [], feitas: {} },
  };
}

/** Lê a ficha guardada; o que faltar ou vier torto volta ao padrão (o personagem é conferido ao entrar). */
export function lerFichaDoMundo(v: unknown, reino: Reino): FichaDoMundo | null {
  if (!ehObjeto(v) || !ehObjeto(v.personagem) || !ehObjeto(v.personagem.bolsa)) return null;
  // Marco 38 (08/11/2026, D-142): toda região tem a pedra de save (a das sem vila fica no centro).
  const vila = typeof v.vilaSalva === 'string' && reino.regioes.some((r) => r.id === v.vilaSalva && r.vila) ? v.vilaSalva : reino.inicio;
  const descobertas = Array.isArray(v.descobertas) ? v.descobertas.filter((x): x is string => typeof x === 'string').slice(0, 500) : [];
  const recargas: Record<string, number> = {};
  // Fichas antigas só descobriam as entradas comuns na passagem. Nas secretas,
  // a descoberta sozinha não comprova a visita, mas uma morte lá dentro comprova.
  const visitas = Array.isArray(v.masmorrasVisitadas) ? new Set<unknown>(v.masmorrasVisitadas)
    : new Set(reino.regioes.flatMap(r => r.estruturas.filter(e => !e.escondida && e.destino.tipo === 'masmorra'
      && descobertas.includes('masmorra:' + e.destino.id)).map(e => e.destino.id)));
  const mortes = ehObjeto(v.mortesDungeon) ? v.mortesDungeon : {};
  if (ehObjeto(v.recargas)) for (const [k, x] of Object.entries(v.recargas)) if (typeof x === 'number' && Number.isFinite(x)) recargas[k] = x;
  const versao = typeof v.versao === 'number' ? v.versao : 0;
  const comMana = versao >= 3 ? v.personagem.bolsa : migrarCreditoMana(v.personagem.bolsa);
  // 26/12/2026 (D-251): o Arqueiro de antes do kit novo recebe a Flecha herdeira e o Feixe polar.
  const nivel = typeof v.personagem.nivel === 'number' ? v.personagem.nivel : 1;
  const bolsa = versao >= 5 ? comMana : reequiparArqueiro(comMana, nivel, { conteudo: conteudoOficial(), balance: BALANCE_PADRAO });
  // 23/12/2026 (D-235): a ficha de antes da curva nova mantém a mesma parte da barra de XP.
  const personagem = versao >= 4 ? v.personagem : migrarXpDaFicha(v.personagem, curvaDoMundo(conteudoOficial()));
  return {
    versao: VERSAO_FICHA_MUNDO,
    personagem: { ...personagem, bolsa: atualizarItensDaBolsa(bolsa) } as unknown as PedidoDePersonagem,
    ...(inteiroNaoNegativo(v.jogadoEm) > 0 && { jogadoEm: inteiroNaoNegativo(v.jogadoEm) }),
    vilaSalva: vila,
    descobertas: [...new Set([`regiao:${reino.inicio}`, ...descobertas])],
    masmorrasVisitadas: reino.masmorras.filter(m => visitas.has(m.id) || inteiroNaoNegativo(mortes[m.id]) > 0).map(m => m.id),
    recargas,
    tochaMagicaLivreEm: inteiroNaoNegativo(v.tochaMagicaLivreEm),
    portalLivreEm: typeof v.portalLivreEm === 'number' && Number.isFinite(v.portalLivreEm) ? v.portalLivreEm : 0,
    ...(ehObjeto(v.bauResgate) && { bauResgate: { itens: lerItens(v.bauResgate.itens, Infinity), ouro: inteiroNaoNegativo(v.bauResgate.ouro),
      origens: Array.isArray(v.bauResgate.origens) ? v.bauResgate.origens.filter((x): x is string => typeof x === 'string') : [] } }),
    banco: { itens: lerItens(ehObjeto(v.banco) ? v.banco.itens : null), ouro: inteiroNaoNegativo(ehObjeto(v.banco) ? v.banco.ouro : 0) },
    missoes: lerMissoes(v.missoes),
    reputacao: lerContagens(v.reputacao, reino.regioes),
    ajudasNpc: lerContagens(v.ajudasNpc, reino.regioes),
    penalidadesNpc: lerContagens(v.penalidadesNpc, reino.regioes),
    passesReais: lerContagens(v.passesReais, reino.territorios ?? [reino]),
    ...(Array.isArray(v.resgates) && { resgates: v.resgates.flatMap(r => {
      if (!ehObjeto(r) || typeof r.id !== 'string' || !r.id.startsWith('saque-') || typeof r.origem !== 'string'
        || typeof r.invasor !== 'string' || typeof r.destino !== 'string' || typeof r.chefe !== 'string'
        || !Array.isArray(r.carga) || !reino.masmorras.some(m => m.id === r.destino && m.boss === r.chefe)) return [];
      const carga = r.carga.flatMap(c => ehObjeto(c) ? [{
        origem: typeof c.origem === 'string' ? c.origem : String(r.origem),
        invasor: typeof c.invasor === 'string' ? c.invasor : String(r.invasor),
        ate: inteiroNaoNegativo(c.ate ?? r.ate), itens: lerItens(c.itens), ouro: inteiroNaoNegativo(c.ouro) }] : []);
      return [{ id: r.id, origem: r.origem, invasor: r.invasor, destino: r.destino, chefe: r.chefe, ate: inteiroNaoNegativo(r.ate), aceita: r.aceita === true, carga }];
    }) }),
    ...(v.sino!==undefined && {sino:lerSino(v.sino)}),
    ...lerAcampamento(v.acampamento, reino),
    acampamentos: (Array.isArray(v.acampamentos) ? v.acampamentos : []).flatMap(x => lerAcampamento(x, reino).acampamento ?? []),
    ...(typeof v.ultimaAbertura === 'number' && { ultimaAbertura: v.ultimaAbertura }),
    ...comMescla('barraca', lerMescla(v.barraca)),
    chefesDungeon: ehObjeto(v.chefesDungeon) ? Object.fromEntries(Object.entries(v.chefesDungeon).filter(([k]) => reino.masmorras.some((m) => m.id === k)).map(([k, n]) => [k, inteiroNaoNegativo(n)])) : {},
    mortesDungeon: Object.fromEntries(reino.masmorras.filter(m => Object.hasOwn(mortes, m.id)).map(m => [m.id, inteiroNaoNegativo(mortes[m.id])])),
  };
}

/** Resumo privado do personagem, sem expor contagens nem recargas. */
export function progressoMasmorras(ficha: FichaDoMundo): ProgressoMasmorras {
  const progresso: ProgressoMasmorras = {};
  for (const id of ficha.masmorrasVisitadas) progresso[id] = 'visitada';
  for (const [id, vezes] of Object.entries(ficha.chefesDungeon ?? {})) if (vezes > 0) progresso[id] = 'vencida';
  return progresso;
}

/** A ficha com a progressão atual da entidade (o checkpoint e a passagem de sala). */
export function fichaAtualizada(ficha: FichaDoMundo, e: Entidade): FichaDoMundo {
  const personagem = pedidoDoPersonagem(e);
  return personagem ? { ...ficha, personagem } : ficha;
}

/** Marca um lugar como descoberto (sem repetir). */
export function descobrir(ficha: FichaDoMundo, lugar: string): boolean {
  if (ficha.descobertas.includes(lugar)) return false;
  ficha.descobertas.push(lugar);
  return true;
}

export function fichaAposMorteNaDungeon(ficha: FichaDoMundo, e: Entidade, id: string): FichaDoMundo {
  if (!e.bolsa) return ficha;
  ficha.mortesDungeon ??= {};
  const mortes = (ficha.mortesDungeon[id] ?? 0) + 1;
  ficha.mortesDungeon[id] = mortes;
  e.bolsa.mortesNaDungeon = mortes;
  return fichaAtualizada(ficha, e);
}

export function fichaAposChefeDaDungeon(ficha: FichaDoMundo, e: Entidade, id: string, preset: string): FichaDoMundo {
  if (!e.bolsa) return ficha;
  ficha.chefesDungeon ??= {};
  const vezes = (ficha.chefesDungeon[id] ?? 0) + 1;
  ficha.chefesDungeon[id] = vezes;
  e.bolsa.dungeonChefe = { preset, vezes };
  return fichaAtualizada(ficha, e);
}
