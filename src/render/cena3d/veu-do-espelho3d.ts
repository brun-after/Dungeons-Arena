// O véu da Linha do Espelho no mundo 3D (D-253, 26/12/2026): uma folha curva de luar líquido, alta no meio e baixa nas
// pontas, com a borda de cima desfiada. O reflexo escorre por ela como mercúrio, cada tiro que passa abre uma onda e, no
// fim, ela se desfaz em grãos acesos. São duas folhas: o véu e o reflexo dele, um passo à frente (um vira dois). O arco
// do chão e as ponteiras são de render/arqueiro/espelho.ts. O programa é um só, preparado com a cena (programas3d.ts).

import * as THREE from 'three';
import {
  ALTO_DO_VEU, alturaDoVeu, desfeito, INCLINA, IRIS_DO_ESPELHO, noArco, TINTA_DO_ESPELHO, type VeuDoEspelho,
} from '../arqueiro/espelho';

const COLUNAS = 40, FILAS = 9, ONDAS = 4;
/** Quanto o reflexo fica à frente do véu, em células, e a força dele. */
const REFLEXO = { frente: 0.24, forca: 0.4 };
/** A força do véu quando ele fica entre a câmera e o Arqueiro, para o corpo seguir à vista. */
const NA_FRENTE_DO_CORPO = 0.62;

export function materialDoVeu(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTempo: { value: 0 }, uSobe: { value: 1 }, uDesfaz: { value: 0 }, uMeia: { value: 2 }, uAlto: { value: ALTO_DO_VEU },
      uForca: { value: 1 }, uFase: { value: 0 }, uRumo: { value: new THREE.Vector2(1, 0) },
      uOndas: { value: Array.from({ length: ONDAS }, () => new THREE.Vector4()) },
      uFundo: { value: new THREE.Color(TINTA_DO_ESPELHO.escura) }, uCor: { value: new THREE.Color(TINTA_DO_ESPELHO.cor) },
      uLuz: { value: new THREE.Color(TINTA_DO_ESPELHO.luz) }, uIris: { value: new THREE.Color(IRIS_DO_ESPELHO) },
    },
    vertexShader: /* glsl */ `
      uniform float uTempo, uSobe, uFase;
      uniform vec2 uRumo;
      varying vec2 vLugar;
      void main() {
        // uv: as células ao longo do arco e a altura cheia. A folha sobe do chão e balança mais no alto.
        vLugar = vec2(uv.x, uv.y);
        vec3 p = position;
        p.xz += uRumo * uv.y * (0.055 * sin(uv.x * 2.1 + uTempo * 1.25 + uFase) + 0.03 * sin(uv.x * 4.7 - uTempo * 1.9));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo, uSobe, uDesfaz, uMeia, uAlto, uForca, uFase;
      uniform vec4 uOndas[${ONDAS}];
      uniform vec3 uFundo, uCor, uLuz, uIris;
      varying vec2 vLugar;
      float acaso(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float ruido(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(acaso(i), acaso(i + vec2(1.0, 0.0)), f.x), mix(acaso(i + vec2(0.0, 1.0)), acaso(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float nuvem(vec2 p) { return 0.55 * ruido(p) + 0.3 * ruido(p * 2.1 + 3.7) + 0.15 * ruido(p * 4.3 + 9.1); }
      void main() {
        float x = vLugar.x, h = vLugar.y, t = uTempo;
        float c = clamp(1.0 - abs(x) / uMeia, 0.0, 1.0);
        float topo = uAlto * (0.3 + 0.7 * smoothstep(0.0, 0.9, c)) * uSobe;
        // As ondas dos tiros: um anel claro que corre e a água que ele empurra.
        float anel = 0.0, empurra = 0.0;
        for (int i = 0; i < ${ONDAS}; i++) {
          float u = uOndas[i].z, a = uOndas[i].w * (1.0 - u) * (1.0 - u);
          float frente = length(vec2(x, h) - uOndas[i].xy) - 1.7 * u;
          anel += a * (exp(-frente * frente * 110.0) + 0.5 * exp(-(frente + 0.2) * (frente + 0.2) * 160.0));
          empurra += a * sin(frente * 20.0) * exp(-abs(frente) * 4.0);
        }
        // O líquido: um ruído dobrado sobre si mesmo, esticado na vertical, que desce devagar.
        vec2 q = vec2(x * 1.15 + uFase, h * 0.62 + t * 0.13) + 0.16 * empurra;
        vec2 dobra = vec2(nuvem(q * 1.5 + vec2(0.0, t * 0.08)), nuvem(q * 1.5 + vec2(5.2, 1.3 - t * 0.06)));
        float f = nuvem(q * 1.35 + 2.3 * dobra);
        float veio = pow(1.0 - abs(sin(f * 12.0 + t * 0.35)), 9.0);
        float faixa = pow(0.5 + 0.5 * sin(x * 1.7 + h * 0.5 + dobra.x * 3.2 - t * 0.6), 12.0);
        // Para cima ele rareia, até sobrarem só os fiapos que sobem e somem no ar.
        float alto = clamp(h / max(topo, 0.01), 0.0, 1.0);
        float fiapo = pow(ruido(vec2(x * 8.0 + 1.5 * dobra.x + uFase, h * 0.7 - t * 0.55)), 2.2);
        float nevoa = nuvem(vec2(x * 1.9 + uFase, h * 1.1 - t * 0.35));
        float corpo = 1.0 - smoothstep(0.28 + 0.4 * nevoa, 0.62 + 0.38 * nevoa, alto);
        float fio = fiapo * smoothstep(0.3, 0.65, alto) * (1.0 - smoothstep(0.7, 1.0, alto + 0.25 * nevoa - 0.1));
        float pe = exp(-h * 7.0), beira = smoothstep(0.0, 0.1, c) * step(0.01, topo);
        // O fim: os grãos se soltam, acesos na hora de sumir.
        float grao = 0.7 * nuvem(vec2(x, h) * 3.4 + uFase) + 0.3 * acaso(floor(vec2(x, h) * 26.0));
        float corte = uDesfaz * 1.15 - 0.12;
        float fica = smoothstep(corte, corte + 0.1, grao), brasa = fica * (1.0 - smoothstep(corte + 0.08, corte + 0.24, grao)) * step(0.001, uDesfaz);
        float brilho = 0.04 + 0.1 * f * f + 0.4 * veio + 0.22 * faixa + 0.26 * pe + 1.1 * anel + 1.2 * brasa;
        vec3 tom = mix(uCor, uLuz, clamp(0.5 * faixa + 0.6 * veio + 0.9 * anel, 0.0, 1.0));
        tom = mix(tom, uIris, clamp(0.6 * (1.0 - c) + 0.45 * alto - 0.5 * anel - 0.3 * veio, 0.0, 0.7));
        float alfa = beira * fica * uForca;
        // Um espelho d'água à noite: o corpo escurece o que está atrás, e só os fios de prata acendem.
        vec3 cor = (uFundo * 0.42 + tom * brilho) * corpo + mix(uCor, uIris, 0.4) * 0.3 * fio;
        gl_FragColor = vec4(cor * alfa, clamp((0.46 - 0.16 * alto + 0.2 * faixa + 0.15 * veio) * corpo + 0.12 * fio, 0.0, 0.8) * alfa);
        #include <colorspace_fragment>
      }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, forceSinglePass: true,
  });
}

interface Folha { malha: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }

export class VeusDoEspelho3d {
  private readonly dePe = new Map<string, Folha[]>();

  constructor(private readonly cena: THREE.Scene, private readonly altura: (x: number, y: number) => number) {}

  /** A folha curva, com o pé no relevo. */
  private forma(e: VeuDoEspelho, frente: number): THREE.BufferGeometry {
    const meia = e.celulas / 2, pos: number[] = [], uv: number[] = [], faces: number[] = [];
    for (let j = 0; j <= FILAS; j++) for (let i = 0; i <= COLUNAS; i++) {
      const x = -meia + (2 * meia * i) / COLUNAS, h = (ALTO_DO_VEU * 1.1 * j) / FILAS, p = noArco(e, x, frente + INCLINA * h), pe = noArco(e, x, frente);
      pos.push(p.x + 0.5, this.altura(pe.x, pe.y) + 0.04 + h, p.y + 0.5);
      uv.push(x, h);
      if (i < COLUNAS && j < FILAS) {
        const k = j * (COLUNAS + 1) + i;
        faces.push(k, k + 1, k + COLUNAS + 2, k, k + COLUNAS + 2, k + COLUNAS + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    return g;
  }

  private erguer(e: VeuDoEspelho): Folha[] {
    return [{ frente: 0, forca: 1, fase: 0 }, { ...REFLEXO, fase: 7.3 }].map(({ frente, forca, fase }) => {
      const material = materialDoVeu(), malha = new THREE.Mesh(this.forma(e, frente), material), u = material.uniforms;
      // A câmera olha do lado +x +y: um véu para lá cobre quem o ergueu.
      if (u.uForca) u.uForca.value = forca * (1 - (1 - NA_FRENTE_DO_CORPO) * Math.max(0, (e.dirX + e.dirY) * Math.SQRT1_2));
      if (u.uFase) u.uFase.value = fase;
      if (u.uMeia) u.uMeia.value = e.celulas / 2;
      (u.uRumo?.value as THREE.Vector2).set(e.dirX, e.dirY);
      malha.name = 'veu-do-espelho';
      malha.renderOrder = 4;
      malha.frustumCulled = false;
      this.cena.add(malha);
      return { malha };
    });
  }

  quadro(veus: readonly VeuDoEspelho[], segundos: number): void {
    const vistos = new Set<string>();
    for (const e of veus) {
      vistos.add(e.chave);
      let folhas = this.dePe.get(e.chave);
      if (!folhas) this.dePe.set(e.chave, (folhas = this.erguer(e)));
      const sobe = Math.max(0, alturaDoVeu(e.idade)), desfaz = desfeito(e.falta);
      for (const { malha } of folhas) {
        const u = malha.material.uniforms;
        if (u.uTempo) u.uTempo.value = segundos;
        if (u.uSobe) u.uSobe.value = sobe;
        if (u.uDesfaz) u.uDesfaz.value = desfaz;
        (u.uOndas?.value as THREE.Vector4[]).forEach((v, i) => { const o = e.ondas[e.ondas.length - 1 - i]; if (o) v.set(o.x, o.h, o.u, 1); else v.set(0, 0, 1, 0); });
      }
    }
    for (const [chave, folhas] of this.dePe) if (!vistos.has(chave)) this.baixar(chave, folhas);
  }

  private baixar(chave: string, folhas: readonly Folha[]): void {
    for (const { malha } of folhas) {
      malha.removeFromParent();
      malha.geometry.dispose();
      malha.material.dispose();
    }
    this.dePe.delete(chave);
  }

  destruir(): void {
    for (const [chave, folhas] of this.dePe) this.baixar(chave, folhas);
  }
}
