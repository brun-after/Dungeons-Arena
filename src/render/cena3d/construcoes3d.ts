// As construções da cena 3D (protótipo, 09/12/2026, D-220): as paredes (as mesmas placas de render/paredes-iso.ts,
// `placasDaParede`), as fachadas das estruturas (`retangulosDeFachada`, render/estruturas-iso.ts) e os telhados de
// duas águas (`fase.telhados`, o fade de render/telhados-iso.ts). As paredes e as fachadas de cada bloco de 16×16
// células são uma geometria só, com a pedra do tema; os telhados, uma malha cada (somem com o jogador perto ou dentro).
// Fica de fora do protótipo: o esmaecer das paredes da sala, o estilo de cada fachada (ameias, torre) e as placas dos
// prédios.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Fase, Telhado } from '../../world/fase';
import { relevoDaFase } from '../relevo-tela';
import { placasDaParede } from '../paredes-iso';
import { celulasCobertas } from '../descidas-iso';
import { retangulosDeFachada } from '../estruturas-iso';
import { alfaDoTelhado, dentroDoTelhado, LISTRA_DO_TOLDO } from '../telhados-iso';
import { parar } from './parados';
import { alturaDaParede, COS_ELEVACAO, unidadesPorNivel } from './escala';

const BLOCO = 16;
// As cores dos telhados de render/telhados-iso.ts, mais escuras (a luz do sol soma por cima; na cena 2D é a cor final).
const CORES_TELHADO: Readonly<Record<Telhado['estilo'], number>> = { telha: 0x4a2418, palha: 0x372e22, ardosia: 0x262e38, toldo: 0x6e2620, cobre: 0x325e50 };
/** A pedra repete a cada 2 células (como as faces da cena 2D). */
const CELULAS_POR_TEXTURA = 2;

export interface Construcoes3d {
  atualizar: (vista: readonly [number, number, number, number], jogador: { x: number; y: number } | null) => void;
  /** Põe a pedra do tema nas paredes (chega depois das texturas do solo). */
  pedra: (imagem: TexImageSource | null) => void;
  /** 12/12/2026: quem está em (x, y) fica escondido (dentro de uma casa que só abre por dentro, com o telhado posto)? */
  oculto: (x: number, y: number) => boolean;
  destruir: () => void;
}

/** Uma caixa de (x0, y0) a (x1, y1) na grade, do chão `h0` até `h1`, com a UV da pedra pelo mundo. */
function caixa(x0: number, y0: number, x1: number, y1: number, h0: number, h1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, h1 - h0, y1 - y0).toNonIndexed();
  g.translate((x0 + x1) / 2, (h0 + h1) / 2, (y0 + y1) / 2);
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i);
    const py = p.getY(i);
    const pz = p.getZ(i);
    // A face voltada para x corre ao longo de z; a voltada para z, ao longo de x; o topo, no plano.
    const ny = Math.abs(n.getY(i));
    const nx = Math.abs(n.getX(i));
    const u = ny > 0.5 ? px : nx > 0.5 ? pz : px;
    const v = ny > 0.5 ? pz : py;
    uv.setXY(i, u / CELULAS_POR_TEXTURA, v / CELULAS_POR_TEXTURA);
  }
  return g;
}

/** O telhado de duas águas sobre o retângulo, com a cumeeira no lado mais comprido. */
function telhado(t: Telhado, base: number): THREE.BufferGeometry {
  const x0 = t.x;
  const y0 = t.y;
  const x1 = t.x + t.largura;
  const y1 = t.y + t.altura;
  const beiral = 0.15;
  const alto = Math.min(t.largura, t.altura) * 0.45;
  const aoLongoDeX = t.largura >= t.altura;
  const v: number[] = [];
  const uv: number[] = [];
  // D-221: a UV corre ao longo da cumeeira (u) e desce a água (v, a distância da cumeeira no plano), em unidades.
  const xm0 = (x0 + x1) / 2;
  const ym0 = (y0 + y1) / 2;
  const tri = (...ps: number[][]) => {
    for (const [px = 0, py = 0, pz = 0] of ps) {
      v.push(px, py, pz);
      uv.push(aoLongoDeX ? px : pz, aoLongoDeX ? Math.abs(pz - ym0) : Math.abs(px - xm0));
    }
  };
  const [ax0, ay0, ax1, ay1] = [x0 - beiral, y0 - beiral, x1 + beiral, y1 + beiral];
  if (aoLongoDeX) {
    const ym = (y0 + y1) / 2;
    const c0 = [ax0, base + alto, ym];
    const c1 = [ax1, base + alto, ym];
    const n0 = [ax0, base, ay0];
    const n1 = [ax1, base, ay0];
    const s0 = [ax0, base, ay1];
    const s1 = [ax1, base, ay1];
    tri(n0, c0, c1); tri(n0, c1, n1); tri(s0, s1, c1); tri(s0, c1, c0);
    tri([x0, base, y0], [x0, base, y1], [x0, base + alto, ym]); tri([x1, base, y0], [x1, base + alto, ym], [x1, base, y1]);
  } else {
    const xm = (x0 + x1) / 2;
    const c0 = [xm, base + alto, ay0];
    const c1 = [xm, base + alto, ay1];
    const o0 = [ax0, base, ay0];
    const o1 = [ax0, base, ay1];
    const l0 = [ax1, base, ay0];
    const l1 = [ax1, base, ay1];
    tri(o0, o1, c1); tri(o0, c1, c0); tri(l0, c0, c1); tri(l0, c1, l1);
    tri([x0, base, y0], [xm, base + alto, y0], [x1, base, y0]); tri([x0, base, y1], [x1, base, y1], [xm, base + alto, y1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Fiadas por unidade de água (as linhas paralelas à cumeeira) e a largura das listras do toldo (render/telhados-iso.ts). */
const FIADAS_POR_UNIDADE = 3;
const PASSO_DA_LISTRA = 1.2;

/**
 * D-221: a textura do telhado. As fiadas são linhas escuras sobre branco (a cor do estilo tinge); o toldo já vem com as
 * duas cores (o vermelho e a listra clara), sem tinta.
 */
function texturaDoTelhado(estilo: Telhado['estilo']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    if (estilo === 'toldo') {
      g.fillStyle = `#${CORES_TELHADO.toldo.toString(16).padStart(6, '0')}`;
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = `#${LISTRA_DO_TOLDO.toString(16).padStart(6, '0')}`;
      g.fillRect(0, 0, 32, 64);
    } else {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fillRect(0, 60, 64, 4);
      // As telhas e a ardósia têm a junta de cada peça; a palha, fios soltos.
      if (estilo === 'palha') for (let i = 0; i < 18; i++) g.fillRect((i * 37) % 64, (i * 23) % 56, 1, 8);
      else if (estilo !== 'cobre') g.fillRect(31, 0, 2, 60);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(estilo === 'toldo' ? 1 / PASSO_DA_LISTRA : 2, FIADAS_POR_UNIDADE);
  return t;
}

export function criarConstrucoes3d(cena: THREE.Object3D, fase: Fase, pxPorNivel: number, alturaParede: number, perto: number, sombras: boolean): Construcoes3d {
  const relevo = relevoDaFase(fase);
  const u = unidadesPorNivel(pxPorNivel);
  const base = (x: number, y: number) => (relevo?.celulas[y * fase.largura + x] ?? 0) * u;
  const hParede = alturaDaParede(alturaParede);
  const cobertas = celulasCobertas(fase);
  const grupo = parar(new THREE.Group());
  grupo.name = 'construcoes-3d';
  cena.add(grupo);
  const material = new THREE.MeshLambertMaterial({ color: 0x9a948a });
  // As fachadas de cada bloco entram na geometria do bloco do canto delas.
  const porLinha = Math.ceil(fase.largura / BLOCO);
  const fachadas = new Map<number, THREE.BufferGeometry[]>();
  for (const r of retangulosDeFachada(fase)) {
    const largura = r.x1 - r.x0 + 1;
    const fundo = r.y1 - r.y0 + 1;
    // A mesma altura da cena 2D (px de tela) em unidades.
    const h = Math.min(5.5, 1.2 + Math.min(largura, fundo) * 0.45) / COS_ELEVACAO;
    const b0 = base(r.x0, r.y0);
    const k = Math.floor(r.y0 / BLOCO) * porLinha + Math.floor(r.x0 / BLOCO);
    fachadas.set(k, [...(fachadas.get(k) ?? []), caixa(r.x0, r.y0, r.x1 + 1, r.y1 + 1, b0, b0 + h)]);
  }
  const blocos = new Map<number, THREE.Mesh | null>();
  const montar = (bx: number, by: number): THREE.Mesh | null => {
    const geos: THREE.BufferGeometry[] = [...(fachadas.get(by * porLinha + bx) ?? [])].map((g) => g.clone());
    for (let y = by * BLOCO; y < Math.min(fase.altura, (by + 1) * BLOCO); y++) {
      for (let x = bx * BLOCO; x < Math.min(fase.largura, (bx + 1) * BLOCO); x++) {
        const h0 = base(x, y);
        for (const p of placasDaParede(fase, x, y, cobertas)) geos.push(caixa(x + p.x0, y + p.y0, x + p.x1, y + p.y1, h0 - 0.2, h0 + hParede));
      }
    }
    if (geos.length === 0) return null;
    const g = mergeGeometries(geos, false);
    for (const x of geos) x.dispose();
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = sombras;
    m.receiveShadow = sombras;
    parar(m);
    grupo.add(m);
    return m;
  };
  const texturas = new Map<Telhado['estilo'], THREE.CanvasTexture>();
  const telhados = (fase.telhados ?? []).map((t) => {
    const b = base(Math.min(fase.largura - 1, t.x + Math.floor(t.largura / 2)), Math.min(fase.altura - 1, t.y + Math.floor(t.altura / 2)));
    let tex = texturas.get(t.estilo);
    if (!tex) {
      tex = texturaDoTelhado(t.estilo);
      texturas.set(t.estilo, tex);
    }
    // 28/12/2026 (D-258): por dentro e por fora são dois materiais. Num só, de dois lados e translúcido, o three trocava o
    // lado e conferia o programa de novo duas vezes por telhado, a cada quadro. A ordem é a mesma: o avesso antes (os dois
    // estão no mesmo lugar, e o empate se decide por quem entrou primeiro na cena).
    const cor = t.estilo === 'toldo' ? 0xffffff : CORES_TELHADO[t.estilo];
    const forma = telhado(t, b + hParede);
    const lados = ([THREE.BackSide, THREE.FrontSide] as const).map((side) => {
      const m = parar(new THREE.Mesh(forma, new THREE.MeshLambertMaterial({ color: cor, map: tex, side, transparent: true })));
      grupo.add(m);
      return m;
    });
    // A sombra é uma só, dos dois lados, como antes.
    const [avesso] = lados;
    if (avesso) {
      avesso.castShadow = sombras;
      avesso.material.shadowSide = THREE.DoubleSide;
    }
    return { t, forma, lados, alfa: 1 };
  });
  return {
    atualizar: ([x0, y0, x1, y1], jogador) => {
      let montados = 0;
      for (let by = 0; by * BLOCO < fase.altura; by++) {
        for (let bx = 0; bx * BLOCO < fase.largura; bx++) {
          const k = by * porLinha + bx;
          const cx0 = bx * BLOCO;
          const cy0 = by * BLOCO;
          const pertoDe = (f: number) => cx0 + BLOCO > x0 - f && cx0 < x1 + f && cy0 + BLOCO > y0 - f && cy0 < y1 + f;
          if (!blocos.has(k) && pertoDe(BLOCO / 2) && montados < 2) {
            blocos.set(k, montar(bx, by));
            montados++;
          } else if (blocos.has(k) && !pertoDe(BLOCO * 3)) {
            const m = blocos.get(k);
            if (m) {
              grupo.remove(m);
              m.geometry.dispose();
            }
            blocos.delete(k);
          }
        }
      }
      for (const telha of telhados) {
        const a = alfaDoTelhado(telha.t, jogador, perto);
        telha.alfa = a;
        for (const m of telha.lados) {
          m.material.opacity = a;
          m.material.depthWrite = a > 0.95;
          m.visible = a > 0.02;
        }
      }
    },
    // Como na cena 2D (telhados-iso.ts): o corpo e as barras de quem está lá dentro não aparecem por cima do telhado.
    oculto: (x, y) => telhados.some(({ t, alfa }) => t.revela === 'dentro' && alfa > 0.95 && dentroDoTelhado(t, x, y)),
    pedra: (imagem) => {
      if (!imagem) return;
      const t = new THREE.Texture(imagem);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      material.map = t;
      material.color.setHex(0xffffff);
      material.needsUpdate = true;
    },
    destruir: () => {
      for (const m of blocos.values()) m?.geometry.dispose();
      for (const { forma, lados } of telhados) {
        forma.dispose();
        for (const m of lados) m.material.dispose();
      }
      for (const lista of fachadas.values()) for (const g of lista) g.dispose();
      for (const t of texturas.values()) t.dispose();
      material.map?.dispose();
      material.dispose();
      cena.remove(grupo);
    },
  };
}
