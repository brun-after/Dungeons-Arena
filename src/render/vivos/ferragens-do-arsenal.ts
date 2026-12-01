import * as THREE from 'three';
import { Kit } from './armas3d';
// As ferragens continuam visíveis quando o objeto gira de perfil na mão.
export function focoDoCajado(k: Kit, nome: string): void {
  const altura = 0.27;
  k.cabo(-0.15, 0.075, 0.014);
  const ferro = k.mat(0x5c5251, { metalness: 0.45, roughness: 0.63 });
  if (nome === 'cova') {
    k.curva(0.036, Math.PI * 1.55, 0.005, ferro, 0.055, altura, 0);
    const sino = k.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.045, 0.069, 12, 1, true), k.enfeite()), 0.07, altura - 0.044);
    sino.rotation.z = 0.12;
    k.bola(0.011, ferro, 0.073, altura - 0.082);
  }
  else if (nome === 'espectro' || nome === 'praga') {
    const luz = k.brilho(nome === 'praga' ? 0x828648 : 0xafd6dd, 0.38);
    k.bola(0.036, luz, 0, altura, 0).scale.y = 1.18;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      k.cil(0.004, altura - 0.052, altura + 0.051, ferro, Math.cos(a) * 0.041, Math.sin(a) * 0.041);
    }
    for (const y of [altura - 0.052, altura + 0.051])
      k.cil(0.046, y - 0.005, y + 0.005, ferro);
  }
  else if (nome === 'sanguineo' || nome === 'cajado') {
    const osso = k.mat(nome === 'cajado' ? 0xb9a386 : 0x705650);
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5;
      const dente = k.add(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.067, 6), osso), 0.043 * Math.cos(a), altura, 0.043 * Math.sin(a));
      dente.rotation.z = 0.22 * Math.cos(a);
    }
    k.bola(0.029, nome === 'sanguineo' ? k.brilho(0x79413d, 0.32) : ferro, 0, altura - 0.015);
  }
  else
    k.cil(0.018, altura - 0.032, altura + 0.024, k.enfeite());
}
export function versoDoArremesso(k: Kit, nome: string): void {
  if (nome === 'arpeu') {
    for (const s of [-1, 1]) {
      const garra = k.curva(0.068, Math.PI * 0.82, 0.009, k.aco(), 0, -0.09, s === 1 ? Math.PI : 0);
      garra.rotation.y = s * Math.PI / 3;
    }
  }
  else if (nome === 'chakram') {
    const aro = k.curva(0.101, Math.PI * 2, 0.009, k.enfeite(), 0, 0.115, 0);
    aro.scale.y = 0.98;
  }
  else if (nome === 'falcoeiro') {
    for (let i = 0; i < 3; i++) {
      const pena = k.perfil([[0, 0], [0.039, 0.065], [0.025, 0.143], [-0.008, 0.071]], 0.008, k.enfeite());
      pena.position.set((i - 1) * 0.019, 0.045 + i * 0.011, -0.012);
      pena.rotation.y = (i - 1) * 0.46;
    }
  }
  else if (nome === 'shuriken') {
    const eixo = k.cil(0.022, -0.024, 0.024, k.aco());
    eixo.rotation.x = Math.PI / 2;
  }
  else
    k.cil(0.011, -0.025, 0.036, k.mat(0x73563a, { roughness: 0.81 }));
}
