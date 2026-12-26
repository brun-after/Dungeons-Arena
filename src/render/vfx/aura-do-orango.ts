// Os golpes do Druida de skin Orango na aura do animal (26/12/2026, D-248). As assinaturas das formas, das quimeras e dos
// ataques delas (`forma_<animal>`, `fera_<animal>_<n>`, `peca_<animal>`) ficam como são; o que troca é a cor: tudo cai na
// rampa da aura (o laranja do urso, o prata azulado do lobo), pela mesma transmutação das ligas (transmutacao.ts). Só
// desenho: a regra não sabe da skin.

import type { AssinaturaVisual } from '../../combat/assinaturas-visuais';
import { ANIMAIS, type Animal } from '../../combat/druida/dados';
import type { Entidade } from '../../entities/entidade';
import { CORES_DA_AURA } from '../vivos/druida/orango/aura';
import { comSkinOrango } from '../vivos/druida/modelo-da-forma';
import type { Troca } from './transmutacao';

const DO_ANIMAL = /^(?:forma|fera|peca)_([a-z]+)/;
const trocas = new Map<Animal, Troca>();

/** O animal da assinatura, se ela é das formas do Druida. */
export function animalDaAssinatura(nome: AssinaturaVisual): Animal | null {
  const achado = DO_ANIMAL.exec(nome)?.[1];
  return ANIMAIS.find((a) => a === achado) ?? null;
}

/** A troca de cor da assinatura quando o autor é o Orango (null: os efeitos de sempre). */
export function trocaDaAura(nome: AssinaturaVisual, autor: Entidade | undefined): Troca | null {
  const animal = animalDaAssinatura(nome);
  if (!animal || !autor || !comSkinOrango(autor)) return null;
  let t = trocas.get(animal);
  if (!t) {
    const { rampa } = CORES_DA_AURA[animal];
    trocas.set(animal, t = { de: 'fisico', para: 'fisico', liga: { cor: rampa[2] ?? 0xffffff, rampa, materia: {}, brilho: false } });
  }
  return t;
}
