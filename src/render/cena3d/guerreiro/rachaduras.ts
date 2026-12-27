// O chão que cede debaixo do golpe (26/12/2026, D-254): as fendas abrem do centro para fora, com as beiras de pedra
// quebrada, o fundo escuro e a matéria do elemento acesa lá dentro. A placa segue o relevo e fica debaixo dos pés.

import * as THREE from 'three';
import type { AlturaDoChao3d } from '../chao-elemental3d';
import { indiceDaMateria, MATERIA, materialMarcial, type MateriaMarcial, type Relogio } from './materia';

const LIMITE = 20;
const FOLGA = 0.035;

export interface Rachadura {
  chave: string;
  /** Células. */
  x: number; y: number;
  raio: number;
  materia: MateriaMarcial;
  semente: number;
  /** Quanto as fendas já correram (0 a 1), o brilho que resta nelas e quanto a marca ainda aparece. */
  abriu: number; brasa: number; alfa: number;
  /** As oito fendas certas da Fratura; sem isto, abrem para onde o chão cede. */
  certas?: boolean;
  /** O chão puxado para dentro (o Abalo) antes de estourar. */
  suga?: number;
}

const VERTICE = `
  attribute vec2 local;
  varying vec2 vP;
  void main() {
    vP = local;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENTO = `
  uniform float uRaio, uMateria, uSemente, uAbriu, uBrasa, uAlfa, uCertas, uSuga;
  varying vec2 vP;
  ${MATERIA}
  // A distância até a fenda mais próxima e a largura dela neste ponto.
  vec2 fendas(float r, float a, float n, float desvio, float largura) {
    float passo = 6.2832 / n, k = floor(a / passo + .5), qual = mod(k, n);
    float s = hash(vec2(qual + uSemente * 9.0, n)), torto = mix((s - .5) * passo * .75, 0.0, uCertas);
    float anda = r * sin(a - k * passo - torto);
    anda += (ruido(vec2(r * 3.1, qual * 7.7 + desvio)) - .5) * .34 * smoothstep(.1, .9, r) + (ruido(vec2(r * 9.0, qual * 3.3 + desvio)) - .5) * .1;
    float alcance = uRaio * uAbriu * mix(.55 + .5 * s, 1.0, uCertas);
    float w = largura * (1.0 - smoothstep(.15, 1.0, r / max(.01, alcance))) * (.7 + .6 * ruido(vec2(r * 5.0, qual)));
    return vec2(abs(anda), r < alcance && cos(a - k * passo) > 0.0 ? w : 0.0);
  }
  void main() {
    int m = int(uMateria + .5);
    // Puxado para dentro, o chão racha em espiral.
    float r = length(vP), a = atan(vP.y, vP.x) + uSuga * r * .55, chao = fbm(vP * 2.7 + uSemente * 13.0);
    vec2 A = fendas(r, a, 8.0, 0.0, .13), B = fendas(r, a + .39, uCertas > .5 ? 8.0 : 11.0, 31.0, .055);
    float dentro = max(A.y > 0.0 ? 1.0 - smoothstep(A.y * .45, A.y, A.x) : 0.0, .85 * (B.y > 0.0 ? 1.0 - smoothstep(B.y * .4, B.y, B.x) : 0.0));
    float beira = max(A.y > 0.0 ? 1.0 - smoothstep(A.y, A.y + .1, A.x) : 0.0, B.y > 0.0 ? 1.0 - smoothstep(B.y, B.y + .06, B.x) : 0.0);
    // O miolo afunda em lajes soltas.
    float cova = (1.0 - smoothstep(.1, .62 + .35 * chao, r / max(.2, uRaio * (.42 + .3 * uSuga)))) * uAbriu;
    vec2 t = tecido(vP * .9, m, uSemente);
    float fuligem = clamp(max(cova * .62, beira * .55) * (.55 + .75 * chao), 0.0, 1.0);
    vec4 cor = vec4(vec3(.075, .058, .05) * uDia * fuligem, fuligem);
    float laje = smoothstep(.0, .5, beira - dentro) * smoothstep(.45, .7, chao) * .5;
    cor.rgb += vec3(.5, .44, .37) * uDia * laje * fuligem;
    cor = mix(cor, vec4(.02, .014, .016, 1.0), dentro);
    float aceso = max(dentro * dentro, cova * smoothstep(.55, .85, t.x) * .7) * uBrasa;
    vec4 luz = tinta(m, aceso, .5 + .65 * t.y);
    cor = luz + cor * (1.0 - luz.a);
    // O clarão que escapa das fendas banha as beiras.
    vec4 banho = tinta(m, beira * (1.0 - dentro) * .34 * uBrasa, .72);
    cor = banho + cor * (1.0 - banho.a);
    gl_FragColor = cor * uAlfa * (1.0 - smoothstep(uRaio * .92, uRaio * 1.12, r));
  }
`;

interface Placa { malha: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; vista: boolean }

export class Rachaduras {
  private readonly placas = new Map<string, Placa>();
  private readonly preparo: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(private readonly cena: THREE.Object3D, private readonly relogio: Relogio, private readonly altura: AlturaDoChao3d) {
    this.preparo = this.nova({ chave: '', x: 0, y: 0, raio: 0.5, materia: 'fisico', semente: 0, abriu: 0, brasa: 0, alfa: 0 });
  }

  private nova(r: Rachadura): Placa['malha'] {
    const meio = r.raio * 1.12, lados = Math.max(6, Math.ceil(meio * 5)), n = lados + 1;
    const pos = new Float32Array(n * n * 3), local = new Float32Array(n * n * 2), indices: number[] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const lx = -meio + (2 * meio * i) / lados, ly = -meio + (2 * meio * j) / lados, k = j * n + i;
      pos.set([r.x + 0.5 + lx, this.altura(r.x + lx, r.y + ly) + FOLGA, r.y + 0.5 + ly], 3 * k);
      local.set([lx, ly], 2 * k);
      if (i < lados && j < lados) indices.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('local', new THREE.BufferAttribute(local, 2));
    g.setIndex(indices);
    g.computeBoundingSphere();
    const material = materialMarcial(this.relogio, VERTICE, FRAGMENTO, { uRaio: { value: r.raio }, uMateria: { value: 0 }, uSemente: { value: r.semente }, uAbriu: { value: 0 },
      uBrasa: { value: 0 }, uAlfa: { value: 0 }, uCertas: { value: Number(!!r.certas) }, uSuga: { value: 0 } });
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -4;
    const malha = new THREE.Mesh(g, material);
    malha.name = 'rachadura-do-guerreiro';
    malha.renderOrder = 2;
    this.cena.add(malha);
    return malha;
  }

  por(r: Rachadura): void {
    let placa = this.placas.get(r.chave);
    if (!placa) {
      if (this.placas.size >= LIMITE || r.alfa <= 0.01) return;
      placa = { malha: this.nova(r), vista: true };
      this.placas.set(r.chave, placa);
    }
    placa.vista = true;
    const u = placa.malha.material.uniforms, por = (nome: string, v: number) => { const x = u[nome]; if (x) x.value = v; };
    por('uMateria', indiceDaMateria(r.materia));
    por('uAbriu', r.abriu);
    por('uBrasa', r.brasa);
    por('uAlfa', r.alfa);
    por('uSuga', r.suga ?? 0);
  }

  quadro(): void {
    this.preparo.visible = false;
    for (const [chave, p] of this.placas) {
      if (p.vista) p.vista = false;
      else {
        this.soltar(p.malha);
        this.placas.delete(chave);
      }
    }
  }

  private soltar(m: Placa['malha']): void {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  }

  destruir(): void {
    for (const p of this.placas.values()) this.soltar(p.malha);
    this.placas.clear();
    this.soltar(this.preparo);
  }
}
