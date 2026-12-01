import catalogo from './armas.json';
export const armaPorBasico = new Map(Object.entries(catalogo.armas).map(([id,arma]) =>
  [arma.basico,{id,familia:arma.familia}] as const));
