import type { Bomba, Formula, Preparo } from '../../../combat/alquimista/tipos';
import type { UltimateAlquimica } from '../../../combat/alquimista/ultimates-tipos';

export const TINTA: Record<Formula,number> = {
  eter:0x9961ed, resina:0xb1bb47, fulminato:0xff621c, mercurio:0x76d4d9, cristal:0xde62af, oleo:0x528ae6, enxofre:0xf6b839,
};
export const cores = (p: Preparo): [number, number] => [TINTA[p.a],p.b ? TINTA[p.b] : 0xffe0a0];
export const borda = (u: UltimateAlquimica): number => TINTA[u.a === 'eter' ? u.b : u.a];
export function alturaBomba(b: Bomba,tick: number): number {
  if (b.presa) return 1.25;
  if (b.captura !== undefined) return 1.9 + 0.34*Math.sin(tick/8+b.id);
  if (b.fixada || tick >= b.chegada) return 0.18;
  const progresso = (tick-b.desdeTick)/Math.max(1,b.chegada-b.desdeTick);
  const h = b.fragmento ? 0.58 : 1.2;
  return 0.18 + 4*h*progresso*(1-progresso) + (b.fragmento?0.55:0.95)*(1-progresso);
}
export function faseNucleo(u: UltimateAlquimica, tick: number) {
  const duracao = Math.max(1,(u.repetir ?? u.fim)-u.inicio);
  const t = Math.min(1,Math.max(0,(tick-u.inicio)/duracao));
  const escala = Math.max(0.05,Math.min(1,t*5.5,(1-t)*8));
  return { t, escala, giro: t*(4+8*t), raio: escala*u.raio*0.205 };
}
