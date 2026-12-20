// A simulação e o desenho usam a mesma distância, inclusive ao entrar no meio do movimento pela rede.
export const ARCO_DO_BALANCO = 5;
export function balancoDaCorda(m: { restante?: number; comprimentoCorda?: number }, total = 0) {
  const andou = Math.max(0, (m.comprimentoCorda ?? total) - (m.restante ?? 0));
  const arco = Math.floor(andou / ARCO_DO_BALANCO);
  const u = andou / ARCO_DO_BALANCO - arco;
  return { arco, u, andou, impulso: u >= 0.25 && u <= 0.75 };
}
