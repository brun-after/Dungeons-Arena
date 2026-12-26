// O pincel dos tiros do Arqueiro (26/12/2026, D-251). O mesmo desenho, em células e altura, serve às duas cenas: na 3D ele
// vira malha no mundo (cena3d/arqueiro3d.ts, com a MalhaExtraordinaria, que já tem estes traços); na 2D, este adaptador o
// projeta no Pixi.

import type { Graphics } from 'pixi.js';
import { CELULA_PX } from '../camera-calculo';
import { COS_ELEVACAO } from '../cena3d/escala';
import type { V } from '../cena3d/ponto3d';
import { centroDaCelula, type Projecao } from '../projecao';
import type { P } from '../vfx/cena';

export interface PincelDoArqueiro {
  /** O ponto a `h` do chão daquela célula. */
  no: (p: P, h?: number) => V;
  fio: (a: V, b: V, largura: number, cor: number, alpha?: number, ponta?: number) => void;
  face: (a: V, b: V, c: V, cor: number, alpha?: number, alphaB?: number, alphaC?: number) => void;
  quad: (a: V, b: V, c: V, d: V, cor: number, alpha?: number) => void;
  halo: (v: V, r: number, cor: number, alpha: number) => void;
  brilho: (v: V, r: number, cor: number, alpha: number) => void;
  lasca: (a: V, b: V, ponta: V, meio: V, escuro: number, claro: number, alpha: number) => void;
}

export class PincelNoPixi implements PincelDoArqueiro {
  constructor(private readonly g: Graphics, private readonly projecao: () => Projecao) {}

  no(p: P, h = 0.065): V { return { x: p.x, y: p.y, h }; }

  private tela(v: V): [number, number] {
    const c = centroDaCelula(v.x, v.y);
    const p = this.projecao().projetar(c.x, c.y);
    return [p.x, p.y - v.h * CELULA_PX * COS_ELEVACAO];
  }

  fio(a: V, b: V, largura: number, cor: number, alpha = 1, ponta = largura): void {
    if (alpha <= 0) return;
    const width = Math.max(0.8, ((largura + ponta) / 2) * CELULA_PX);
    this.g.moveTo(...this.tela(a)).lineTo(...this.tela(b)).stroke({ color: cor, width, alpha: Math.min(1, alpha) });
  }

  face(a: V, b: V, c: V, cor: number, alpha = 1, alphaB = alpha, alphaC = alpha): void {
    const media = (alpha + alphaB + alphaC) / 3;
    if (media > 0) this.g.poly([...this.tela(a), ...this.tela(b), ...this.tela(c)]).fill({ color: cor, alpha: Math.min(1, media) });
  }

  quad(a: V, b: V, c: V, d: V, cor: number, alpha = 1): void {
    if (alpha > 0) this.g.poly([...this.tela(a), ...this.tela(b), ...this.tela(c), ...this.tela(d)]).fill({ color: cor, alpha: Math.min(1, alpha) });
  }

  halo(v: V, r: number, cor: number, alpha: number): void {
    const [x, y] = this.tela(v);
    for (const k of [1, 0.62, 0.3]) this.g.circle(x, y, r * k * CELULA_PX).fill({ color: cor, alpha: Math.min(1, alpha) * 0.26 });
  }

  brilho(v: V, r: number, cor: number, alpha: number): void {
    this.halo(v, r * 1.8, cor, alpha * 0.65);
    const [x, y] = this.tela(v);
    const s = r * CELULA_PX;
    this.g.poly([x, y - s * 1.4, x + s * 0.2, y, x, y + s * 1.4, x - s * 0.2, y]).poly([x - s, y, x, y - s * 0.15, x + s, y, x, y + s * 0.15])
      .fill({ color: 0xfff7df, alpha: Math.min(1, alpha) });
  }

  lasca(a: V, b: V, ponta: V, meio: V, escuro: number, claro: number, alpha: number): void {
    this.face(a, b, ponta, escuro, alpha);
    this.face(a, ponta, meio, claro, alpha);
  }
}
