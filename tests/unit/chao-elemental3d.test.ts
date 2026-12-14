// O chão tomado por um elemento na cena 3D (14/12/2026, D-226): a placa nasce no lugar do campo ou da marca da
// entrega, segue o relevo e some aos poucos quando sai; o que sobe do chão (as chamas do fogo) entra na malha das subidas.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { CampoTatico } from '../../src/combat/estado-tatico';
import { areasDosCampos, ChaosElementais3d, type AreaNoChao3d } from '../../src/render/cena3d/chao-elemental3d';

const campo = (id: number, elemento: NonNullable<CampoTatico['elemento']>, ateTick = 600): CampoTatico => ({
  id, tipo: 'amaldicoado', elemento, donoId: 'a', equipe: 'a', x: 10, y: 10, raio: 2, ateTick, proximoPulso: 0, intervaloTicks: 60, efeito: null,
});
const placas = (cena: THREE.Scene) => cena.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh));
const subidas = (cena: THREE.Scene) => cena.children.find((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);

describe('chão elemental na cena 3D', () => {
  it('põe a placa no chão com relevo e a tira aos poucos quando o campo sai', () => {
    const cena = new THREE.Scene();
    const chaos = new ChaosElementais3d(cena, (x) => x * 0.1);
    chaos.quadro(areasDosCampos([campo(1, 'fogo')], 0), 1000, 0);
    expect(chaos.contagem()).toBe(1);
    const placa = placas(cena)[0];
    if (!placa) throw new Error('sem placa');
    const pos = placa.geometry.getAttribute('position');
    // O relevo sobe com x: a ponta da direita fica mais alta que a da esquerda.
    expect(pos.getY(pos.count - 1)).toBeGreaterThan(pos.getY(0));
    expect(subidas(cena)?.count).toBeGreaterThan(0);
    chaos.quadro([], 2000, 0);
    expect(chaos.contagem()).toBe(1);
    chaos.quadro([], 2600, 0);
    expect(chaos.contagem()).toBe(0);
    expect(placas(cena)).toHaveLength(0);
    chaos.destruir();
  });

  it('a muralha não vira chão, o vento não solta nada e a marca da entrega entra como área', () => {
    const cena = new THREE.Scene();
    const chaos = new ChaosElementais3d(cena, () => 0);
    const marca: AreaNoChao3d = { chave: 's7', semente: 7, x: 3, y: 3, raio: 1, materia: 'veneno', quadrada: false, faltaMs: Infinity };
    chaos.quadro([...areasDosCampos([{ ...campo(2, 'terra'), tipo: 'muralha' }, campo(3, 'vento')], 0)], 0, 0);
    expect(chaos.contagem()).toBe(1);
    expect(subidas(cena)?.count).toBe(0);
    chaos.quadro([marca], 100, 0);
    expect(placas(cena).length).toBe(2);
    chaos.destruir();
  });
});
