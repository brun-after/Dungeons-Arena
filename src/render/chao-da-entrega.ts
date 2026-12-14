// Marco 49 (21/11/2026, D-194): o chão que a entrega deixa (a marca e a erupção), desenhado como a matéria do
// elemento, não como o acerto da skill repetido. O gelo congela o chão e levanta cristais que crescem do centro para
// fora; a terra levanta lascas de pedra; o fogo racha o chão em brasa e solta chamas baixas; o veneno borbulha. Os
// outros elementos tingem o chão com um anel. A erupção acende as runas e, a cada pulso, sobe um jorro curto.
// Tudo é sorteado pela semente do solo (o mesmo desenho a cada quadro) e lido do estado.

import type { Graphics } from 'pixi.js';
import { hash01 } from '../combat/entrega/rota';
import type { Elemento } from '../combat/elementos';
import type { Solo } from '../combat/solos';
import { CELULA_PX } from './camera-calculo';
import type { SistemaParticulas } from './particulas';
import { centroNoChao, type Projecao } from './projecao';
import { desenharChaoElemental, type PincelDoChao } from './chao-elemental';

type Ponto = { x: number; y: number };

/** Quanto tempo o cristal leva para crescer, e quanto o crescimento atrasa por célula de distância do centro. */
const CRESCER_MS = 380;
const ATRASO_POR_CELULA_MS = 140;
/** Quanto dura o jorro da erupção depois de cada pulso. */
const JORRO_MS = 420;

const clarear = (c: number, k: number): number => {
  const f = (v: number) => Math.round(v + (255 - v) * k);
  return (f((c >> 16) & 0xff) << 16) | (f((c >> 8) & 0xff) << 8) | f(c & 0xff);
};
const escurecer = (c: number, k: number): number => {
  const f = (v: number) => Math.round(v * (1 - k));
  return (f((c >> 16) & 0xff) << 16) | (f((c >> 8) & 0xff) << 8) | f(c & 0xff);
};
const limitar = (v: number) => Math.max(0, Math.min(1, v));
const suave = (t: number) => 1 - (1 - t) * (1 - t);

interface Pecas {
  chao: Graphics;
  ar: Graphics;
  particulas: SistemaParticulas;
  projecao?: () => Projecao;
  /** 14/12/2026 (D-226): a cena 3D desenha o chão (render/cena3d/chao-elemental3d.ts); aqui fica só o jorro da erupção. */
  no3d?: () => boolean;
}

export class ChaoDaEntrega {
  private readonly nasceu = new Map<number, number>();
  private readonly pulso = new Map<number, { n: number; em: number }>();
  private readonly brasasNesteQuadro = new Set<string>();

  constructor(private readonly o: Pecas) {}

  /** Esquece os solos que já acabaram. */
  limpar(vivos: ReadonlySet<number>): void {
    this.brasasNesteQuadro.clear();
    for (const id of this.nasceu.keys()) if (!vivos.has(id)) this.nasceu.delete(id);
    for (const id of this.pulso.keys()) if (!vivos.has(id)) this.pulso.delete(id);
  }

  destruir(): void {
    this.brasasNesteQuadro.clear();
  }

  desenhar(s: Solo, elemento: Elemento | 'fisico' | null, cor: number, agoraMs: number, reduzido = false): void {
    const nasceu = this.nasceu.get(s.id) ?? agoraMs;
    this.nasceu.set(s.id, nasceu);
    const idade = reduzido ? Infinity : agoraMs - nasceu;
    const tempoVisual = reduzido ? 0 : agoraMs;
    const raio = 0.45 + s.raio;
    const so3d = !!this.o.no3d?.();
    if (s.entrega === 'erupcao') {
      if (so3d) this.jorro(s, raio, elemento, cor, agoraMs, reduzido);
      else this.erupcao(s, raio, elemento, cor, agoraMs, reduzido);
      return;
    }
    if (so3d) return;
    switch (elemento) {
      case 'gelo':
        this.geada(s, raio, cor);
        this.cristais(s, raio, cor, idade, tempoVisual, false);
        return;
      case 'terra':
        this.manchar(s, raio, escurecer(cor, 0.4), 0.2);
        this.cristais(s, raio, cor, idade, tempoVisual, true);
        return;
      case 'fogo':
        this.brasa(s, tempoVisual);
        return;
      case 'veneno':
        this.borbulhar(s, raio, cor, tempoVisual);
        return;
      default:
        this.manchar(s, raio, cor, 0.12);
        this.anel(s, raio, cor, tempoVisual);
    }
  }

  /** Um ponto do solo no plano (a camada do chão tem a projeção) a `d` células do centro, no ângulo `a`. */
  private noPlano(s: Solo, a: number, d: number): Ponto {
    return centroNoChao(this.o.projecao?.(), s.x + Math.cos(a)*d, s.y + Math.sin(a)*d);
  }

  /** O mesmo ponto já projetado na tela (onde o que se ergue do chão nasce). */
  private naTela(s: Solo, a: number, d: number): Ponto {
    return this.o.particulas.noChao(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d);
  }

  private manchar(s: Solo, raio: number, cor: number, alfa: number): void {
    const c = centroNoChao(this.o.projecao?.(), s.x, s.y);
    const fase = hash01(s.id, 167) * Math.PI * 2;
    for (const escala of [1, 0.91, 0.75]) {
      const contorno: number[] = [];
      for (let i = 0; i < 36; i++) {
        const a = i * Math.PI / 18;
        const r = raio * CELULA_PX * escala * (0.95 + 0.033 * Math.sin(3*a + fase) + 0.025 * Math.cos(7*a - fase));
        contorno.push(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
      }
      this.o.chao.poly(contorno).fill({ color: cor, alpha: alfa * 0.65 });
    }
  }

  /** Rachaduras que saem do centro, quebradas em dois joelhos sorteados. */
  private rachaduras(s: Solo, raio: number, cor: number, alfa: number, largura: number, n: number): void {
    const g = this.o.chao;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash01(s.id, 40 + i) * 0.6;
      const p0 = this.noPlano(s, a, raio * 0.15);
      const p1 = this.noPlano(s, a + (hash01(s.id, 60 + i) - 0.5) * 0.5, raio * 0.5);
      const p2 = this.noPlano(s, a + (hash01(s.id, 80 + i) - 0.5) * 0.6, raio * (0.75 + 0.2 * hash01(s.id, 100 + i)));
      g.moveTo(p0.x, p0.y).lineTo(p1.x, p1.y).lineTo(p2.x, p2.y).stroke({ width: largura, color: cor, alpha: alfa });
    }
  }

  /** O chão congelado: a camada branca de geada e as rachaduras do gelo. */
  private geada(s: Solo, raio: number, cor: number): void {
    this.manchar(s, raio, clarear(cor, 0.7), 0.1);
    this.rachaduras(s, raio, 0xffffff, 0.22, 1, 8);
  }

  /**
   * Os cristais que brotam do chão, em tufos de 1 a 3, crescendo do centro para fora e inclinados para longe dele.
   * `pedra` faz lascas mais largas, baixas e foscas (a terra).
   */
  private cristais(s: Solo, raio: number, cor: number, idade: number, agoraMs: number, pedra: boolean): void {
    const tufos = 6 + s.raio * 4;
    const pecas: { base: Ponto; alt: number; larg: number; inc: number; i: number }[] = [];
    for (let i = 0; i < tufos; i++) {
      const a = hash01(s.id, i) * Math.PI * 2;
      const d = Math.sqrt(hash01(s.id, 200 + i)) * raio * 0.85;
      const cresce = suave(limitar((idade - d * ATRASO_POR_CELULA_MS) / CRESCER_MS));
      if (cresce <= 0) continue;
      const n = 1 + Math.floor(hash01(s.id, 300 + i) * 3);
      for (let j = 0; j < n; j++) {
        const da = (j - (n - 1) / 2) * 0.12;
        const base = this.naTela(s, a + da, d + (hash01(s.id, 400 + i * 3 + j) - 0.5) * 0.15);
        const alt = CELULA_PX * (pedra ? 0.14 + 0.16 * hash01(s.id, 500 + i * 3 + j) : 0.2 + 0.32 * hash01(s.id, 500 + i * 3 + j)) * cresce * (j === Math.floor(n / 2) ? 1 : 0.7);
        const larg = CELULA_PX * (pedra ? 0.09 : 0.05) * (0.8 + 0.4 * hash01(s.id, 600 + i));
        // Inclina para longe do centro do solo na tela, mais nos tufos de fora.
        const fora = Math.cos(a) - Math.sin(a);
        const inc = (j - (n - 1) / 2) * 0.35 + fora * 0.25 * (d / raio);
        pecas.push({ base, alt, larg, inc, i: i * 3 + j });
      }
    }
    pecas.sort((p, q) => p.base.y - q.base.y);
    const g = this.o.ar;
    const corpo = pedra ? escurecer(cor, 0.15) : clarear(cor, 0.35);
    const sombra = pedra ? escurecer(cor, 0.5) : cor;
    for (const p of pecas) {
      const ux = Math.sin(p.inc);
      const uy = -Math.cos(p.inc);
      const px = Math.cos(p.inc);
      const py = Math.sin(p.inc);
      const b = p.base;
      const esq = { x: b.x - px * p.larg, y: b.y - py * p.larg };
      const dir = { x: b.x + px * p.larg, y: b.y + py * p.larg };
      const ombro = pedra ? 0.55 : 0.72;
      const oe = { x: b.x + ux * p.alt * ombro - px * p.larg * 0.9, y: b.y + uy * p.alt * ombro - py * p.larg * 0.9 };
      const od = { x: b.x + ux * p.alt * ombro + px * p.larg * 0.9, y: b.y + uy * p.alt * ombro + py * p.larg * 0.9 };
      const ponta = { x: b.x + ux * p.alt, y: b.y + uy * p.alt };
      g.poly([esq.x, esq.y, oe.x, oe.y, ponta.x, ponta.y, od.x, od.y, dir.x, dir.y]).fill({ color: corpo, alpha: pedra ? 0.95 : 0.78 });
      // A face da sombra (metade esquerda) e o fio de luz da aresta.
      g.poly([esq.x, esq.y, oe.x, oe.y, ponta.x, ponta.y, b.x, b.y]).fill({ color: sombra, alpha: pedra ? 0.6 : 0.45 });
      if (!pedra) {
        g.moveTo(b.x, b.y).lineTo(ponta.x, ponta.y).stroke({ width: 1, color: 0xffffff, alpha: 0.55 });
        // O brilho que corre de cristal em cristal.
        const brilho = Math.sin(agoraMs / 320 + p.i * 1.7);
        if (brilho > 0.92) {
          const r = 3 * (brilho - 0.92) / 0.08 + 1;
          g.moveTo(ponta.x - r, ponta.y).lineTo(ponta.x + r, ponta.y).moveTo(ponta.x, ponta.y - r).lineTo(ponta.x, ponta.y + r).stroke({ width: 1, color: 0xffffff, alpha: 0.9 });
        }
      }
    }
  }

  /**
   * Vários grãos podem queimar o mesmo chão. A fuligem e as chamas ocupam esse lugar uma só vez. 13/12/2026 (D-226): a
   * mancha queimada com chamas que tremem (render/chao-elemental.ts), no lugar da textura quadrada.
   */
  private brasa(s: Solo, agoraMs: number): void {
    const chave = `${s.x},${s.y},${s.raio}`;
    if (this.brasasNesteQuadro.has(chave)) return;
    this.brasasNesteQuadro.add(chave);
    const pincel: PincelDoChao = { base: this.o.chao, ar: this.o.ar, plano: (x, y) => centroNoChao(this.o.projecao?.(), x, y), tela: (x, y) => this.o.particulas.noChao(x, y) };
    desenharChaoElemental(pincel, { semente: Math.round(s.x * 127 + s.y * 719), x: s.x, y: s.y, raio: s.raio }, 'fogo', agoraMs);
  }

  /** O chão envenenado: a poça e as bolhas que sobem, crescem e estouram. */
  private borbulhar(s: Solo, raio: number, cor: number, agoraMs: number): void {
    this.manchar(s, raio, 0x354c31, 0.39);
    const g = this.o.ar;
    const n = 6 + s.raio * 3;
    for (let i = 0; i < n; i++) {
      const fase = (agoraMs / 1100 + hash01(s.id, 700 + i)) % 1;
      const b = this.naTela(s, hash01(s.id, i) * Math.PI * 2, Math.sqrt(hash01(s.id, 200 + i)) * raio * 0.8);
      if (fase < 0.85) {
        const r = 1.5 + 4.5 * (fase / 0.85);
        const y = b.y - r * 0.6;
        g.ellipse(b.x, y, r, r * 0.78).fill({ color: 0x566a39, alpha: 0.86 });
        const borda = r*0.55;
        g.moveTo(b.x + borda*Math.cos(3.4), y + borda*Math.sin(3.4)).arc(b.x, y, borda, 3.4, 4.95)
          .stroke({ width: 1, color: clarear(cor, 0.5), alpha: 0.8 });
      } else {
        const k = (fase - 0.85) / 0.15;
        g.ellipse(b.x, b.y, 5 + 5 * k, 2 + 2 * k).stroke({ width: 1, color: clarear(cor, 0.6), alpha: 0.6 * (1 - k) });
      }
    }
  }

  /** O anel do elemento na borda do chão tomado (os elementos sem matéria própria). */
  private anel(s: Solo, raio: number, cor: number, agoraMs: number): void {
    const c = centroNoChao(this.o.projecao?.(), s.x, s.y);
    const respira = 0.75 + 0.25 * Math.sin(agoraMs / 260);
    this.o.chao.circle(c.x, c.y, raio * CELULA_PX).stroke({ width: 2, color: clarear(cor, 0.3), alpha: 0.35 * respira });
  }

  /** O chão concentra o pulso; a matéria se ergue apenas quando o combate confirma outra descarga. */
  private erupcao(s: Solo, raio: number, elemento: Elemento | 'fisico' | null, cor: number, agoraMs: number, reduzido: boolean): void {
    const c = centroNoChao(this.o.projecao?.(), s.x, s.y);
    const r = raio * CELULA_PX;
    const g = this.o.chao;
    this.manchar(s, raio, escurecer(cor, 0.37), 0.28);
    if (elemento === 'terra' || elemento === 'fogo') this.rachaduras(s, raio, cor, 0.68, 1.7, 7);
    else for (let i = 0; i < 3; i++) {
      const a = (i / 3 + hash01(s.id, 11) + (reduzido ? 0 : agoraMs / 21000)) * Math.PI * 2;
      const margem = r*0.82;
      g.moveTo(c.x + Math.cos(a)*margem,c.y + Math.sin(a)*margem).arc(c.x, c.y, margem, a, a + 1.4)
        .stroke({ width: 1.4, color: clarear(cor, 0.36), alpha: 0.53 });
    }
    this.jorro(s, raio, elemento, cor, agoraMs, reduzido, true);
  }

  /** A cada pulso da erupção, a onda no chão (`comOnda`, só na cena 2D) e o jorro curto que sobe. */
  private jorro(s: Solo, raio: number, elemento: Elemento | 'fisico' | null, cor: number, agoraMs: number, reduzido: boolean, comOnda = false): void {
    const c = centroNoChao(this.o.projecao?.(), s.x, s.y);
    const r = raio * CELULA_PX;
    const g = this.o.chao;
    const p = this.pulso.get(s.id);
    if (!p || p.n !== s.pulsados) this.pulso.set(s.id, { n: s.pulsados, em: p ? agoraMs : -JORRO_MS });
    const desde = agoraMs - (this.pulso.get(s.id)?.em ?? -JORRO_MS);
    if (desde < 0 || desde > JORRO_MS) return;
    const k = reduzido ? 0.5 : desde / JORRO_MS;
    const onda = r * (0.2 + 0.8 * suave(k));
    if (comOnda) g.circle(c.x, c.y, onda).stroke({ width: 2.5 - 1.7*k, color: clarear(cor, 0.5), alpha: 0.67 * (1 - k) });
    if (elemento === 'psiquico') {
      // Onda mental: um segundo front de pressão segue o primeiro, rente ao chão.
      if (comOnda) g.circle(c.x, c.y, onda * 0.76).stroke({ width: 1.2, color: cor, alpha: 0.55 * (1 - k) });
      return;
    }
    for (let i = 0; i < 7; i++) {
      const a = hash01(s.id, i + 300) * Math.PI * 2;
      const b = this.naTela(s, a, raio * (0.1 + hash01(s.id, i + 330) * 0.33));
      const alto = CELULA_PX * (0.45 + hash01(s.id, i + 360) * 0.55) * Math.sin(k * Math.PI);
      if (elemento === 'trevas') {
        // O Pilar profano enrola mantos de fumaça em torno do chão corrompido.
        const dx = Math.sin(a + k * 3) * 8;
        this.o.ar.moveTo(b.x-4, b.y).quadraticCurveTo(b.x+dx+7,b.y-alto*0.48,b.x+dx,b.y-alto)
          .quadraticCurveTo(b.x+dx+1,b.y-alto*0.41,b.x+4,b.y).fill({ color: escurecer(cor,0.35), alpha: 0.62*(1-k) });
      } else {
        const ponta = b.x + Math.cos(a) * k * 7;
        this.o.ar.poly([ponta-2,b.y-alto+2,ponta+1,b.y-alto-4,ponta+3,b.y-alto]).fill({ color: clarear(cor,0.28), alpha: 0.83*(1-k) });
      }
    }
  }
}
