// O chão tomado por um elemento na cena 3D (14/12/2026, D-226): os campos táticos e o chão amaldiçoado do círculo do
// Alquimista. Com a cena 3D, o desenho do Pixi (render/pisos-dos-campos.ts) ficava por cima do mundo inteiro, um
// desenho 2D no mapa, sobre os pés de quem pisava nele e as árvores. Aqui a mancha é uma placa que segue o relevo, no
// lugar dela no mundo (quem está em cima a cobre, a noite a escurece, o que brilha continua aceso), e o que sobe do
// chão (as chamas, a fumaça, a neblina, as fagulhas) sobe de verdade, de frente para a câmera. Os shaders estão em
// chao-elemental3d-shaders.ts; as cores, as mesmas da cena 2D (render/chao-elemental.ts).

import * as THREE from 'three';
import { hash01 } from '../../combat/entrega/rota';
import type { CampoTatico } from '../../combat/estado-tatico';
import { DT_MS } from '../../core/loop';
import { materiaDoCampo } from '../campos-comuns';
import { PALETAS_DO_CHAO, type MateriaDoChao } from '../chao-elemental';
import { FRAGMENTO_DO_CHAO, FRAGMENTO_DO_QUE_SOBE, TIPO_DO_CHAO, TIPO_DO_QUE_SOBE, VERTICE_DO_CHAO, VERTICE_DO_QUE_SOBE } from './chao-elemental3d-shaders';

/** Quanto o chão leva para aparecer e para sumir. */
const FADE_MS = 600;
/** Quanto a marca leva para sumir depois de sair da lista (a entrega acabou). */
const SAIDA_MS = 450;
/** Quanto a placa fica acima do chão (unidades), para não brigar com ele. */
const FOLGA = 0.04;
/** Quantos do que sobe cabem na cena. */
const LIMITE_FORJA = 512;
const LIMITE = 320 + LIMITE_FORJA;

/** O que sobe de cada matéria: o tipo, a cor, quantos por célula de área, o ciclo (ms), a subida e o tamanho. */
interface Subida { tipo: number; cor: number; alfa: number; porCelula: number; teto: number; cicloMs: number; sobe: number; escala: number }
const SUBIDAS: Partial<Record<MateriaDoChao, Subida>> = {
  fogo: { tipo: TIPO_DO_QUE_SOBE.chama, cor: 0xff6a1a, alfa: 0.95, porCelula: 0.7, teto: 24, cicloMs: 1100, sobe: 0.2, escala: 0.42 },
  trevas: { tipo: TIPO_DO_QUE_SOBE.trevas, cor: 0xaf4dff, alfa: 0.96, porCelula: 0.65, teto: 16, cicloMs: 2100, sobe: 0.64, escala: 1.1 },
  veneno: { tipo: TIPO_DO_QUE_SOBE.fumaca, cor: 0x8fd060, alfa: 0.4, porCelula: 0.25, teto: 10, cicloMs: 2400, sobe: 0.7, escala: 0.45 },
  pantano: { tipo: TIPO_DO_QUE_SOBE.fumaca, cor: 0x9aa860, alfa: 0.35, porCelula: 0.2, teto: 8, cicloMs: 2600, sobe: 0.6, escala: 0.45 },
  nevoa: { tipo: TIPO_DO_QUE_SOBE.neblina, cor: 0xafc69a, alfa: 0.55, porCelula: 0.35, teto: 14, cicloMs: 3600, sobe: 0.1, escala: 1.1 },
  gelo: { tipo: TIPO_DO_QUE_SOBE.neblina, cor: 0xe8f6ff, alfa: 0.3, porCelula: 0.2, teto: 8, cicloMs: 3200, sobe: 0.15, escala: 0.8 },
  terra: { tipo: TIPO_DO_QUE_SOBE.neblina, cor: 0xa88a5e, alfa: 0.25, porCelula: 0.12, teto: 6, cicloMs: 2400, sobe: 0.2, escala: 0.6 },
  sagrado: { tipo: TIPO_DO_QUE_SOBE.fagulha, cor: 0xffe7a8, alfa: 1, porCelula: 0.7, teto: 20, cicloMs: 1600, sobe: 0.9, escala: 0.1 },
  cura: { tipo: TIPO_DO_QUE_SOBE.fagulha, cor: 0xffdd8c, alfa: 1, porCelula: 0.6, teto: 18, cicloMs: 1700, sobe: 0.8, escala: 0.1 },
  raio: { tipo: TIPO_DO_QUE_SOBE.fagulha, cor: 0xbfe0ff, alfa: 1, porCelula: 0.35, teto: 10, cicloMs: 700, sobe: 0.35, escala: 0.08 },
  psiquico: { tipo: TIPO_DO_QUE_SOBE.fagulha, cor: 0xf0a0ff, alfa: 0.9, porCelula: 0.35, teto: 10, cicloMs: 1800, sobe: 0.6, escala: 0.09 },
};

/**
 * Um chão para a cena 3D: o campo tático, o amaldiçoado ou a marca de uma entrega (a chuva ácida, a brasa, a geada).
 * `chave` o identifica de um quadro para o outro; `faltaMs` é quanto ainda dura (Infinity se não se sabe: some aos
 * poucos quando sai da lista).
 */
export interface AreaNoChao3d {
  chave: string;
  semente: number;
  x: number;
  y: number;
  raio: number;
  materia: MateriaDoChao;
  quadrada: boolean;
  faltaMs: number;
  intensidade?: number;
  estatico?: boolean;
  /** Uma área vinculada ao dono precisa desaparecer junto com ele. */
  saidaImediata?: boolean;
  /** Tesselar as áreas grandes em passos de uma célula. A textura continua por fragmento. */
  gradePorCelula?: boolean;
}

/** Os campos táticos que viram chão (a muralha é de pé, não chão). */
export function areasDosCampos(campos: readonly CampoTatico[], tick: number): AreaNoChao3d[] {
  const areas: AreaNoChao3d[] = [];
  for (const c of campos) {
    if (c.tipo === 'muralha' || c.ateTick <= tick) continue;
    areas.push({ chave: `c${c.id}`, semente: c.id, x: c.x, y: c.y, raio: c.raio, materia: materiaDoCampo(c), quadrada: c.tipo !== 'amaldicoado', faltaMs: (c.ateTick - tick) * DT_MS });
  }
  return areas;
}

interface Placa {
  malha: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  area: AreaNoChao3d;
  nasceu: number;
  /** Quando saiu da lista (some aos poucos), ou NaN. */
  saiu: number;
}

/** A altura do chão em unidades na célula (x, y) (o inteiro é a célula; a cena 3D põe o centro em +0,5). */
export type AlturaDoChao3d = (x: number, y: number) => number;

/** A placa da área: uma grade que cobre a mancha e acompanha o relevo; `local` é o ponto em células a partir do centro. */
function gradeDoChao(c: AreaNoChao3d, altura: AlturaDoChao3d): THREE.BufferGeometry {
  const meio = (c.raio + 0.5) * 1.25;
  const lados = Math.max(6, Math.ceil(meio * 2 * (c.gradePorCelula ? 1 : 2.5)));
  const n = lados + 1;
  const pos = new Float32Array(n * n * 3);
  const local = new Float32Array(n * n * 2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const lx = -meio + (2 * meio * i) / lados;
    const ly = -meio + (2 * meio * j) / lados;
    const k = j * n + i;
    pos[3 * k] = c.x + 0.5 + lx;
    pos[3 * k + 1] = altura(c.x + lx, c.y + ly) + FOLGA;
    pos[3 * k + 2] = c.y + 0.5 + ly;
    local[2 * k] = lx;
    local[2 * k + 1] = ly;
  }
  const indices: number[] = [];
  for (let j = 0; j < lados; j++) for (let i = 0; i < lados; i++) {
    const a = j * n + i;
    indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('local', new THREE.BufferAttribute(local, 2));
  g.setIndex(indices);
  g.computeBoundingSphere();
  return g;
}

function materialDoChao(c: AreaNoChao3d): THREE.ShaderMaterial {
  const m = c.materia;
  const p = PALETAS_DO_CHAO[m];
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: {
      uT: { value: 0 }, uSemente: { value: hash01(c.semente, 1) * 10 }, uRaio: { value: c.raio }, uAlfa: { value: 0 }, uLuz: { value: 1 },
      uTipo: { value: TIPO_DO_CHAO[m] }, uQuadrada: { value: c.quadrada ? 1 : 0 },
      uFundo: { value: new THREE.Color(p.fundo) }, uMeio: { value: new THREE.Color(p.meio) }, uBorda: { value: new THREE.Color(p.borda) },
    },
    vertexShader: VERTICE_DO_CHAO,
    fragmentShader: FRAGMENTO_DO_CHAO,
  });
}

/** A presença de normais também faz parte da chave do programa no Three.js.
 * O preparo e o impacto precisam dos mesmos atributos de vértice. */
export function malhaDoChao(area: AreaNoChao3d, altura: AlturaDoChao3d) {
  return new THREE.Mesh(gradeDoChao(area, altura), materialDoChao(area));
}

export class ChaosElementais3d {
  private daForja = 0;
  private readonly placas = new Map<string, Placa>();
  private readonly matriz = new THREE.Matrix4();
  private readonly sobe = new THREE.InstancedBufferAttribute(new Float32Array(LIMITE * 4), 4);
  private readonly tinta = new THREE.InstancedBufferAttribute(new Float32Array(LIMITE * 4), 4);
  private readonly cor = new THREE.Color();
  private readonly subidas: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(private readonly cena: THREE.Scene, private readonly altura: AlturaDoChao3d) {
    const plano = new THREE.PlaneGeometry();
    plano.setAttribute('sobe', this.sobe.setUsage(THREE.DynamicDrawUsage));
    plano.setAttribute('tinta', this.tinta.setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { uT: { value: 0 } },
      vertexShader: VERTICE_DO_QUE_SOBE,
      fragmentShader: FRAGMENTO_DO_QUE_SOBE,
    });
    this.subidas = new THREE.InstancedMesh(plano, material, LIMITE);
    this.subidas.frustumCulled = false;
    this.subidas.count = 0;
    this.subidas.renderOrder = 4;
    this.subidas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cena.add(this.subidas);
  }

  /** As emissões dos corpos usam a mesma passada das chamas e da fumaça do cenário. */
  emitirDaForja(x: number, y: number, z: number, fase: number, semente: number, tamanho: number, trevas: boolean, alfa: number) {
    if (this.daForja >= LIMITE_FORJA) return;
    const i = this.daForja++;
    this.subidas.setMatrixAt(i,this.matriz.makeTranslation(x,y,z));
    this.sobe.setXYZW(i,fase,trevas ? TIPO_DO_QUE_SOBE.trevas : TIPO_DO_QUE_SOBE.pavio,semente,tamanho);
    this.tinta.setXYZW(i,.087,.008,.17,alfa);
  }

  /** Acompanha as áreas: cria a placa das novas, anima todas e deixa sumir aos poucos as que saíram. */
  quadro(areas: readonly AreaNoChao3d[], agoraMs: number, escuro: number): void {
    const vistas = new Set<string>();
    const t = agoraMs / 1000;
    const luz = 1 - 0.7 * Math.max(0, Math.min(1, escuro));
    let i = this.daForja;
    this.daForja = 0;
    for (const area of areas) {
      vistas.add(area.chave);
      const placa = this.placaDe(area, agoraMs);
      i = this.animar(placa, Math.min(1, 0.3 + (agoraMs - placa.nasceu) / FADE_MS, area.faltaMs / FADE_MS), t, luz, agoraMs, i);
    }
    for (const [chave, placa] of this.placas) {
      if (vistas.has(chave)) continue;
      if (placa.area.saidaImediata) { this.soltar(chave, placa); continue; }
      if (Number.isNaN(placa.saiu)) placa.saiu = agoraMs;
      const alfa = Math.min(1, 0.3 + (placa.saiu - placa.nasceu) / FADE_MS) * (1 - (agoraMs - placa.saiu) / SAIDA_MS);
      if (alfa <= 0 || placa.area.faltaMs <= FADE_MS) this.soltar(chave, placa);
      else i = this.animar(placa, alfa, t, luz, agoraMs, i);
    }
    const u = this.subidas.material.uniforms.uT;
    if (u) u.value = t;
    this.subidas.count = i;
    this.subidas.visible = i > 0;
    if (i) for (const atributo of [this.subidas.instanceMatrix,this.sobe,this.tinta]) {
      atributo.clearUpdateRanges();
      atributo.addUpdateRange(0,i*atributo.itemSize);
      atributo.needsUpdate = true;
    }
  }

  contagem(): number {
    return this.placas.size;
  }

  destruir(): void {
    for (const [id, placa] of this.placas) this.soltar(id, placa);
    this.subidas.removeFromParent();
    this.subidas.geometry.dispose();
    this.subidas.material.dispose();
    this.subidas.dispose();
  }

  private animar(placa: Placa, alfa: number, t: number, luz: number, agoraMs: number, i: number): number {
    const a = Math.max(0, Math.min(1, alfa)) * (placa.area.intensidade ?? 1);
    const u = placa.malha.material.uniforms;
    if (u.uT) u.uT.value = placa.area.estatico ? 0 : t;
    if (u.uAlfa) u.uAlfa.value = a * a * (3 - 2 * a);
    if (u.uLuz) u.uLuz.value = luz;
    return placa.area.estatico ? i : this.subir(placa.area, agoraMs, a, i);
  }

  private placaDe(area: AreaNoChao3d, agoraMs: number): Placa {
    const atual = this.placas.get(area.chave);
    if (atual && atual.area.materia === area.materia && atual.area.x === area.x && atual.area.y === area.y && atual.area.raio === area.raio) {
      atual.area = area;
      atual.saiu = Number.NaN;
      return atual;
    }
    if (atual) this.soltar(area.chave, atual);
    const malha = malhaDoChao(area, this.altura);
    malha.renderOrder = 1;
    this.cena.add(malha);
    const placa: Placa = { malha, area, nasceu: atual?.nasceu ?? agoraMs, saiu: Number.NaN };
    this.placas.set(area.chave, placa);
    return placa;
  }

  private soltar(chave: string, placa: Placa): void {
    placa.malha.removeFromParent();
    placa.malha.geometry.dispose();
    placa.malha.material.dispose();
    this.placas.delete(chave);
  }

  /** As chamas, a fumaça, a neblina ou as fagulhas da área, cada uma no seu ciclo, de pontos sorteados dentro dela. */
  private subir(c: AreaNoChao3d, agoraMs: number, alfa: number, i: number): number {
    const s = SUBIDAS[c.materia];
    if (!s) return i;
    const r = c.raio + 0.5;
    const n = Math.min(s.teto, Math.max(2, Math.round(s.porCelula * Math.PI * r * r)));
    this.cor.setHex(s.cor);
    for (let k = 0; k < n && i < LIMITE; k++) {
      const ciclo = s.cicloMs * (0.8 + 0.4 * hash01(c.semente, 900 + k));
      const volta = agoraMs / ciclo + hash01(c.semente, 700 + k);
      const fase = volta % 1;
      // A cada volta, outro ponto (o fogo e a fumaça não nascem sempre do mesmo lugar).
      const v = Math.floor(volta);
      const a = hash01(c.semente * 31 + v, 100 + k) * Math.PI * 2;
      const d = Math.sqrt(hash01(c.semente * 31 + v, 300 + k)) * r * 0.8;
      const lx = Math.cos(a) * d;
      const ly = Math.sin(a) * d;
      const chao = this.altura(c.x + lx, c.y + ly);
      const deriva = s.tipo === TIPO_DO_QUE_SOBE.neblina ? fase * 0.5 : 0;
      const escala = s.escala * (s.tipo === TIPO_DO_QUE_SOBE.fumaca ? 0.7 + 0.6 * fase : 0.8 + 0.4 * hash01(c.semente, 500 + k));
      const alto = s.tipo === TIPO_DO_QUE_SOBE.chama ? escala * 0.75 : s.tipo === TIPO_DO_QUE_SOBE.neblina ? escala * 0.2 : 0;
      this.matriz.makeTranslation(c.x + 0.5 + lx + deriva, chao + FOLGA + alto + s.sobe * fase, c.y + 0.5 + ly - deriva * 0.5);
      this.subidas.setMatrixAt(i, this.matriz);
      this.sobe.setXYZW(i, fase, s.tipo, hash01(c.semente, 600 + k) * 10, escala);
      this.tinta.setXYZW(i, this.cor.r, this.cor.g, this.cor.b, s.alfa * alfa);
      i++;
    }
    return i;
  }
}
