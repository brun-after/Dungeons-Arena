// As regras de XP e de nível (`balance.xp`, §2.12). 23/12/2026 (D-235): saíram do contexto com a curva nova.

/**
 * 23/12/2026 (D-235): a curva do 1 ao 100 (progression/curva-xp.ts), em abates de um comum do nível do jogador. O comum
 * vale `xpDoComum` no nível 1 e `crescimentoPct`% a mais por nível (o mesmo de toda criatura); sair do nível n custa
 * `abatesIniciais + abatesPorNivel × (n − 1)` desses abates.
 */
export interface CurvaXp { xpDoComum: number; crescimentoPct: number; abatesIniciais: number; abatesPorNivel: number }

export interface RegrasDoXp {
  /** A curva da Campanha. O modo pode ter o próprio `abatesPorNivel` (o Mundo): leia sempre por `curvaDeXp(ctx)`. */
  curva: CurvaXp;
  decaimentoAntifarm: number;
  criaturasInferiores: { niveisPorMeiaVida: number; xpMinimo: number };
  /** D-235: cada nível que a criatura está acima do jogador rende `bonusPorNivelPct`% a mais, até `bonusMaxPct`%. */
  criaturasSuperiores: { bonusPorNivelPct: number; bonusMaxPct: number };
  /** D-235: um abate rende no máximo esta % do XP do nível de quem o recebe (o chefe muito acima não pula níveis). */
  tetoPorAbatePct: number;
  /** D-235: o contrato do Mundo soma esta % do XP do nível da região, para valer a pena também no nível alto. */
  contratoPctDoNivel: number;
  nivelMax: number;
  pontosPorNivel: number;
  /** Marco 28 (D-127): a partir de cada nível, quantos pontos de atributo cada nível dá (substitui `pontosPorNivel`). */
  pontosPorFaixa: { aPartirDe: number; pontos: number }[];
  /** Marco 28 (D-127): o nível em que as curvas de classe (aura, falcão, extra) chegam ao máximo. */
  nivelPlenoDasClasses: number;
  /** Aumento automático de HP base por nível acima do 1º. */
  hpPorNivel: number;
  /**
   * 16/11/2026 (D-184): o XP do abate fica no chão como uma luz só do dono (progression/orbe-xp.ts). `raioColeta`:
   * a distância (Chebyshev, células) em que ele a pega; `prazoMs`: quanto ela fica; `brilhoRefPct`: a % do XP do
   * nível do dono que acende a luz por inteiro; `sorte`: as chances (da menor para a maior) de o inimigo abaixo do
   * nível de quem pega render o multiplicador.
   */
  orbe: { raioColeta: number; prazoMs: number; brilhoRefPct: number; sorte: { chancePct: number; multiplicador: number }[] };
}
