// O que as pontas do Arqueiro fazem em quem a flecha acerta, e o que fica no mundo depois (o pavio, as ondas, os elos).
// 26/12/2026 (D-251): cada ponta se lê pela `forma`. Quem não é o alvo da flecha recebe a versão concentrada (só nele, com
// parte da força): senão, cada um do leque estouraria uma onda em todos os outros.

import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { podeFerir } from '../modos/relacao';
import { barreiraBarraTiro } from '../mundo/selos';
import { passivosDe } from '../progression/ganchos-do-portador';
import { refugioProtege } from '../world/refugio';
import { resolverHabilidade } from './compilar-habilidade';
import { aplicarEfeito, anotarDeslocamento, inamovivelPelaSintoniaAgora } from './efeitos';
import { livreParaDeslocamento, reposicionar, terrenoParaDeslocamento } from './efeitos-instantaneos';
import type { Ponta, PontaArqueiro } from './flechas';
import { celulaOcupada, chebyshev } from './geometria';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { impactoEmArea } from './impacto-area';
import { golpeComPonta } from './movimento-extras';
import type { FormaDePrecisao } from './precisao';
import { construirEfeito } from './registro-efeitos';
import { quantidadeDeSaltos, saltar } from './saltos';

export const PAVIO_MS = 1600;
export const ONDA_MS = 360;

export interface FlechaCravada extends Celula {
  donoId: string;
  alvoId?: string;
  corpoId?: string;
  /** Até onde o corpo voou, o leque se abriu ou o elo da corrente chegou (só para o desenho). */
  paraX?: number;
  paraY?: number;
  ponta: Ponta;
  /** D-251: o que o tiro absorveu e a explosão ainda vai espalhar. */
  mistura?: PontaArqueiro;
  tick: number;
  raio: number;
  cheia: boolean;
  explodiu: boolean;
}

export function habilidadeDaPonta(ctx: ContextoSimulacao, p: Ponta) {
  const h = resolverHabilidade(ctx, p.chave);
  return h && { ...h, efeitos: p.efeitos ?? h.efeitos, raioArea: p.raioArea, alcanceCelulas: p.alcanceCelulas };
}

export function protegido(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: Entidade) {
  return !podeFerir(e, o, ctx.modo) || refugioProtege(s, ctx, e, o) ||
    (ctx.modo.acampamento && s.objetos.some(a => a.protecao) && barreiraBarraTiro(s, e, o.px, o.py));
}

const regras = (ctx: ContextoSimulacao) => ctx.balance.ajustesClasses.arqueiro.precisao;
export const comForca = (p: Ponta, forca: number): Ponta => (forca === 1 ? p : { ...p, fonte: { ...p.fonte, multDano: p.fonte.multDano * forca } });

/** Deixa a marca do impacto no mundo; a `adesiva` queima o pavio antes de explodir. */
export function onda(s: EstadoJogo, e: Entidade, onde: Celula, p: Ponta, raio: number, cheia: boolean,
  extra: { adesiva?: boolean; alvoId?: string; para?: Celula; mistura?: PontaArqueiro } = {}): FlechaCravada {
  const f: FlechaCravada = { x: onde.x, y: onde.y, donoId: e.id, ponta: p, raio, cheia,
    ...(extra.alvoId !== undefined && { alvoId: extra.alvoId }), ...(extra.para && { paraX: extra.para.x, paraY: extra.para.y }),
    ...(extra.mistura && { mistura: extra.mistura }),
    tick: s.tick + (extra.adesiva ? ticksDe(PAVIO_MS) : 0), explodiu: !extra.adesiva };
  (s.flechasCravadas ??= []).push(f);
  return f;
}

// Uma cravada continua no chão se o alvo cair. A posição do arqueiro só é consultada quando o pavio termina.
export function processarFlechasCravadas(s: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]) {
  if (!s.flechasCravadas) return;
  s.flechasCravadas = s.flechasCravadas.filter(f => {
    if (f.explodiu) return s.tick < f.tick + ticksDe(ONDA_MS);
    const alvo = f.alvoId ? buscarEntidade(s, f.alvoId) : undefined;
    if (alvo) { f.x = alvo.x; f.y = alvo.y; }
    if (!alvo || !vivo(alvo)) delete f.alvoId;
    if (s.tick < f.tick) return true;
    f.explodiu = true;
    const e = buscarEntidade(s, f.donoId), p = f.ponta;
    const h = habilidadeDaPonta(ctx, p);
    if (!e || !h) return false;
    const centro = { x: f.x, y: f.y };
    const explosao: Habilidade = { ...h, politicaImpacto: 'area', politicaAlvo: 'celula', tipoArea: 'quadrado', raioArea: f.raio };
    const atingidos = impactoEmArea(s, ctx, e, explosao, { hab: explosao, acaoId: p.acaoId, fonte: p.fonte, mira: centro },
      celulaOcupada(e), centro, saida);
    // De fora para dentro para que o vizinho na mesma linha tenha espaço para recuar.
    atingidos.sort((a, b) => chebyshev(e, b) - chebyshev(e, a));
    for (const o of atingidos) {
      if (protegido(s, ctx, e, o)) continue;
      aplicarEfeito(s, ctx, o, construirEfeito('empurrao', { valor: f.cheia ? 2 : 1 }),
        { ...celulaOcupada(e), id: e.id, habilidadeId: h.id, acaoId: p.acaoId }, centro, saida);
    }
    if (f.mistura) espalhar(s, ctx, e, atingidos, f.mistura, saida);
    return true;
  });
  if (!s.flechasCravadas.length) delete s.flechasCravadas;
}

// O corpo é deslocado antes da etapa de mortes. A vida pode já estar zerada pelo próprio básico.
// Cada vítima da colisão recebe dano uma vez, mesmo se o corpo a empurrar por várias células.
export function arremessarCorpo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, origem: Celula,
  p: Ponta, h: Habilidade, distancia: number, saida: EventoSimulacao[]): Entidade[] {
  const n = chebyshev(alvo, origem);
  if (!n) return [];
  const eixo = (d: number) => Math.abs(d) * 2 >= n ? Math.sign(d) : 0;
  const dx = eixo(alvo.x - origem.x), dy = eixo(alvo.y - origem.y);
  const inicio = new Map<Entidade, Celula>([[alvo, celulaOcupada(alvo)]]);
  const fonte = { ...p.fonte, d20Minimo: Math.max(4, p.fonte.d20Minimo ?? 0) };
  const choque: Habilidade = { ...h, efeitos: [], politicaImpacto: 'projetil' };
  for (let passo = 0; passo < distancia; passo++) {
    const fila = [alvo];
    for (const corpo of fila) {
      if (vivo(corpo) && (passivosDe(ctx, corpo).inamovivel || inamovivelPelaSintoniaAgora(s, ctx, corpo))) break;
      const x = corpo.x + dx, y = corpo.y + dy;
      const outro = s.entidades.find(o => o !== corpo && o.x === x && o.y === y && vivo(o));
      if (!outro || protegido(s, ctx, e, outro) || !terrenoParaDeslocamento(s, ctx, corpo, x, y)) break;
      if (!inicio.has(outro)) {
        inicio.set(outro, celulaOcupada(outro));
        aplicarImpacto(s, ctx, outro, { acaoId: p.acaoId, fonte, hab: choque, indice: inicio.size - 1, secundario: true }, saida);
      }
      fila.push(outro);
    }
    let avancou = false;
    for (const corpo of fila.reverse()) {
      if (vivo(corpo) && (passivosDe(ctx, corpo).inamovivel || inamovivelPelaSintoniaAgora(s, ctx, corpo))) continue;
      const x = corpo.x + dx, y = corpo.y + dy;
      if (!livreParaDeslocamento(s, ctx, corpo, x, y) || s.entidades.some(o => o.x === x && o.y === y && vivo(o))) continue;
      reposicionar(corpo, x, y);
      if (corpo === alvo) avancou = true;
    }
    if (!avancou) break;
  }
  for (const [corpo, de] of inicio) anotarDeslocamento(saida, s.tick, corpo, de.x, de.y,
    { id: e.id, x: origem.x, y: origem.y, habilidadeId: h.id, acaoId: p.acaoId }, corpo === alvo ? 'arremesso' : 'empurrao');
  return [...inicio.keys()].filter(o => o !== alvo);
}

export function atingir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, p: Ponta, hab: Habilidade,
  indice: number, saida: EventoSimulacao[]) {
  const base = { acaoId: p.acaoId, fonte: p.fonte, hab, mira: celulaOcupada(alvo) };
  const saltos = indice === 0 ? quantidadeDeSaltos(hab, alvo, s.tick, e, ctx) : 0;
  aplicarImpacto(s, ctx, alvo, { ...base, indice, secundario: indice > 0 }, saida);
  if (saltos) saltar(s, ctx, e, hab, alvo, saltos, base, [alvo.id], saida);
}

/** Prende a presa pela marca; `travado` alonga a marca de quem o Arqueiro travou. */
export function efeitosDaCorrente(h: Habilidade, cheia: boolean, travada: boolean, fracao = 1): Habilidade['efeitos'] {
  const efeitos = h.efeitos.map(ef => ef.tipo === 'marca_cacador' && travada ? { ...ef, duracaoMs: ef.duracaoMs + 2000 } : ef);
  return [...efeitos, construirEfeito('enraizado', { duracaoMs: Math.round((cheia ? 1800 : 1100) * fracao) })];
}

/** A onda do Olho da tempestade em volta do ponto, no elemento da flecha. Devolve quem ela pegou. */
export function ondaElemental(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, centro: Celula, p: Ponta, raio: number, cheia: boolean, saida: EventoSimulacao[]): Entidade[] {
  const h = habilidadeDaPonta(ctx, p);
  if (!h || !p.elemento) return [];
  const pulso = golpeComPonta(ctx, { ...h, formulaDano: '1d8', tipoArea: 'quadrado', raioArea: raio, efeitos: [],
    politicaImpacto: 'area', politicaAlvo: 'celula', tipoAtaque: 'magico' }, p.elemento);
  onda(s, e, centro, p, raio, cheia);
  return impactoEmArea(s, ctx, e, pulso, { acaoId: novoId(s), hab: pulso, fonte: p.fonte, mira: centro }, centro, centro, saida);
}

/**
 * O leque se abre para a frente da flecha a partir de quem ela acertou (ou de onde parou). Com um atingido, o cone nasce
 * uma célula antes dele: quem está ao lado também entra, e ele não apanha de novo. Devolve quem o leque pegou.
 */
export function abrirLeque(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, centro: Celula, rumo: Celula, p: Ponta, mistura: PontaArqueiro, saida: EventoSimulacao[], atingido?: Entidade): Entidade[] {
  const h = habilidadeDaPonta(ctx, p);
  if (!h || mistura.aberta) return [];
  mistura.aberta = true;
  const n = Math.hypot(rumo.x, rumo.y);
  if (n === 0) return [];
  const passo = (d: number): Celula => ({ x: centro.x + Math.round((rumo.x / n) * d), y: centro.y + Math.round((rumo.y / n) * d) });
  const mira = passo(p.raioArea);
  const base = atingido ? passo(-1) : centro;
  const cone: Habilidade = { ...h, politicaImpacto: 'area', politicaAlvo: 'hostil', tipoArea: 'cone', raioArea: p.raioArea + (atingido ? 1 : 0) };
  onda(s, e, centro, p, p.raioArea, mistura.cheia, { para: mira });
  return impactoEmArea(s, ctx, e, cone, { acaoId: p.acaoId, hab: cone, fonte: p.fonte, mira }, base, mira, saida, atingido);
}

/** Leva a mistura a quem o tiro alcançou sem ser o alvo dele: uma vez em cada um, com parte da força. */
export function espalhar(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, lista: readonly Entidade[], mistura: PontaArqueiro, saida: EventoSimulacao[]): void {
  if (!mistura.pontas.length) return;
  for (const o of lista) {
    if (o === e || mistura.espalhou.includes(o.id)) continue;
    mistura.espalhou.push(o.id);
    aplicarPontas(s, ctx, e, o, mistura, saida, 1, undefined, regras(ctx).absorvidoPct / 100);
  }
}

/** A área que leva a mistura (a Chuva de flechas): inteira em quem está mais perto do centro, parte nos outros. */
export function misturaNaArea(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, atingidos: readonly Entidade[], centro: Celula, mistura: PontaArqueiro, saida: EventoSimulacao[]): void {
  const longe = (o: Entidade) => chebyshev(centro, celulaOcupada(o));
  const [principal, ...outros] = [...atingidos].sort((a, b) => longe(a) - longe(b) || (a.id < b.id ? -1 : 1));
  if (!principal) return;
  mistura.espalhou.push(principal.id);
  aplicarPontas(s, ctx, e, principal, mistura, saida);
  espalhar(s, ctx, e, outros, mistura, saida);
}

/**
 * As pontas da flecha em quem ela acertou. Com a `forca` inteira, cada uma age como a skill promete (a onda, o leque, o
 * corpo que derruba os outros); com parte dela, só no próprio atingido.
 */
export function aplicarPontas(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, mistura: PontaArqueiro,
  saida: EventoSimulacao[], indice = 0, emAcao = !!(alvo.acao || alvo.canal), forca = 1) {
  if (protegido(s, ctx, e, alvo)) return;
  const { cheia, travado } = mistura;
  const inteira = forca === 1;
  const centro = celulaOcupada(alvo);
  const uma = (forma: FormaDePrecisao) => {
    const p = mistura.pontas.find(x => x.forma === forma);
    const h = p && habilidadeDaPonta(ctx, p);
    return p && h ? { p: comForca(p, forca), h } : undefined;
  };
  // Primeiro o elemento herdado, a marca e a corrente. A onda e o leque nascem no impacto, o corpo voa e só então fixamos
  // o pavio. Assim o arremesso continua valendo num alvo preso e a explosão acompanha inclusive um abate.
  const heranca = uma('heranca');
  if (heranca) atingir(s, ctx, e, alvo, heranca.p, heranca.h, indice, saida);
  const marca = uma('corrente');
  if (marca) atingir(s, ctx, e, alvo, marca.p, { ...marca.h, formulaDano: null, efeitos: efeitosDaCorrente(marca.h, cheia, travado === alvo.id, forca) }, indice, saida);
  const olho = uma('olho');
  if (olho && inteira) ondaElemental(s, ctx, e, centro, olho.p, cheia ? 3 : 2, cheia, saida);
  else if (olho?.p.elemento) atingir(s, ctx, e, alvo, olho.p, golpeComPonta(ctx, { ...olho.h, formulaDano: '1d8', efeitos: [], tipoAtaque: 'magico' }, olho.p.elemento), indice, saida);
  const leque = uma('leque');
  if (leque && inteira) espalhar(s, ctx, e, abrirLeque(s, ctx, e, centro, { x: centro.x - mistura.x, y: centro.y - mistura.y }, leque.p, mistura, saida, alvo), mistura, saida);
  const impacto = uma('arremesso');
  if (impacto) {
    const longe = chebyshev(mistura, centro) >= 4;
    atingir(s, ctx, e, alvo, comForca(impacto.p, longe ? 1 : 0.65), impacto.h, indice, saida);
    arremessarComClarao(s, ctx, e, alvo, mistura, impacto.p, impacto.h, inteira ? 1 : 0.5, saida);
  }
  const adesiva = uma('pavio');
  if (adesiva) grudar(s, e, alvo, adesiva.p, inteira ? Math.max(1, adesiva.p.raioArea) + Number(emAcao) : 0, cheia);
}

/** O corpo voa na direção do tiro (chefe, metade) e o clarão segue o que caiu morto no caminho. */
export function arremessarComClarao(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, mistura: PontaArqueiro,
  p: Ponta, h: Habilidade, fracao: number, saida: EventoSimulacao[]): Entidade[] {
  const centro = celulaOcupada(alvo);
  const clarao = onda(s, e, centro, p, 1, mistura.cheia);
  const distancia = Math.round((mistura.cheia ? 6 : 4) * fracao * (alvo.arquetipo === 'boss' ? 0.5 : 1));
  const derrubados = arremessarCorpo(s, ctx, e, alvo, mistura, p, h, distancia, saida);
  if (!vivo(alvo) && (alvo.x !== centro.x || alvo.y !== centro.y)) {
    clarao.corpoId = alvo.id;
    clarao.paraX = alvo.x;
    clarao.paraY = alvo.y;
  }
  return derrubados;
}

/** A flecha gruda na presa (ou no chão, sem ela) e queima o pavio. */
export function grudar(s: EstadoJogo, e: Entidade, onde: Entidade | Celula, p: Ponta, raio: number, cheia: boolean, mistura?: PontaArqueiro): void {
  const presa = 'hp' in onde && vivo(onde) ? onde.id : undefined;
  onda(s, e, onde, p, raio, cheia, { adesiva: true, ...(presa !== undefined && { alvoId: presa }), ...(mistura?.pontas.length && { mistura }) });
}

/** Os vizinhos mais perto da presa, para a corrente. */
export function vizinhosDaPresa(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, quantos: number): Entidade[] {
  const c = celulaOcupada(alvo);
  const d = (o: Entidade) => chebyshev(c, celulaOcupada(o));
  return vizinhosDe(s, c.x, c.y, regras(ctx).correnteRaio)
    .filter(o => o !== alvo && o !== e && vivo(o) && d(o) <= regras(ctx).correnteRaio && !protegido(s, ctx, e, o))
    .sort((a, b) => d(a) - d(b) || (a.id < b.id ? -1 : 1)).slice(0, quantos);
}
