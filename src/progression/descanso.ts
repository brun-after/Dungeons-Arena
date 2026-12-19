import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';

export const SONO_MAXIMO = ticksDe(480_000);
export const DURACAO_DESCANSO = ticksDe(600_000);
export const ESTAGIOS = [
  { nome: 'Sono profundo', desde: ticksDe(300_000), estudo: 30, proximo: SONO_MAXIMO },
  { nome: 'Sono tranquilo', desde: ticksDe(120_000), estudo: 20, proximo: ticksDe(300_000) },
  { nome: 'Sono leve', desde: 0, estudo: 10, proximo: ticksDe(120_000) },
] as const;

export function beneficio(e: Entidade, tick: number) {
  const sono = e.sono;
  if (sono) {
    const tempo = Math.max(0, tick - sono.inicio);
    const fase = ESTAGIOS.find(f => tempo >= f.desde) ?? ESTAGIOS[2];
    return { estudo: fase.estudo, mana: 0, fase, tempo, carga: Math.min(1, tempo / SONO_MAXIMO) };
  }
  const b = e.descanso;
  if (!b || b.fim <= tick) return null;
  const tempo = b.fim - tick;
  return { estudo: 10 * b.carga, mana: 30 * b.carga * tempo / DURACAO_DESCANSO, fase: null, tempo, carga: b.carga };
}

export function acordar(e: Entidade, tick: number) {
  if (!e.sono) return;
  const carga = Math.min(1, (tick - e.sono.inicio) / SONO_MAXIMO);
  delete e.sono;
  if (carga > 0 && (!e.descanso || e.descanso.fim <= tick || carga >= e.descanso.carga)) {
    e.descanso = { fim: tick + DURACAO_DESCANSO, carga, fracaoMana: 0 };
  }
}
