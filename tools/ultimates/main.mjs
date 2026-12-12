// Monta src/data/ultimates.json e src/i18n/pt-BR-ultimates.ts a partir das descrições das classes (marco 59, D-214).
import { writeFileSync } from 'node:fs';
import { ULTS } from './base.mjs';
import './mago.mjs';
import './guerreiro.mjs';
import './arqueiro.mjs';
import './necromante.mjs';
import './aventureiro.mjs';
import './alquimista.mjs';

const raiz = process.argv[2];
const json = {
  versao: 3,
  // Marco 59 (06/12/2026): o que toda ultimate da classe faz além da própria (o Círculo Maior do Alquimista, D-215).
  classes: { alquimista: { circulos: { maiorMs: 5000 } } },
  ultimates: ULTS.map((u) => u.meta),
  habilidades: ULTS.flatMap((u) => u.defs),
};
writeFileSync(`${raiz}/src/data/ultimates.json`, `${JSON.stringify(json, null, 2)}\n`);

const linhas = [];
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
for (const u of ULTS) {
  linhas.push(`  // ${u.meta.nome} (${u.meta.classe}: ${u.meta.par ? u.meta.par.join(' + ') : 'única'})`);
  linhas.push(`  ${q(`narrativa.ultimate.${u.meta.id}`)}: ${q(u.textos.narrativa)},`);
  linhas.push(`  ${q(`ultimate.visual.${u.meta.id}`)}: ${q(u.textos.visual)},`);
  for (const [skill, texto] of Object.entries(u.textos.doa)) linhas.push(`  ${q(`ultimate.doa.${u.meta.id}.${skill}`)}: ${q(texto)},`);
}
const ts = `// As histórias das ultimates próprias de cada par (marco 59, 05/12/2026, D-214): a narrativa, o que se vê e o que
// cada skill do par doa. Gerado junto do ultimates.json; os nomes, o texto e as leituras ficam no próprio dado.

export const textosUltimates = {
${linhas.join('\n')}
} as const;
`;
writeFileSync(`${raiz}/src/i18n/pt-BR-ultimates.ts`, ts);
console.log(`${String(ULTS.length)} ultimates, ${String(json.habilidades.length)} definições`);
const porClasse = {};
for (const u of ULTS) porClasse[u.meta.classe] = (porClasse[u.meta.classe] ?? 0) + 1;
console.log(porClasse);
