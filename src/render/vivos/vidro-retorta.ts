import * as THREE from 'three';
import type { Preparo } from '../../combat/alquimista/tipos';
import { TINTA } from '../vfx/ultimates/retorta-visual';

const TAU = 2 * Math.PI;
const N = 64;
const fracao = (n: number) => n - Math.floor(n);
const sat = (n: number) => Math.min(1, Math.max(n, 0));

/** A trama se repete na emenda do torno. A pátina e a fumaça são criadas
 * uma única vez pelo acervo, sem Canvas, sorteio ou leitura da GPU. */
export function texturaDaRetorta(tipo: 'patina' | 'fumaca' | 'frasco') {
  const pixels = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    const v = (y + 0.5) / N;
    for (let x = 0; x < N; x++) {
      const a = TAU * x / N;
      const i = 4 * (y*N + x);
      const grao = fracao(Math.sin(73.37*x + 91.83*y)*4397);
      const veio = a*3 + v*10 + Math.sin(a*2 - v*7) + 0.48*Math.sin(a*4 + v*13);
      const fio = Math.pow(Math.max(0, Math.cos(veio)), 6);
      if (tipo === 'fumaca') {
        const alma = Math.sin(Math.PI * v);
        const dobra = Math.sin(veio + 0.65*Math.cos(v*29 - a));
        const nevoa = sat(0.5 + dobra*0.34 + Math.cos(veio*3 + v*17)*0.16 + (grao - 0.5)*0.14);
        pixels[i] = pixels[i+1] = pixels[i+2] = 198 + 54*fio;
        pixels[i+3] = 255 * alma*alma * nevoa;
      } else if (tipo === 'patina') {
        const claro = 157 + 47*grao + 42*fio + 9*Math.sin(veio*5);
        pixels[i] = pixels[i+1] = pixels[i+2] = claro;
        pixels[i+3] = 255;
      } else if (y >= 44) {
        // No topo do mapa ficam o cobre fosco, o ouro gasto e as incisões.
        const oxido = sat((0.4 - Math.sin(a*5 + v*18))*0.7) * fio;
        const ouro = 0.69 + 0.19*grao + 0.1*Math.sin(veio*3);
        pixels[i] = 227*ouro*(1-oxido);
        pixels[i+1] = 154*ouro;
        pixels[i+2] = 83*ouro + 43*oxido;
        pixels[i+3] = 255;
      }
    }
  }
  const mapa = new THREE.DataTexture(pixels, N, N);
  if (tipo === 'frasco') mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.wrapS = THREE.RepeatWrapping;
  mapa.minFilter = THREE.LinearMipmapLinearFilter;
  mapa.magFilter = THREE.LinearFilter;
  mapa.generateMipmaps = true;
  mapa.needsUpdate = true;
  return mapa;
}

// Perfil do bojo, pé, duas cintas e a boca vazada. A última coordenada
// determina o sombreado nas quinas gravadas do latão.
type Anel = readonly [raio: number, y: number, sombra: number];
export function moldarAmpola() {
  const p: number[] = [], cores: number[] = [], uv: number[] = [], indices: number[] = [];
  const lados = 24;
  const ligar = (i: number, passo: number) => indices.push(i-passo-1, i-passo, i, i-passo-1, i, i-1);
  function torno(perfil: Anel[], vidro = false) {
    for (const [j, [raio, y, luz]] of perfil.entries()) {
      for (let k = 0; k <= lados; k++) {
        const u = k/lados;
        const a = TAU*u;
        const r = raio * (vidro ? 1 : 1 + Math.cos(a*12)*0.024);
        if (j && k) ligar(p.length/3, lados+1);
        p.push(Math.sin(a)*r, y, Math.cos(a)*r);
        cores.push(luz, luz, luz);
        uv.push(u, vidro ? (2 + (y+1)*14)/N : (46 + j*14/(perfil.length-1))/N);
      }
    }
  }
  torno([[0,-0.85,0.4],[0.51,-0.82,0.59],[0.78,-0.68,0.76],[0.95,-0.4,0.98],[1,-0.12,1],
    [0.97,0.14,1],[0.83,0.4,1],[0.56,0.65,0.89],[0.36,0.77,0.83],[0.3,0.92,0.84],[0.3,1.4,0.86]], true);
  torno([[0,-0.97,0.24],[0.56,-0.97,0.39],[0.72,-0.91,0.92],[0.72,-0.83,0.47],
    [0.65,-0.8,0.21],[0.83,-0.68,1],[0.88,-0.59,0.49],[0.84,-0.54,0.92]]);
  torno([[0.48,0.69,0.24],[0.5,0.74,0.95],[0.45,0.81,0.34],[0.36,0.87,0.62],
    [0.39,0.94,1],[0.34,1,0.4],[0.28,1.04,0.3]]);
  torno([[0.29,1.22,0.3],[0.39,1.25,0.89],[0.39,1.29,0.35],[0.37,1.32,0.23],
    [0.42,1.37,1],[0.42,1.48,0.63],[0.38,1.53,1],[0.24,1.53,0.65],[0.21,1.47,0.12],[0,1.32,0.045]]);
  // Quatro nervuras abrem em folhas, protegendo o bojo sem esconder o elixir.
  for (let folha = 0; folha < 4; folha++) {
    for (const s of [-1, 1]) {
      for (let j = 0; j <= 12; j++) {
        const t = j/12, arco = Math.sin(Math.PI*t), y = -0.73 + t*1.48;
        const raio = y < -0.1 ? 1.01 - 0.64*(y+0.1)**2 : 1.01 - 0.8*(y+0.1)**2;
        for (let k = -1; k <= 1; k++) {
          const a = folha*Math.PI/2 + s*(0.064 + 0.27*arco) + k*(0.105 - 0.066*arco);
          const r = raio + (k === 0 ? 0.047 : 0.012);
          if (j && k > -1) ligar(p.length/3, 3);
          p.push(Math.sin(a)*r, y, Math.cos(a)*r);
          const luz = k === 0 ? 1 : 0.28;
          cores.push(luz, luz, luz);
          uv.push((k+1)*0.29, (46 + t*14)/N);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** A geometria é do elenco. O frasco conserva o mapa até trocar de fórmula ou
 * esvaziar mais um nível, mesmo quando a pose e a câmera mudam todo quadro. */
export class AmpolaNaMao extends THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  private a = -1;
  private b = -1;
  private nivel = -1;
  private readonly mapa: THREE.DataTexture;
  private readonly eixo = new THREE.Vector3(0, 1, 0);
  private readonly rumo = new THREE.Vector3();

  constructor(geometria: THREE.BufferGeometry) {
    const mapa = texturaDaRetorta('frasco');
    super(geometria, new THREE.MeshStandardMaterial({
      map: mapa, vertexColors: true, metalness: 0.34, roughness: 0.25,
      emissiveMap: mapa, emissive: 0x626262,
    }));
    this.name = 'ampola-na-mao';
    this.mapa = mapa;
    this.visible = false;
  }

  segurar(p: Preparo, centro: THREE.Vector3, boca: THREE.Vector3, raio: number, esvaziou = 0) {
    this.visible = true;
    this.position.copy(centro);
    this.rumo.subVectors(boca, centro);
    this.scale.set(raio, Math.max(raio*0.75, this.rumo.length()/1.53), raio);
    this.quaternion.setFromUnitVectors(this.eixo, this.rumo.normalize());
    const a = TINTA[p.a], b = TINTA[p.b ?? p.a];
    const nivel = 8 - Math.round(8*sat(esvaziou));
    if (this.a === a && this.b === b && this.nivel === nivel) return;
    this.a = a;
    this.b = b;
    this.nivel = nivel;
    const pixels = this.mapa.image.data;
    if (!pixels) return;
    for (let y = 0; y < 44; ++y) {
      for (let x = 0; x < N; x++) {
        const i = (N*y+x)*4, ang = TAU*x/N;
        const h = 4 + nivel*2.65 + 0.65*Math.sin(ang*3);
        const banda = sat(0.5 + 2.5*Math.sin(y*0.21 - ang*2 + 0.32*Math.cos(ang*3)));
        const luz = 0.7 + 0.24*Math.sin(y*0.16) + 0.13*Math.cos(ang*4 + y*0.32);
        const reflexo = 81*Math.pow(Math.max(0, Math.cos(ang*3 + y*0.032)), 23);
        for (let c = 0; c < 3; c++) {
          const shift = (2-c)*8;
          const tinta = ((a >> shift)&255)*(1-banda) + ((b >> shift)&255)*banda;
          const veio = Math.abs(h-y) < 0.8 ? 79 : 0;
          const cor = y > h ? 16 + c*7 : tinta*luz;
          pixels[i+c] = Math.min(255, cor + veio + reflexo);
        }
        pixels[i+3] = 255;
      }
    }
    this.mapa.needsUpdate = true;
  }

  destruir() {
    this.material.dispose();
    this.mapa.dispose();
  }
}
