// Mede os modelos assados da tecnomagia (marco 63): ossos, triângulos e o tempo de assar. `npx tsx tools/artifice/medir-modelos.ts`
import { PECAS } from '../../src/combat/artifice/dados';
import { amostras } from '../../src/render/cena3d/artifice/pose';
import { assar } from '../../src/render/cena3d/artifice/assar';
import { fazerObra, obrasComModelo } from '../../src/render/cena3d/artifice/obras';
import { fazerFundida, fazerPeca } from '../../src/render/cena3d/artifice/pecas';

const linhas: string[] = [];
const medir = (nome: string, faz: () => { raiz: import('three').Object3D; mover: (p: never) => void } | null): void => {
  const t = performance.now(), m = faz();
  if (!m) throw new Error(`sem modelo: ${nome}`);
  const t1 = performance.now(), q = assar(m.raiz, m.mover as (p: unknown) => void, amostras()), t2 = performance.now();
  const ruim = [q.corpo, q.veu].some((g) => g && Array.from(g.getAttribute('position').array).some((v) => !Number.isFinite(v)));
  linhas.push(`${nome.padEnd(28)} ossos ${String(q.nos.length).padStart(4)}  tri ${String(Math.round(q.triangulos)).padStart(6)}  montar ${(t1 - t).toFixed(0).padStart(4)} ms  assar ${(t2 - t1).toFixed(0).padStart(4)} ms${ruim ? '  NaN!' : ''}`);
};
for (const p of PECAS) for (const modo of ['vestido', 'plantado'] as const) medir(`${p}:${modo}`, () => fazerPeca(p, modo));
for (const [a, b] of [['canhao', 'barreira'], ['canhao', 'braco'], ['barreira', 'bobina'], ['serra', 'lente']] as const) for (const modo of ['vestido', 'plantado'] as const) medir(`${a}+${b}:${modo}`, () => fazerFundida(a, b, modo));
for (const id of obrasComModelo()) medir(id, () => fazerObra(id));
console.log(linhas.join('\n'));
