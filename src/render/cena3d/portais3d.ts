import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

interface Boca {
  escala?: number;
  x: number;
  y: number;
  par: boolean;
  desenho: { cor: number; aceso: boolean; tMs: number };
}

// Aro facetado de pedra com cunhas de bronze e duas soleiras. Uma malha
// compartilhada por todas as portas, incluindo a face de trás.
function moldura() {
  const pecas: THREE.BufferGeometry[] = [];
  function incluir(g: THREE.BufferGeometry, tom: number) {
    const cor = new THREE.Color(tom);
    const cores = new Float32Array(3 * g.getAttribute('position').count);
    for (let i = 0; i < cores.length; i += 3) cor.toArray(cores, i);
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    pecas.push(g);
  }
  const aro = new THREE.TorusGeometry(0.62, 0.114, 6, 24);
  aro.scale(1, 1.36, 1.45).translate(0, 0.93, 0);
  incluir(aro, 0x706675);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const chave = i % 3 === 0;
    const cunha = new THREE.BoxGeometry(chave ? 0.21 : 0.09, chave ? 0.35 : 0.25, 0.37);
    cunha.rotateZ(-a).translate(0.62 * Math.sin(a), 0.93 + 0.84 * Math.cos(a), 0);
    incluir(cunha, chave ? 0xd6a45e : 0x978068);
  }
  incluir(new THREE.CylinderGeometry(0.84, 0.9, 0.13, 10).scale(1, 1, 0.64).translate(0, 0.05, 0), 0x484052);
  incluir(new THREE.CylinderGeometry(0.72, 0.77, 0.1, 10).scale(1, 1, 0.61).translate(0, 0.155, 0), 0x938377);
  return mergeGeometries(pecas, false);
}

/** Funil de três anéis. O centro fica atrás da moldura, a borda na frente. */
function passagem() {
  const pos = [], uv = [], faces = [];
  const n = 24;
  for (const [r, z] of [[0.08, -0.37], [0.64, -0.16], [1, 0.09]] as const) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      const k = pos.length / 3, j = i === n - 1 ? k - i : k + 1;
      pos.push(x * 0.566, 0.93 + y * 0.766, z);
      uv.push(x, y);
      if (k >= n) faces.push(k - n, k, j, j, j - n, k - n);
    }
  }
  for (let i = 1; i < n - 1; i++) faces.push(0, i, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(faces);
  return g;
}

function energia() {
  return new THREE.ShaderMaterial({
    uniforms: { tom: { value: new THREE.Color() }, tempo: { value: 0 }, aberto: { value: 0 } },
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform vec3 tom;
      uniform float tempo, aberto;
      void main() {
        float r = length(p);
        float a = atan(p.y, p.x + 0.00001);
        float veios = sin(4.*a + r*17. - tempo*2. + sin(3.*a - tempo));
        float onda = .5 + .5*cos(24.*r - tempo*3. + veios*2.);
        float brilho = smoothstep(.84, .98, r);
        vec3 luz = tom * (.12 + .5*onda*onda + .34*veios*veios) * r;
        luz += (tom + vec3(.55)) * (brilho + .9*pow(1.-min(r,1.), 6.));
        gl_FragColor = vec4(mix(vec3(.012, .009, .021), luz, aberto), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

export class Portais3d {
  private readonly aro = new THREE.Mesh(moldura(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  private readonly fundo = passagem();
  private readonly ativos = new Map<string, { grupo: THREE.Group; efeito: THREE.ShaderMaterial }>();

  constructor(private readonly cena: THREE.Object3D, private readonly altura: (x: number, y: number) => number) {}

  quadro(lista: readonly Boca[]): void {
    const vistos = new Set<string>();
    for (const { x, y, par, desenho, escala } of lista) {
      const chave = String(x) + ',' + String(y);
      vistos.add(chave);
      let portal = this.ativos.get(chave);
      if (!portal) {
        const grupo = new THREE.Group(), efeito = energia();
        grupo.add(this.aro.clone(), new THREE.Mesh(this.fundo, efeito));
        grupo.rotation.y = Math.PI / 4 - 0.32;
        this.cena.add(grupo);
        portal = { grupo, efeito };
        this.ativos.set(chave, portal);
      }
      portal.grupo.position.set(x + 0.5, this.altura(x, y), y + 0.5);
      portal.grupo.scale.setScalar(escala ?? (par ? 0.72 : 1));
      const u = portal.efeito.uniforms;
      if (u.tom && u.tempo && u.aberto) {
        (u.tom.value as THREE.Color).setHex(desenho.cor);
        u.tempo.value = desenho.tMs / 1000;
        u.aberto.value = desenho.aceso ? 1 : 0;
      }
    }
    for (const [chave, p] of this.ativos) {
      if (vistos.has(chave)) continue;
      this.cena.remove(p.grupo);
      p.efeito.dispose();
      this.ativos.delete(chave);
    }
  }

  destruir(): void {
    this.quadro([]);
    this.aro.geometry.dispose();
    this.aro.material.dispose();
    this.fundo.dispose();
  }
}
