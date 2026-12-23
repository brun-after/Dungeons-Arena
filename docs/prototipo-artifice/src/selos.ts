// A runa de cada construto em cena: gravada nas placas e acesa no ar, em duas metades. Sem ela as peças não se seguram.
import * as THREE from 'three';
import { OBRAS } from './obras-textos';
import { caminho, lados, PORCA, type Peca, type Versao } from './runas-tecnomagia';

/** As peças de cada equipamento: um construto usa a mesma runa dos dois lados, o encaixe usa meia runa de cada. */
export const PARES: Readonly<Record<string, readonly [Peca, Peca]>> = {
  canhao: ['canhao', 'canhao'], barreira: ['barreira', 'barreira'], bobina: ['bobina', 'bobina'], fole: ['fole', 'fole'], braco: ['braco', 'braco'], serra: ['serra', 'serra'], lente: ['lente', 'lente'],
  ...Object.fromEntries(Object.entries(OBRAS).map(([id, o]) => [id, o.par])),
  bastiao: ['canhao', 'barreira'], bate_estaca: ['canhao', 'braco'], domo: ['barreira', 'bobina'], caleidoscopio: ['serra', 'lente'],
};
export const versoes: Record<Peca, Versao> = { canhao: 'a', barreira: 'a', bobina: 'b', fole: 'b', braco: 'a', serra: 'a', lente: 'a' };
const cores: [string, string] = ['#e07adf', '#e07adf'];

interface Tinta { tela: HTMLCanvasElement; tex: THREE.CanvasTexture; gravada: THREE.MeshBasicMaterial; acesa: THREE.MeshBasicMaterial; fraca: THREE.MeshBasicMaterial }
const tintas = new Map<string, Tinta>();
const N = 320;
function pintar(id: string, t: Tinta): void {
  const g = t.tela.getContext('2d') as CanvasRenderingContext2D, [e, d] = PARES[id] as readonly [Peca, Peca], l = lados(e, d, versoes);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, N, N);
  g.setTransform((N * 0.84) / 100, 0, 0, (N * 0.84) / 100, N * 0.08, N * 0.08);
  for (const [formas, cor] of [[l.esq, cores[0]], [l.dir, e === d ? cores[0] : cores[1]]] as const) {
    g.fillStyle = g.shadowColor = cor;
    g.shadowBlur = 16;
    const p = new Path2D(caminho(formas));
    g.fill(p);
    g.shadowBlur = 0;
    g.fill(p);
  }
  g.fillStyle = '#fff6ff';
  g.fill(new Path2D(caminho(PORCA)));
  t.tex.needsUpdate = true;
}
export function tinta(id: string): Tinta {
  const pronta = tintas.get(id);
  if (pronta) return pronta;
  const tela = document.createElement('canvas');
  tela.width = tela.height = N;
  const tex = new THREE.CanvasTexture(tela);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const base = { map: tex, transparent: true, depthWrite: false, toneMapped: false };
  const t: Tinta = { tela, tex, gravada: new THREE.MeshBasicMaterial({ ...base, polygonOffset: true, polygonOffsetFactor: -2 }), acesa: new THREE.MeshBasicMaterial({ ...base, side: THREE.DoubleSide }), fraca: new THREE.MeshBasicMaterial({ ...base, side: THREE.DoubleSide, opacity: 0.2 }) };
  tintas.set(id, t);
  pintar(id, t);
  return t;
}
export const coresDasRunas = (): readonly [string, string] => cores;
export function pintarRunas(a?: string, b?: string): void {
  if (a) cores[0] = a;
  if (b) cores[1] = b;
  for (const [id, t] of tintas) pintar(id, t);
}

let atual = 'canhao';
/** O construto que está sendo montado agora: as placas dele levam a runa dele. */
export const construir = (id: string): void => { atual = id; };
export const gravada = (): THREE.Material => tinta(atual).gravada;

/** A runa acesa: duas metades que se abrem e se fecham, e que apagam de cima para baixo com a vida da peça. */
export class Selo {
  g = new THREE.Group();
  private metades: THREE.Group[] = [];
  private vivas: THREE.BufferGeometry[] = [];
  constructor(id: string, readonly tamanho: number) {
    const t = tinta(id);
    for (const s of [0, 1]) {
      const m = new THREE.Group(), geo = () => { const q = new THREE.PlaneGeometry(0.5, 1), uv = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) / 2 + s / 2); q.translate(s ? 0.25 : -0.25, 0, 0); return q; };
      const viva = geo();
      const a = new THREE.Mesh(viva, t.acesa), b = new THREE.Mesh(geo(), t.fraca);
      a.renderOrder = 6; b.renderOrder = 5;
      m.add(a, b);
      this.vivas.push(viva);
      this.metades.push(m);
      this.g.add(m);
    }
    this.g.visible = false;
  }
  por(abertura: number, escala: number, vida: number): void {
    this.metades.forEach((m, i) => { m.position.x = (i ? 1 : -1) * abertura; m.rotation.z = (i ? -1 : 1) * abertura * 0.25; });
    this.g.scale.setScalar(Math.max(0.001, this.tamanho * escala));
    for (const q of this.vivas) {
      const p = q.attributes.position as THREE.BufferAttribute, uv = q.attributes.uv as THREE.BufferAttribute;
      for (const i of [0, 1]) { p.setY(i, -0.5 + vida); uv.setY(i, vida); }
      p.needsUpdate = uv.needsUpdate = true;
    }
  }
}
