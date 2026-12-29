/** Converte os prazos dos poderes e passivas para o relógio do destino.
 * Na bagagem do Mundo, o relógio intermediário começa em zero na saída. */
export function recargasDeItensAoViajar(
  recargas: Record<string, number> | undefined, origem: number, destino: number,
): Record<string, number> | undefined {
  if (!recargas) return;
  const pendentes = Object.entries(recargas).filter(([, fim]) => fim > origem);
  return pendentes.length ? Object.fromEntries(pendentes.map(([id, fim]) => [id, destino + (fim - origem)])) : undefined;
}
