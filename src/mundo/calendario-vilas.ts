import { diaDoCiclo, type RegrasDoCiclo } from './ciclo';

/** Mantém a distribuição de pedras de retorno a cada onze dias, independente da entrada nas vilas. */
export function rodadaDaPedra(agora: number, regras: RegrasDoCiclo) {
  const dia = diaDoCiclo(agora, regras);
  return { distribuicao: dia % 11 === 0, rodada: Math.floor(dia / 11) };
}
