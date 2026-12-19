import type { EstadoJogo } from '../core/estado';

/** Estado das células naturais do atlas. Cada região só revisa seus modelos quando muda o conjunto. */
export class FontesOcultas {
  private celulas = new Set<string>();
  private tick = -1;
  revisao = 0;

  atualizar(estado: EstadoJogo): void {
    if (estado.tick === this.tick) return;
    this.tick = estado.tick;
    const atuais = new Set<string>();
    for (const o of estado.objetos) if (o.ref === 'fonte_natural' && o.abertoTick) atuais.add(o.objetoId);
    if (atuais.size === this.celulas.size && [...atuais].every(id => this.celulas.has(id))) return;
    this.celulas = atuais;
    this.revisao++;
  }

  em(x: number, y: number): boolean {
    return this.celulas.size > 0 && this.celulas.has(`fonte:${Math.round(x)}:${Math.round(y)}`);
  }
}
