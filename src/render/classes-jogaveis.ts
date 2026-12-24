// As classes jogáveis e a arma de cada uma enquanto a mão está vazia (D-067; marco 27, D-126; marco 60, D-215).
// 06/12/2026: saiu de render/modelos com o desenho 2D (as proporções do boneco vetorial foram junto).

export const ARMA_DE_CLASSE = {
  necromante: { arma: 'cajado', secundaria: null },
  aventureiro: { arma: 'garras', secundaria: null },
  guerreiro: { arma: 'machado', secundaria: 'escudo' },
  mago: { arma: 'tomo', secundaria: null },
  arqueiro: { arma: 'arco', secundaria: null },
  alquimista: { arma: 'ombreira', secundaria: null },
  tecnoartifice: { arma: 'nucleo', secundaria: null },
} as const satisfies Readonly<Record<string, { arma: string; secundaria: string | null }>>;

export type ClasseJogavel = keyof typeof ARMA_DE_CLASSE;

export const ehClasseJogavel = (modelo: string): modelo is ClasseJogavel => Object.hasOwn(ARMA_DE_CLASSE, modelo);

/** O modelo do jogador sem classe (a arena sem bolsa). */
export const MODELO_JOGADOR: ClasseJogavel = 'aventureiro';
