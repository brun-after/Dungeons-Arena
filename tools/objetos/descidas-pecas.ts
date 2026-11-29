// As peças básicas das descidas (marco 57, 28/11/2026, D-210): a pedra talhada com a cor de cada bloco, a alvenaria
// em fiadas com as juntas escuras, os degraus gastos, o arco com o vão escuro, a balaustrada de pedra, a parede de
// rocha bruta e a tocha de ferro com a chama e a luz. Tudo em células (1 = uma célula do jogo; a altura de um nível do
// relevo é NIVEL), no quadro da escadaria (`Quadro`): u ao longo dela (0 = a borda do passo 0, do lado do chão), v de
// lado (0 = o meio). Roda só na ferramenta (tools/objetos), nunca no jogo.

import * as THREE from 'three';
import { alturaDoPasso, type Escadaria } from '../../src/world/escadaria';

/** A altura de um nível do relevo em células: 12 px de 48·cos 30° no jogo. */
export const NIVEL = 12 / (48 * Math.cos(Math.PI / 6));
/** A altura das paredes do jogo (render/paredes-iso.ts: 1,15 célula de tela). */
export const PAREDE = 1.15 / Math.cos(Math.PI / 6);

/** Gerador da semente (mulberry32). */
export function rng(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Parte = 'chao' | 'frente' | 'fachada';

const MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.93, metalness: 0 });
const VAZIO = new THREE.MeshBasicMaterial({ color: 0x020203 });
const CHAMA = new THREE.MeshBasicMaterial({ color: 0xffc46a });
const OCLUSOR = new THREE.MeshBasicMaterial({ colorWrite: false });

/** O conjunto de malhas de uma peça, separado pelas partes (cada parte vira uma imagem). */
export class Montagem {
  readonly grupo = new THREE.Group();

  /** Uma malha da cor dada (variando um pouco por bloco), na parte. */
  pintar(geo: THREE.BufferGeometry, cor: number, parte: Parte, r: () => number, variar = 0.14): THREE.Mesh {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const c = new THREE.Color(cor).multiplyScalar(1 + (r() - 0.5) * variar);
    const n = g.getAttribute('position').count;
    const cores = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cores.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    const m = new THREE.Mesh(g, MATERIAL);
    m.userData['parte'] = parte;
    this.grupo.add(m);
    return m;
  }

  /** O que só tapa (o chão em volta da vala): não sai em nenhuma imagem, mas esconde o que fica debaixo da terra. */
  oclusor(geo: THREE.BufferGeometry): void {
    const m = new THREE.Mesh(geo, OCLUSOR);
    m.userData['parte'] = 'oclusor';
    m.renderOrder = -2;
    this.grupo.add(m);
  }

  vazio(geo: THREE.BufferGeometry, parte: Parte): void {
    const m = new THREE.Mesh(geo, VAZIO);
    m.userData['parte'] = parte;
    this.grupo.add(m);
  }

  /** A tocha: o suporte de ferro na parede, a chama e a luz quente. `normal` aponta para fora da parede. */
  tocha(p: THREE.Vector3, normal: THREE.Vector3, parte: Parte, forca = 2.2): void {
    const dir = normal.clone().normalize();
    const suporte = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.26).lookAt(dir), MATERIAL);
    suporte.position.copy(p).addScaledVector(dir, 0.13);
    this.cor(suporte, 0x221c18);
    const copo = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.045, 0.14, 7), MATERIAL);
    copo.position.copy(p).addScaledVector(dir, 0.27).add(new THREE.Vector3(0, 0.05, 0));
    this.cor(copo, 0x2b231d);
    const chama = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 7), CHAMA);
    chama.position.copy(copo.position).add(new THREE.Vector3(0, 0.16, 0));
    for (const m of [suporte, copo, chama]) {
      m.userData['parte'] = parte;
      this.grupo.add(m);
    }
    const luz = new THREE.PointLight(0xff9a48, forca, 3.2, 1.4);
    luz.position.copy(chama.position).addScaledVector(dir, 0.15);
    this.grupo.add(luz);
  }

  private cor(m: THREE.Mesh, cor: number): void {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    const c = new THREE.Color(cor);
    const n = g.getAttribute('position').count;
    const cores = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cores.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    m.geometry = g;
  }

  /** Escurece pela profundidade (o fundo da descida no escuro): `fator` de 0 a 1 por altura e posição. */
  escurecer(fator: (p: THREE.Vector3) => number): void {
    const v = new THREE.Vector3();
    this.grupo.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const malha = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (malha.material !== MATERIAL) return;
      malha.updateMatrixWorld(true);
      const pos = malha.geometry.getAttribute('position');
      const cor = malha.geometry.getAttribute('color');
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(malha.matrixWorld);
        const f = Math.max(0.15, 1 - fator(v));
        cor.setXYZ(i, cor.getX(i) * f, cor.getY(i) * f, cor.getZ(i) * f);
      }
    });
  }
}

/** O quadro da escadaria: os pontos e as caixas em (u, v, y) viram o mundo da peça (a origem no canto da pegada). */
export class Quadro {
  readonly px: number;
  readonly py: number;
  readonly meia: number;
  constructor(
    readonly e: Escadaria,
    readonly x0: number,
    readonly y0: number,
  ) {
    this.px = -e.dy;
    this.py = e.dx;
    this.meia = e.largura / 2;
  }

  /** A altura (em células) do passo i, do chão da escadaria. */
  h(i: number): number {
    return (alturaDoPasso(this.e, i) - this.e.chao) * NIVEL;
  }

  /** A altura contínua ao longo de u (a rampa): do chão em u = 0 ao fim em u = comprimento. */
  hContinua(u: number): number {
    const n = this.e.comprimento;
    const t = Math.max(0, Math.min(1, u / n));
    return (this.e.fim - this.e.chao) * NIVEL * t;
  }

  pt(u: number, v: number, y: number): THREE.Vector3 {
    const e = this.e;
    const gx = e.x + 0.5 + e.dx * (u - 0.5) + this.px * v;
    const gz = e.y + 0.5 + e.dy * (u - 0.5) + this.py * v;
    return new THREE.Vector3(gx - this.x0, y, gz - this.y0);
  }

  /** O vetor do sentido (u) e o de lado (v) no mundo. */
  get du(): THREE.Vector3 {
    return new THREE.Vector3(this.e.dx, 0, this.e.dy);
  }

  get dv(): THREE.Vector3 {
    return new THREE.Vector3(this.px, 0, this.py);
  }

  /** A caixa [u0, u1] × [v0, v1] × [y0, y1] no mundo. */
  caixa(u0: number, u1: number, v0: number, v1: number, y0: number, y1: number): THREE.BufferGeometry {
    const lu = Math.abs(u1 - u0);
    const lv = Math.abs(v1 - v0);
    const ao = this.e.dx !== 0;
    const geo = new THREE.BoxGeometry(ao ? lu : lv, Math.max(0.001, y1 - y0), ao ? lv : lu);
    const c = this.pt((u0 + u1) / 2, (v0 + v1) / 2, (y0 + y1) / 2);
    geo.translate(c.x, c.y, c.z);
    return geo;
  }
}

/** A caixa no mundo, de canto a canto. */
export function caixaMundo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.max(0.001, y1 - y0), Math.abs(z1 - z0));
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
}

/**
 * A alvenaria de uma face reta: as fiadas de blocos (comprimentos sorteados, juntas desencontradas) sobre o reboco
 * escuro, com a face em `face` (a reta de a até b no chão, a normal para fora) de y0 até y1(t), t de 0 a 1 ao longo.
 * `buraco` tira os blocos que caem no vão (o arco). A espessura vai para trás da face.
 */
export function alvenaria(m: Montagem, o: { a: THREE.Vector3; b: THREE.Vector3; normal: THREE.Vector3; y0: number; y1: (t: number) => number; espessura: number; cor: number; parte: Parte; r: () => number; fiada?: number; buraco?: (t: number, y: number) => boolean }): void {
  const n = o.normal.clone().normalize();
  // A base (ao, cima, normal) tem de ser direita (a caixa espelhada some pelas faces viradas): ao = cima × normal.
  const ao = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const invertida = o.b.clone().sub(o.a).dot(ao) < 0;
  const inicio = invertida ? o.b : o.a;
  const fim = invertida ? o.a : o.b;
  const comprimento = inicio.distanceTo(fim);
  const y1 = (t: number) => o.y1(invertida ? 1 - t : t);
  const buraco = o.buraco && ((t: number, y: number) => o.buraco?.(invertida ? 1 - t : t, y) ?? false);
  const fiada = o.fiada ?? 0.31;
  const junta = 0.022;
  // O reboco (as juntas), um pouco para trás da face.
  let topoMax = -Infinity;
  for (let t = 0; t <= 1.0001; t += 0.05) topoMax = Math.max(topoMax, y1(t));
  if (!buraco) {
    // Mais fino que os blocos dos dois lados: as juntas aparecem nas duas faces e o reboco nunca as cobre. Em faixas
    // que seguem o perfil do topo (senão sobra uma cunha escura acima dos degraus).
    const faixas = Math.max(1, Math.ceil(comprimento / 0.25));
    for (let f = 0; f < faixas; f++) {
      const t0 = f / faixas;
      const t1 = (f + 1) / faixas;
      const topo = Math.max(y1(t0), y1(t1), y1((t0 + t1) / 2)) - 0.03;
      if (topo <= o.y0 + 0.05) continue;
      // Um pouco para dentro nas pontas (o reboco não aparece de lado onde a parede acaba).
      const de = Math.max(0.04, t0 * comprimento);
      const ate = Math.min(comprimento - 0.04, t1 * comprimento);
      if (ate - de < 0.02) continue;
      const fundo = new THREE.BoxGeometry(ate - de - 0.01, topo - o.y0, Math.max(0.02, o.espessura - 0.1));
      orientar(fundo, inicio.clone().addScaledVector(ao, (de + ate) / 2).addScaledVector(n, -o.espessura / 2), (o.y0 + topo) / 2, ao, n);
      m.pintar(fundo, 0x1f1b18, o.parte, o.r, 0);
    }
  }
  for (let y = o.y0, k = 0; y < topoMax - 0.01; y += fiada, k++) {
    let s = k % 2 ? -o.r() * 0.3 : 0;
    while (s < comprimento) {
      const l = 0.42 + o.r() * 0.55;
      const s0 = Math.max(0, s);
      const s1 = Math.min(comprimento, s + l);
      s += l;
      const t = (s0 + s1) / 2 / comprimento;
      const topo = y1(t);
      if (y >= topo - 0.02) continue;
      const alto = Math.min(fiada, topo - y);
      if (buraco?.(t, y + alto / 2)) continue;
      const saliencia = (o.r() - 0.4) * 0.05;
      const geo = new THREE.BoxGeometry(Math.max(0.02, s1 - s0 - junta), Math.max(0.02, alto - junta), o.espessura + saliencia);
      const centro = inicio.clone().addScaledVector(ao, (s0 + s1) / 2).addScaledVector(n, -o.espessura / 2 + saliencia / 2);
      orientar(geo, centro, y + alto / 2, ao, n);
      m.pintar(geo, o.cor, o.parte, o.r, 0.3);
    }
  }
}

/** Gira a caixa (eixo x ao longo de `ao`, z na normal) e a põe no centro, na altura y. */
function orientar(geo: THREE.BufferGeometry, centro: THREE.Vector3, y: number, ao: THREE.Vector3, n: THREE.Vector3): void {
  const base = new THREE.Matrix4().makeBasis(ao, new THREE.Vector3(0, 1, 0), n);
  geo.applyMatrix4(base);
  geo.translate(centro.x, y, centro.z);
}

/** O arco de volta abatida: o vão (largura, do pé ao alto), as aduelas salientes e a chave; a face na normal. */
export function arco(m: Montagem, o: { centro: THREE.Vector3; normal: THREE.Vector3; pe: number; largura: number; ombro: number; flecha: number; fundo: number; cor: number; parte: Parte; r: () => number }): (t: number, y: number, s: number) => boolean {
  const n = o.normal.clone().normalize();
  const ao = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const meia = o.largura / 2;
  const alto = (x: number) => {
    // A curva do arco: o segmento de círculo de flecha `flecha` sobre o ombro.
    const raio = (meia * meia + o.flecha * o.flecha) / (2 * o.flecha);
    const dy = Math.sqrt(Math.max(0, raio * raio - x * x)) - (raio - o.flecha);
    return o.pe + o.ombro + dy;
  };
  // O vão escuro, que entra na parede.
  const vao = new THREE.BoxGeometry(o.largura, alto(0) - o.pe, o.fundo);
  orientar(vao, o.centro.clone().addScaledVector(n, -o.fundo / 2 - 0.02), (o.pe + alto(0)) / 2, ao, n);
  m.vazio(vao, o.parte);
  // As aduelas em volta do vão (e as ombreiras dos lados).
  const nAduelas = 11;
  for (let i = 0; i <= nAduelas; i++) {
    const x = -meia - 0.05 + ((o.largura + 0.1) * i) / nAduelas;
    const y = alto(Math.max(-meia, Math.min(meia, x)));
    const chave = i === Math.floor(nAduelas / 2) || i === Math.ceil(nAduelas / 2);
    const geo = new THREE.BoxGeometry((o.largura + 0.1) / nAduelas - 0.025, chave ? 0.34 : 0.26, 0.24);
    const c = o.centro.clone().addScaledVector(ao, x).addScaledVector(n, -0.1);
    orientar(geo, c, y + (chave ? 0.15 : 0.11), ao, n);
    m.pintar(geo, o.cor, o.parte, o.r, 0.12);
  }
  for (const lado of [-1, 1]) {
    for (let y = o.pe; y < o.pe + o.ombro; y += 0.26) {
      const geo = new THREE.BoxGeometry(0.2, Math.min(0.24, o.pe + o.ombro - y), 0.24);
      orientar(geo, o.centro.clone().addScaledVector(ao, lado * (meia + 0.1)).addScaledVector(n, -0.1), y + 0.12, ao, n);
      m.pintar(geo, o.cor, o.parte, o.r, 0.12);
    }
  }
  // Devolve o teste do vão (em t ao longo da parede de comprimento s, centrada no centro do arco) para a alvenaria.
  return (t, y, s) => {
    const x = (t - 0.5) * s;
    return Math.abs(x) < meia + 0.22 && y > o.pe - 0.05 && y < alto(Math.max(-meia, Math.min(meia, x))) + 0.3;
  };
}

/** O balaústre torneado (o perfil de vaso) de altura `alto`, de pé em p. */
export function balaustre(m: Montagem, p: THREE.Vector3, alto: number, cor: number, parte: Parte, r: () => number): void {
  const perfil = [
    [0.075, 0],
    [0.075, 0.06],
    [0.05, 0.1],
    [0.085, 0.38],
    [0.04, 0.7],
    [0.055, 0.86],
    [0.075, 0.9],
    [0.075, 1],
  ].map(([x = 0, y = 0]) => new THREE.Vector2(x, y * alto));
  const geo = new THREE.LatheGeometry(perfil, 7);
  geo.translate(p.x, p.y, p.z);
  m.pintar(geo, cor, parte, r, 0.1);
}

/** A viga de pedra (o corrimão, a cimalha) de a até b, com a seção dada. */
export function viga(m: Montagem, a: THREE.Vector3, b: THREE.Vector3, largura: number, alto: number, cor: number, parte: Parte, r: () => number): void {
  const comprimento = a.distanceTo(b);
  const geo = new THREE.BoxGeometry(largura, alto, comprimento);
  const meio = a.clone().add(b).multiplyScalar(0.5);
  const alvo = new THREE.Object3D();
  alvo.position.copy(meio);
  alvo.lookAt(b);
  alvo.updateMatrix();
  geo.applyMatrix4(alvo.matrix);
  m.pintar(geo, cor, parte, r, 0.08);
}

/** A rocha bruta: o icosaedro amassado (as paredes da caverna, os entulhos). */
export function rochedo(m: Montagem, p: THREE.Vector3, tamanho: THREE.Vector3, cor: number, parte: Parte, r: () => number, detalhe = 1): void {
  const geo = new THREE.IcosahedronGeometry(1, detalhe);
  const pos = geo.getAttribute('position');
  const f = Array.from({ length: 5 }, () => [r() * 5 + 1.5, r() * Math.PI * 2] as const);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = v.clone().normalize();
    let n = 0;
    for (const [freq, fase] of f) n += Math.sin(d.x * freq + fase) * Math.sin(d.y * freq * 0.8 + fase * 1.3) * Math.sin(d.z * freq * 1.1 + fase * 0.7);
    v.addScaledVector(d, (n / f.length) * 0.55);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.scale(tamanho.x, tamanho.y, tamanho.z);
  geo.rotateY(r() * Math.PI * 2);
  geo.translate(p.x, p.y, p.z);
  m.pintar(geo, cor, parte, r, 0.2);
}
