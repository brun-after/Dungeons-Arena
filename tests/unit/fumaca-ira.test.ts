import { expect, it } from 'vitest';
import * as THREE from 'three';
import { FumacaIra } from '../../src/render/cena3d/fumaca-ira';
import { RastrosDaLamina } from '../../src/render/cena3d/rastro-da-lamina';

it('solta vapor dos membros no mundo, sem seguir o centro nem acumular depois da ira', () => {
  const cena = new THREE.Scene();
  const vapor = new FumacaIra(cena);
  const malha = cena.children[0] as THREE.InstancedMesh;
  const corpo = new THREE.Group();
  for (const lado of ['l', 'r']) {
    for (const nome of ['upperarm', 'lowerarm', 'calf', 'thigh']) {
      const osso = new THREE.Bone();
      osso.name = nome + '_' + lado;
      osso.position.x = lado === 'l' ? -0.3 : 0.3;
      corpo.add(osso);
    }
  }
  vapor.corpo(corpo, 0, 1, false);
  corpo.position.x = 10;
  vapor.corpo(corpo, 10, 1, false);
  vapor.quadro(100);
  expect(malha.count).toBe(2);
  const m = new THREE.Matrix4();
  malha.getMatrixAt(0, m);
  expect(m.elements[12]).toBeLessThan(-0.1);
  malha.getMatrixAt(1, m);
  expect(m.elements[12]).toBeGreaterThan(0.1);
  expect(m.elements[12]).toBeLessThan(0.6);
  vapor.quadro(1000);
  expect(malha.visible).toBe(false);
  vapor.destruir();
  expect(cena.children).toHaveLength(0);
});

it('a lâmina deixa fumaça só durante o movimento rápido de um básico com ira', () => {
  const cena = new THREE.Scene();
  const fumaca = new FumacaIra(cena);
  const malha = cena.children[0] as THREE.InstancedMesh;
  const rastros = new RastrosDaLamina(cena);
  const arma = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), new THREE.MeshBasicMaterial());
  const ira = { fumaca, escala: 1, reduzido: false };
  rastros.amostrar('g', arma, 0xff0000, 0);
  arma.position.x = 0.4;
  arma.updateMatrixWorld();
  rastros.amostrar('g', arma, 0xff0000, 20);
  rastros.amostrar('g', arma, 0xff0000, 40, ira);
  fumaca.quadro(40);
  expect(malha.count).toBe(0);
  arma.position.x = 0.8;
  arma.updateMatrixWorld();
  rastros.amostrar('g', arma, 0xff0000, 60, ira);
  fumaca.quadro(80);
  expect(malha.count).toBeGreaterThan(1);
  fumaca.quadro(800);
  expect(malha.count).toBe(0);
  fumaca.destruir();
  rastros.destruir();
  arma.geometry.dispose();
  arma.material.dispose();
});
