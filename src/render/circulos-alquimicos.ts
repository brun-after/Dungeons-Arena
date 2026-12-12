// Os círculos de transmutação do Alquimista no chão (marco 60, 05/12/2026, D-215). Só lê o estado:
// - o aro duplo na cor do tipo, com os glifos girando devagar e o quadrado e o triângulo inscritos;
// - a mistura em fatias coloridas na borda (cada parte do tamanho da proporção dela; o neutro em cinza);
// - a carga: o arco de dentro enche com o quanto o círculo foi alimentado;
// - o Espelho de Mercúrio: a parede prateada mais grossa quanto mais tiros ele ainda segura;
// - o par da Transposição e os círculos ligados pelo Caminho de Prata: o fio de prata entre eles;
// - o círculo escolhido como alvo pelo jogador local: o anel claro que pulsa; os dos outros lados, a borda vermelha;
// - no fim do tempo, o aro pisca antes de liberar sozinho (12/12/2026).

import type { Graphics } from 'pixi.js';
import { cheioDe as cheio, proporcoes, type CirculoAlquimico, type TipoCirculo } from '../combat/circulos/tipos';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { CELULA_PX } from './camera-calculo';
import { centroNoChao, type Projecao } from './projecao';
import { COR_DA_RUNA } from './vfx/manifestacao-runa';

/** A cor de cada tipo (a mesma das assinaturas, render/vfx/familias/alquimia.ts). */
export const COR_DO_TIPO: Readonly<Record<TipoCirculo, number>> = {
  refracao: 0xd8e8ff,
  condensacao: 0x7ac8e8,
  petrificacao: 0xb08a5a,
  inversao: 0xe0a8f0,
  transposicao: 0xc8d3dc,
  espelho: 0xb8c4cc,
  natureza: 0x8fd16a,
};
const COR_NEUTRA = 0x9a9488;
const COR_HOSTIL = 0xe06050;
const PRATA = 0xdfe8f0;
/** O ouro do círculo da ultimate sem elemento. */
const COR_ULTIMATE = 0xffd870;
/** Quantos ticks antes de sumir o aro começa a piscar (2 s a 60 ticks por segundo). */
const AVISO_TICKS = 120;

/** 06/12/2026: o tamanho desenhado do círculo vazio (o cheio é o tamanho de jogo); só visual, a área não muda. */
const ESCALA_VAZIO = 0.7;
/** A escala do desenho pelo quanto o círculo está cheio (0 a 1): de 70% vazio a 100% cheio. */
export const escalaDoCirculo = (cheio: number): number => ESCALA_VAZIO + (1 - ESCALA_VAZIO) * Math.max(0, Math.min(1, cheio));
/** O raio desenhado (em células, como o `raio` do jogo, que conta a célula do centro à parte). */
export const raioVisual = (raio: number, cheio: number): number => (raio + 0.5) * escalaDoCirculo(cheio) - 0.5;

/** Um polígono regular (n lados) girado, em volta de (cx, cy). */
function poligono(g: Graphics, cx: number, cy: number, r: number, n: number, giro: number): Graphics {
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = giro + (i / n) * Math.PI * 2;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return g.poly(pts, true);
}

/** Um arco de `de` a `ate` (radianos), sem ligar ao ponto anterior. */
function arco(g: Graphics, cx: number, cy: number, r: number, de: number, ate: number): Graphics {
  g.moveTo(cx + Math.cos(de) * r, cy + Math.sin(de) * r);
  return g.arc(cx, cy, r, de, ate);
}

export interface VistaDosCirculos {
  estado: EstadoJogo;
  idLocal: string;
  /** O lado de quem vê (para pintar de vermelho os círculos de quem é hostil a ele). */
  hostil: (donoId: string) => boolean;
  proj: Projecao | undefined;
  tMs: number;
}

/** Desenha os círculos no chão: o traço em `g` e o brilho aditivo em `brilho`. */
export function desenharCirculosAlquimicos(g: Graphics, brilho: Graphics, v: VistaDosCirculos): void {
  const lista = v.estado.circulos;
  if (!lista?.length) return;
  const local = v.estado.entidades.find((e) => e.id === v.idLocal);
  const escolhido = local?.alquimia?.alvoCirculo;
  const giro = (v.tMs / 1000) * 0.35;
  for (const c of lista) {
    const { x: cx, y: cy } = centroNoChao(v.proj, c.x, c.y);
    // 06/12/2026: o desenho cresce com a carga, de 70% a 100% (a área de jogo é sempre a inteira).
    const R = (c.raio + 0.5) * escalaDoCirculo(cheio(c)) * CELULA_PX;
    const ult = c.ultimate;
    const cor = ult ? (ult.elemento ? COR_DA_RUNA[ult.elemento] : COR_ULTIMATE) : COR_DO_TIPO[c.tipo];
    const restam = c.ateTick - v.estado.tick;
    const pisca = restam < AVISO_TICKS ? 0.45 + 0.55 * Math.abs(Math.sin(v.tMs / 110)) : 1;
    const nascendo = Math.min(1, (v.estado.tick - c.desdeTick) / 18);
    const a = pisca * nascendo;
    const borda = v.hostil(c.donoId) ? COR_HOSTIL : cor;
    // O fundo quase transparente e o aro duplo.
    g.circle(cx, cy, R).fill({ color: cor, alpha: 0.06 * a });
    g.circle(cx, cy, R).stroke({ width: 2.4, color: borda, alpha: 0.85 * a });
    g.circle(cx, cy, R * 0.86).stroke({ width: 1.2, color: borda, alpha: 0.6 * a });
    // Os glifos entre os aros, girando devagar.
    for (let i = 0; i < 16; i++) {
      const ang = giro + (i / 16) * Math.PI * 2;
      const px = cx + Math.cos(ang) * R * 0.93;
      const py = cy + Math.sin(ang) * R * 0.93;
      if (i % 4 === 0) g.circle(px, py, 1.8).stroke({ width: 1.2, color: borda, alpha: 0.7 * a });
      else g.moveTo(px - Math.sin(ang) * 2.2, py + Math.cos(ang) * 2.2).lineTo(px + Math.sin(ang) * 2.2, py - Math.cos(ang) * 2.2).stroke({ width: 1.2, color: borda, alpha: 0.6 * a });
    }
    // O quadrado da matéria e o triângulo da mudança, girando em sentidos opostos.
    poligono(g, cx, cy, R * 0.82, 4, -giro * 0.6 - Math.PI / 2).stroke({ width: 1.3, color: cor, alpha: 0.55 * a });
    poligono(g, cx, cy, R * 0.56, 3, giro * 0.8 - Math.PI / 2).stroke({ width: 1.3, color: cor, alpha: 0.55 * a });
    // A carga: o arco de dentro enche (e brilha) com o quanto foi alimentado.
    const k = cheio(c);
    if (k > 0) {
      const ini = -Math.PI / 2;
      arco(brilho, cx, cy, R * 0.3, ini, ini + Math.PI * 2 * k).stroke({ width: 3 + 3 * k, color: cor, alpha: (0.45 + 0.5 * k) * a });
      brilho.circle(cx, cy, R * 0.12 * (0.6 + k)).fill({ color: cor, alpha: 0.35 * k * a });
    }
    // A mistura em fatias na borda de fora.
    let inicio = -Math.PI / 2;
    for (const { parte, pct } of proporcoes(c)) {
      const fim = inicio + Math.PI * 2 * pct;
      const tinta = parte === 'neutro' ? COR_NEUTRA : COR_DA_RUNA[parte];
      arco(brilho, cx, cy, R * 1.06, inicio + 0.04, Math.max(inicio + 0.05, fim - 0.04)).stroke({ width: 4, color: tinta, alpha: 0.85 * a });
      inicio = fim;
    }
    // O Espelho de Mercúrio: a parede prateada, mais grossa enquanto segura tiros.
    if (c.tipo === 'espelho' && c.guardado > 0) {
      const ondula = 1 + 0.03 * Math.sin(v.tMs / 180);
      g.circle(cx, cy, R * 1.12 * ondula).stroke({ width: 2 + Math.min(8, c.guardado * 1.6), color: PRATA, alpha: 0.5 * a });
      brilho.circle(cx, cy, R * 1.12 * ondula).stroke({ width: 1.2, color: 0xffffff, alpha: 0.5 * a });
    }
    // O fio de prata até o par (Transposição) ou o círculo ligado (Caminho de Prata); desenhado uma vez por par.
    const outroId = c.parId ?? ((c.ligadoAteTick ?? 0) > v.estado.tick ? c.ligadoA : undefined);
    const outro = outroId === undefined ? undefined : lista.find((x) => x.id === outroId);
    if (outro && c.id < outro.id) {
      const o = centroNoChao(v.proj, outro.x, outro.y);
      const passos = 14;
      for (let i = 0; i < passos; i += 2) {
        const t0 = i / passos;
        const t1 = (i + 1) / passos;
        const fase = ((v.tMs / 600) % 1) / passos;
        brilho.moveTo(cx + (o.x - cx) * (t0 + fase), cy + (o.y - cy) * (t0 + fase)).lineTo(cx + (o.x - cx) * (t1 + fase), cy + (o.y - cy) * (t1 + fase)).stroke({ width: 2, color: PRATA, alpha: 0.6 * a });
      }
    }
    // 06/12/2026: o círculo da ultimate: a coroa de fora na cor dela, com as pontas que giram ao contrário e o brilho
    // que pulsa mais rápido quanto mais cheio.
    if (ult) {
      const k = cheio(c);
      const pulso = 1 + (0.04 + 0.04 * k) * Math.sin(v.tMs / (160 - 70 * k));
      brilho.circle(cx, cy, R * 1.22 * pulso).stroke({ width: 2 + 2 * k, color: cor, alpha: 0.75 * a });
      poligono(brilho, cx, cy, R * 1.34 * pulso, 8, -giro * 1.4).stroke({ width: 1.4, color: cor, alpha: 0.55 * a });
      brilho.circle(cx, cy, R * (0.18 + 0.12 * k)).fill({ color: cor, alpha: (0.35 + 0.4 * k) * a });
    }
    // O escolhido como alvo: o anel claro que pulsa e as quatro setas para o centro.
    if (escolhido === c.id) {
      const pulso = 1 + 0.06 * Math.sin(v.tMs / 140);
      brilho.circle(cx, cy, R * 1.18 * pulso).stroke({ width: 2.5, color: 0xffffff, alpha: 0.85 });
      for (let i = 0; i < 4; i++) {
        const ang = Math.PI / 4 + (i * Math.PI) / 2;
        const px = cx + Math.cos(ang) * R * 1.3 * pulso;
        const py = cy + Math.sin(ang) * R * 1.3 * pulso;
        brilho.moveTo(px, py).lineTo(px - Math.cos(ang) * 8 + Math.sin(ang) * 4, py - Math.sin(ang) * 8 - Math.cos(ang) * 4).stroke({ width: 2, color: 0xffffff, alpha: 0.85 });
        brilho.moveTo(px, py).lineTo(px - Math.cos(ang) * 8 - Math.sin(ang) * 4, py - Math.sin(ang) * 8 + Math.cos(ang) * 4).stroke({ width: 2, color: 0xffffff, alpha: 0.85 });
      }
    }
  }
}

/** O cinza da pedra no corpo de quem a Petrificação pegou. */
export const COR_DA_PEDRA = 0x8c8c88;

/**
 * Quanto do corpo já é pedra (05/12/2026), de 0 a 1: petrificado (o estado, de qualquer origem), inteiro pela duração;
 * enquanto a Petrificação dá as doses, cresce com elas até `quantidade` (quem lê passa a de cada círculo).
 */
export function pedraDe(estado: EstadoJogo, e: Pick<Entidade, 'id' | 'efeitos'>, quantidade: (c: CirculoAlquimico) => number): number {
  if (e.efeitos.some((f) => f.tipo === 'petrificado' && f.ateTick > estado.tick)) return 1;
  let k = 0;
  for (const c of estado.circulos ?? []) {
    const dose = c.tipo === 'petrificacao' ? c.doses[e.id] : undefined;
    if (dose) k = Math.max(k, Math.min(1, dose / Math.max(1, quantidade(c))) * 0.7);
  }
  return k;
}

/** O círculo do estado sob um ponto do chão (em células), o mais perto do centro; para o clique escolher. */
export function circuloSob(estado: EstadoJogo, x: number, y: number): CirculoAlquimico | undefined {
  let melhor: CirculoAlquimico | undefined;
  let d = Infinity;
  for (const c of estado.circulos ?? []) {
    const dist = Math.hypot(x - c.x, y - c.y);
    if (dist <= c.raio + 0.5 && dist < d) {
      melhor = c;
      d = dist;
    }
  }
  return melhor;
}
