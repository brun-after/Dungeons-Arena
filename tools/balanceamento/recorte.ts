// Recorte repetível das metas oficiais para calibrar os frascos sem mudar os critérios do jogo.
// npx tsx tools/balanceamento/recorte.ts [classe]
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { chefe, equipar, mediana, pvpLivre, sequencia } from './simulador';

const classe = process.argv[2] ?? 'alquimista';
const metas = BALANCE_PADRAO.metas;
const sementes = Array.from({length:8},(_,i)=>1000+i*7919);
const arredondar = (n:number) => Math.round(n*100)/100;
for (const nivel of [1,5,10]) {
  const duelos = sementes.flatMap(s=>sequencia(classe,nivel,metas.comuns,s));
  console.log({nivel, lutas:duelos.length, vitorias:duelos.filter(d=>d.venceu).length,
    golpes:mediana(duelos.map(d=>d.golpes)), segundos:arredondar(mediana(duelos.map(d=>d.tempoS)))});
}
console.log({pvp:arredondar(mediana(sementes.map(s=>pvpLivre(classe,s,metas.pvpLivre.nivel).tempoS)))});
for (const nivel of metas.nivelAlto.niveis) {
  const duelos = sementes.slice(0,2).flatMap(s=>sequencia(classe,nivel,metas.comuns,s,'normal',equipar('raro')));
  console.log({nivel, lutas:duelos.length, vitorias:duelos.filter(d=>d.venceu).length, segundos:arredondar(mediana(duelos.map(d=>d.tempoS)))});
}
const c = metas.chefe;
let solo = 0;
for (const jogadores of [1,2,4,6]) {
  const vitorias = sementes.map(s=>chefe(classe,c.nivelJogador,s,jogadores,'normal',c.nivelChefe)).filter(d=>d.venceu);
  const segundos = mediana(vitorias.map(d=>d.tempoS));
  if (jogadores===1) solo=segundos;
  console.log({jogadores,vitorias:vitorias.length,segundos:arredondar(segundos),pct:solo ? arredondar(100*segundos/solo) : null});
}
