import type { Graphics } from 'pixi.js';
import type { ObjetoNoMundo } from '../core/estado';
import { DURACAO_DESTRUICAO, DURACAO_RECONSTRUCAO, INICIO_RECONSTRUCAO } from '../world/reconstrucao';
import { centroNoChao, type Projecao } from './projecao';
import { PRESETS_MUNDO, presetDaQuebra } from './presets-mundo';

/** As duas animações percorrem a mesma trajetória em sentidos opostos. */
export class FragmentosDoCenario {
  private readonly testemunhadas = new Map<string, number>();

  testemunhar(id: string, tick: number, visivel: boolean): void {
    if (visivel) this.testemunhadas.set(id, tick);
  }

  atualizar(agora: number): void {
    for (const [id, tick] of this.testemunhadas) if (agora - tick > DURACAO_DESTRUICAO) this.testemunhadas.delete(id);
  }

  desenhar(g: Graphics, o: ObjetoNoMundo, tick: number, proj?: Projecao, emCamera?: (x: number, y: number) => boolean): void {
    if (o.tipo !== 'quebravel' && o.ref !== 'fonte_natural') return;
    const idade = tick - o.abertoTick;
    const reverso = idade >= INICIO_RECONSTRUCAO;
    if (!reverso && !this.testemunhadas.has(o.objetoId)) return;
    const progresso = reverso ? 1 - (idade - INICIO_RECONSTRUCAO) / DURACAO_RECONSTRUCAO : idade / DURACAO_DESTRUICAO;
    if (progresso < 0 || progresso >= 1 || (emCamera && !emCamera(o.x, o.y))) return;
    const p = centroNoChao(proj, o.x, o.y);
    const forma = o.ref === 'fonte_natural' ? o.itemId === 'erva_lunar' ? 'arbusto' : o.itemId === 'minerio_ferro' ? 'cristal' : 'madeira' : o.ref;
    const cor = PRESETS_MUNDO[presetDaQuebra(forma ?? '')][0]?.cor ?? 0x9baec5;
    for (let i = 0; i < 9; i++) {
      const angulo = i * 2.4 + o.x;
      const raio = 5 + progresso * (17 + i * 2);
      const x = p.x + Math.cos(angulo) * raio;
      const y = p.y + Math.sin(angulo) * raio - Math.sin(progresso * Math.PI) * (12 + i);
      g.poly([x - 4, y + 2, x + 2, y - 5, x + 5, y + 1]).fill({ color: cor, alpha: 1 - progresso });
    }
  }
}
