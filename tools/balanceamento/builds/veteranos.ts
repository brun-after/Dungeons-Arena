// Reutiliza as decisões da seleção da PR #446, sem reotimizar após mudar os inimigos.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { encontros, lutar, type Variacao } from './combate';
import type { Plano } from './fichas';

const [arquivo, total = '30', parte = '0', partes = '1', filtro] = process.argv.slice(2);
const n = Number(total), k = Number(parte), divisao = Number(partes);
if (!arquivo || ![n,k,divisao].every(Number.isInteger) || n < 1 || k < 0 || k >= divisao) throw Error('Informe arquivo novo, sementes e fatia 0..N-1 de N');
const fichas = JSON.parse(readFileSync('docs/builds-pve.json','utf8')) as (Plano & { perfil: string; id: number })[];
// cenário original, nível do jogador, nível dos adversários
const provas: [string,number,number,number][] = [
  ['controle',0,20,20], ['controleRei',2,20,20], ['controleTrio',6,20,20],
  ['horda30',0,30,30], ['horda40',1,30,40], ['horda50',1,30,50],
  ['direto50',1,30,50], ['horda60',1,30,60], ['horda70',1,30,70],
  ['rei40',2,40,40], ['rei60',3,40,60], ['dragao60',4,40,60],
  ['frente75',5,60,75], ['apoio75',6,60,75],
  ['rei100',3,80,100], ['dragao100',4,80,100], ['horda100',1,100,100],
];
const formacoes = ['compacta','aberta','flancos'] as const;
writeFileSync(arquivo,'',{flag:'wx'});
let contagem = 0;
const comeco = Date.now();
for (let s = k; s < n; s += divisao) {
  for (const [prova,i,nivel,inimigos] of provas) {
    if (filtro && !filtro.split(',').includes(prova)) continue;
    const c = encontros[i];
    if (!c) throw Error(prova);
    const origem = nivel === 20 ? 30 : nivel > 60 ? 60 : nivel;
    const direto = prova === 'direto50';
    const formacao = c.nivel === 60 ? formacoes[s % 3] : undefined;
    const op: Variacao = { inimigos, direto, ...(formacao && { formacao }) };
    for (const f of fichas) {
      if (f.nivel !== origem || (direto && f.perfil !== 'otimizada') || (nivel === 20 && f.perfil !== 'basica')) continue;
      const { luta: l, medidas } = lutar({ ...f, nivel },c,s,op);
      const linha = [prova,f.classe,f.perfil,s,formacao ?? '-',f.id,nivel,inimigos,l.resultado,l.abates,l.tempo,l.vidaMin,
        l.curas,l.ultimates,medidas?.guarda,medidas?.brecha,medidas?.perda,medidas?.acao,medidas?.zona,
        medidas?.canal,medidas?.encanto,medidas?.praga,medidas?.mana];
      appendFileSync(arquivo,linha.map(x => typeof x === 'boolean' ? Number(x) : x).join(',') + '\n');
      contagem++;
    }
  }
  console.log(arquivo,s,contagem, Math.round((Date.now()-comeco)/1000));
}
if (!contagem) throw Error('Nenhuma prova selecionada');
