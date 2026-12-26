// A mira de precisão em dados (26/12/2026, D-251). A skill de classe do Arqueiro com o campo `precisao` sai como um tiro
// mirado numa linha (combat/mira-de-precisao.ts), faz no alvo o efeito da `forma` dela (combat/tiros-de-precisao.ts) e
// deixa a mesma forma na corda para os próximos `cargas` básicos (combat/flechas.ts). O código lê a forma, nunca o id.

import type { Leitor, Objeto } from '../core/validar';
import { formulaValida } from './dados';

/**
 * O que o tiro faz de único:
 * - `arremesso`: joga longe o corpo atingido, que derruba quem está atrás;
 * - `leque`: abre-se em cone a partir do primeiro atingido;
 * - `olho`: voa devagar soltando ondas do elemento e estoura numa onda maior;
 * - `pavio`: gruda, queima o pavio e explode empurrando;
 * - `corrente`: prende e marca a presa e puxa a corrente até os vizinhos dela;
 * - `heranca`: atravessa a linha toda com o elemento da última skill elemental usada.
 */
export const FORMAS_DE_PRECISAO = ['arremesso', 'leque', 'olho', 'pavio', 'corrente', 'heranca'] as const;
export type FormaDePrecisao = (typeof FORMAS_DE_PRECISAO)[number];

export interface Precisao {
  forma: FormaDePrecisao;
  /** Quantos básicos levam a ponta depois do tiro. */
  cargas: number;
  /** A fórmula do acerto direto, quando ela não é a da skill (o pavio guarda a fórmula inteira para a explosão). */
  toque?: string;
}

export function lerPrecisao(l: Leitor, v: unknown): Precisao | undefined {
  if (v === undefined) return undefined;
  const o: Objeto = l.objeto(v, 'precisao');
  const p: Precisao = { forma: l.opcao(o, 'forma', FORMAS_DE_PRECISAO), cargas: l.numero(o, 'cargas', { min: 1, max: 6, inteiro: true }) };
  if (o.toque !== undefined) {
    p.toque = l.texto(o, 'toque');
    if (!formulaValida(p.toque)) l.erro(`precisao: fórmula do toque inválida: ${p.toque}`);
  }
  for (const k of Object.keys(o)) if (!['forma', 'cargas', 'toque'].includes(k)) l.erro(`precisao: campo desconhecido "${k}"`);
  return p;
}
