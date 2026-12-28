// O mesmo limiar da cena 3D, sem precisar importar Three no cliente 2D.
export const TOCHA_ACENDE = [0.06, 0.15] as const;

/** Uma fonte fora da tela ainda pode iluminar a borda. */
export function alcancaVista(x: number, y: number, raio: number, vista: readonly [number, number, number, number]): boolean {
  return x + raio >= vista[0] && x - raio <= vista[2] && y + raio >= vista[1] && y - raio <= vista[3];
}
