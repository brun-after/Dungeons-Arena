// A fumaça do corvo do Orango (26/12/2026, D-248). Parado ele é o Orango na aura negra; quando se move, o corpo se
// desfaz em fumaça escura, e ela volta a ser corpo no instante em que ele ataca, conjura ou é atingido. A troca leva um piscar (`DESFAZ_MS`), no relógio da tela: é aparência, a regra não sabe dela.
// Os rolos são uma malha só; cada um nasce no corpo, incha, escorre para trás e some, tudo no shader.

import * as THREE from 'three';
import { pivo } from '../../feras-vivas';
import { seg } from '../../sombrio-base';
import type { PedidoVivo } from '../../classes-vivas';
import { peloGolpe } from '../../../quadros-personagem';

const DESFAZ_MS = 190, SOLIDIFICA_MS = 90;
/** Depois de um golpe levado, ele fica de corpo por este tempo antes de se desfazer de novo. */
const SOLIDO_MS = 650;

const VERTICE = /* glsl */ `
  attribute vec3 centro;
  attribute vec2 vida;
  uniform float tempo;
  varying vec3 vNormal, vOlho, vLocal;
  varying float vVida;
  void main() {
    float t = fract(tempo * vida.y + vida.x);
    vec3 solto = position - centro;
    float incha = .55 + .75 * smoothstep(0., .55, t);
    // Escorre para trás e para cima, serpenteando; o rolo se enruga enquanto anda.
    vec3 rumo = vec3(sin(t * 5. + vida.x * 40.) * .07, .1 * t + .1 * t * t, -.62 * t * t - .1 * t);
    float ruga = 1. + .16 * sin(solto.x * 60. + tempo * 3. + vida.x * 30.) * sin(solto.y * 52. - tempo * 2.3);
    vec3 p = centro + rumo + solto * incha * ruga;
    vec4 mundo = modelMatrix * vec4(p, 1.);
    vec4 vista = viewMatrix * mundo;
    vNormal = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normal);
    vOlho = isOrthographic ? vec3(0., 0., 1.) : -vista.xyz;
    vLocal = p;
    vVida = smoothstep(0., .12, t) * (1. - smoothstep(.5, 1., t));
    gl_Position = projectionMatrix * vista;
  }`;

const FRAGMENTO = /* glsl */ `
  uniform float tempo, opacidade;
  varying vec3 vNormal, vOlho, vLocal;
  varying float vVida;
  void main() {
    float frente = abs(dot(normalize(vNormal), normalize(vOlho)));
    float veio = .5 + .5 * sin(vLocal.y * 21. + sin(vLocal.x * 17. + tempo * 1.3) * 2. - tempo * 2.4 + vLocal.z * 9.);
    float a = pow(smoothstep(.04, .8, frente), 1.35) * vVida * (.72 + .28 * veio) * opacidade;
    // A fumaça é quase preta; a beira rala deixa ver um roxo frio.
    vec3 tom = mix(vec3(.062, .05, .085), vec3(.006, .005, .01), smoothstep(.15, .75, frente) * (.7 + .3 * veio));
    gl_FragColor = vec4(tom, min(1., a));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

class MaterialDeFumaca extends THREE.ShaderMaterial {
  constructor() {
    super({ vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false, uniforms: { tempo: { value: 0 }, opacidade: { value: 1 } } });
    this.userData.aura = true;
  }

  override onBeforeRender(): void {
    (this.uniforms.tempo as THREE.IUniform).value = (performance.now() / 1000) % 600;
    (this.uniforms.opacidade as THREE.IUniform).value = this.opacity;
    this.uniformsNeedUpdate = true;
  }
}

let material: MaterialDeFumaca | undefined;

/** Os rolos em volta de onde o corpo estaria (a cabeça, os ombros largos, os braços e o manto). */
function rolos(): THREE.BufferGeometry {
  const N = 34, bola = new THREE.SphereGeometry(1, seg(22, 8), seg(16, 6));
  const pos: number[] = [], nor: number[] = [], centro: number[] = [], vida: number[] = [], indices: number[] = [];
  const p = bola.getAttribute('position'), n = bola.getAttribute('normal'), ordem = bola.index;
  for (let k = 0; k < N; k++) {
    const g = k * 2.39996, t = (k + 0.5) / N, alto = 0.22 + 0.86 * t;
    const largo = 0.1 + 0.24 * Math.sin(Math.min(1, t * 1.12) * Math.PI) ** 0.8;
    const c = [Math.sin(g) * largo, alto, Math.cos(g) * largo * 0.55 + 0.04] as const;
    const r = 0.12 + 0.07 * (0.5 + 0.5 * Math.sin(k * 5.7));
    const inicio = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      pos.push(c[0] + p.getX(i) * r, c[1] + p.getY(i) * r, c[2] + p.getZ(i) * r);
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      centro.push(...c);
      vida.push((k * 0.61803) % 1, 0.62 + 0.3 * ((k * 0.377) % 1));
    }
    if (ordem) for (let i = 0; i < ordem.count; i++) indices.push(inicio + ordem.getX(i));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('centro', new THREE.Float32BufferAttribute(centro, 3));
  geo.setAttribute('vida', new THREE.Float32BufferAttribute(vida, 2));
  geo.setIndex(indices);
  bola.dispose();
  return geo;
}

/** O pivô da fumaça. Nos clipes ele fica encolhido: quem o abre é `desfazerEmFumaca`. */
export function fumacaDoCorvo(pai: THREE.Object3D): THREE.Group {
  // A origem no meio do corpo: ao encolher, a fumaça se recolhe para dentro do peito.
  const g = pivo('fumaca', pai, 0, 0.62, 0);
  const nuvem = new THREE.Mesh(rolos(), (material ??= new MaterialDeFumaca()));
  nuvem.position.y = -0.62;
  nuvem.renderOrder = 1;
  g.add(nuvem);
  g.scale.setScalar(0.0001);
  return g;
}

interface Estado { corpo: THREE.Object3D | undefined; fumaca: THREE.Object3D | undefined; quanto: number; ms: number; solidoAte: number }
const estados = new WeakMap<THREE.Object3D, Estado>();

/** O corvo deve ser fumaça neste quadro? Só quem se move, sem golpear, conjurar nem ter acabado de apanhar. */
export function emFumaca(p: Pick<PedidoVivo, 'estado' | 'golpe' | 'golpeado'>): boolean {
  if (p.golpeado && p.golpeado.desdeMs < SOLIDO_MS) return false;
  if (peloGolpe(p.estado) || p.estado.endsWith('onjurar') || p.estado === 'morte') return false;
  return p.estado !== 'parado' && p.estado !== 'montar';
}

/** Depois da pose do quadro: troca o corpo pela fumaça (ou de volta) no ritmo da passagem. No retrato (`null`), de uma vez. */
export function desfazerEmFumaca(raiz: THREE.Object3D, p: PedidoVivo, relogioMs: number | null): void {
  const agoraMs = relogioMs ?? 0;
  const alvo = emFumaca(p) ? 1 : 0;
  let e = estados.get(raiz);
  if (!e) {
    e = { corpo: raiz.getObjectByName('f_corpo'), fumaca: raiz.getObjectByName('f_fumaca'), quanto: alvo, ms: agoraMs, solidoAte: 0 };
    estados.set(raiz, e);
  }
  if (p.golpeado && p.golpeado.desdeMs < SOLIDO_MS) e.solidoAte = agoraMs + SOLIDO_MS - p.golpeado.desdeMs;
  const destino = agoraMs < e.solidoAte ? 0 : alvo;
  const dt = Math.min(100, Math.max(0, agoraMs - e.ms));
  e.ms = agoraMs;
  e.quanto = destino > e.quanto ? Math.min(destino, e.quanto + dt / DESFAZ_MS) : Math.max(destino, e.quanto - dt / SOLIDIFICA_MS);
  if (relogioMs === null) e.quanto = alvo;
  const k = e.quanto * e.quanto * (3 - 2 * e.quanto);
  // O corpo afina antes de sumir: some para dentro da nuvem, que já abriu.
  e.corpo?.scale.setScalar(Math.max(0.0001, 1 - Math.max(0, k * 1.6 - 0.6)));
  if (e.corpo) e.corpo.visible = k < 0.995;
  e.fumaca?.scale.setScalar(Math.max(0.0001, Math.min(1, k * 1.5)));
  if (e.fumaca) e.fumaca.visible = k > 0.005;
}
