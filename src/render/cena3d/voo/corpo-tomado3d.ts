// A matéria que escapa do Mago tomado pelo elemento (27/12/2026, D-255): sai do corpo, sobe ou cai como ela mesma, e fica para
// trás quando ele anda. No lugar das gotas de chama, dos flocos e dos palitos que o Pixi estampava por cima dele.

import type { ContextoSimulacao } from '../../../core/contexto';
import type { EstadoJogo } from '../../../core/estado';
import { transformacaoDe } from '../../transformacao-elemental';
import type { P } from '../../vfx/cena';
import { faisca, type Obra } from './batidas';

/** De quanto em quanto tempo escapa um pouco, pelo estágio da sobrecarga. */
const INTERVALO_MS = [300, 230, 170, 120] as const;

export class CorposTomados {
  private readonly antes = new Map<string, P>();

  constructor(private readonly o: Obra, private readonly ctx: ContextoSimulacao, private readonly pes: (id: string) => P | undefined) {}

  quadro(estado: EstadoJogo, aVista: (p: P) => boolean, dt: number): void {
    const { f } = this.o, vivos = new Set<string>();
    for (const e of estado.entidades) {
      const t = e.encarnacao ? transformacaoDe(this.ctx, e, estado.tick) : null, p = t && this.pes(e.id);
      if (!t || !p || !aVista(p)) continue;
      vivos.add(e.id);
      const velho = this.antes.get(e.id) ?? p, vx = dt > 0 ? (p.x - velho.x) / dt : 0, vy = dt > 0 ? (p.y - velho.y) / dt : 0, anda = Math.min(1, Math.hypot(vx, vy) / 3);
      this.antes.set(e.id, { ...p });
      const cada = (INTERVALO_MS[Math.min(3, t.estagio)] ?? 200) * (f.reduzido ? 3 : 1) * (1 - 0.45 * anda);
      if (!f.vez(`tomado/${e.id}`, cada)) continue;
      const acaso = () => f.sopros.acaso(), materia = t.b && acaso() < 0.5 ? t.b : t.a, giro = acaso() * 6.283, alto = 0.25 + 1.15 * acaso(), raio = 0.16 + 0.1 * acaso();
      const em = { x: p.x + 0.5 + Math.cos(giro) * raio, y: f.chao(p.x, p.y) + alto, z: p.y + 0.5 + Math.sin(giro) * raio };
      // Quem corre deixa a matéria para trás; parado, ela só se solta do corpo.
      f.sopros.soltar({ ...em, vx: Math.cos(giro) * 0.16 - vx * 0.08, vy: 0.22, vz: Math.sin(giro) * 0.16 - vy * 0.08, materia, vidaMs: 460 + 260 * acaso(), de: 0.13, ate: 0.3 + 0.12 * t.forca, alfa: 0.34 + 0.3 * t.forca });
      if (acaso() < 0.35) f.sopros.soltar({ ...em, vx: Math.cos(giro) * 0.5, vy: 0.7, vz: Math.sin(giro) * 0.5, materia, vidaMs: 380, de: 0.07, ate: 0.03, lasca: 2.2, freio: 1.4 });
      if (materia !== 'raio' || !t.estagio) continue;
      const la = { x: p.x + 0.5 - Math.cos(giro) * raio, y: em.y - 0.35, z: p.y + 0.5 - Math.sin(giro) * raio }, semente = acaso();
      f.eco(110, (k) => { faisca(this.o, em, la, semente, 0.014, 1 - k); });
    }
    for (const id of this.antes.keys()) if (!vivos.has(id)) this.antes.delete(id);
  }
}
