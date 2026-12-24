// Os Núcleos do Artífice (marco 63, 23/12/2026, D-239): a arma que não vai na mão. O coração da tecnomagia flutua em
// volta de quem o usa, some enquanto o Pulso do Núcleo está voando (é ele que voa) e se guarda no peito da máquina. As
// medidas são em células, com o centro na origem. Um desenho por Núcleo (data/armas.json, família `nucleo`).

import * as THREE from 'three';
import type { Kit } from './armas3d';
import type { PedidoVivo } from './palco-vivo';
import { ehNucleo } from '../equipamento-3d';
import { armaPorBasico } from '../../data/basicos-do-arsenal';

type Construtor = (k: Kit) => void;
const TAU = Math.PI * 2;
const COBRE = 0x9a5a34, LATAO = 0xa78049, ACO = 0x9aa2aa, FERRO = 0x4a4642, LUZ = 0xe07adf;
const metalico = (k: Kit, cor: number, rugoso = 0.42) => k.mat(cor, { metalness: 0.75, roughness: rugoso });
/** A luz do meio: cresce de força com o grau. */
const coracao = (k: Kit, r: number, cor = LUZ): THREE.Mesh => k.bola(r, k.brilho(cor, 0.9 + 0.2 * k.n), 0, 0, 0, 2);
/** Um aro no giro dado (x, y, z em radianos). */
function aro(k: Kit, r: number, tubo: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const a = k.curva(r, TAU, tubo, m, 0, 0, z);
  a.rotation.set(x, y, z);
  return a;
}
/** `n` peças em volta do eixo y. */
function roda(k: Kit, n: number, criar: () => THREE.Object3D, r: number, y = 0, fase = 0): void {
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(), o = criar();
    o.position.set(0, y, r);
    g.add(o);
    g.rotation.y = fase + (i / n) * TAU;
    k.add(g);
  }
}
const caixa = (l: number, a: number, p: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(l, a, p), m);
/** Do raro em diante, a coroa de dentes; do lendário em diante, o segundo aro aceso. */
function grau(k: Kit, r: number): void {
  if (k.n >= 2) roda(k, 10, () => caixa(0.016, 0.018, 0.016, k.enfeite()), r);
  if (k.n >= 4) aro(k, r + 0.018, 0.004, k.brilho(LUZ, 1), Math.PI / 2 + 0.35);
}

export const ARMAS_NUCLEOS: Readonly<Record<string, Construtor>> = {
  // O primeiro: uma gaiola de cobre com a luz dentro.
  nucleo: (k) => {
    const m = metalico(k, COBRE);
    coracao(k, 0.045);
    for (const y of [0, Math.PI / 2]) aro(k, 0.082, 0.009, m, 0, y);
    aro(k, 0.086, 0.011, m, Math.PI / 2);
    grau(k, 0.094);
  },
  // Ferro-velho: chapas tortas rebitadas em volta.
  nucleoferro: (k) => {
    const m = metalico(k, FERRO, 0.7), f = metalico(k, 0x7a4a30, 0.8);
    coracao(k, 0.05);
    roda(k, 5, () => { const c = caixa(0.075, 0.11, 0.014, m); c.rotation.z = 0.2; return c; }, 0.074);
    roda(k, 5, () => caixa(0.02, 0.02, 0.02, f), 0.086, 0.03, 0.4);
    aro(k, 0.08, 0.01, f, Math.PI / 2, 0.12);
    grau(k, 0.098);
  },
  // Giroscópio: três aros em eixos diferentes.
  giroscopio: (k) => {
    const m = metalico(k, LATAO);
    coracao(k, 0.034);
    aro(k, 0.058, 0.007, m, 0.6, 0.3);
    aro(k, 0.08, 0.008, m, 1.5, 0.5);
    aro(k, 0.104, 0.009, metalico(k, ACO), 0.2, 1.2);
    k.cil(0.005, -0.12, 0.12, m);
    grau(k, 0.112);
  },
  // Astrolábio: o disco gravado, os aros e o ponteiro.
  astrolabio: (k) => {
    const m = metalico(k, LATAO), d = k.add(new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.012, 28), metalico(k, 0x6a5a3a)));
    d.rotation.x = Math.PI / 2;
    aro(k, 0.096, 0.009, m);
    k.curva(0.062, TAU, 0.005, m, 0.012, 0.012, 0).position.z = 0.012;
    k.caixa(0.012, 0.17, 0.008, k.enfeite(), 0, 0, 0.016, 0.5);
    const c = coracao(k, 0.028);
    c.position.z = 0.02;
    for (let i = 0; i < 8; i++) k.caixa(0.006, 0.016, 0.006, k.brilho(LUZ, 0.8), Math.cos((i / 8) * TAU) * 0.08, Math.sin((i / 8) * TAU) * 0.08, 0.01, (i / 8) * TAU + Math.PI / 2);
    grau(k, 0.108);
  },
  // Bobinado: o fio de cobre enrolado no eixo.
  bobinado: (k) => {
    const m = metalico(k, COBRE, 0.3);
    k.cil(0.03, -0.09, 0.09, k.brilho(LUZ, 1 + 0.2 * k.n));
    for (let i = 0; i < 7; i++) aro(k, 0.05 + 0.014 * Math.sin((i / 6) * Math.PI), 0.009, m, Math.PI / 2).position.y = -0.06 + i * 0.02;
    for (const y of [-0.095, 0.085]) k.cil(0.055, y, y + 0.014, metalico(k, FERRO));
    grau(k, 0.084);
  },
  // Quartzo: o cristal lapidado preso num aro.
  quartzo: (k) => {
    const q = k.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.072), k.mat(0xd9c6ea, { emissive: 0xd9c6ea, emissiveIntensity: 0.35, roughness: 0.12, transparent: true, opacity: 0.82 })));
    q.scale.y = 1.45;
    coracao(k, 0.026);
    aro(k, 0.09, 0.009, metalico(k, ACO), Math.PI / 2);
    roda(k, 4, () => caixa(0.012, 0.045, 0.012, metalico(k, ACO)), 0.082);
    grau(k, 0.1);
  },
  // Geodo: a pedra partida ao meio, cristais por dentro.
  geodo: (k) => {
    const pedra = k.mat(0x6a5f56, { roughness: 0.95, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const h = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 9, 5, 0, TAU, 0, Math.PI * 0.42), pedra), s * 0.018);
      h.rotation.z = -s * Math.PI * 0.5;
    }
    for (let i = 0; i < 7; i++) {
      const c = k.add(new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.06, 5), k.brilho(LUZ, 0.9)), 0, Math.cos((i / 7) * TAU) * 0.034, Math.sin((i / 7) * TAU) * 0.034);
      c.rotation.x = (i / 7) * TAU;
    }
    coracao(k, 0.03);
    aro(k, 0.09, 0.007, metalico(k, LATAO), 0, Math.PI / 2);
    grau(k, 0.102);
  },
  // Relicário: a lanterna de catedral, com colunas e as duas cúpulas.
  relicario: (k) => {
    const m = metalico(k, LATAO);
    coracao(k, 0.04);
    roda(k, 6, () => caixa(0.01, 0.12, 0.01, m), 0.062);
    for (const s of [-1, 1]) {
      const c = k.add(new THREE.Mesh(new THREE.ConeGeometry(0.076, 0.055, 6), m), 0, s * 0.086);
      c.rotation.x = s < 0 ? Math.PI : 0;
      k.bola(0.012, k.brilho(LUZ, 1), 0, s * 0.12);
    }
    grau(k, 0.086);
  },
  // Fulgúria: a estrela de pontas que estala.
  fulguria: (k) => {
    const m = metalico(k, ACO, 0.3);
    coracao(k, 0.05, 0xcfa6ff);
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, -0.7, 0], [0.7, -0.7, 0], [-0.7, 0.7, 0]] as const) {
      const d = new THREE.Vector3(x, y, z).normalize(), p = k.add(new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.075, 6), m), d.x * 0.08, d.y * 0.08, d.z * 0.08);
      p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    }
    aro(k, 0.07, 0.007, metalico(k, LATAO), Math.PI / 2);
    grau(k, 0.09);
  },
};

/** O que flutua em volta: o da mão direita mais alto e à frente; o da esquerda, menor, do outro lado. */
export function prenderNucleo(raiz: THREE.Object3D, modelo: THREE.Object3D, lado: 'r' | 'l'): THREE.Group {
  const g = new THREE.Group();
  g.name = `nucleo-flutuante-${lado}`;
  const escala = raiz.getWorldScale(new THREE.Vector3());
  modelo.scale.multiplyScalar(lado === 'r' ? 1.25 : 0.85);
  g.scale.set(1 / escala.x, 1 / escala.y, 1 / escala.z);
  g.add(modelo);
  raiz.add(g);
  return g;
}
/** Quanto o Núcleo fica fora: o tempo do Pulso ir e voltar. */
const FORA_MS = 620;
export function flutuarNucleos(raiz: THREE.Object3D, extras: readonly THREE.Object3D[], p: PedidoVivo, t = performance.now() / 1000): void {
  for (const g of extras) {
    if (!g.name.startsWith('nucleo-flutuante-')) continue;
    const s = g.name.endsWith('r'), a = t * 1.1 + (s ? 0 : Math.PI) + raiz.rotation.y, golpe = p.golpe;
    const meu = !!golpe && !!golpe.esquerda !== s && ehNucleo(armaPorBasico.get(golpe.habilidade ?? '')?.id ?? ''), preparo = meu && golpe.desdeMs === null ? Math.min(1, golpe.preparo ?? 0) : 0;
    g.visible = p.estado !== 'morte' && !(meu && golpe.desdeMs !== null && golpe.desdeMs < FORA_MS);
    // No preparo do golpe, ele vem para a frente do peito e gira mais depressa.
    const x = Math.cos(a) * 0.52 * (1 - preparo), y = (s ? 1.02 : 0.86) + Math.sin(t * 1.9 + (s ? 0 : 2)) * 0.05, z = Math.sin(a) * 0.52 * (1 - preparo) + 0.45 * preparo;
    g.position.set(x * g.scale.x, y * g.scale.y, z * g.scale.z);
    g.rotation.set(Math.sin(t * 0.9) * 0.25, t * (1.4 + preparo * 9), Math.cos(t * 0.7) * 0.2);
  }
}
