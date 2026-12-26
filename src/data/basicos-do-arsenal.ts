import catalogo from './armas.json';
type Voo = 'aura' | 'flecha';
export interface ArmaDoGolpe { id: string; familia: string; /** D-251 (26/12/2026): o que o Arqueiro dispara com ela. */ voo?: Voo }
export const armaPorBasico = new Map<string, ArmaDoGolpe>(Object.entries(catalogo.armas).map(([id,arma]) =>
  [arma.basico,{id,familia:arma.familia}] as const));
const voos: Readonly<Record<string,{ nome: string; voo?: string }>> = catalogo.arremesso.armas, daFamilia: Readonly<Record<string,{ voo?: string }>> = catalogo.arremesso.familias;
for (const [id, arma] of Object.entries(catalogo.armas)) {
  const voo = voos[id]?.voo ?? daFamilia[arma.familia]?.voo;
  if (voo) armaPorBasico.set('arremesso_' + arma.basico, { id, familia: arma.familia, voo: voo as Voo });
}
const familias = new Map(Object.entries(catalogo.armas).map(([id,arma]) => [id,arma.familia]));
/** A família da arma (`lamina`, `arco`, `tomo`, `cajado`...), ou null se o id não é de uma arma. */
export const familiaDaArma = (id: string | null | undefined): string | null => (id ? familias.get(id) ?? null : null);
