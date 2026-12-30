import { encontros, lutar, type Encontro, type Luta } from './combate';
import { planos, type Plano } from './fichas';

export const niveis = [30,40,60] as const;
export const perfis = ['basica','especializada','otimizada'] as const;
export const sementesTeste = [0,1,2,3,4,5] as const;

function ensaio(p: Plano, id: number, provas: readonly Encontro[], sementes: number[]) {
  const lutas = sementes.map((s,i) => {
    const encontro = provas[i % provas.length];
    if (!encontro) throw Error('Encontro ausente');
    return lutar(p,encontro,s).luta;
  });
  return { id, p, lutas, nota: lutas.reduce((a,l) => a + l.pontos,0) / lutas.length };
}

type Candidato = ReturnType<typeof ensaio>;
function ordenar(a: Candidato, b: Candidato) {
  return b.nota - a.nota || a.id - b.id;
}

/** Os índices 0–5 são reservados para o teste. Um único vencedor por classe,
 * nível e perfil, congelado antes da primeira avaliação de validação. */
export function comparar(classe: string, nivel: typeof niveis[number]) {
  const { inicial, focados, pares } = planos(classe,nivel);
  const cenarios = encontros.filter(c => c.nivel === nivel);
  const provas = cenarios.filter(c => c.inimigos > nivel);
  const todos = [inicial,...focados,...pares].map((p,i) => ensaio(p,i,provas,[100,101]));
  const basica = todos[0];
  if (!basica) throw Error(classe);
  const especialistas = todos.slice(1,1 + focados.length).sort(ordenar).slice(0,2);
  const alternativas = todos.slice(1 + focados.length).sort(ordenar).slice(0,4);
  const finalistas = [basica,...especialistas,...alternativas].map(({p,id}) => ensaio(p,id,provas,[102,103,104,105])).sort(ordenar);
  const especial = finalistas.find(f => f.id > 0 && f.id <= focados.length);
  const melhor = finalistas[0];
  if (!especial || !melhor) throw Error('Finalistas insuficientes');
  const escolhidas = { basica, especializada: especial, otimizada: melhor };
  const validacao = perfis.map(perfil => {
    const { p, id } = escolhidas[perfil];
    const resultados = cenarios.flatMap(c => sementesTeste.map(s => lutar(p,c,s)));
    const ficha = resultados[0]?.ficha;
    if (!ficha) throw Error('Sem avaliação');
    return { perfil, id, ficha, lutas: resultados.map(r => r.luta) };
  });
  return { classe, nivel, todos, finalistas, validacao };
}

export type Comparacao = ReturnType<typeof comparar>;
export function resumo(lutas: Luta[]) {
  const vitorias = lutas.filter(l => l.resultado === 'vitoria');
  const mortes = lutas.filter(l => l.resultado === 'morte').length;
  return { vitorias: vitorias.length, mortes, limite: lutas.length - vitorias.length - mortes,
    pontos: lutas.reduce((s,l) => s + l.pontos,0) / lutas.length };
}
