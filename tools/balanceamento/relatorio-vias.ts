import { writeFileSync } from 'node:fs';
import { AJUSTES_DUPLAS, AJUSTES_VIAS } from '../../src/progression/ajustes-vias';
import { CONTEUDO } from './cenarios';
import type { combate, Perfil } from './vias';
import referencia from './referencia-vias.json';

type Resultado = ReturnType<typeof combate>;
export interface Amostra { p: Perfil; dados: Resultado[] }
const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const nota = (rs: Resultado[]) => 25 + 50 * media(rs.map(r => r.saldo));
const fmt = (n: number) => n.toFixed(1).replace('.', ',');
const curtos = (rs: Resultado[]) => rs.filter(r => r.tempo < 1).length;
// A referência histórica identifica as vias pelo nome exibido na época.
// As posições das cinco vias e dos dez pares do Alquimista foram preservadas.
const nomeNaReferencia: Readonly<Record<string,string>> = {
  Demolidor: 'Prismático', Mutagênico: 'Hermético', Destilador: 'Condensador', Volátil: 'Andarilho de Prata',
  'Carne de Cerco': 'Vitral Sagrado', Sapador: 'Óptico', 'Fratura Dirigida': 'Sol Engarrafado',
  'Salto de Mina': 'Miragem', Simbiose: 'Arquiteto de Selos', 'Antídoto Reverso': 'Câmara de Vácuo',
  Exalação: 'Espelho de Prata', 'Ampola Bipartida': 'Engenheiro de Cerco',
  'Turbina de Escolta': 'Mecânico Nômade', 'Destilação a Vapor': 'Névoa Metálica',
};
const titulo = ['Chefe', 'Grupo', 'Duelo'];

export function relatorio(amostras: Amostra[], registrar: boolean) {
  const registros = new Map<string, Amostra[]>();
  const falhas: string[] = [];
  const linhas = [
    '# Balanceamento de estilos e híbridos',
    '',
    'Comparação com o combate anterior aos ajustes (c528cba9), usando as mesmas fichas, ações e sementes. Para o Alquimista, cada via ou dupla é comparada com a que ocupava a mesma posição antes da mudança de classe. Rode `npm run balancear:vias -- --registrar` para atualizar.',
    '',
    'São 30 estilos e 60 pares. Cada estilo joga 24 encontros. Cada híbrido joga 48, com cada uma das vias na liderança em metade deles. A simulação usa o equipamento inicial, ranks pelo nível e a primeira escolha de evolução. As variantes ficam ligadas nas habilidades da barra. O bot aciona a técnica, libera cargas, grava páginas e usa a dupla quando disponível.',
    '',
    'São quatro sementes por nível (80 e 100), em sala aberta. A luta termina na queda do jogador, na derrota dos oponentes ou em 14 s. O teste mede a abertura e a primeira ativação híbrida, cuja recarga é de 20 s. Não mede a partida inteira nem o desempenho de jogadores humanos.',
    '',
    '- Chefe solo contra o chefe padrão do mesmo nível.',
    '- Grupo com um Guerreiro de apoio contra esqueleto, goblin e cultista.',
    '- Duelo no Mundo contra a ficha típica da mesma classe, com lados alternados. A ficha de referência usa a barra normal, sem ativar técnicas manuais. Não é uma liga de todos contra todos.',
    '',
    'O índice vai de 0 a 100. Soma 25 pontos de base, até 25 pela fração de vida inimiga removida e até 25 pela vida preservada na equipe. Vitória ou derrota soma ou subtrai até 25, proporcionalmente ao tempo que restou. Nos grupos, cada integrante tem o mesmo peso. Os três cenários pesam igualmente. Uma nota de 50 representa igualdade de vida relativa ao esgotar o tempo. O índice não é uma porcentagem de vitórias.',
    '',
    '## Verificações',
    '',
    'A faixa de 60 a 95 detecta tanto desvantagem recorrente contra a referência quanto domínio quase imediato. O desvio entre os 90 índices deve ficar abaixo de 8,5 pontos. Em chefe e duelo, no máximo 5% das lutas podem terminar antes de um segundo. Esses critérios complementam as metas gerais.',
    '',
  ];
  for (const a of amostras) {
    const nome = a.p.nome;
    const grupo = registros.get(nome) ?? [];
    grupo.push(a);
    registros.set(nome, grupo);
    if (a.dados.length !== 3 || a.dados.some(r => !Number.isFinite(r.saldo) || !r.usou || (a.p.outra && !r.dupla))) {
      falhas.push(nome + ' sem ativação ou resultado válido');
    }
  }
  if (registros.size !== 90 || amostras.length !== 1200) throw Error('Amostra incompleta');
  const notas = [...registros.values()].map(as => nota(as.flatMap(a => a.dados)));
  const centro = media(notas);
  const desvio = Math.sqrt(media(notas.map(n => (n - centro) ** 2)));
  if (desvio >= 8.5) falhas.push('Dispersão entre as vias');
  linhas.push('Desvio entre os índices individuais de ' + fmt(referencia.desvio) + ' para ' + fmt(desvio) + ' pontos.', '',
    '| Cenário | Lutas | Tempo médio antes | Depois | Abaixo de 1 s antes | Depois |',
    '|---|---:|---:|---:|---:|---:|');
  titulo.forEach((nome, i) => {
    const antes = referencia.cenarios[i];
    if (!antes) throw Error(nome);
    const rs = amostras.flatMap(a => a.dados.slice(i, i + 1));
    if (i !== 1 && curtos(rs) > 0.05 * rs.length) falhas.push(nome + ' com excesso de lutas curtas');
    linhas.push('| ' + [nome, rs.length, fmt(antes.tempo) + ' s', fmt(media(rs.map(r => r.tempo))) + ' s', antes.curtos, curtos(rs)].join(' | ') + ' |');
  });
  linhas.push('', '## Resultados por classe', '',
    'As colunas de dano e proteção indicam bônus percentuais nos primeiros 8 s. A postura híbrida substitui a principal nesse período. A recarga indicada é a da ativação. As reações condicionais têm seus próprios intervalos.', '');
  const anterior: Record<string, number> = referencia.indices;
  for (const [classe, def] of CONTEUDO.classes) {
    linhas.push('### ' + def.nome, '', '| Estilo ou dupla | Antes | Depois | Chefe | Grupo | Duelo | Dano | Proteção | Recarga |',
      '|---|---:|---:|---:|---:|---:|---:|---:|---:|');
    for (const [nome, am] of registros) {
      const p = am[0]?.p;
      if (!p || p.classe !== classe) continue;
      const perfil = p.outra ? AJUSTES_DUPLAS[nome] : AJUSTES_VIAS[p.via];
      const antes = anterior[nomeNaReferencia[nome] ?? nome];
      if (!perfil || antes === undefined) throw Error(nome);
      const rs = am.flatMap(a => a.dados);
      if (rs.length !== (p.outra ? 48 : 24) || new Set(am.map(a => a.p.via)).size !== (p.outra ? 2 : 1)) throw Error('Cobertura de ' + nome);
      const pontos = nota(rs);
      if (pontos < 60 || pontos > 95) falhas.push(nome + ' com ' + fmt(pontos));
      const cenarios = titulo.map((_, i) => fmt(nota(rs.filter((_, j) => j % 3 === i))));
      const recarga = 'recargaMs' in perfil ? perfil.recargaMs : 20000;
      linhas.push('| ' + [nome, fmt(antes), fmt(pontos), ...cenarios, String(perfil.dano) + '%', String(perfil.protecao) + '%', fmt(recarga / 1000) + ' s'].join(' | ') + ' |');
    }
    linhas.push('');
  }
  if (registrar) writeFileSync('docs/BALANCEAMENTO-VIAS.md', linhas.join('\n'));
  console.log('90 perfis, 3600 encontros. Desvio ' + fmt(desvio) + '.');
  if (falhas.length) throw Error([...new Set(falhas)].join(', '));
}
