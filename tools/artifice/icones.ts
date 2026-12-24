// Marco 63 (23/12/2026, D-237): os ícones das sete runas da tecnomagia, tirados do mesmo traço que o jogo desenha
// (src/render/runas-tecnomagia.ts). O núcleo valida os ícones e não pode ler a pasta render, então o desenho vira dado:
// npx tsx tools/artifice/icones.ts src/data/icones-tecnomagia.ts
import { writeFileSync } from 'node:fs';
import { PECAS } from '../../src/combat/artifice/dados';
import { tracosDaTecnomagia } from '../../src/render/runas-tecnomagia';

const n = (v: number): string => String(Math.round((1.2 + v * 0.216) * 100) / 100);
const area = (p: readonly number[]): number => {
  let a = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    a += (p[i] ?? 0) * (p[j + 1] ?? 0) - (p[j] ?? 0) * (p[i + 1] ?? 0);
  }
  return a;
};

/** Todos os polígonos no mesmo sentido: os que se tocam não abrem buraco. */
function caminho(p: readonly number[]): string {
  const pontos = Array.from({ length: p.length / 2 }, (_, i) => `${n(p[i * 2] ?? 0)} ${n(p[i * 2 + 1] ?? 0)}`);
  if (area(p) < 0) pontos.reverse();
  return `M${pontos.join('L')}Z`;
}

const RUNA: Readonly<Record<string, string>> = { canhao: 'disparo', barreira: 'guarda', bobina: 'ruido', fole: 'sopro', braco: 'impacto', serra: 'corte', lente: 'foco' };
const linhas = PECAS.map((p) => `  tec_${RUNA[p] ?? p}: '<path d="${tracosDaTecnomagia(p).map((f) => caminho(f.p)).join('')}" class="F" stroke="none"/>',`);
const saida = process.argv[2];
if (!saida) throw new Error('diga o arquivo de saída');
writeFileSync(saida, `// Gerado por tools/artifice/icones.ts (marco 63, 23/12/2026, D-237): as sete runas da tecnomagia como ícones 24 x 24.
// Não edite à mão: o desenho mora em render/runas-tecnomagia.ts.
export const ICONES_DA_TECNOMAGIA = {
${linhas.join('\n')}
} as const;
`);
