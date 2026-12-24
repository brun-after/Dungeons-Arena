// Monta src/data/artifice.json (marco 63, 23/12/2026, D-236): as peças, os encaixes, as Obras-primas e os golpes delas.
// Rode junto do gerador das ultimates: `node tools/artifice/main.mjs . && node tools/ultimates/main.mjs .`.
import { writeFileSync } from 'node:fs';
import { golpes, tecs } from './base.mjs';
import { ENCAIXES, PECAS } from './pecas.mjs';
import { OBRAS } from './obras.mjs';

const raiz = process.argv[2];
const json = { versao: 1, _doc: 'Gerado por tools/artifice/main.mjs (marco 63, D-236). Não edite à mão.', pecas: PECAS, encaixes: ENCAIXES, obras: OBRAS, tec: tecs, golpes };
writeFileSync(`${raiz}/src/data/artifice.json`, `${JSON.stringify(json, null, 2)}\n`);
console.log(`${String(Object.keys(PECAS).length)} peças, ${String(ENCAIXES.length)} encaixes, ${String(OBRAS.length)} obras, ${String(golpes.length)} golpes`);
