// A fumaça fica no mundo depois de sair da pele ou do fio da lâmina.
// Uma única malha para todos os atores. A profundidade do corpo recorta o vapor.
import * as THREE from 'three';

const LIMITE = 512;
const MEMBROS = ['upperarm', 'calf', 'lowerarm', 'thigh', 'upperarm', 'lowerarm', 'calf'] as const;

interface Mecha {
  origem: THREE.Vector3;
  inicio: number;
  vida: number;
  fase: number;
  escala: number;
  corte: boolean;
}

export class FumacaIra {
  private readonly vivas: Mecha[] = [];
  private readonly pulsos = new WeakMap<THREE.Object3D, { ms: number; passo: number }>();
  private readonly matriz = new THREE.Matrix4();
  private readonly ponto = new THREE.Vector3();
  private readonly dados = new THREE.InstancedBufferAttribute(new Float32Array(LIMITE * 4), 4);
  private readonly malha: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(cena: THREE.Scene) {
    const plano = new THREE.PlaneGeometry();
    plano.setAttribute('vapor', this.dados.setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: `
        attribute vec4 vapor;
        varying vec2 p;
        varying vec3 dados;
        void main() {
          dados = vapor.xyz;
          p = uv * 2.0 - 1.0;
          vec4 centro = modelViewMatrix * instanceMatrix[3];
          centro.xy += position.xy * vapor.w;
          gl_Position = projectionMatrix * centro;
        }
      `,
      fragmentShader: `
        varying vec2 p;
        varying vec3 dados;
        float hash(vec2 v) {
          vec3 q = fract(v.xyx * vec3(.1031,.1030,.0973));
          q += dot(q,q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float ruido(vec2 v) {
          vec2 i = floor(v), f = fract(v);
          f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                     mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
        }
        void main() {
          float t = dados.x, fase = dados.y, corte = dados.z;
          vec2 q = p * vec2(1.2,.95);
          q.x += .16 * sin(q.y * 4.0 + fase + t*4.0);
          vec2 v = q * 2.3 + vec2(fase, -t * 1.7);
          float n = .65 * ruido(v) + .35 * ruido(v*2.4 + t);
          float densidade = (1.0-smoothstep(.12,1.0,length(q))) * smoothstep(.16,.80,n);
          float alfa = smoothstep(0.0,.11,t) * (1.0-smoothstep(.15,1.0,t));
          vec3 cor = mix(vec3(.98,.014,.009),vec3(.082,.001,.006),smoothstep(.05,.95,t+.36*(.5-n)));
          gl_FragColor = vec4(cor, densidade * alfa * (.62 + .30*corte));
          #include <colorspace_fragment>
        }
      `,
    });
    this.malha = new THREE.InstancedMesh(plano, material, LIMITE);
    this.malha.frustumCulled = false;
    this.malha.count = 0;
    this.malha.renderOrder = 4;
    this.malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cena.add(this.malha);
  }

  corpo(raiz: THREE.Object3D, ms: number, escala: number, reduzido: boolean): void {
    const pulso = this.pulsos.get(raiz) ?? { ms: -Infinity, passo: 0 };
    if (ms - pulso.ms < (reduzido ? 88 : 44)) return;
    pulso.ms = ms;
    this.pulsos.set(raiz, pulso);
    for (const lado of ['l', 'r']) {
      const membro = MEMBROS[pulso.passo++ % MEMBROS.length];
      if (!membro) continue;
      const osso = raiz.getObjectByName(membro + '_' + lado);
      if (!osso) continue;
      osso.getWorldPosition(this.ponto);
      // Desloca até a superfície do membro, em direções diferentes a cada sopro.
      const a = pulso.passo * 2.4;
      this.ponto.x += Math.cos(a) * .11 * escala;
      this.ponto.z += Math.sin(a) * .11 * escala;
      this.soltar(this.ponto, ms, escala, false);
    }
  }

  corte(de: THREE.Vector3, ate: THREE.Vector3, ms: number, escala: number, reduzido: boolean): void {
    const passos = Math.min(8, Math.ceil(de.distanceTo(ate) / (escala * (reduzido ? .24 : .12))));
    for (let i = 1; i <= passos; i++) this.soltar(this.ponto.lerpVectors(de, ate, i / passos), ms, escala, true);
  }

  private soltar(p: THREE.Vector3, inicio: number, escala: number, corte: boolean): void {
    if (this.vivas.length >= LIMITE) return;
    this.vivas.push({ origem: p.clone(), inicio, vida: (corte ? 380 : 620) + Math.random() * 240, fase: Math.random() * 100, escala, corte });
  }

  quadro(ms: number): void {
    let i = 0;
    for (const m of this.vivas) {
      const t = (ms - m.inicio) / m.vida;
      if (t >= 1) continue;
      this.vivas[i] = m;
      const d = m.escala * t * (m.corte ? .25 : .43);
      const p = m.origem;
      const a = m.fase + t * 2;
      this.malha.setMatrixAt(i, this.matriz.makeTranslation(p.x + .32 * d * Math.cos(a), p.y + d, p.z + .32 * d * Math.sin(a)));
      this.dados.setXYZW(i++, t, m.fase, Number(m.corte), m.escala * ((m.corte ? .29 : .34) + .46 * t));
    }
    this.vivas.length = this.malha.count = i;
    this.malha.visible = i > 0;
    if (i) this.malha.instanceMatrix.needsUpdate = this.dados.needsUpdate = true;
  }

  destruir(): void {
    this.malha.removeFromParent();
    this.malha.geometry.dispose();
    this.malha.material.dispose();
    this.malha.dispose();
  }
}
