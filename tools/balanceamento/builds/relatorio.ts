import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLASSES_COM_ESTILO } from '../../../src/bench/bot-estilo';
import { CONTEUDO } from '../cenarios';
import { encontros, type Luta } from './combate';
import { niveis, perfis, resumo, sementesTeste, type Comparacao } from './busca';

const pasta = process.argv[2];
if (!pasta) throw Error('Informe o diretório com os resultados');
const lotes = CLASSES_COM_ESTILO.flatMap(classe => niveis.map(nivel => {
  const arq = join(pasta,classe + '-' + String(nivel) + '.json');
  const lote = JSON.parse(readFileSync(arq,'utf8')) as Comparacao;
  if (lote.classe !== classe || lote.nivel !== nivel || lote.validacao.length !== perfis.length) throw Error(arq);
  const esperado = encontros.filter(c => c.nivel === nivel).flatMap(c => sementesTeste.map(s => c.id + '-' + String(s)));
  for (const perfil of perfis) {
    const v = lote.validacao.find(o => o.perfil === perfil);
    if (!v || v.lutas.length !== esperado.length || v.lutas.some((l,i) =>
      l.classe !== classe || l.nivel !== nivel || !Number.isFinite(l.pontos) || l.encontro + '-' + String(l.s) !== esperado[i])) throw Error(arq);
  }
  if ([...lote.todos,...lote.finalistas].some(c => c.lutas.some(l => sementesTeste.some(s => s === l.s)))) throw Error('Amostras sobrepostas em ' + arq);
  return lote;
}));
const treino = lotes.flatMap(l => [...l.todos,...l.finalistas].flatMap(o => o.lutas));
const fichas = lotes.flatMap(l => l.validacao);
const linhas = fichas.flatMap(v => v.lutas.map(l => ({ perfil:v.perfil, id:v.id, ...l })));
const nome = (c: string) => CONTEUDO.classes.get(c)?.nome ?? c;
const rotulo = { basica:'Básica', especializada:'Especializada', otimizada:'Otimizada' };
const cenarios = { horda30:'Horda 30 × 30', horda50:'Horda 30 × 50', rei40:'Rei 40 × 40', rei60:'Rei 40 × 60',
  dragao60:'Dragão 40 × 60', frente75:'Hiemália 60 × 75 · frente', apoio75:'Hiemália 60 × 75 · apoios' };
const fmt = (x: number, d = 1) => x.toFixed(d).replace('.',',');
const nomeSkill = (id: string) => CONTEUDO.definicoes.get(id)?.base.nome ?? id;
function duracao(ts: number[]): string {
  if (!ts.length) return '—';
  const ordem = [...ts].sort((a,b) => a - b);
  const a = ordem[Math.floor((ordem.length - 1) / 2)];
  const b = ordem[Math.floor(ordem.length / 2)];
  if (a === undefined || b === undefined) throw Error('Duração inválida');
  return fmt((a + b) / 2,2) + ' s';
}
const tabela: string[] = [];
const titulo = (...colunas: string[]) => {
  tabela.push('| ' + colunas.join(' | ') + ' |','|' + colunas.map(() => '---').join('|') + '|');
};
const linha = (...valores: (string | number)[]) => tabela.push('| ' + valores.map(String).join(' | ') + ' |');
const pontos = (ls: Luta[]) => fmt(resumo(ls).pontos);
const variantes = lotes.reduce((n,l) => n + l.todos.length,0);
const pares = lotes.filter(l => l.nivel === 30).reduce((n,l) => n + new Set(l.todos.map(o => [...o.p.par].sort().join('/'))).size,0);
tabela.push('# Builds no PvE', '',
  'Sete classes, ' + String(pares) + ' pares de habilidades exclusivas e ' + String(variantes) + ' candidaturas contando os três níveis. ' +
  String(treino.length) + ' lutas escolheram as fichas. A comparação abaixo usa outras ' + String(linhas.length) + ' lutas.',
  '', '[Lutas de validação](builds-pve.csv) · [Fichas completas com atributos, caminhos e runas](builds-pve.json) · [Método e reprodução](builds-metodo.md)', '',
  '## Resultado geral', '');
titulo('Perfil','Vitórias','Taxa','Mortes','Limite de 45 s','Mediana nas vitórias','Nota média');
for (const p of perfis) {
  const a = linhas.filter(l => l.perfil === p);
  const r = resumo(a);
  linha(rotulo[p], r.vitorias,fmt(100 * r.vitorias / a.length) + '%',r.mortes,r.limite,
    duracao(a.filter(l => l.resultado === 'vitoria').map(l => l.tempo)),fmt(r.pontos));
}
tabela.push('', '## Comparação por classe', '',
  'Cada classe disputa 42 lutas por perfil. As três primeiras colunas contam vitórias. A última compara a duração da otimizada com a básica nos mesmos encontros e sementes em que ambas venceram. Valores negativos indicam ganho de tempo.', '');
titulo('Classe',...perfis.map(p => rotulo[p]),'Notas na mesma ordem','Vitórias em comum','Mediana da diferença');
for (const c of CLASSES_COM_ESTILO) {
  const a = linhas.filter(l => l.classe === c);
  const listas = perfis.map(p => a.filter(l => l.perfil === p));
  const deltas = a.filter(l => l.perfil === 'basica' && l.resultado === 'vitoria').flatMap(l => {
    const o = a.find(x => x.perfil === 'otimizada' && x.s === l.s && x.encontro === l.encontro && x.resultado === 'vitoria');
    return o ? [o.tempo - l.tempo] : [];
  });
  linha(nome(c),...listas.map(x => resumo(x).vitorias),listas.map(pontos).join(' / '),deltas.length,duracao(deltas));
}
tabela.push('', '## Comparação por encontro', '', 'Cada célula mostra vitórias em 42 tentativas e a duração mediana das vitórias.', '');
titulo('Encontro',...perfis.map(p => rotulo[p]));
for (const c of encontros) linha(cenarios[c.id],...perfis.map(p => {
  const v = linhas.filter(l => l.perfil === p && l.encontro === c.id && l.resultado === 'vitoria');
  return String(v.length) + ' · ' + duracao(v.map(l => l.tempo));
}));
tabela.push('', '## Vitórias em até um segundo', '',
  'Cada célula conta as vitórias em até 1 s desde o início do cenário, em 42 lutas. O tempo inclui a aproximação. Uma vitória rápida pode reunir vários impactos.', '');
titulo('Encontro',...perfis.map(p => rotulo[p]));
for (const c of encontros) linha(cenarios[c.id],...perfis.map(p =>
  linhas.filter(l => l.perfil === p && l.encontro === c.id && l.resultado === 'vitoria' && l.tempo <= 1).length));
tabela.push('', '## Recursos em combate', '',
  'Lutas de validação com pelo menos uma ativação observada, somando os três perfis. A última coluna lista os movimentos iniciados também durante a seleção.', '');
titulo('Classe','Ultimate','Técnica','Híbrida','Movimento','Movimentos observados');
for (const c of CLASSES_COM_ESTILO) {
  const a = linhas.filter(l => l.classe === c);
  linha(nome(c), a.filter(l => l.ultimates > 0).length,a.filter(l => l.tecnicaUsada).length,
    a.filter(l => l.hibrida).length,a.filter(l => l.movimentos.length).length,
    [...new Set([...treino,...a].filter(l => l.classe === c).flatMap(l => l.movimentos))].sort().map(s => s.replaceAll('_',' ')).join(', '));
}
tabela.push('', '## Cobertura da busca', '',
  'Inclui seleção e validação. A coluna de exclusivas considera ações iniciadas. A de ultimates conta os pares em que houve ao menos uma ativação natural. No teste unitário de ativação, cada par é verificado separadamente com carga cheia.', '');
titulo('Classe','Pares equipados','Exclusivas iniciadas','Pares com ultimate usada','Estilos na validação','Duplas na validação');
for (const c of CLASSES_COM_ESTILO) {
  const ids = CONTEUDO.classes.get(c)?.exclusivas ?? [];
  const a = lotes.filter(l => l.classe === c);
  const candidatos = a.flatMap(l => [...l.todos,...l.finalistas,...l.validacao.map(v => ({ p: v.ficha, lutas: v.lutas }))]);
  const usadas = new Set(candidatos.flatMap(v => v.lutas.flatMap(r => r.usadas)));
  const contar = (filtrar: (l: Luta) => boolean) => new Set(candidatos.flatMap(v =>
    v.lutas.some(filtrar) ? [[...v.p.par].sort().join('/')] : [])).size;
  const comTecnica = a.flatMap(l => l.validacao);
  const estilos = new Set(comTecnica.filter(v => v.lutas.some(r => r.tecnicaUsada)).map(v => v.ficha.estilo));
  const duplas = new Set(comTecnica.filter(v => v.lutas.some(r => r.hibrida)).map(v =>
    [v.ficha.estilo,v.ficha.parceiro].sort().join('/')));
  linha(nome(c),contar(() => true),String(ids.filter(id => usadas.has(id)).length) + '/' + String(ids.length),
    contar(l => l.ultimates > 0),estilos.size,duplas.size);
}
tabela.push('','## Fichas por nível', '',
  'Vitórias por cenário na ordem dos títulos, em seis tentativas cada. O estilo e o parceiro são os reconhecidos pelo jogo após equipar a ficha. A busca pode manter a básica ou a especializada quando uma delas vence a seleção.', '');
for (const c of CLASSES_COM_ESTILO) {
  tabela.push('### ' + nome(c),'');
  for (const l of lotes.filter(o => o.classe === c)) {
    tabela.push('**' + encontros.filter(e => e.nivel === l.nivel).map(e => cenarios[e.id]).join(' / ') + '**','');
    titulo('Perfil','Vitórias','Estilo e parceiro','Habilidades de classe','Ultimate','Comuns','Passivas');
    for (const v of l.validacao) {
      const f = v.ficha;
      const via = (id: string) => CONTEUDO.estilos.get(c)?.find(e => e.id === id)?.nome ?? id;
      linha(rotulo[v.perfil],encontros.filter(e => e.nivel === l.nivel).map(e => resumo(v.lutas.filter(a => a.encontro === e.id)).vitorias).join(' / '),
        [f.estilo,f.parceiro].flatMap(id => id ? [via(id)] : []).join(' + ') || '—',
        f.par.map(nomeSkill).join(' + '), CONTEUDO.ultimates.get(f.ultimate)?.nome ?? f.ultimate,
        f.comuns.map(nomeSkill).join(', '), f.passivas.map(nomeSkill).join(', ') || '—');
    }
    tabela.push('');
  }
}
const csv = ['classe,nivel,perfil,id,encontro,s,resultado,abates,tempo_s,vida_min_pct,fracao_dano,nota,ultimates,tecnica,hibrida,curas_inimigas,movimentos,acoes_da_barra'];
for (const l of linhas) csv.push([l.classe,l.nivel,l.perfil,l.id,l.encontro,l.s,l.resultado,l.abates,l.tempo.toFixed(4),
  (100*l.vidaMin).toFixed(2),l.dano.toFixed(5),l.pontos.toFixed(4),l.ultimates,Number(l.tecnicaUsada),Number(l.hibrida),
  l.curas,l.movimentos.join('|'),l.usadas.join('|')].join(','));
const salvar = (ext: string, conteudo: string) => {
  writeFileSync(join(process.argv[3] ?? 'docs','builds-pve.' + ext),conteudo.trimEnd() + '\n');
};
salvar('md',tabela.join('\n'));
salvar('csv',csv.join('\n'));
salvar('json',JSON.stringify(fichas.map(({perfil,id,ficha}) => ({perfil,id,...ficha})),null,2));
// O painel é autônomo e pode ser aberto sem servidor, inclusive no celular.
const nomes: Record<string,string> = {};
for (const { ficha: f } of fichas) {
  nomes[f.ultimate] = CONTEUDO.ultimates.get(f.ultimate)?.nome ?? f.ultimate;
  for (const h of f.habilidades) {
    nomes[h.id] = nomeSkill(h.id);
    for (const k of h.caminhos) nomes[k] = CONTEUDO.caminhos.get(k)?.nome ?? k;
  }
  for (const estilo of CONTEUDO.estilos.get(f.classe) ?? []) nomes[estilo.id] = estilo.nome;
}
const dados = JSON.stringify({
  classes: Object.fromEntries(CLASSES_COM_ESTILO.map(c => [c,nome(c)])),
  cenarios, perfis: rotulo, nomes,
  fichas: fichas.map(v => ({ ...v, lutas: v.lutas.map(l => ({
    classe: l.classe, encontro: l.encontro, nivel: l.nivel, tempo: l.tempo, resultado: l.resultado,
    movimentos: l.movimentos, ultimates: l.ultimates, tecnicaUsada: l.tecnicaUsada, hibrida: l.hibrida,
  })) })),
}).replaceAll('<','\\u003c');
const html = readFileSync(new URL('./painel.html',import.meta.url),'utf8');
writeFileSync(join(pasta,'builds-pve.html'),html.replace('__DADOS__', () => dados));
console.log(tabela.slice(0,23).join('\n'));
