import type { ObjetoNoMundo } from '../core/estado';
import { novoObjeto } from './objeto-novo';
import { raioDoMuro, type Refugio } from './refugio';

export const DIRECOES_DOS_PORTOES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
export const raioDoPortao = (raio: number, dx: number, dy: number) => Math.round(raioDoMuro(raio, dx, dy));

// A partir do eixo da estrada é possível falar com qualquer um dos dois guardas.
export const ALCANCE_GUARDA = 2;
export const alcanceDoObjeto = (o: ObjetoNoMundo, padrao: number) => o.ref === 'guarda' && o.tipo === 'npc' ? ALCANCE_GUARDA : padrao;

/** O refúgio já inclui meia célula além do raio usado para erguer a muralha. */
export function guardasDasVilas(refugios: readonly Refugio[] = []): ObjetoNoMundo[] {
  const guardas: ObjetoNoMundo[] = [];
  for (const v of refugios) {
    if (!v.vila || !v.regiao) continue;
    for (const [i, [dx, dy]] of DIRECOES_DOS_PORTOES.entries()) {
      const r = raioDoPortao(v.raio - .5, dx, dy) + 2;
      for (const lado of [-1, 1]) {
        const x = v.x + dx * r - dy * lado, y = v.y + dy * r + dx * lado;
        guardas.push(novoObjeto('guarda-' + v.regiao + '-' + String(i) + '-' + String(lado), 'npc', x, y,
          { ref: 'guarda', itemId: v.regiao, valor: i }));
      }
    }
  }
  return guardas;
}
