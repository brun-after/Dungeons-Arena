// A ombreira do Alquimista como camada do personagem (06/12/2026, marco 60, D-215). Não é arma de mão: é armadura
// vestida no braço direito, que cobre mais do braço quanto mais rara (o grau) e mais forte (o modelo) ela é. Aqui só
// os dados (sem three.js), para o atlas escolher a camada; a peça em 3D sai de render/vivos/ombreira-no-braco.ts.

/** A força de cada modelo (couro, latão, cobre, prata, oricalco). */
export const FORCA_DA_OMBREIRA: Readonly<Record<string, number>> = {
  ombreira: 0, ombreiralatao: 1, ombreiracobre: 2, ombreiraprata: 3, ombreiraoricalco: 4,
};

export const ehOmbreira = (modelo: string | undefined): boolean => !!modelo && Object.hasOwn(FORCA_DA_OMBREIRA, modelo);

/**
 * Quanto do braço a ombreira cobre (0 a 5): 0 só o ombro; 1 o braçal; 2 a cotoveleira; 3 o avambraço; 4 a manopla
 * (o braço inteiro); 5 o braço artificial. Metade vem da raridade, metade da força do modelo.
 */
export function coberturaDaOmbreira(modelo: string, grau: number): number {
  const forca = FORCA_DA_OMBREIRA[modelo] ?? 0;
  return Math.min(5, Math.max(0, Math.round((forca * 1.25 + grau) / 2)));
}

/** A camada do atlas (`<classe>~ombreira.<modelo>-<cobertura>`), sem o prefixo da classe. */
export const camadaDaOmbreira = (modelo: string, grau: number): string => `ombreira.${modelo}-${String(coberturaDaOmbreira(modelo, grau))}`;

/** Todas as camadas que existem (uma por modelo e cobertura que algum grau alcança). */
export function camadasDeOmbreira(): { modelo: string; cobertura: number; nome: string }[] {
  const saida = new Map<string, { modelo: string; cobertura: number; nome: string }>();
  for (const modelo of Object.keys(FORCA_DA_OMBREIRA)) {
    for (let grau = 0; grau <= 5; grau++) {
      const nome = camadaDaOmbreira(modelo, grau);
      saida.set(nome, { modelo, cobertura: coberturaDaOmbreira(modelo, grau), nome });
    }
  }
  return [...saida.values()];
}
