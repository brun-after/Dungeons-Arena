import type { Entidade } from '../entities/entidade';
import type { ModoDeMovimento } from '../entities/movimento-estado';

const QUARTO_DE_VOLTA = Math.PI / 2;
const GIRO_POR_MS = QUARTO_DE_VOLTA / 300;

/** A mira é relativa à saída. Vários comandos na mesma direção nunca somam novas curvas de 90°. */
export function guiarDeslize(e: Entidade, dx: number, dy: number): void {
  const m = e.movimentoClasse?.modo;
  if (m?.partidaPrata === undefined || (!dx && !dy)) return;
  const x = Math.cos(m.partidaPrata), y = Math.sin(m.partidaPrata);
  const desvio = Math.atan2(x * dy - y * dx, x * dx + y * dy);
  // Ao ultrapassar o ponteiro, o ruído perto de 180° não deve inverter o lado da curva.
  if (Math.abs(desvio) > Math.PI * .97) return;
  m.desvioPrata = Math.min(QUARTO_DE_VOLTA, Math.max(-QUARTO_DE_VOLTA, desvio));
}

export function curvarDeslize(m: ModoDeMovimento, dtMs: number): void {
  if (m.partidaPrata === undefined || m.desvioPrata === undefined || m.rumoX === undefined || m.rumoY === undefined) return;
  const alvo = m.partidaPrata + m.desvioPrata;
  const delta = Math.atan2(m.rumoY, m.rumoX) - m.partidaPrata;
  const atual = m.partidaPrata + Math.atan2(Math.sin(delta), Math.cos(delta));
  const falta = alvo - atual;
  // Velocidade angular limitada, desacelerando nos últimos graus antes de alinhar.
  const passo = Math.min(dtMs * GIRO_POR_MS, Math.abs(falta) * (1 - Math.exp(-dtMs / 40)));
  const angulo = Math.abs(falta) < .001 ? alvo : atual + Math.sign(falta) * passo;
  m.rumoX = Math.cos(angulo);
  m.rumoY = Math.sin(angulo);
}

/** Conserva a origem e uma ponta móvel entre amostras, inclusive quando o deslize para num muro. */
export function prolongarRio(e: Entidade): void {
  const pontos = e.alquimia?.rio?.celulas;
  const ponta = pontos?.at(-1);
  if (!pontos || !ponta || (ponta.x === e.px && ponta.y === e.py)) return;
  const fixo = pontos.at(-2);
  if (fixo && Math.hypot(ponta.x - fixo.x, ponta.y - fixo.y) < .399) pontos.pop();
  pontos.push({ x: e.px, y: e.py });
}
