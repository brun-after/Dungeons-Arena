import catalogo from './armas.json';
export const armaPorBasico = new Map(Object.entries(catalogo.armas).map(([id,arma]) =>
  [arma.basico,{id,familia:arma.familia}] as const));
const familias = new Map(Object.entries(catalogo.armas).map(([id,arma]) => [id,arma.familia]));
/** A família da arma (`lamina`, `arco`, `tomo`, `cajado`...), ou null se o id não é de uma arma. */
export const familiaDaArma = (id: string | null | undefined): string | null => (id ? familias.get(id) ?? null : null);
