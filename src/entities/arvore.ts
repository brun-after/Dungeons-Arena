// 20/12/2026. A árvore conserva a aparência sorteada no talhão mesmo depois de andar.
import type CATALOGO from '../assets/cenario/catalogo.json';

import type { Entidade } from './entidade';

export function arvoreNatural(e: Pick<Entidade, 'arvore' | 'invocacao'>): boolean {
  return !!e.arvore && !e.arvore.plantada && !e.invocacao;
}

export function limiteDaArvore(alvo: Entidade): number {
  return alvo.controlador !== 'ia' ? Math.ceil(alvo.hpMax / 5) : 0;
}

export type TipoArvore = 'raivosa' | 'cacadora' | 'pacifica' | 'fujona';

export interface ArvoreViva {
  plantada?: boolean;
  plantadorId?: string;
  tipo: TipoArvore;
  modo: 'dormindo' | 'andando' | 'perseguindo' | 'fugindo';
  visual: { nome: keyof typeof CATALOGO; escala: number; x: number; y: number };
  expiraTick: number;
  proximoTick: number;
  /** Só a pacífica limita o dano a este alvo. A caçadora também o segue enquanto o vê. */
  alvoId?: string;
  agressorId?: string;
  reavaliarTick?: number;
  revidou?: boolean;
}
