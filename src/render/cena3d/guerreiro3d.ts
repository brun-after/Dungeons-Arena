// O Guerreiro na cena 3D (26/12/2026, D-254): as posturas no corpo, o rastro no ar, os golpes das skills de classe nas três
// posturas, o Impulso, as colisões, o Decreto e a ira. No lugar das linhas e elipses que o Pixi riscava por cima do mundo.

import type * as THREE from 'three';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import { temFuria } from '../../combat/furia';
import type { AlturaDoChao3d } from './chao-elemental3d';
import type { Destrocos3d } from './destrocos3d';
import { Golpes3d } from './guerreiro/golpes3d';
import { Oficina } from './guerreiro/oficina';
import { Posturas3d, type CorpoNoMundo } from './guerreiro/posturas3d';

/** O que passa da vista e ainda se desenha (células). */
const MARGEM = 4;

export class Guerreiro3d {
  private readonly oficina: Oficina;
  private readonly posturas: Posturas3d;
  private readonly golpes: Golpes3d;

  constructor(cena: THREE.Object3D, altura: AlturaDoChao3d, ctx: ContextoSimulacao, private readonly corpo: CorpoNoMundo, destrocos: Pick<Destrocos3d, 'desenhar'>) {
    this.oficina = new Oficina(cena, altura, destrocos);
    this.posturas = new Posturas3d(this.oficina, ctx, corpo);
    this.golpes = new Golpes3d(this.oficina, corpo);
  }

  /** `vista`: o retângulo à mostra, em células. Vem antes de os destroços se fecharem (as pedras vão com eles). */
  quadro(estado: EstadoJogo, agoraMs: number, vista: readonly number[], reduzido: boolean, escuro: number): void {
    this.oficina.comecar(agoraMs, reduzido, escuro);
    const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = vista;
    const aVista = (p: { x: number; y: number }) => p.x > x0 - MARGEM && p.x < x1 + MARGEM && p.y > y0 - MARGEM && p.y < y1 + MARGEM;
    for (const e of estado.entidades) {
      const g = e.guerreiro;
      if (!g || e.morto || !temFuria(e)) continue;
      const pes = this.corpo.pes(e.id), presente = aVista(e);
      if (pes && presente) {
        this.posturas.desenhar(e, pes, estado.tick);
        this.golpes.golpe(e, pes, estado.tick);
      } else this.posturas.largar(e.id);
      // Quem está na vista e não aparece (escondido) não entrega o lugar pelos campos dele.
      if (!pes && presente) continue;
      for (const c of g.campos ?? []) if (aVista(c)) this.golpes.campo(e, g, c, pes, estado);
    }
    this.golpes.terminar(estado);
    this.oficina.terminar();
  }

  destruir(): void {
    this.oficina.destruir();
  }
}
