// O chão tomado por um elemento (13/12/2026, D-226): o desenho comum dos terrenos das skills (os campos táticos, o chão
// amaldiçoado do círculo do Alquimista e a brasa da entrega). Antes era uma textura quadrada esticada na área; agora,
// como a chuva ácida, cada chão tem contorno próprio (uma mancha irregular que respira) e a vida do elemento:
// - fogo: o chão queimado em brasa e chamas que tremem e sobem, com fagulhas;
// - gelo: a geada, as rachaduras brancas e as pepitas de gelo que cintilam;
// - trevas: a mancha roxa e a fumaça roxa que sobe e se desfaz;
// - veneno (e o pântano): a poça e as bolhas que crescem e estouram;
// - raio: os arcos que pulam de um ponto a outro;
// - terra: a lama rachada com pedrinhas e a poeira;
// - sagrado (e a cura): o brilho dourado e as fagulhas que sobem;
// - psíquico: as ondas que se abrem do centro; vento: os riscos que giram; névoa: os fiapos rasteiros.
// Tudo é sorteado pela semente da área (o mesmo desenho a cada quadro) e animado pelo relógio da tela.

import type { Graphics } from 'pixi.js';
import { hash01 } from '../combat/entrega/rota';
import type { Elemento } from '../combat/elementos';

export type MateriaDoChao = Elemento | 'pantano' | 'nevoa' | 'cura';

type Ponto = { x: number; y: number };

export interface PincelDoChao {
  /** A mancha (no plano do chão). */
  base: Graphics;
  /** O que se ergue do chão (na tela); pode ser o mesmo que a base. */
  ar: Graphics;
  /** O ponto do chão (em células, o centro da célula inteira) no espaço da base. */
  plano: (x: number, y: number) => Ponto;
  /** O mesmo ponto no espaço do `ar`. */
  tela: (x: number, y: number) => Ponto;
}

export interface AreaDoChao {
  semente: number;
  x: number;
  y: number;
  raio: number;
  /** A área é quadrada (a distância de Chebyshev): a mancha cobre mais os cantos. */
  quadrada?: boolean;
}

export interface OpcoesDoChao {
  /** 0 a 1: o chão some no fim (e nasce no começo). */
  alfa?: number;
  /** Menos detalhes (o modo simples). */
  simples?: boolean;
}

export interface Paleta { fundo: number; meio: number; borda: number; alfaFundo: number }
export const PALETAS_DO_CHAO: Readonly<Record<MateriaDoChao, Paleta>> = {
  fogo: { fundo: 0x24130e, meio: 0x6a2a12, borda: 0xff7a2a, alfaFundo: 0.62 },
  gelo: { fundo: 0x7fa8c4, meio: 0xc8e8f4, borda: 0xf0fbff, alfaFundo: 0.42 },
  raio: { fundo: 0x1a2440, meio: 0x3a4a7a, borda: 0xfff2a0, alfaFundo: 0.38 },
  veneno: { fundo: 0x1f3a22, meio: 0x4f8a3a, borda: 0xb5e060, alfaFundo: 0.6 },
  psiquico: { fundo: 0x3a1a44, meio: 0x8a4aa8, borda: 0xf0a0ff, alfaFundo: 0.32 },
  terra: { fundo: 0x3a2a1a, meio: 0x6a5032, borda: 0xa88a5e, alfaFundo: 0.6 },
  trevas: { fundo: 0x120a1c, meio: 0x3c1f58, borda: 0x9a6ad0, alfaFundo: 0.58 },
  sagrado: { fundo: 0x6b573c, meio: 0xd8aa58, borda: 0xffe7a8, alfaFundo: 0.26 },
  vento: { fundo: 0x6f8a8a, meio: 0xbfe0e0, borda: 0xeaffff, alfaFundo: 0.18 },
  pantano: { fundo: 0x182c25, meio: 0x4a6a38, borda: 0xb5bf60, alfaFundo: 0.66 },
  nevoa: { fundo: 0x273e36, meio: 0x627f57, borda: 0xaab893, alfaFundo: 0.3 },
  cura: { fundo: 0x6b573c, meio: 0xaf884e, borda: 0xffdd8c, alfaFundo: 0.24 },
};

const limitar = (v: number) => Math.max(0, Math.min(1, v));
const suave = (t: number) => t * t * (3 - 2 * t);

/** O raio da mancha no ângulo `a` (em células): irregular, respirando devagar, mais quadrado na área quadrada. */
function raioEm(area: AreaDoChao, a: number, agoraMs: number): number {
  const s = area.semente;
  const r = area.raio + 0.5;
  const quadro = area.quadrada ? 1 / Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, 1 / 4) : 1;
  const f1 = hash01(s, 1) * 6.28;
  const f2 = hash01(s, 2) * 6.28;
  const respira = Math.sin(agoraMs / 900 + a * 2 + f1) * 0.025;
  return r * quadro * (0.9 + 0.06 * Math.sin(3 * a + f1) + 0.04 * Math.cos(5 * a - f2) + 0.03 * Math.sin(9 * a + f2) + respira);
}

function contorno(p: PincelDoChao, area: AreaDoChao, escala: number, agoraMs: number): number[] {
  const pts: number[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const r = raioEm(area, a, agoraMs) * escala;
    const q = p.plano(area.x + Math.cos(a) * r, area.y + Math.sin(a) * r);
    pts.push(q.x, q.y);
  }
  return pts;
}

/** Um ponto sorteado dentro da mancha (na tela), `i` escolhe qual; `folga` encolhe para longe da borda. */
function pontoDentro(p: PincelDoChao, area: AreaDoChao, i: number, folga = 0.82): Ponto {
  const a = hash01(area.semente, 100 + i) * Math.PI * 2;
  const d = Math.sqrt(hash01(area.semente, 300 + i)) * raioEm(area, a, 0) * folga;
  return p.tela(area.x + Math.cos(a) * d, area.y + Math.sin(a) * d);
}

/** A mancha: três camadas do contorno, do fundo para o meio, e a borda acesa de quem tem borda. */
function mancha(p: PincelDoChao, area: AreaDoChao, m: MateriaDoChao, agoraMs: number, alfa: number): void {
  const c = PALETAS_DO_CHAO[m];
  p.base.poly(contorno(p, area, 1, agoraMs)).fill({ color: c.fundo, alpha: c.alfaFundo * alfa });
  p.base.poly(contorno(p, area, 0.78, agoraMs + 400)).fill({ color: c.meio, alpha: c.alfaFundo * 0.55 * alfa });
  p.base.poly(contorno(p, area, 0.45, agoraMs + 900)).fill({ color: c.meio, alpha: c.alfaFundo * 0.4 * alfa });
  const brilha = m === 'fogo' || m === 'raio' || m === 'sagrado' || m === 'cura' || m === 'psiquico' || m === 'trevas';
  if (brilha) p.base.poly(contorno(p, area, 0.98, agoraMs)).stroke({ width: 1.5, color: c.borda, alpha: (0.25 + 0.15 * Math.sin(agoraMs / 300)) * alfa });
}

/** Quantos detalhes cabem na área. */
const quantos = (area: AreaDoChao, por: number, simples: boolean, teto: number) => Math.min(teto, Math.max(3, Math.round((simples ? 0.5 : 1) * por * (area.raio + 0.5) ** 2)));

function chamas(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean): void {
  const g = p.ar;
  const n = quantos(area, 4, simples, 18);
  for (let i = 0; i < n; i++) {
    const b = pontoDentro(p, area, i);
    const fase = t / 1000 + hash01(area.semente, 500 + i) * 10;
    const tremor = 0.6 + 0.4 * Math.abs(Math.sin(fase * 5.3)) * (0.7 + 0.3 * Math.sin(fase * 11.7));
    const alto = (7 + 9 * hash01(area.semente, 600 + i)) * tremor;
    const larg = 2.6 + 2.2 * hash01(area.semente, 700 + i);
    const ginga = Math.sin(fase * 7) * 1.6;
    // A brasa na base e a chama em gota, com o miolo claro.
    g.ellipse(b.x, b.y, larg * 1.2, larg * 0.5).fill({ color: 0xff5a14, alpha: 0.45 * alfa });
    g.moveTo(b.x - larg, b.y).quadraticCurveTo(b.x - larg * 0.8, b.y - alto * 0.55, b.x + ginga, b.y - alto)
      .quadraticCurveTo(b.x + larg * 0.8, b.y - alto * 0.55, b.x + larg, b.y).fill({ color: 0xff6a1a, alpha: 0.75 * alfa });
    g.moveTo(b.x - larg * 0.45, b.y).quadraticCurveTo(b.x - larg * 0.3, b.y - alto * 0.35, b.x + ginga * 0.6, b.y - alto * 0.62)
      .quadraticCurveTo(b.x + larg * 0.3, b.y - alto * 0.35, b.x + larg * 0.45, b.y).fill({ color: 0xffd36a, alpha: 0.85 * alfa });
    // A fagulha que sobe.
    const f = (t / 900 + hash01(area.semente, 800 + i)) % 1;
    g.circle(b.x + Math.sin(f * 9 + i) * 3, b.y - alto - f * 14, 1.1).fill({ color: 0xffc77c, alpha: (1 - f) * 0.9 * alfa });
  }
}

function pepitasDeGelo(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean): void {
  const g = p.ar;
  // As rachaduras da geada, saindo do centro.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + hash01(area.semente, 40 + i);
    const r = raioEm(area, a, 0);
    const p0 = p.plano(area.x + Math.cos(a) * r * 0.15, area.y + Math.sin(a) * r * 0.15);
    const p1 = p.plano(area.x + Math.cos(a + 0.3) * r * 0.5, area.y + Math.sin(a + 0.3) * r * 0.5);
    const p2 = p.plano(area.x + Math.cos(a - 0.1) * r * 0.85, area.y + Math.sin(a - 0.1) * r * 0.85);
    p.base.moveTo(p0.x, p0.y).lineTo(p1.x, p1.y).lineTo(p2.x, p2.y).stroke({ width: 1, color: 0xffffff, alpha: 0.4 * alfa });
  }
  const n = quantos(area, 6, simples, 26);
  for (let i = 0; i < n; i++) {
    const b = pontoDentro(p, area, i, 0.9);
    const s = 1.8 + 2.6 * hash01(area.semente, 600 + i);
    const h = s * (1.2 + hash01(area.semente, 650 + i));
    // A pepita: um cristal baixo, a face clara e a da sombra.
    g.poly([b.x - s, b.y, b.x - s * 0.4, b.y - h, b.x + s * 0.5, b.y - h * 0.8, b.x + s, b.y, b.x, b.y + s * 0.4]).fill({ color: 0xd8f2ff, alpha: 0.9 * alfa });
    g.poly([b.x - s, b.y, b.x - s * 0.4, b.y - h, b.x, b.y + s * 0.4]).fill({ color: 0x7fb4d8, alpha: 0.7 * alfa });
    const brilho = Math.sin(t / 260 + i * 2.1);
    if (brilho > 0.9) {
      const r = 1 + 3 * (brilho - 0.9) / 0.1;
      const c = { x: b.x - s * 0.3, y: b.y - h };
      g.moveTo(c.x - r, c.y).lineTo(c.x + r, c.y).moveTo(c.x, c.y - r).lineTo(c.x, c.y + r).stroke({ width: 1, color: 0xffffff, alpha: 0.95 * alfa });
    }
  }
}

function fumacaRoxa(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean, cor = 0x7a4aa8, claro = 0xb48ae0): void {
  const g = p.ar;
  const n = quantos(area, 3, simples, 14);
  for (let i = 0; i < n; i++) {
    const b = pontoDentro(p, area, i);
    for (let k = 0; k < 3; k++) {
      const f = (t / 2200 + hash01(area.semente, 500 + i) + k / 3) % 1;
      const r = 3 + 7 * f;
      const x = b.x + Math.sin(f * 4 + i) * 4 * f;
      const y = b.y - 4 - f * 22;
      const a = Math.sin(f * Math.PI) * 0.42 * alfa;
      g.circle(x, y, r).fill({ color: k === 1 ? claro : cor, alpha: a });
    }
  }
}

function bolhas(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean, corPoca: number, borda: number): void {
  const g = p.ar;
  const n = quantos(area, 3.5, simples, 16);
  for (let i = 0; i < n; i++) {
    const b = pontoDentro(p, area, i, 0.78);
    const fase = (t / 1100 + hash01(area.semente, 700 + i)) % 1;
    if (fase < 0.85) {
      const r = 1.5 + 4.5 * (fase / 0.85);
      const y = b.y - r * 0.6;
      g.ellipse(b.x, y, r, r * 0.78).fill({ color: corPoca, alpha: 0.86 * alfa });
      g.moveTo(b.x + r * 0.55 * Math.cos(3.4), y + r * 0.55 * Math.sin(3.4)).arc(b.x, y, r * 0.55, 3.4, 4.95).stroke({ width: 1, color: borda, alpha: 0.8 * alfa });
    } else {
      const k = (fase - 0.85) / 0.15;
      g.ellipse(b.x, b.y, 5 + 5 * k, 2 + 2 * k).stroke({ width: 1, color: borda, alpha: 0.6 * (1 - k) * alfa });
    }
  }
}

function arcos(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean): void {
  const g = p.ar;
  const salto = Math.floor(t / 110);
  const n = simples ? 2 : Math.min(6, 2 + Math.round(area.raio * 1.5));
  for (let i = 0; i < n; i++) {
    const s = area.semente + salto * 31 + i * 7;
    if (hash01(s, 1) < 0.35) continue;
    const a = pontoDentro(p, { ...area, semente: s }, 0);
    const b = pontoDentro(p, { ...area, semente: s }, 1);
    const pts = [a.x, a.y];
    for (let k = 1; k < 5; k++) {
      const u = k / 5;
      pts.push(a.x + (b.x - a.x) * u + (hash01(s, 10 + k) - 0.5) * 10, a.y + (b.y - a.y) * u + (hash01(s, 20 + k) - 0.5) * 6);
    }
    pts.push(b.x, b.y);
    g.poly(pts, false).stroke({ width: 2.4, color: 0x9fd0ff, alpha: 0.45 * alfa });
    g.poly(pts, false).stroke({ width: 1, color: 0xfff6c0, alpha: 0.95 * alfa });
  }
}

function lama(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean): void {
  const g = p.ar;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + hash01(area.semente, 40 + i);
    const r = raioEm(area, a, 0);
    const p0 = p.plano(area.x + Math.cos(a) * r * 0.1, area.y + Math.sin(a) * r * 0.1);
    const p1 = p.plano(area.x + Math.cos(a + 0.4) * r * 0.55, area.y + Math.sin(a + 0.4) * r * 0.55);
    const p2 = p.plano(area.x + Math.cos(a) * r * 0.88, area.y + Math.sin(a) * r * 0.88);
    p.base.moveTo(p0.x, p0.y).lineTo(p1.x, p1.y).lineTo(p2.x, p2.y).stroke({ width: 1.6, color: 0x1e140a, alpha: 0.6 * alfa });
  }
  const n = quantos(area, 4, simples, 18);
  for (let i = 0; i < n; i++) {
    const b = pontoDentro(p, area, i);
    const s = 1.5 + 2 * hash01(area.semente, 600 + i);
    g.ellipse(b.x, b.y, s * 1.3, s).fill({ color: 0x8a7458, alpha: 0.9 * alfa });
    g.ellipse(b.x - s * 0.3, b.y - s * 0.3, s * 0.5, s * 0.35).fill({ color: 0xb8a080, alpha: 0.8 * alfa });
  }
  // A poeira que levanta de vez em quando.
  const f = (t / 1600) % 1;
  const b = pontoDentro(p, { ...area, semente: area.semente + Math.floor(t / 1600) }, 0);
  g.ellipse(b.x, b.y - 2 - f * 6, 4 + f * 8, 2 + f * 3).fill({ color: 0xa88a5e, alpha: 0.35 * (1 - f) * alfa });
}

function fagulhasDouradas(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean): void {
  const g = p.ar;
  const n = quantos(area, 4, simples, 18);
  for (let i = 0; i < n; i++) {
    const b = pontoDentro(p, area, i);
    const f = (t / 1500 + hash01(area.semente, 500 + i)) % 1;
    const sino = Math.sin(f * Math.PI);
    g.moveTo(b.x, b.y - 2 - 14 * f).lineTo(b.x, b.y - 6 - 14 * f).stroke({ width: 1.6, color: 0xffe7a8, alpha: sino * 0.85 * alfa });
    g.circle(b.x, b.y, 1.4).fill({ color: 0xfff4c8, alpha: (0.3 + 0.3 * sino) * alfa });
  }
}

function ondas(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, agoraMs: number): void {
  for (let k = 0; k < 3; k++) {
    const f = (t / 1800 + k / 3) % 1;
    p.base.poly(contorno(p, area, 0.15 + 0.85 * f, agoraMs)).stroke({ width: 1.5, color: 0xf0a0ff, alpha: (1 - f) * 0.6 * alfa });
  }
}

function giros(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean): void {
  const n = simples ? 3 : 6;
  for (let i = 0; i < n; i++) {
    const r = (area.raio + 0.5) * (0.3 + 0.6 * hash01(area.semente, 50 + i));
    const a0 = t / (700 + 200 * i) + hash01(area.semente, 60 + i) * 6.28;
    const pts: number[] = [];
    for (let k = 0; k <= 8; k++) {
      const a = a0 + k * 0.12;
      const q = p.plano(area.x + Math.cos(a) * r, area.y + Math.sin(a) * r);
      pts.push(q.x, q.y);
    }
    p.base.poly(pts, false).stroke({ width: 1.4, color: 0xeaffff, alpha: 0.5 * alfa });
  }
}

function fiapos(p: PincelDoChao, area: AreaDoChao, t: number, alfa: number, simples: boolean, cor: number): void {
  const g = p.ar;
  const n = quantos(area, 3, simples, 12);
  for (let i = 0; i < n; i++) {
    const b = pontoDentro(p, area, i);
    const fase = (t / (1250 + i * 74) + hash01(area.semente, i + 40)) % 1;
    const sino = Math.sin(fase * Math.PI);
    const deriva = 4 * fase;
    g.moveTo(b.x - 8 + deriva, b.y).bezierCurveTo(b.x - 2, b.y - 3 - sino * 3, b.x + 3, b.y + 1 - deriva, b.x + 8 + deriva, b.y - 3 - deriva)
      .stroke({ color: cor, width: 3.5, alpha: 0.32 * sino * alfa });
  }
}

/** Desenha o chão do elemento na área. `agoraMs` 0 (o modo reduzido) deixa o desenho parado. */
export function desenharChaoElemental(p: PincelDoChao, area: AreaDoChao, m: MateriaDoChao, agoraMs: number, o: OpcoesDoChao = {}): void {
  const alfa = suave(limitar(o.alfa ?? 1));
  if (alfa <= 0) return;
  const simples = !!o.simples;
  mancha(p, area, m, agoraMs, alfa);
  switch (m) {
    case 'fogo': chamas(p, area, agoraMs, alfa, simples); return;
    case 'gelo': pepitasDeGelo(p, area, agoraMs, alfa, simples); return;
    case 'trevas': fumacaRoxa(p, area, agoraMs, alfa, simples); return;
    case 'veneno': bolhas(p, area, agoraMs, alfa, simples, 0x4a7a32, 0xc8f070); return;
    case 'pantano': bolhas(p, area, agoraMs, alfa, simples, 0x415535, 0xd0d895); return;
    case 'raio': arcos(p, area, agoraMs, alfa, simples); return;
    case 'terra': lama(p, area, agoraMs, alfa, simples); return;
    case 'sagrado': case 'cura': fagulhasDouradas(p, area, agoraMs, alfa, simples); return;
    case 'psiquico': ondas(p, area, agoraMs, alfa, agoraMs); return;
    case 'vento': giros(p, area, agoraMs, alfa, simples); return;
    case 'nevoa': fiapos(p, area, agoraMs, alfa, simples, 0xafc69a); return;
  }
}
