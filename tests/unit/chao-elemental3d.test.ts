// O chão tomado por um elemento na cena 3D (14/12/2026, D-226): a placa nasce no lugar do campo, segue o relevo e
// some quando o campo acaba; o que sobe do chão (as chamas do fogo) entra na malha das subidas.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { CampoTatico } from '../../src/combat/estado-tatico';
import { ChaosElementais3d } from '../../src/render/cena3d/chao-elemental3d';

const campo = (id: number, elemento: NonNullable<CampoTatico['elemento']>, ateTick = 600): CampoTatico => ({
  id, tipo: 'amaldicoado', elemento, donoId: 'a', equipe: 'a', x: 10, y: 10, raio: 2, ateTick, proximoPulso: 0, intervaloTicks: 60, efeito: null,
});

describe('chão elemental na cena 3D', () => {
  it('põe a placa no chão com relevo e a tira quando o campo acaba', () => {
    const cena = new THREE.Scene();
    const chaos = new ChaosElementais3d(cena, (x) => x * 0.1);
    chaos.quadro([campo(1, 'fogo')], 0, 1000, 0);
    expect(chaos.contagem()).toBe(1);
    const placa = cena.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh));
    if (!placa) throw new Error('sem placa');
    const pos = placa.geometry.getAttribute('position');
    // O relevo sobe com x: a ponta da direita fica mais alta que a da esquerda.
    expect(pos.getY(pos.count - 1)).toBeGreaterThan(pos.getY(0));
    const subidas = cena.children.find((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);
    expect(subidas?.count).toBeGreaterThan(0);
    chaos.quadro([campo(1, 'fogo', 0)], 10, 2000, 0);
    expect(chaos.contagem()).toBe(0);
    expect(cena.children.filter((o) => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh))).toHaveLength(0);
    chaos.destruir();
  });

  it('a muralha não vira chão e o vento não solta nada que suba', () => {
    const cena = new THREE.Scene();
    const chaos = new ChaosElementais3d(cena, () => 0);
    chaos.quadro([{ ...campo(2, 'terra'), tipo: 'muralha' }, campo(3, 'vento')], 0, 0, 0);
    expect(chaos.contagem()).toBe(1);
    expect(cena.children.find((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh)?.count).toBe(0);
    chaos.destruir();
  });
});
