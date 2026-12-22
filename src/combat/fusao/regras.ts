// Marco 50 (21/11/2026, D-196): os números da alquimia (balance.json, bloco `alquimia`). O par divide 112% em duas
// funções e o trio 130% em três; a ressonância só vale com todos os pares harmônicos, e cada par instável encarece.
// A compreensão é o uso que a skill precisa antes de entrar numa fórmula. Puro.

export interface RegraDaMistura {
  /** O poder total (%) dividido pelas funções. */
  orcamentoPct: number;
  /** Multiplicadores do maior custo e da maior recarga entre as partes. */
  custo: number;
  recarga: number;
  /** Quantas runas elementais cabem (encaixes). */
  runas: number;
}

export interface RegrasAlquimia {
  raizes: {
    terra: { criaturaMs: number; pvpMs: number };
    fogo: { avisoMs: number; raio: number; alvos: number; danoPct: number };
    gelo: { duracaoMs: number; lentidaoMs: number; lentidaoPct: number };
    raio: { raio: number; golpePct: number; tetoPct: number };
    veneno: { danoPct: number; duracaoMs: number };
    sagrado: { raio: number; curaPct: number; tetoPct: number };
    psiquico: { duracaoMs: number };
    vento: { tolerancia: number };
  };
  extraordinarias: {
    floresta: { raio: number; alvos: number; danoPct: number };
    supernova: { avisoMs: number; raio: number; danoPct: number; alvos: number };
    retorno: { janelaMs: number };
    pacto: { duracaoMs: number; alcance: number; curaPct: number; tetoPct: number };
    fortaleza: { duracaoMs: number; placas: number; vidaPct: number; anguloGraus: number };
    coroa: { duracaoMs: number; lentidaoPct: number; lentidaoMs: number };
  };
  rituais: {
    formas: Record<import('./fenomenos').Familia, { raio: number; avisoMs: number; alvos: number }>;
    fogoPct: number; brasaPct: number; raioPct: number; arcoPct: number; salto: number;
    venenoPct: number; toxinaPct: number; trevasPct: number; drenoPct: number;
    amparoMs: number; pressaPct: number; vigorPct: number; miraExtra: number;
    geloPct: number; geloMs: number; psiquicoPct: number; psiquicoMs: number;
    ventoPct: number; ventoMs: number; terraPct: number; terraMs: number;
    sagradoPct: number; maxVidaPct: number; maxPvPPct: number; limiteAlvos: number;
    recargaPlenaMs: number; recargaMinPct: number; impactoMs: number;
    doacao: { rapidezMs: number; focoPct: number; alcance: number; duracaoPct: number; escudoPct: number; curaPct: number };
  };
  par: RegraDaMistura;
  trio: RegraDaMistura;
  ressonanciaPct: number;
  fenomeno: { raio: number; raioMax: number; alcanceMin: number; pulsoMs: number; vigiaMs: number; raioBusca: number; escudo: number; escudoMs: number; sifaoPct: number; suturaPct: number; detonacaoPct: number; danoBase: string };
  instavel: { custoParPct: number; custoTrioPct: number; recargaPct: number };
  /** A runa de um elemento já presente amplifica; a de um elemento novo põe a camada dele. */
  runa: { amplificaPct: number; camadaPct: number };
  compreensao: {
    /** O ganho por acerto (%), na skill comum e na fusão. */
    comumPct: number;
    fusaoPct: number;
    /** A essência da família da skill acelera (uma vez por skill). */
    essenciaPct: number;
  };
  /** A runa elemental que cai da criatura do elemento (%), na comum e no chefe. */
  dropRuna: { chancePct: number; chefePct: number };
  /**
   * Marco 52 (21/11/2026, D-198): os níveis de raridade da fusão. O 3º é o comum (o resto da chance); o 2º e o 1º têm
   * a chance base, que sobe com a Inteligência acima de 10 até o teto, e o bônus no dano, na cura e nos estados.
   */
  raridade: {
    segundo: NivelDeRaridade;
    primeiro: NivelDeRaridade;
    /** D-198: o que cada tentativa anterior da mesma fórmula soma à chance (%), até o teto. */
    tentativa: { segundoPct: number; primeiroPct: number; segundoTetoPct: number; primeiroTetoPct: number };
  };
  /** D-198: a compreensão adiantada (%) por vez que a skill foi consumida, ao reaprendê-la. */
  reaprender: { compreensaoPorVezPct: number };
}

export interface NivelDeRaridade {
  bonusPct: number;
  chancePct: number;
  porIntPct: number;
  maxPct: number;
}

/** O bônus (%) do nível de raridade no dano, na cura e na força dos estados. */
export function bonusDaRaridade(r: Pick<RegrasAlquimia, 'raridade'>, raridade: 1 | 2 | 3): number {
  return raridade === 1 ? r.raridade.primeiro.bonusPct : raridade === 2 ? r.raridade.segundo.bonusPct : 0;
}
