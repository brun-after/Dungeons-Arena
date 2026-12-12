// Marco 61 (12/12/2026, D-223): medição curta só do Druida (o comum em sequência, quanto aguenta e o chefe sozinho),
// para calibrar sem rodar o simulador inteiro. Uso: npx tsx tools/balanceamento/so-druida.ts
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { aguenta, chefe, mediana, pvpLivre, sequencia } from './simulador';

const metas = BALANCE_PADRAO.metas;
const SEMENTES = Array.from({ length: 8 }, (_, i) => 1000 + i * 7919);
for (const nivel of [1, 5, 10]) {
  const golpes: number[] = [];
  const tempos: number[] = [];
  let derrotas = 0;
  for (const s of SEMENTES) for (const r of sequencia('aventureiro', nivel, metas.comuns, s)) {
    if (!r.venceu) derrotas++;
    golpes.push(r.golpes);
    tempos.push(r.tempoS);
  }
  const ag: number[] = [];
  for (const preset of metas.comuns) for (const s of SEMENTES.slice(0, 4)) ag.push(aguenta('aventureiro', nivel, preset, s).golpes);
  console.log(`nível ${nivel}: golpes ${mediana(golpes)}, tempo ${mediana(tempos).toFixed(1)} s, derrotas ${derrotas}, aguenta ${mediana(ag)}`);
}
const c = SEMENTES.map((s) => chefe('aventureiro', metas.chefe.nivelJogador, s, 1, 'normal', metas.chefe.nivelChefe));
console.log(`chefe: ${mediana(c.filter((x) => x.venceu).map((x) => x.tempoS)).toFixed(1)} s, vitórias ${c.filter((x) => x.venceu).length}/8`);
const pvp = SEMENTES.map((s) => pvpLivre('aventureiro', s, metas.pvpLivre.nivel).tempoS);
console.log(`PvP: ${mediana(pvp).toFixed(1)} s`);
