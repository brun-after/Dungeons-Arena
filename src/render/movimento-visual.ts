// Marco 40 (13/11/2026, D-164): a transparência de base do corpo desenhado. A altura do voo e do salto, a névoa e a
// montaria saem de render/movimento/corpo-movimento.ts (o ajuste do corpo), que multiplica esta transparência.

import { semVisao } from '../combat/mente';
import { ticksDe } from '../core/tempo';
import { montadoNoDruida, type Entidade, type PontoVisual } from '../entities/entidade';
import type { ModoDeJogo } from '../modos/modo';
import { relacao } from '../modos/relacao';
import type { TravessiaVisual } from './movimento/travessia-visual';
import type { MovimentoDoAtlas } from './quadros-personagem';
import type { Golpeado } from './reacao-ao-golpe';
import type { PoseDeslize } from './vivos/pose-deslize';

export const QUEDA_FRASCO_TRAMPOLIM = ticksDe(100);

/** A pose e os ajustes aplicados ao corpo vivo e ao atlas. */
export interface AjusteVisual {
  travessia?: TravessiaVisual;
  sela?: { posicao: PontoVisual; angulo: number };
  deslize?: PoseDeslize;
  propulsao?: import('./movimento/voo-artifice').PoseArtifice;
  quique?: number;
  estado?: MovimentoDoAtlas | null;
  alfa?: number;
  desdeMs?: number;
  pedra?: boolean;
  /** Altura extra do desenho, em px de mundo. */
  alturaPx: number;
  /** Inclinação na curva, em rad. */
  inclina: number;
  escala: number;
  /** Cor que tinge o desenho (null: a de sempre). */
  tinta: number | null;
  /** Soma à profundidade (o falcão no ombro fica na frente do dono). */
  zMais: number;
  modelo?: string;
  /** Giro da figura em volta do meio dela, em rad. */
  gira?: number;
  acompanhante?: Acompanhante | null;
  golpeado?: Golpeado | null;
}

/** A segunda figura do ajuste: o modelo do atlas, a posição na grade, a altura, o rumo e a tinta. */
export interface Acompanhante { modelo: string; x: number; y: number; alturaPx: number; angulo: number; tinta: number | null; parado?: boolean }

/** Vida, mana e runa acompanham a altura projetada da figura durante o voo. */
export function topoDosRotulosEmVoo(e: Entidade, topo: number, alturaProjetada: number, emTravessia = !!e.escalada): number {
  const m = e.movimentoClasse?.modo;
  return montadoNoDruida(e) || emTravessia || m?.tipo === 'voo' || m?.trampolim !== undefined ? topo - alturaProjetada : topo;
}

/** D-170: o invisível (o Arqueiro camuflado) some para o jogador hostil; o aliado o vê translúcido. */
export function sumidoPara(e: Entidade, local: Entidade | undefined, tick: number, modo: ModoDeJogo): boolean {
  // Marco 49 (21/11/2026, D-195): sem visão, todos os outros somem para o jogador.
  if (local && local.id !== e.id && semVisao(local, tick)) return true;
  return (e.invisivelAteTick > tick || !!e.movimentoClasse?.modo?.astral) && !!local && local.id !== e.id && relacao(local, e, modo) === 'hostil';
}

/** A transparência do corpo: morto apagado, invisível ou camuflado translúcido, eco do Necromante. */
export function alfaDoCorpo(e: Entidade, tick: number): number {
  if (e.morto) return 0.25;
  if (e.invisivelAteTick > tick) return 0.5;
  return e.invocacao?.necromancia === 'eco' ? 0.7 : 1;
}
