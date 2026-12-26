// Os acessórios de palco da skin Mágico (26/12/2026, D-252). Ela anda de mãos livres, e a arma equipada não aparece; no
// golpe, um destes surge na mão direita: a bengala de castão branco (de perto e em área), a varinha (magia) ou o leque de
// cartas (projéteis). Preto, branco e o vermelho da gravata, como o terno. Medidas em células, a mão na origem e a peça
// para +y, como as outras armas (armas3d.ts, onde estão como `palco_do_magico`). Quem mostra a peça é o manejo.

import * as THREE from 'three';
import type { Kit } from './armas3d';

/** A bengala tem o comprimento da perna dele: em pé, com a mão no castão, ela encosta no chão. */
const BENGALA = 0.5, VARINHA = 0.27;

function vara(comprimento: number, raio: number, preto: THREE.Material, branco: THREE.Material, castao: boolean): THREE.Group {
  const g = new THREE.Group();
  const cilindro = (r: number, de: number, ate: number, m: THREE.Material) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ate - de, 12), m);
    c.position.y = (de + ate) / 2;
    g.add(c);
  };
  const ponta = comprimento * 0.16;
  cilindro(raio, -0.05, comprimento - ponta, preto);
  cilindro(raio * 1.06, comprimento - ponta, comprimento, branco);
  if (!castao) { cilindro(raio * 1.06, -0.05 - ponta * 0.6, -0.05, branco); return g; }
  const bola = new THREE.Mesh(new THREE.SphereGeometry(raio * 2.1, 14, 10), branco);
  bola.position.y = -0.065;
  g.add(bola);
  return g;
}

/** Cinco cartas em leque, com o verso vermelho, um losango na frente e a beira escura, que separa uma da outra. */
function leque(papel: THREE.Material, vermelho: THREE.Material, preto: THREE.Material): THREE.Group {
  const g = new THREE.Group(), carta = new THREE.BoxGeometry(0.06, 0.092, 0.0016), verso = new THREE.BoxGeometry(0.052, 0.084, 0.0016);
  const beira = new THREE.BoxGeometry(0.066, 0.098, 0.0008), naipe = new THREE.BoxGeometry(0.021, 0.021, 0.0008);
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Group(), frente = new THREE.Mesh(carta, papel), costas = new THREE.Mesh(verso, vermelho), borda = new THREE.Mesh(beira, preto), losango = new THREE.Mesh(naipe, i % 2 ? preto : vermelho);
    for (const p of [frente, costas, borda, losango]) p.position.y = 0.075;
    costas.position.z = -0.0012;
    losango.position.set(-0.012, 0.096, 0.0012);
    losango.rotation.z = Math.PI / 4;
    f.add(frente, costas, borda, losango);
    f.rotation.z = (i - 2) * -0.3;
    f.position.z = i * 0.003;
    g.add(f);
  }
  return g;
}

export function palcoDoMagico(k: Kit): void {
  k.g.userData.rastro = [[0, BENGALA * 0.35, 0], [0, BENGALA, 0]]; // quem risca o ar é a bengala (cena3d/rastro-da-lamina.ts)
  const preto = new THREE.MeshStandardMaterial({ color: 0x141318, roughness: 0.25, metalness: 0.2 });
  const branco = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.4, emissive: 0xfff2d0, emissiveIntensity: 0.12 });
  const papel = new THREE.MeshStandardMaterial({ color: 0xd9d4c6, roughness: 0.8 });
  const vermelho = new THREE.MeshStandardMaterial({ color: 0xb3202e, roughness: 0.5 });
  branco.userData.acende = 5; // a ponta acende no golpe (manejo/golpe-com-a-arma.ts)
  for (const [nome, peca] of [['bengala', vara(BENGALA, 0.0115, preto, branco, true)], ['varinha', vara(VARINHA, 0.0085, preto, branco, false)], ['cartas', leque(papel, vermelho, preto)]] as const) {
    peca.name = nome;
    k.add(peca);
  }
}
