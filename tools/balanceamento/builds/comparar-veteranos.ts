// Três prefixos dos lotes gerados por veteranos.ts. Os nomes
// dos arquivos podem variar com o paralelismo. A chave da luta independe dele.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { CLASSES_COM_ESTILO } from '../../../src/bench/bot-estilo';
import { CONTEUDO } from '../cenarios';
import { perfis } from './busca';

const [antes, inimigos, classes, destino = 'docs'] = process.argv.slice(2);
if (!antes || !inimigos || !classes) throw Error('Informe os três prefixos de arquivos CSV');
const nomes = new Map<string,string>([
  ['horda30','Horda 30 × 30'], ['horda40','Horda 30 × 40'], ['horda50','Horda 30 × 50'],
  ['direto50','Horda 30 × 50 (direto)'], ['horda60','Horda 30 × 60'], ['horda70','Horda 30 × 70'],
  ['rei40','Rei 40 × 40'], ['rei60','Rei 40 × 60'], ['dragao60','Dragão 40 × 60'],
  ['frente75','Hiemália 60 × 75 (frente)'], ['apoio75','Hiemália 60 × 75 (apoios)'],
  ['rei100','Rei 80 × 100'], ['dragao100','Dragão 80 × 100'], ['horda100','Horda 100 × 100'],
  ['controle','Controle 20 × 20 (horda)'], ['controleRei','Controle 20 × 20 (Rei)'], ['controleTrio','Controle 20 × 20 (apoios)'],
]);
const cabecalho = 'prova,classe,perfil,s,formacao,ficha,nivel,inimigos,resultado,abates,tempo,vida,curas,ultimates,guarda,brecha,perda1s,acao,zona,canal,encanto,praga,mana';
function ler(prefixo: string) {
  const pasta = dirname(prefixo);
  const arquivos = readdirSync(pasta).filter(f => f.startsWith(basename(prefixo)) && /^\d+\.csv$/.test(f.slice(basename(prefixo).length)));
  const linhas = arquivos.flatMap(f => readFileSync(join(pasta,f),'utf8').trim().split(/\r?\n/)).sort();
  return linhas.map(linha => {
    const v = linha.split(',');
    const [prova,classe,perfil] = v;
    const ok = v[8] === 'vitoria';
    if (!prova || !classe || !perfil || v.length !== 23 || !['vitoria','morte','limite'].includes(v[8] ?? '')
      || !Number.isInteger(Number(v[3])) || Number(v[3]) < 0 || Number(v[3]) >= 30
      || v.slice(9).some(x => x === '' || !Number.isFinite(Number(x)))) throw Error(linha);
    return { linha, chave: v.slice(0,8).join(','), prova, classe, perfil, s:Number(v[3]), ok, morto: v[8] === 'morte',
      tempo:Number(v[10]), vida:Number(v[11]), cura:Number(v[12]), golpe:Number(v[16]), acao:Number(v[17]), zona:Number(v[18]),
      efeito:Number(v[12])+Number(v[20])+Number(v[21]) > 0 };
  });
}
type Linha = ReturnType<typeof ler>[number];
const lotes = [ler(antes),ler(inimigos),ler(classes)];
const [base] = lotes;
if (!base?.length) throw Error('Nenhum arquivo');
const chaves = new Set(base.map(l => [l.prova,l.classe,l.perfil,l.s].join('/')));
if (chaves.size !== base.length || base.length !== 9030) throw Error('Amostra incompleta ou repetida');
for (const lote of lotes) {
  if (lote.length !== base.length) throw Error('Lotes de tamanhos diferentes');
  lote.forEach((l,i) => {
    const referencia = base[i];
    if (!referencia || l.chave !== referencia.chave || (l.prova.startsWith('controle') && l.linha !== referencia.linha)) throw Error(l.chave);
  });
}
function mediana(v: number[]) {
  if (!v.length) return null;
  v.sort((a,b) => a-b);
  return ((v[Math.floor(v.length / 2)] ?? 0) + (v[Math.floor((v.length-1) / 2)] ?? 0)) / 2;
}
function medir(a: Linha[]) {
  const v = a.filter(l => l.ok);
  return { n:a.length, v:v.length, mortes:a.filter(l => l.morto).length, tempo:mediana(v.map(l => l.tempo)),
    vida:mediana(a.map(l => 100*l.vida)), rapidas:v.filter(l => l.tempo <= 1).length, acao:a.filter(l => l.acao).length,
    zona:a.filter(l => l.zona).length, perda:mediana(a.map(l => 100*l.golpe)),
    cura:a.filter(l => l.cura).length, efeito:a.filter(l => l.efeito).length };
}
const rodadas = ['original','inimigos','final'];
const resumo: string[] = ['prova,classe,perfil,rodada,n,vitorias,mortes,tempo_s,vida_min_pct,ate_1s,acao,zona,perda_chefe_1s_pct,cura,efeito_apoio'];
const linhas = ['# Encontros veteranos em três etapas','','Versão 1 · 30/12/2026','',
  'Cada célula mostra vitórias e tempo mediano em segundos nas vitórias. São 210 tentativas por célula, 30 por classe. A vida mínima inclui derrotas. Os controles de nível 20 são idênticos nas três rodadas.','',
  '[Resultados por classe em CSV](veteranos.csv) · [Método e interpretação](veteranos-metodo.md)',''];
const fmt = (v: number | null) => v === null ? '—' : v.toFixed(2).replace('.',',');
const bancos = lotes.map(a => {
  const m = new Map<string,Linha[]>();
  for (const l of a) for (const c of [l.classe,'todas']) {
    const k = [l.prova,c,l.perfil].join(',');
    const b = m.get(k) ?? [];
    b.push(l);
    m.set(k,b);
  }
  return m;
});
const rotulos = ['Básica','Especializada','Otimizada'];
for (const [ip,p] of perfis.entries()) {
  linhas.push('## ' + String(rotulos[ip]),'','| Encontro | Original | Só inimigos | Inimigos e classes |','|---|---|---|---|');
  for (const [prova,nome] of nomes) {
    if ((prova === 'direto50' && p !== 'otimizada') || (prova.startsWith('controle') && p !== 'basica')) continue;
    for (const c of [...CLASSES_COM_ESTILO,'todas']) {
      const k = [prova,c,p].join(',');
      const celulas = bancos.map((b,i) => {
        const m = medir(b.get(k) ?? []);
        if (m.n !== (c === 'todas' ? 210 : 30)) throw Error(k);
        resumo.push([k,rodadas[i],m.n,m.v,m.mortes,m.tempo?.toFixed(3),m.vida?.toFixed(2),m.rapidas,m.acao,m.zona,
          prova.startsWith('rei') || prova.startsWith('dragao') || prova === 'controleRei' ? m.perda?.toFixed(2) : '',
          m.cura,m.efeito].join(','));
        return String(m.v) + ' · ' + fmt(m.tempo) + ' s';
      });
      if (c === 'todas') linhas.push('| ' + [nome,...celulas].join(' | ') + ' |');
    }
  }
  linhas.push('');
}
linhas.push('## Tempo das builds otimizadas por classe','',
  'Mediana de cada cenário em segundos. Dentro da célula, a sequência é original → só inimigos → inimigos e classes.','');
for (const cenarios of [['horda50','rei60','dragao60','apoio75'],['horda70','rei100','dragao100','horda100']]) {
  linhas.push('| Classe | ' + cenarios.map(x => nomes.get(x)).join(' | ') + ' |','|---|---|---|---|---|');
  for (const c of CLASSES_COM_ESTILO) {
    const celulas = cenarios.map(prova => bancos.map(b => fmt(medir(b.get([prova,c,'otimizada'].join(',')) ?? []).tempo)).join(' → '));
    linhas.push('| ' + [CONTEUDO.classes.get(c)?.nome ?? c,...celulas].join(' | ') + ' |');
  }
  linhas.push('');
}
// Índice de tempo. Cada família pesa um terço, mesmo quando há dois confrontos.
const familias = [['horda50'],['rei60','dragao60'],['frente75','apoio75']];
const mediaGeometrica = (vs: number[]) => vs.reduce((p,v) => p*v,1) ** (1/vs.length);
linhas.push('## Índice de tempo por classe','',
  '100 representa o tempo da classe central. Cada família tem o mesmo peso. A faixa proposta é de 80 a 120 no conjunto. Um valor menor indica maior velocidade. Leia junto das vitórias.','',
  '| Classe | Básica | Especializada | Otimizada |','|---|---|---|---|');
for (const classe of CLASSES_COM_ESTILO) {
  const colunas = perfis.map(p => bancos.map(b => {
    const tempos = (c: string, prova: string) => medir(b.get([prova,c,p].join(',')) ?? []).tempo;
    const indices = familias.map(f => mediaGeometrica(f.map(prova => {
      const tempo = tempos(classe,prova);
      const todos = CLASSES_COM_ESTILO.map(c => tempos(c,prova)).filter((x): x is number => x !== null);
      const centro = mediana(todos);
      return tempo && centro && todos.length === CLASSES_COM_ESTILO.length ? tempo/centro : NaN;
    })));
    const indice = 100 * mediaGeometrica(indices);
    return Number.isFinite(indice) ? String(Math.round(indice)) : '—';
  }).join(' → '));
  linhas.push('| ' + [CONTEUDO.classes.get(classe)?.nome ?? classe,...colunas].join(' | ') + ' |');
}
writeFileSync(join(destino,'veteranos.md'),linhas.join('\n'));
writeFileSync(join(destino,'veteranos.csv'),resumo.join('\n') + '\n');
writeFileSync(join(dirname(antes),'lutas-veteranos.csv'), 'rodada,' + cabecalho + '\n' +
  lotes.flatMap((lote,i) => lote.map(l => String(rodadas[i]) + ',' + l.linha)).join('\n') + '\n');
const campos = resumo[0]?.split(',') ?? [];
const registros = resumo.slice(1).map(l => {
  const valores = l.split(',');
  return Object.fromEntries(campos.map((k,i) => [k,valores[i]]));
});
const rotulosClasse = Object.fromEntries(CLASSES_COM_ESTILO.map(c => [c,CONTEUDO.classes.get(c)?.nome ?? c]));
const html = readFileSync(new URL('./veteranos.html',import.meta.url),'utf8')
  .replace('__CSV__',JSON.stringify(registros))
  .replace('__CENARIOS__',JSON.stringify(Object.fromEntries(nomes)))
  .replace('__CLASSES__',JSON.stringify(rotulosClasse));
writeFileSync(join(dirname(antes),'veteranos.html'),html);
console.log('Três lotes de',base.length,'lutas pareadas. Controles de nível 20 conferidos.');
