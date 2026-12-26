import * as THREE from 'three';

import { seg } from '../sombrio-base';

/** Textura de fibras em coordenadas da própria mecha. Reutilizada em todas as formas. */
function fibras() {
  const tamanho = 128;
  const pixels = new Uint8Array(tamanho * tamanho * 4);
  for (let j = 0; j < tamanho; j++) {
    for (let i = 0; i < tamanho; i++) {
      const fase = 2 * Math.PI * i / tamanho;
      const fio = Math.sin(fase * 39 + Math.sin(j * 0.057 + fase * 3) * 2);
      const granulado = Math.sin(i * 83.29 + j * 15.58) * 428.75;
      const valor = Math.round(174 + 35 * fio + 37 * (granulado - Math.floor(granulado)));
      const k = (j * tamanho + i) * 4;
      pixels[k] = pixels[k + 1] = pixels[k + 2] = valor;
      pixels[k + 3] = 255;
    }
  }
  const mapa = new THREE.DataTexture(pixels, tamanho, tamanho);
  mapa.wrapS = THREE.RepeatWrapping;
  mapa.magFilter = THREE.LinearFilter;
  mapa.generateMipmaps = true;
  mapa.minFilter = THREE.LinearMipmapLinearFilter;
  mapa.needsUpdate = true;
  return mapa;
}

type Ponto = readonly [number, number, number];
type Secao = readonly [z: number, y: number, largura: number, altura: number];
/** A pele de fibras de todas as formas. */
export const superficie = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, map: fibras() });
const y = new THREE.Vector3(0, 1, 0);

/** Uma superfície contínua por anéis. A cor acompanha o relevo e as raízes ficam sombreadas. */
export class Escultura {
  protected readonly posicoes: number[] = [];
  protected readonly uv: number[] = [];
  protected readonly cores: number[] = [];
  protected readonly indices: number[] = [];

  private anel(centro: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, cor: THREE.Color, lados: number, t: number, luz: number) {
    const inicio = this.posicoes.length / 3;
    for (let i = 0; i < lados; i++) {
      const a = i * Math.PI * 2 / lados;
      const x = Math.cos(a), b = Math.sin(a);
      const grao = Math.sin(13.7 * (inicio + i)) * 0.12;
      this.uv.push(i / lados, t);
      const tom = luz * (0.78 + 0.22 * b + grao);
      this.cores.push(cor.r * tom, cor.g * tom, cor.b * tom);
      this.posicoes.push(centro.x + u.x * x + v.x * b, centro.y + u.y * x + v.y * b, centro.z + u.z * x + v.z * b);
      if (t === 0) continue;
      const atual = inicio + i, proximo = inicio + (i + 1) % lados;
      this.indices.push(atual - lados, proximo - lados, atual, atual, proximo - lados, proximo);
    }
  }

  /** Perfil longitudinal, da nuca à ponta do focinho. */
  perfil(cor: number, secoes: readonly Secao[]) {
    const tinta = new THREE.Color(cor);
    const centro = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    const curvas = secoes.map(s => new THREE.Vector3(s[1], s[2], s[3]));
    const forma = new THREE.CatmullRomCurve3(curvas, false, 'catmullrom', 0.38);
    const passos = (secoes.length - 1) * seg(6, 2);
    for (let i = 0; i <= passos; i++) {
      const k = i / passos * (secoes.length - 1);
      const j = Math.min(Math.floor(k), secoes.length - 2);
      const inicio = secoes[j], fim = secoes[j + 1];
      if (!inicio || !fim) continue;
      const z = THREE.MathUtils.lerp(inicio[0], fim[0], k - j);
      const p = forma.getPoint(i / passos);
      this.anel(centro.set(0, p.x, z), u.set(Math.max(0.0001, p.y), 0, 0), v.set(0, Math.max(0.0001, p.z), 0), tinta, seg(48, 12), i / passos, 1);
    }
  }

  /** Mecha, pena, músculo ou ramo. O segundo raio determina o achatamento da seção. */
  arco(cor: number, de: Ponto, meio: Ponto, ate: Ponto, largura: number, espessura = largura, ponta = 0, raiz = 0.65, frontal = false) {
    const a = new THREE.Vector3(...de), b = new THREE.Vector3(...meio), c = new THREE.Vector3(...ate);
    const curva = new THREE.QuadraticBezierCurve3(a, b, c);
    const eixo = c.clone().sub(a).normalize();
    const referencia = frontal || Math.abs(eixo.y) >= 0.9 ? new THREE.Vector3(0, 0, -1) : y;
    const lateral = new THREE.Vector3().crossVectors(referencia, eixo).normalize();
    const tinta = new THREE.Color(cor);
    const centro = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    const tangente = new THREE.Vector3();
    const pequeno = largura < 0.07;
    const passos = seg(pequeno ? 11 : 14, 4);
    const lados = seg(pequeno ? 12 : 16, 5);
    const inicio = this.posicoes.length / 3;
    const direcaoFinal = c.clone().sub(b);
    for (let i = 0; i <= passos; i++) {
      const t = i / passos;
      curva.getPoint(t, centro);
      tangente.copy(b).sub(a).lerp(direcaoFinal, t).normalize();
      v.crossVectors(tangente, lateral).normalize();
      u.crossVectors(v, tangente);
      const r = Math.max(0.002, (1 - t) * raiz + t * ponta + (1 - (raiz + ponta) / 2) * Math.sin(t * Math.PI));
      this.anel(centro, u.multiplyScalar(largura * r), v.multiplyScalar(espessura * r), tinta, lados, t, 0.57 + 0.51 * t);
    }
    const fim = inicio + passos * lados;
    for (let i = 1; i < lados - 1; i++) {
      if (raiz) this.indices.push(inicio, inicio + i + 1, inicio + i);
      if (ponta) this.indices.push(fim, fim + i, fim + i + 1);
    }
  }

  volume(cor: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    this.arco(cor, [x, y, z - rz], [x, y, z], [x, y, z + rz], rx, ry, 0, 0);
  }

  /** 26/12/2026: `material` troca a pele de fibras (as auras do Orango usam a mesma escultura com luz própria). */
  montar(pai: THREE.Object3D, material: THREE.Material = superficie): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.posicoes, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.cores, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    const malha = new THREE.Mesh(geo, material);
    pai.add(malha);
    return malha;
  }
}
