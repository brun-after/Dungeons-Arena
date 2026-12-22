import type { Bomba, Formula, Preparo } from '../../../combat/alquimista/tipos';
import { posicaoNoPasso } from '../../../entities/entidade';
import { origemTracao } from '../../../combat/alquimista/tracao';
import { buscarEntidade, type EstadoJogo } from '../../../core/estado';
import type { UltimateAlquimica } from '../../../combat/alquimista/ultimates-tipos';
import { ticksDe } from '../../../core/tempo';

export const FATOR_FRASCO_ETER = 5;
export const COR_CONTROLE = { atrair: 0x56e5ff, repelir: 0xffaf4f };
export const SOLTAR_FRASCO = 0.58;
const CRESCER = ticksDe(1500);
const QUEBRAR = ticksDe(480);
const suave = (t: number) => t*t*(3-2*t);

/** O voo ocupa o fim da conjuração, de modo que o choque coincide com o primeiro tick do núcleo. */
export function arremessoDeEter(progresso: number) {
  const fase = (inicio:number, fim:number) => suave(Math.min(1,Math.max(0,(progresso-inicio)/(fim-inicio))));
  const formar = fase(0,0.34), erguer = fase(0.04,0.39), impulso = fase(0.40,SOLTAR_FRASCO);
  const voo = Math.min(1,Math.max(0,(progresso-SOLTAR_FRASCO)/(1-SOLTAR_FRASCO)));
  return {
    formar, voo,
    altura: 0.77 + 0.86*erguer - 0.17*impulso,
    frente: 0.33 + 0.30*Math.sin(Math.PI*erguer) - 0.38*erguer + 0.47*impulso,
    inclinacao: -0.38*erguer + 0.72*impulso,
    tronco: (-0.29*erguer + 0.57*impulso + 0.16*fase(SOLTAR_FRASCO,0.72))*(1-fase(0.72,1)),
    pegar: fase(0,0.12)*(1-fase(0.72,1)),
    seguir: fase(SOLTAR_FRASCO,0.78),
  };
}

export const TINTA: Record<Formula,number> = {
  eter:0x9961ed, resina:0xb1bb47, fulminato:0xff621c, mercurio:0x76d4d9, cristal:0xde62af, oleo:0x528ae6, enxofre:0xf6b839,
};
export const cores = (p: Preparo): [number, number] => [TINTA[p.a],p.b ? TINTA[p.b] : 0xffe0a0];
export const borda = (u: UltimateAlquimica): number => TINTA[u.a === 'eter' ? u.b : u.a];
/** O frasco acompanha o ombro durante o passo do aliado ou o impulso da vítima. */
export function hospedeiroDoFrasco(s: EstadoJogo, b: Bomba, tick: number) {
  if (!b.presa) return;
  const alvo = buscarEntidade(s,b.presa);
  if (!alvo || alvo.morto) return;
  return b.transportada ? posicaoNoPasso(alvo) : origemTracao(alvo,tick);
}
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
  const idade = Math.max(0,tick-u.inicio);
  const abertura = suave(Math.min(1,idade/CRESCER));
  const escala = Math.min(0.04+0.96*abertura, Math.max(0.04,(1-t)*8));
  const quebra = Math.min(1,idade/QUEBRAR);
  return { t, escala, quebra, giro: t*(4+8*t), raio: escala*u.raio*0.205, altura: 0.51+1.76*escala };
}
