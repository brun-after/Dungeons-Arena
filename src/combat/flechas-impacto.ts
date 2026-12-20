import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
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
import { construirEfeito } from './registro-efeitos';
import { quantidadeDeSaltos, saltar } from './saltos';

export const PAVIO_MS = 1600;
export const ONDA_MS = 360;

export interface FlechaCravada extends Celula {
  donoId: string;
  alvoId?: string;
  corpoId?: string;
  paraX?: number;
  paraY?: number;
  ponta: Ponta;
  tick: number;
  raio: number;
  cheia: boolean;
  explodiu: boolean;
}

function habilidade(ctx: ContextoSimulacao, p: Ponta) {
  const h = resolverHabilidade(ctx, p.chave);
  return h && { ...h, efeitos: p.efeitos ?? h.efeitos, raioArea: p.raioArea, alcanceCelulas: p.alcanceCelulas };
}

function protegido(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: Entidade) {
  return !podeFerir(e, o, ctx.modo) || refugioProtege(s, ctx, e, o) ||
    (ctx.modo.acampamento && s.objetos.some(a => a.protecao) && barreiraBarraTiro(s, e, o.px, o.py));
}

function onda(s: EstadoJogo, e: Entidade, alvo: Entidade, p: Ponta, raio: number, cheia: boolean, adesiva = false) {
  const f: FlechaCravada = { ...celulaOcupada(alvo), donoId: e.id, ponta: p, raio, cheia,
    ...(adesiva && vivo(alvo) && { alvoId: alvo.id }), tick: s.tick + (adesiva ? ticksDe(PAVIO_MS) : 0), explodiu: !adesiva };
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
    const h = habilidade(ctx, p);
    if (!e || !h) return false;
    const centro = { x: f.x, y: f.y };
    const explosao: Habilidade = { ...h, tipoArea: 'quadrado', raioArea: f.raio };
    const atingidos = impactoEmArea(s, ctx, e, explosao, { hab: explosao, acaoId: p.acaoId, fonte: p.fonte, mira: centro },
      celulaOcupada(e), centro, saida);
    // De fora para dentro para que o vizinho na mesma linha tenha espaço para recuar.
    atingidos.sort((a, b) => chebyshev(e, b) - chebyshev(e, a));
    for (const o of atingidos) {
      if (protegido(s, ctx, e, o)) continue;
      aplicarEfeito(s, ctx, o, construirEfeito('empurrao', { valor: f.cheia ? 2 : 1 }),
        { ...celulaOcupada(e), id: e.id, habilidadeId: h.id, acaoId: p.acaoId }, centro, saida);
    }
    return true;
  });
  if (!s.flechasCravadas.length) delete s.flechasCravadas;
}

// O corpo é deslocado antes da etapa de mortes. A vida pode já estar zerada pelo próprio básico.
// Cada vítima da colisão recebe dano uma vez, mesmo se o corpo a empurrar por várias células.
function arremessarCorpo(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, origem: Celula,
  p: Ponta, h: Habilidade, distancia: number, saida: EventoSimulacao[]) {
  const n = chebyshev(alvo, origem);
  if (!n) return;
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
}

function atingir(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, p: Ponta, hab: Habilidade,
  indice: number, saida: EventoSimulacao[]) {
  const base = { acaoId: p.acaoId, fonte: p.fonte, hab, mira: celulaOcupada(alvo) };
  const saltos = indice === 0 ? quantidadeDeSaltos(hab, alvo, s.tick, e, ctx) : 0;
  aplicarImpacto(s, ctx, alvo, { ...base, indice, secundario: indice > 0 }, saida);
  if (saltos) saltar(s, ctx, e, hab, alvo, saltos, base, [alvo.id], saida);
}

export function aplicarPontas(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, mistura: PontaArqueiro,
  saida: EventoSimulacao[], indice = 0, emAcao = !!(alvo.acao || alvo.canal)) {
  if (protegido(s, ctx, e, alvo)) return;
  const { cheia, pontas, travado } = mistura;
  const centro = celulaOcupada(alvo);
  // Primeiro prendemos e marcamos. A onda nasce no impacto, o corpo voa e só então fixamos o pavio.
  // Assim o arremesso continua valendo num alvo preso e a explosão acompanha inclusive um abate.
  const marca = pontas.find(p => p.id === 'marca_do_cacador');
  const marcada = marca && habilidade(ctx, marca);
  if (marca && marcada) {
    const efeitos = marcada.efeitos.map(ef => ef.tipo === 'marca_cacador' && travado === alvo.id ? { ...ef, duracaoMs: ef.duracaoMs + 2000 } : ef);
    efeitos.push(construirEfeito('enraizado', { duracaoMs: cheia ? 1800 : 1100 }));
    atingir(s, ctx, e, alvo, marca, { ...marcada, efeitos }, indice, saida);
  }
  const olho = pontas.find(p => p.id === 'olho_de_aguia');
  const elemental = olho && habilidade(ctx, olho);
  if (olho?.elemento && elemental) {
    const raio = cheia ? 3 : 2;
    const pulso = golpeComPonta(ctx, { ...elemental, formulaDano: '1d8', tipoArea: 'quadrado', raioArea: raio, efeitos: [],
      politicaImpacto: 'area', politicaAlvo: 'celula', tipoAtaque: 'magico' }, olho.elemento);
    impactoEmArea(s, ctx, e, pulso, { acaoId: novoId(s), hab: pulso, fonte: olho.fonte, mira: centro }, centro, centro, saida);
    onda(s, e, alvo, olho, raio, cheia);
  }
  const impacto = pontas.find(p => p.id === 'flecha_perfurante');
  const golpe = impacto && habilidade(ctx, impacto);
  if (impacto && golpe) {
    const longe = chebyshev(mistura, centro) >= 4;
    const fonte = { ...impacto.fonte, multDano: impacto.fonte.multDano * (longe ? 1 : 0.65) };
    atingir(s, ctx, e, alvo, { ...impacto, fonte }, golpe, indice, saida);
    const clarao = onda(s, e, alvo, impacto, 1, cheia);
    const distancia = cheia ? 6 : 4;
    arremessarCorpo(s, ctx, e, alvo, mistura, impacto, golpe, alvo.arquetipo === 'boss' ? distancia / 2 : distancia, saida);
    if (!vivo(alvo) && (alvo.x !== centro.x || alvo.y !== centro.y)) {
      clarao.corpoId = alvo.id;
      clarao.paraX = alvo.x;
      clarao.paraY = alvo.y;
    }
  }
  const adesiva = pontas.find(p => p.id === 'flecha_explosiva');
  if (adesiva) onda(s, e, alvo, adesiva, Math.max(1, adesiva.raioArea) + Number(emAcao), cheia, true);
}
