// A mira de precisão do Arqueiro (26/12/2026, D-251). Segurar a tecla de uma skill com `precisao` estica uma linha até o
// alvo e a mantém nele; quem a segura continua andando no rumo em que estava, sem lentidão, e o direcional passa a girar a
// linha. Solto, o tiro sai pela linha (a ação leva o `tiro`), com uma lentidão leve; o toque rápido sai na hora, no alvo.
// - segurar estica o alcance até `cargaMs`; daí em diante o tiro é `pleno` (a versão forte da forma da skill);
// - iniciar confere os recursos sem cobrar, soltar cobra e cancelar não custa nada;
// - o direcional que já estava preso não toma a linha: só quando muda de rumo ou é apertado de novo;
// - D-253: o mouse, quando se mexe, também a conduz (na hora, sem giro), e o direcional em uso ganha dele.
// Roda igual no servidor e na predição do cliente (o giro por tick sai de `integrarEntidade`). Puro.

import type { Celula, Dir8, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import { ticksDe } from '../core/tempo';
import type { TiroMirado } from '../entities/acao-em-curso';
import { vivo, type Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { definirDirecao, rumoDe } from '../world/movimento';
import { recargaRestante } from './acao';
import { alcanceDaCorda, alcanceDe } from './alcance';
import { ehBasico } from './basico';
import { definicaoDe } from './compilar-habilidade';
import { acaoBloqueada } from './efeitos';
import type { Elemento } from './elementos';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { temMira } from './mira';
import { direcaoDe, vetorDoOlhar } from './orientacao';
import { habilidadeDoAtor } from './perfil';
import type { Precisao } from './precisao';
import { alvoAtual, alvoOfensivoValido, autoAlvo } from './selecao-de-alvos';

/** A linha em curso. Só dados; trocada por inteiro a cada mudança. */
export interface MiraDePrecisao {
  habilidadeId: string;
  desdeTick: number;
  /** O rumo da linha, em milésimos (unitário). */
  rumoX: number;
  rumoY: number;
  /** O alcance no toque e o alcance com a corda toda puxada, em células. */
  de: number;
  ate: number;
  cargaTicks: number;
  /** Quem conduz a linha: o alvo, o direcional, o mouse ou ninguém (solta, à procura de um inimigo perto dela). */
  guia: 'alvo' | 'mao' | 'mouse' | 'solta';
  alvoId: EntidadeId | null;
  /** O direcional preso desde antes da mira (0, 0 = nenhum): enquanto não mudar, ele só faz andar. */
  refX: number;
  refY: number;
  /** O direcional agora (0, 0 = solto): vale para o corpo quando a mira acaba. */
  maoX: number;
  maoY: number;
}

/** D-251: o elemento da última skill elemental, para a forma `heranca`. */
export interface UltimoElemento {
  elemento: Elemento;
  tick: number;
}

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;
const MIL = 1000;
const regras = (ctx: Pick<ContextoSimulacao, 'balance'>) => ctx.balance.ajustesClasses.arqueiro.precisao;

/** A mira da skill nas mãos de quem a usa: só o Arqueiro mira; nas mãos de outro, é um projétil comum. */
export function precisaoDe(ctx: Ctx, e: Entidade, id: string): Precisao | undefined {
  return temMira(e) ? definicaoDe(ctx, id)?.base.precisao : undefined;
}

function unitario(dx: number, dy: number): { x: number; y: number } | null {
  const n = Math.hypot(dx, dy);
  return n > 0 ? { x: Math.round((dx / n) * MIL), y: Math.round((dy / n) * MIL) } : null;
}

function olharPara(e: Entidade, x: number, y: number): void {
  const d = direcaoDe(x, y);
  if (d) e.olhando = d;
}

/** O rumo de `e` até o corpo do alvo (o centro contínuo, não a célula). */
const ate = (e: Entidade, alvo: Entidade) => unitario(alvo.px - e.px, alvo.py - e.py);

/** A linha está com a corda toda puxada? */
export const miraPlena = (m: MiraDePrecisao, tick: number): boolean => tick - m.desdeTick >= m.cargaTicks;

/** O quanto a corda foi puxada (0 a 1) e o alcance que isso dá, em células. */
export const cargaDaMira = (m: MiraDePrecisao, tick: number): number => Math.max(0, Math.min(1, (tick - m.desdeTick) / m.cargaTicks));
export const alcanceDaMira = (m: MiraDePrecisao, tick: number): number => m.de + (m.ate - m.de) * cargaDaMira(m, tick);

/** Foi só um toque (soltou antes de a linha virar mira)? */
export const foiToque = (ctx: Pick<ContextoSimulacao, 'balance'>, m: MiraDePrecisao, tick: number): boolean => tick - m.desdeTick < ticksDe(regras(ctx).toqueMs);

/** Estica a linha. O alvo é o selecionado (ou o mais perto); sem ninguém, a linha sai para onde o corpo olha. */
export function iniciarMira(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string, alcance: number, cheio: number): void {
  encerrarMira(e);
  const atual = alvoAtual(estado, ctx, e);
  const origem = celulaOcupada(e);
  const perto = (o: Entidade) => chebyshev(origem, celulaOcupada(o)) <= cheio;
  const alvo = atual && (e.alvoTravado || perto(atual)) ? atual : (autoAlvo(estado, ctx, e, cheio, undefined, origem) ?? atual);
  const [ox, oy] = vetorDoOlhar(e);
  const rumo = (alvo && ate(e, alvo)) ?? unitario(e.rumoX || ox, e.rumoY || oy) ?? { x: 0, y: MIL };
  const andando = e.direcao !== 'parado';
  const [refX, refY] = andando ? (e.rumoX || e.rumoY ? [e.rumoX, e.rumoY] : [ox * MIL, oy * MIL]) : [0, 0];
  e.miraPrecisao = {
    habilidadeId: id, desdeTick: estado.tick, rumoX: rumo.x, rumoY: rumo.y, de: alcance, ate: Math.max(alcance, cheio),
    cargaTicks: Math.max(1, ticksDe(regras(ctx).cargaMs)), guia: alvo ? 'alvo' : 'solta', alvoId: alvo?.id ?? null,
    refX, refY, maoX: refX, maoY: refY,
  };
}

/** O vetor que o comando `mover` pede (0, 0 = parado). */
export function rumoDoComando(cmd: { dir: Dir8 | 'parado'; dx?: number; dy?: number }): [number, number] {
  if (cmd.dx !== undefined && cmd.dy !== undefined) return [cmd.dx, cmd.dy];
  if (cmd.dir === 'parado') return [0, 0];
  const r = rumoDe(cmd.dir);
  return [r.dx, r.dy];
}

/** Larga a linha: o corpo volta a obedecer ao direcional que está preso agora. */
export function encerrarMira(e: Entidade): void {
  const m = e.miraPrecisao;
  if (!m) return;
  e.miraPrecisao = null;
  const dir = direcaoDe(m.maoX, m.maoY);
  if (dir) definirDirecao(e, dir, m.maoX, m.maoY);
  else if (e.direcao !== 'parado') definirDirecao(e, 'parado');
}

/**
 * O comando `mover` durante a mira. Devolve se a mira ficou com ele: o corpo segue no rumo em que estava e o direcional
 * gira a linha. O mesmo rumo de antes só renova o passo (o cliente reenvia o direcional preso).
 */
export function moverNaMira(ctx: Pick<ContextoSimulacao, 'balance'>, e: Entidade, dx: number, dy: number): boolean {
  const m = e.miraPrecisao;
  if (!m) return false;
  if (!dx && !dy) {
    e.miraPrecisao = { ...m, refX: 0, refY: 0, maoX: 0, maoY: 0, ...(m.guia === 'mao' && { guia: 'solta' as const }) };
    return true;
  }
  const n = Math.hypot(m.refX, m.refY) * Math.hypot(dx, dy);
  const mesmo = n > 0 && (m.refX * dx + m.refY * dy) / n >= Math.cos((regras(ctx).toleranciaGraus * Math.PI) / 180);
  e.miraPrecisao = mesmo ? { ...m, maoX: dx, maoY: dy } : { ...m, refX: 0, refY: 0, maoX: dx, maoY: dy, guia: 'mao', alvoId: null };
  return true;
}

/** D-253 (26/12/2026): o mouse mexeu: a linha vai na hora para onde ele aponta e fica lá. O direcional em uso ganha dele. */
export function guiarMira(e: Entidade, dx: number, dy: number): void {
  const m = e.miraPrecisao, rumo = unitario(dx, dy);
  if (!m || !rumo || m.guia === 'mao') return;
  e.miraPrecisao = { ...m, rumoX: rumo.x, rumoY: rumo.y, guia: 'mouse', alvoId: null };
}

/** O toque no chão (`irPara`) durante a mira aponta a linha para lá e não muda o caminho de ninguém. */
export function apontarNaMira(e: Entidade, ponto: Celula): boolean {
  const m = e.miraPrecisao;
  if (!m) return false;
  const rumo = unitario(ponto.x - e.px, ponto.y - e.py);
  if (rumo) e.miraPrecisao = { ...m, rumoX: rumo.x, rumoY: rumo.y, guia: 'solta', alvoId: null };
  return true;
}

/** O inimigo mais perto da linha solta, a até `grudeGraus` dela e dentro do alcance cheio. */
function pertoDaLinha(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: MiraDePrecisao): Entidade | null {
  let melhor: Entidade | null = null;
  let cos = Math.cos((regras(ctx).grudeGraus * Math.PI) / 180);
  for (const o of vizinhosDe(estado, e.x, e.y, Math.ceil(m.ate))) {
    const r = o === e ? null : ate(e, o);
    if (!r || Math.hypot(o.px - e.px, o.py - e.py) > m.ate) continue;
    const c = (r.x * m.rumoX + r.y * m.rumoY) / (MIL * MIL);
    if (c < cos || (c === cos && melhor && melhor.id <= o.id) || !alvoOfensivoValido(estado, ctx, e, o)) continue;
    melhor = o;
    cos = c;
  }
  return melhor;
}

/** O rumo girado até `destino`, no máximo `graus`. */
function girado(x: number, y: number, destino: { x: number; y: number }, graus: number): { x: number; y: number } {
  const falta = Math.atan2(x * destino.y - y * destino.x, x * destino.x + y * destino.y);
  const max = (graus * Math.PI) / 180;
  if (Math.abs(falta) <= max) return destino;
  const a = Math.atan2(y, x) + Math.sign(falta) * max;
  return { x: Math.round(Math.cos(a) * MIL), y: Math.round(Math.sin(a) * MIL) };
}

/** Um tick da linha: segue o alvo, obedece ao direcional, fica onde o mouse a pôs ou, solta, procura quem está perto. */
export function girarMira(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dtMs: number): void {
  const m = e.miraPrecisao;
  if (!m) return;
  const r = regras(ctx);
  let { guia } = m;
  let alvo = guia === 'alvo' && m.alvoId ? (buscarEntidade(estado, m.alvoId) ?? null) : null;
  if (alvo && !alvoOfensivoValido(estado, ctx, e, alvo)) alvo = null;
  if (guia !== 'mao' && guia !== 'mouse' && !alvo) {
    alvo = pertoDaLinha(estado, ctx, e, m);
    guia = alvo ? 'alvo' : 'solta';
  }
  const destino = guia === 'mao' ? unitario(m.maoX, m.maoY) : alvo && ate(e, alvo);
  const rumo = destino ? girado(m.rumoX, m.rumoY, destino, ((guia === 'mao' ? r.giroGrausPorS : r.seguirGrausPorS) * dtMs) / 1000) : { x: m.rumoX, y: m.rumoY };
  const alvoId = alvo?.id ?? null;
  if (rumo.x !== m.rumoX || rumo.y !== m.rumoY || guia !== m.guia || alvoId !== m.alvoId) e.miraPrecisao = { ...m, rumoX: rumo.x, rumoY: rumo.y, guia, alvoId };
  olharPara(e, rumo.x, rumo.y);
}

/** A predição do cliente para segurar, soltar e cancelar: só a linha e o passo. O servidor confere o resto. */
export function preverMira(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string, pressao: 'iniciar' | 'soltar' | 'cancelar'): void {
  const linha = e.miraPrecisao?.habilidadeId === id;
  if (pressao !== 'iniciar') {
    if (linha) encerrarMira(e);
    return;
  }
  if (linha || !precisaoDe(ctx, e, id) || (e.acao && !ehBasico(e, e.acao.habilidadeId)) || recargaRestante(estado, e.id, id) > 0) return;
  const hab = habilidadeDoAtor(ctx, e, id, estado.tick);
  if (!hab || acaoBloqueada(e, estado.tick, hab.tipoAtaque) || e.mana < hab.custoRecurso) return;
  iniciarMira(estado, ctx, e, id, alcanceDe(ctx, e, hab, estado.tick), alcanceDaCorda(ctx, e, hab, estado.tick));
}

/** Quem não pode mais agir larga a linha sem custo (morte, atordoado, silenciado). */
export function conferirMira(estado: EstadoJogo, e: Entidade, hab: Habilidade | undefined): void {
  if (e.miraPrecisao && (!hab || !vivo(e) || acaoBloqueada(e, estado.tick, hab.tipoAtaque))) encerrarMira(e);
}

/** O tiro da linha que foi segurada: sai pelo rumo dela e, se ela estava num alvo, ainda o acompanha até a flecha sair. */
export function tiroDaMira(m: MiraDePrecisao, tick: number): TiroMirado {
  return { rumoX: m.rumoX, rumoY: m.rumoY, alcance: alcanceDaMira(m, tick), pleno: miraPlena(m, tick), alvoId: m.guia === 'alvo' ? m.alvoId : null };
}

/** O tiro do toque: a linha nasce já no alvo (ou no ponto pedido). */
export function tiroDoToque(e: Entidade, alvo: Entidade | null, ponto: Celula, alcance: number): TiroMirado {
  const p = alvo ? { x: alvo.px, y: alvo.py } : ponto;
  const [ox, oy] = vetorDoOlhar(e);
  const rumo = unitario(p.x - e.px, p.y - e.py) ?? unitario(ox, oy) ?? { x: 0, y: MIL };
  // Quem está no alcance por célula (Chebyshev) pode estar mais longe em linha reta: a flecha chega até ele.
  return { rumoX: rumo.x, rumoY: rumo.y, alcance: Math.max(alcance, Math.hypot(p.x - e.px, p.y - e.py)), pleno: false, alvoId: alvo?.id ?? null };
}

/** O ponto onde a linha acaba. */
export function pontaDoTiro(e: Entidade, t: TiroMirado): Celula {
  return { x: e.px + (t.rumoX / MIL) * t.alcance, y: e.py + (t.rumoY / MIL) * t.alcance };
}

/** Entre soltar e a flecha sair, a linha ainda segue o alvo. Quem some ou morre deixa o tiro no último rumo. */
export function seguirNoPreparo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): Entidade | null {
  const a = e.acao;
  if (!a?.tiro) return null;
  const alvo = a.tiro.alvoId ? buscarEntidade(estado, a.tiro.alvoId) : undefined;
  const vale = alvo && alvoOfensivoValido(estado, ctx, e, alvo, true) ? alvo : null;
  const rumo = vale && ate(e, vale);
  const tiro = rumo ? { ...a.tiro, rumoX: rumo.x, rumoY: rumo.y } : vale ? a.tiro : { ...a.tiro, alvoId: null };
  const fim = vale ? celulaOcupada(vale) : pontaDoTiro(e, tiro);
  e.acao = { ...a, tiro, alvoX: Math.round(fim.x), alvoY: Math.round(fim.y) };
  olharPara(e, tiro.rumoX, tiro.rumoY);
  return vale;
}
