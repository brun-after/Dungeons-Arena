// Quem chega antes do corpo (24/12/2026, D-244). Enquanto o corpo, a roupa e os detalhes de alguém esperam a vez na fila
// (fila-de-programas.ts), um vulto fica no lugar dele, para ninguém ser atacado por um vazio:
//   - viajante: o vulto de capuz dos jogadores e das pessoas das vilas;
//   - alma: a dos mortos que o Necromante ergue. Ela vem antes do corpo também quando ele já está pronto (primeiro
//     vemos a alma, depois o corpo em volta dela);
//   - sombra: a dos chefes e das criaturas que não são placas, que sobe da fenda.
// Cada tipo é uma malha só, em lote e sem textura, preparada na tela de carregamento: dez vultos são um desenho.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOM_DOS_MORTOS } from '../cores-necromancia';
import { ehCriaturaViva } from '../vivos/chefes-vivos';
import { viajante } from './viajante';

export type TipoDeVulto = 'viajante' | 'alma' | 'sombra';

/** Quantos de cada tipo cabem na cena: além disso, quem chega só aparece com o corpo. */
const LOTE = 48;
/** Quanto a alma e a sombra levam para subir do chão e para sumir por dentro do corpo que chegou. */
const SOBE_MS = 260;
const SOME_MS = 380;

interface Vulto {
  tipo: TipoDeVulto;
  desdeMs: number;
  /** Quando o corpo chegou (null: ainda não). */
  saindoMs: number | null;
  onde: THREE.Vector3;
  angulo: number;
  escala: number;
  fase: number;
  pedido: boolean;
}

/** Que vulto espera no lugar deste modelo (a chave de vivos/classes-vivas.ts). */
export function vultoDe(chave: string): TipoDeVulto {
  if (chave === 'chefe:servo_ossuario') return 'alma';
  return chave.startsWith('chefe:') || chave.startsWith('filo:') || ehCriaturaViva(chave) ? 'sombra' : 'viajante';
}

/** Uma peça do vulto: a esfera ou o cone de 9 lados, com o que ela é (0 corpo, 1 olho, 2 fenda no chão, 3 o escuro do capuz). */
function peca(papel: number, g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.deleteAttribute('uv');
  g.setAttribute('papel', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(papel), 1));
  return g;
}
const bola = (papel: number, x: number, y: number, z: number, rx: number, ry: number, rz: number): THREE.BufferGeometry =>
  peca(papel, new THREE.SphereGeometry(1, 12, 8).scale(rx, ry, rz).translate(x, y, z));

/** O manto: um torno pelo contorno (raio, altura), achatado de frente para trás. */
function manto(contorno: readonly (readonly [number, number])[], fundo: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(contorno.map(([r, y]) => new THREE.Vector2(r, y)), 14).scale(1, 1, fundo);
  return peca(0, g);
}

function juntar(partes: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(partes.map((p) => (p.index ? p.toNonIndexed() : p)));
  for (const p of partes) p.dispose();
  return g;
}

/** O encapuzado sem pernas: um manto só, do rastro à ponta do capuz, com o rosto no escuro e as mangas largas. */
function formaDaAlma(): THREE.BufferGeometry {
  const partes = [
    manto([[0.004, 0], [0.04, 0.1], [0.085, 0.26], [0.12, 0.44], [0.145, 0.58], [0.185, 0.7], [0.178, 0.76], [0.12, 0.81], [0.118, 0.85],
      [0.142, 0.92], [0.14, 0.99], [0.108, 1.06], [0.058, 1.12], [0.004, 1.17]], 0.86),
    bola(3, 0, 0.935, 0.075, 0.086, 0.108, 0.062),
  ];
  for (const lado of [-1, 1]) {
    partes.push(peca(0, new THREE.ConeGeometry(0.075, 0.4, 12, 1, true).rotateX(-0.5).rotateZ(lado * 0.42).translate(lado * 0.225, 0.56, 0.1)));
    partes.push(bola(1, lado * 0.036, 0.95, 0.136, 0.019, 0.011, 0.01));
  }
  return juntar(partes);
}

/** A sombra curvada de ombros largos, com os farrapos subindo e a fenda acesa debaixo dela. */
function formaDaSombra(): THREE.BufferGeometry {
  const partes = [
    manto([[0.3, 0.01], [0.25, 0.14], [0.2, 0.34], [0.2, 0.52], [0.27, 0.72], [0.31, 0.84], [0.2, 0.94], [0.09, 0.98]], 0.78),
    bola(0, 0, 1.0, 0.09, 0.12, 0.145, 0.13),
  ];
  for (const lado of [-1, 1]) {
    partes.push(peca(0, new THREE.ConeGeometry(0.07, 0.62, 8).rotateX(Math.PI).rotateZ(lado * 0.2).translate(lado * 0.35, 0.55, 0.08)));
    for (const [x, y, z, h, giro] of [[0.2, 0.98, -0.05, 0.26, 0.5], [0.1, 1.14, 0.02, 0.2, 0.25], [0.31, 0.86, -0.08, 0.2, 0.9]] as const) {
      partes.push(peca(0, new THREE.ConeGeometry(0.045, h, 6).rotateZ(-lado * giro).translate(lado * x, y, z)));
    }
    partes.push(bola(1, lado * 0.047, 1.02, 0.206, 0.026, 0.011, 0.012));
  }
  // A rachadura: lascas deitadas, mais compridas de um lado para o outro do que para a frente.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35 * Math.sin(i * 7.3);
    const longe = 0.3 + 0.2 * Math.abs(Math.sin(i * 3.7));
    partes.push(peca(2, new THREE.ConeGeometry(0.055, longe, 4).scale(1, 1, 0.04).rotateX(Math.PI / 2).rotateY(-a + Math.PI / 2)
      .translate(Math.cos(a) * longe * 0.6, 0.015, Math.sin(a) * longe * 0.6)));
  }
  return juntar(partes);
}

/** `dado`: quanto dele se vê (0 a 1), quanto subiu do chão (0 a 1), a fase do balanço. */
function material(corpo: number, borda: number, olhos: number, denso: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTempo: { value: 0 }, uCorpo: { value: new THREE.Color(corpo) }, uBorda: { value: new THREE.Color(borda) }, uOlhos: { value: new THREE.Color(olhos) }, uDenso: { value: denso } },
    vertexShader: `
      attribute float papel;
      attribute vec3 dado;
      uniform float uTempo;
      varying vec4 vDado;
      varying vec3 vLocal;
      varying float vBorda;
      void main() {
        vec3 p = position;
        float solto = pow(clamp(1. - p.y / .95, 0., 1.), 1.5) * (1. - step(.5, papel));
        float t = uTempo + dado.z;
        p.x += solto * .11 * sin(t * 2.6 + p.y * 7.);
        p.z += solto * .08 * cos(t * 2.1 + p.y * 6.) - solto * .06;
        if (abs(papel - 2.) > .5) p.y = (p.y + .03 * sin(t * 1.9)) * dado.y + (1. - dado.x) * .22;
        else p.xz *= dado.y;
        vec4 vista = modelViewMatrix * instanceMatrix * vec4(p, 1.);
        vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        vec3 olho = isOrthographic ? vec3(0., 0., 1.) : normalize(-vista.xyz);
        vBorda = 1. - abs(dot(n, olho));
        vDado = vec4(dado, papel);
        vLocal = position;
        gl_Position = projectionMatrix * vista;
      }`,
    fragmentShader: `
      uniform float uTempo, uDenso;
      uniform vec3 uCorpo, uBorda, uOlhos;
      varying vec4 vDado;
      varying vec3 vLocal;
      varying float vBorda;
      void main() {
        float t = uTempo + vDado.z;
        vec3 cor = uOlhos;
        float a = 1.;
        if (vDado.w < .5) {
          float veio = .5 + .5 * sin(vLocal.y * 15. - t * 3.2 + 2.2 * sin(vLocal.x * 13. + t));
          float halo = smoothstep(.3, 1., vBorda);
          cor = mix(uCorpo, uBorda, clamp(halo + .22 * veio * veio, 0., 1.));
          a = mix(uDenso, 1., halo) * smoothstep(-.02, .3, vLocal.y + .08 * veio);
        } else if (vDado.w > 2.5) {
          cor = uCorpo * .12;
          a = .82;
        } else if (vDado.w > 1.5) {
          cor = mix(uBorda, uOlhos, .5 + .5 * sin(t * 6. + vLocal.x * 9.));
          a = .85;
        }
        gl_FragColor = vec4(cor, a * vDado.x);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export class Vultos3d {
  private readonly vultos = new Map<string, Vulto>();
  private readonly lotes: Record<TipoDeVulto, THREE.InstancedMesh>;
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private static readonly CIMA = new THREE.Vector3(0, 1, 0);

  constructor(private readonly cena: THREE.Scene) {
    const corpo = viajante();
    const vermelho = new THREE.Color(TOM_DOS_MORTOS);
    const lote = (g: THREE.BufferGeometry, m: THREE.Material): THREE.InstancedMesh => {
      const l = new THREE.InstancedMesh(g, m, LOTE);
      l.frustumCulled = false;
      l.renderOrder = 3;
      // Um de cada, com tamanho zero, até o primeiro quadro: o carregamento os desenha, e o driver já os conhece no jogo.
      l.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
      l.count = 1;
      cena.add(l);
      return l;
    };
    const comDado = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.setAttribute('dado', new THREE.InstancedBufferAttribute(new Float32Array(LOTE * 3), 3));
    this.lotes = {
      viajante: lote(corpo.geometry, corpo.material),
      // A alma tem a cor dos mortos do Necromante, só que clara e com os olhos acesos do servo.
      alma: lote(comDado(formaDaAlma()), material(vermelho.clone().multiplyScalar(0.32).getHex(), vermelho.clone().lerp(new THREE.Color(0xffe6dc), 0.55).getHex(), 0xf4f6e4, 0.4)),
      sombra: lote(comDado(formaDaSombra()), material(0x07040d, 0x8a4fe0, 0xd9b8ff, 0.86)),
    };
  }

  /** Neste quadro, o vulto está no lugar de `id`. */
  mostrar(id: string, tipo: TipoDeVulto, onde: THREE.Vector3, angulo: number, escala: number, agoraMs: number): void {
    let v = this.vultos.get(id);
    if (!v || v.tipo !== tipo) this.vultos.set(id, v = { tipo, desdeMs: agoraMs, saindoMs: null, onde: new THREE.Vector3(), angulo, escala, fase: (agoraMs % 6283) / 1000, pedido: true });
    v.saindoMs = null;
    this.mover(v, onde, angulo, escala);
  }

  /** O corpo de `id` chegou: o viajante dá lugar a ele, a alma e a sombra somem por dentro dele. */
  sair(id: string, onde: THREE.Vector3, angulo: number, escala: number, agoraMs: number): void {
    const v = this.vultos.get(id);
    if (!v) return;
    v.saindoMs ??= agoraMs;
    if (v.tipo === 'viajante' || agoraMs - v.saindoMs >= SOME_MS) this.vultos.delete(id);
    else this.mover(v, onde, angulo, escala);
  }

  esquecer(id: string): void { this.vultos.delete(id); }

  /** Há um vulto no lugar de `id`, mesmo que já esteja sumindo? */
  tem(id: string): boolean { return this.vultos.has(id); }

  private mover(v: Vulto, onde: THREE.Vector3, angulo: number, escala: number): void {
    v.onde.copy(onde);
    v.angulo = angulo;
    v.escala = escala;
    v.pedido = true;
  }

  /** Uma vez por quadro, depois dos pedidos: escreve os lotes e solta quem não foi pedido. */
  quadro(agoraMs: number): void {
    for (const l of Object.values(this.lotes)) l.count = 0;
    for (const [id, v] of this.vultos) {
      if (!v.pedido) {
        this.vultos.delete(id);
        continue;
      }
      v.pedido = false;
      const l = this.lotes[v.tipo];
      if (l.count >= LOTE) continue;
      const i = l.count++;
      this.q.setFromAxisAngle(Vultos3d.CIMA, Math.atan2(Math.cos(v.angulo), Math.sin(v.angulo)));
      l.setMatrixAt(i, this.m4.compose(v.onde, this.q, this.v.setScalar(v.escala)));
      const dado = l.geometry.getAttribute('dado') as THREE.InstancedBufferAttribute | undefined;
      if (!dado) continue;
      const sobe = Math.min(1, (agoraMs - v.desdeMs) / SOBE_MS);
      dado.setXYZ(i, v.saindoMs === null ? Math.min(1, 0.25 + sobe) : 1 - (agoraMs - v.saindoMs) / SOME_MS, 1 - (1 - sobe) * (1 - sobe), v.fase);
      dado.needsUpdate = true;
    }
    for (const l of Object.values(this.lotes)) {
      if (l.count === 0) continue;
      l.instanceMatrix.needsUpdate = true;
      if (l.material instanceof THREE.ShaderMaterial && l.material.uniforms.uTempo) l.material.uniforms.uTempo.value = (agoraMs / 1000) % 1000;
    }
  }

  /** Quantos vultos inteiros estão no lugar de alguém (diagnóstico). */
  contagem(): number {
    let n = 0;
    for (const v of this.vultos.values()) if (v.saindoMs === null) n++;
    return n;
  }

  destruir(): void {
    this.vultos.clear();
    for (const l of Object.values(this.lotes)) {
      this.cena.remove(l);
      l.geometry.dispose();
      (l.material as THREE.Material).dispose();
      l.dispose();
    }
  }
}
