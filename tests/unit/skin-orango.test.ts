// A skin Orango do Druida (26/12/2026, D-248): o modelo de cada forma, o corvo que vira fumaça e a cor dos golpes.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ANIMAIS } from '../../src/combat/druida/dados';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import type { Entidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { trocaDaAura } from '../../src/render/vfx/aura-do-orango';
import { CLASSES } from '../../src/render/vivos/classes-vivas';
import { CORES_DA_AURA, tomAstral } from '../../src/render/vivos/druida/orango/aura';
import { emFumaca } from '../../src/render/vivos/druida/orango/fumaca';
import { SKIN_ORANGO } from '../../src/render/vivos/druida/orango/skin';
import { modeloDaForma } from '../../src/render/vivos/druida/modelo-da-forma';
import { posarNaSela } from '../../src/render/vivos/sela';
import { CONTEUDO } from '../apoio/fases';

function druida(skin?: string): Entidade {
  const classe = CONTEUDO.classes.get('aventureiro');
  if (!classe) throw new Error('aventureiro ausente');
  const e = criarJogador(classe, 'd', 1, 1, BALANCE_PADRAO);
  if (skin) e.aparencia = { arma: null, secundaria: null, ...e.aparencia, skin } as NonNullable<Entidade['aparencia']>;
  return e;
}

describe('skin Orango', () => {
  it('tem um modelo registrado para cada forma pura, quimera e gigante', () => {
    const e = druida(SKIN_ORANGO);
    expect(modeloDaForma(e, 0)).toBeNull();
    expect(CLASSES[`skin:${SKIN_ORANGO}`]).toBeDefined();
    for (const corpo of ANIMAIS) for (const doador of [null, ...ANIMAIS.filter((a) => a !== corpo)]) for (const gigante of [false, true]) {
      Object.assign(e, { formaCorpo: corpo, formaDoador: doador, giganteAteTick: gigante ? 100 : null });
      const modelo = modeloDaForma(e, 0) ?? '';
      expect(modelo).toMatch(/:orango$/);
      expect(CLASSES[modelo], modelo).toBeDefined();
    }
  });

  it('na Revoada pura é só o bando; com doador ou gigante, o Homem-corvo que vira fumaça', () => {
    const e = druida(SKIN_ORANGO);
    e.formaCorpo = 'revoada';
    expect(modeloDaForma(e, 0)).toBe('forma:revoada:orango');
    expect(CLASSES['forma:revoada:orango']?.aoPosar).toBeUndefined();
    e.formaDoador = 'falcao';
    expect(CLASSES[modeloDaForma(e, 0) ?? '']?.aoPosar).toBeDefined();
    e.formaDoador = null;
    e.giganteAteTick = 100;
    expect(CLASSES[modeloDaForma(e, 0) ?? '']?.aoPosar).toBeDefined();
  });

  it('sem a skin, e no disfarce da poção, nada muda', () => {
    const sem = druida(), com = druida(SKIN_ORANGO);
    sem.formaCorpo = com.formaCorpo = 'revoada';
    sem.formaDoador = 'urso';
    expect(modeloDaForma(sem, 0)).toBe('forma:revoada');
    com.formaPocao = { animal: 'cervo', ateTick: 10 };
    expect(modeloDaForma(com, 0)).toBe('forma:cervo');
  });

  it('o corvo é fumaça andando e corpo parado, atacando, conjurando ou atingido', () => {
    expect(emFumaca({ estado: 'andar' })).toBe(true);
    expect(emFumaca({ estado: 'correr' })).toBe(true);
    for (const estado of ['parado', 'golpe', 'andarGolpe', 'conjurar', 'andarConjurar', 'morte'] as const) expect(emFumaca({ estado }), estado).toBe(false);
    const golpeado = (desdeMs: number) => ({ estado: 'andar', golpeado: { desdeMs } }) as Parameters<typeof emFumaca>[0];
    expect(emFumaca(golpeado(80))).toBe(false);
    expect(emFumaca(golpeado(5000))).toBe(true);
  });

  it('os golpes das formas saem na aura do animal, só para quem veste a skin', () => {
    const e = druida(SKIN_ORANGO);
    expect(trocaDaAura('fera_urso_1', e)?.liga?.rampa).toEqual(CORES_DA_AURA.urso.rampa);
    expect(trocaDaAura('forma_lobo', e)?.liga?.rampa).toEqual(CORES_DA_AURA.lobo.rampa);
    expect(trocaDaAura('forma_espectral', e)).toBeNull();
    expect(trocaDaAura('relampago', e)).toBeNull();
    expect(trocaDaAura('fera_urso_1', druida())).toBeNull();
    expect(trocaDaAura('fera_urso_1', undefined)).toBeNull();
    expect(tomAstral('forma:lobo', 'lobo')).toBeUndefined();
    expect(tomAstral('forma:lobo:orango', 'lobo')).toBe(CORES_DA_AURA.lobo.rampa[2]);
  });

  it('fora da sela, a perna guarda o tamanho da postura e só a que a sela escondeu volta', () => {
    const raiz = new THREE.Group(), curta = new THREE.Bone(), escondida = new THREE.Bone();
    curta.name = 'thigh_l';
    curta.scale.setScalar(0.56);
    escondida.name = 'thigh_r';
    escondida.scale.setScalar(0.001);
    raiz.add(curta, escondida);
    posarNaSela(raiz, false, new THREE.OrthographicCamera());
    expect(curta.scale.x).toBe(0.56);
    expect(escondida.scale.x).toBe(1);
  });
});
