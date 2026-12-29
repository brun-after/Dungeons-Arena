import { CLIPES_DA_FERA } from './feras-vivas';
import type { EstadoPersonagem } from '../quadros-personagem';

/**
 * Os golpes de cada tipo de arma (o primeiro é o do atlas, tools/sprites/receitas.ts VARIANTES). Marco 37
 * (05/11/2026): golpes seguidos alternam entre as variações (corte da direita, corte da esquerda, golpe de cima), para
 * a luta não repetir o mesmo movimento.
 */
export const GOLPES: Readonly<Partial<Record<EstadoPersonagem, readonly string[]>>> = {
  golpeCorte: ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Attack'],
  golpePesado: ['Sword_Attack', 'Sword_Regular_B'],
  golpeEsmagar: ['TreeChopping_Loop', 'Sword_Attack'],
  golpeLeve: ['Melee_Hook', 'Punch_Cross'],
  golpeEstocada: ['Punch_Jab', 'Punch_Cross'],
  golpeDisparo: ['Pistol_Shoot'],
  golpeArremesso: ['OverhandThrow'],
  golpeGiro: ['Sword_Regular_A'],
};
/** As variações do golpe genérico (a classe sem arma de tipo conhecido, os chefes) pelo clipe principal. */
export const VARIACOES: Readonly<Record<string, readonly string[]>> = {
  Sword_Attack: ['Sword_Attack', 'Sword_Regular_A', 'Sword_Regular_B'],
  Punch_Cross: ['Punch_Cross', 'Punch_Jab', 'Melee_Hook'],
  // Marco 40 (14/11/2026): o lobo e o urso alternam os três golpes deles (a mordida, a patada, a mordida que sacode; o
  // urso: o peso das duas patas, o gancho de lado e os golpes de pé).
  [CLIPES_DA_FERA.golpe]: [CLIPES_DA_FERA.golpe, CLIPES_DA_FERA.golpe2, CLIPES_DA_FERA.golpe3],
};
/** A preparação das magias: as mãos sobem e carregam durante a conjuração (o lançamento é o golpe da classe). */
export const PREPARO_DA_MAGIA = 'Spell_Simple_Enter';
/** A duração dos ciclos no atlas (quadros × ms, quadros-personagem.ts): o modelo anda no mesmo passo. */
export const CICLO_MS: Readonly<Partial<Record<EstadoPersonagem, number>>> = {
  parado: 880, andar: 760, conjurar: 660, andarConjurar: 660, morte: 660, correr: 460, saltar: 520, voar: 900, montar: 900,
};
/**
 * Marco 40 (13/11/2026): os clipes do movimento da classe (os mesmos do atlas, tools/sprites/receitas.ts MOVIMENTOS); a
 * fera corre com o galope dela. Sem o clipe no modelo, vale o estado de reserva (SEM_PASSO).
 */
export const CLIPES_DO_MOVIMENTO: Readonly<Partial<Record<EstadoPersonagem, readonly string[]>>> = {
  correr: ['Sprint_Loop', CLIPES_DA_FERA.correr], saltar: ['Jump_Loop'], voar: ['Voo_Arcano', 'Swim_Fwd_Loop'], montar: ['Driving_Loop'],
};
