// A cor e o fogo da aura do Guerreiro (08/11/2026, D-138), lidos pelos filetes do pulso (efeitos-dominio.ts).
// 13/12/2026 (D-224): a área no chão (o disco que acendia e as faixas que se fechavam sobre o Guerreiro, formando um
// círculo em volta dele) saiu; a aura de ira se vê na fumaça vermelha do Frenesi (efeitos-classe.ts).

/**
 * A cor da aura pela Bravura (o ciclo do amarelo ao vermelho): amarela no 25, laranja no 50, vermelha do 75 em diante
 * (mais funda no 100). Entre os marcos, a mistura.
 */
const CORES_DA_BRAVURA: readonly (readonly [number, number])[] = [[25, 0xffd86b], [50, 0xff9a3c], [75, 0xe8402a], [100, 0xc81e1e]];

export function corDaAura(bravura: number): number {
  const [primeiro] = CORES_DA_BRAVURA;
  if (!primeiro || bravura <= primeiro[0]) return primeiro?.[1] ?? 0xffd86b;
  for (let i = 1; i < CORES_DA_BRAVURA.length; i++) {
    const a = CORES_DA_BRAVURA[i - 1];
    const b = CORES_DA_BRAVURA[i];
    if (!a || !b || bravura > b[0]) continue;
    const t = (bravura - a[0]) / (b[0] - a[0]);
    const canal = (desloc: number) => Math.round(((a[1] >> desloc) & 0xff) * (1 - t) + ((b[1] >> desloc) & 0xff) * t);
    return (canal(16) << 16) | (canal(8) << 8) | canal(0);
  }
  return CORES_DA_BRAVURA[CORES_DA_BRAVURA.length - 1]?.[1] ?? 0xc81e1e;
}

/**
 * Com a Bravura 75+, quem está dentro da aura parece pegar fogo: quanto menor a diferença de nível para o Guerreiro,
 * mais (1 no mesmo nível, caindo até 0,15 a 15 níveis ou mais de distância).
 */
export function fogoNaAura(nivelGuerreiro: number, nivelAlvo: number): number {
  return Math.max(0.15, 1 - Math.abs(nivelGuerreiro - nivelAlvo) / 15);
}
