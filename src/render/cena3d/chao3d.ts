// O chão da cena 3D (protótipo, 09/12/2026, D-220): por bloco de 16×16 células, uma malha só com os cantos do
// relevo (render/relevo-tela.ts) em unidades de altura e, de textura, o mesmo chão assado da cena 2D (o trabalhador
// de render/solo/assador-remoto.ts pinta o bloco; a guarda de render/solo/assados-guardados.ts o reaproveita). Onde
// os cantos de duas células vizinhas não se encontram (o penhasco, o muro do relevo), uma face vertical fecha o vão.
// Como render/terreno.ts: os blocos perto da vista são montados (um por quadro) e os longe, soltos.

import * as THREE from 'three';
import type { Fase } from '../../world/fase';
import { tipoEm } from '../../world/fase';
import { relevoDaFase, type RelevoDaTela } from '../relevo-tela';
import { criarAssador, type AssadorDoBloco, type ImagemAssada } from '../solo/assador-remoto';
import { pesosDoBloco } from '../solo/mascaras';
import { chaveDoAssado, guardarAssado, pegarAssado, soltarAssado, temAssado } from '../solo/assados-guardados';
import type { SoloDoTerreno } from '../terreno';
import { CELULA_PX } from '../camera-calculo';
import { unidadesPorNivel } from './escala';
import { celulasCobertas } from '../descidas-iso';

const BLOCO = 16;
/** Diferença mínima (unidades) entre os cantos de duas células para a face vertical do vão. */
const VAO = 0.004;
const COR_ANTES = 0x3b3a30;
const COR_PENHASCO = 0x4d4840;

export interface Chao3d {
  /** A altura do chão (unidades) num ponto da grade (células, contínuas). */
  altura: (x: number, y: number) => number;
  /** Monta os blocos que a vista alcança (retângulo de células) e solta os longe. */
  atualizar: (vista: readonly [number, number, number, number]) => void;
  /** Quantos blocos estão montados e quantos já com o chão assado. */
  contagem: () => { montados: number; assados: number };
  destruir: () => void;
}

interface Bloco {
  bx: number;
  by: number;
  malha: THREE.Mesh | null;
  vaos: THREE.Mesh | null;
  textura: THREE.Texture | null;
  chave: string;
  pedido: boolean;
}

/** Os cantos (níveis) da célula; sem relevo, tudo no zero. */
export function cantosDe(r: RelevoDaTela | null, x: number, y: number): readonly [number, number, number, number] {
  if (!r || x < 0 || y < 0 || x >= r.largura || y >= r.altura) return [0, 0, 0, 0];
  const i = (y * r.largura + x) * 4;
  return [r.cantos[i] ?? 0, r.cantos[i + 1] ?? 0, r.cantos[i + 2] ?? 0, r.cantos[i + 3] ?? 0];
}

export function criarChao3d(cena: THREE.Object3D, fase: Fase, solo: SoloDoTerreno | null, pxPorNivel: number, sombras: boolean): Chao3d {
  const relevo = relevoDaFase(fase);
  const cobertas = celulasCobertas(fase);
  const semVao = (x: number, y: number): boolean => {
    const t = tipoEm(fase, x, y);
    return t === 'vazio' || t === 'parede';
  };
  const u = unidadesPorNivel(pxPorNivel);
  const grupo = new THREE.Group();
  grupo.name = 'chao-3d';
  cena.add(grupo);
  const matPenhasco = new THREE.MeshLambertMaterial({ color: COR_PENHASCO, side: THREE.DoubleSide });
  const matAntes = new THREE.MeshLambertMaterial({ color: COR_ANTES });
  const porLinha = Math.ceil(fase.largura / BLOCO);
  const blocos = new Map<number, Bloco>();
  let assador: AssadorDoBloco | null = null;
  let destruido = false;
  /** Blocos no trabalhador agora (como render/terreno.ts: dois por vez). */
  let emVoo = 0;
  const temaDoSolo = solo ? JSON.stringify(solo.tema) : '';
  if (solo) {
    void solo.texturas.then((t) => {
      if (destruido || t.size === 0) return;
      assador = criarAssador(t, solo.tema, solo.escala, fase.ambientes ?? [], solo.semente);
    });
  }

  const altura = (x: number, y: number): number => (relevo ? relevo.alturaPx((x + 0.5) * CELULA_PX, (y + 0.5) * CELULA_PX) / pxPorNivel : 0) * u;

  /** A malha do bloco: um quadrado por célula (os cantos dela), com a UV no canvas do bloco. */
  const malhaDoBloco = (b: Bloco): { chao: THREE.BufferGeometry; vaos: THREE.BufferGeometry | null } => {
    const fimX = Math.min(fase.largura, b.bx + BLOCO);
    const fimY = Math.min(fase.altura, b.by + BLOCO);
    const w = fimX - b.bx;
    const h = fimY - b.by;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const vaos: number[] = [];
    for (let y = b.by; y < fimY; y++) {
      for (let x = b.bx; x < fimX; x++) {
        // D-221: a escadaria com peça tem o piso dela (render/cena3d/descidas3d.ts), mais fundo que o relevo.
        // No subsolo, a rocha em volta das salas fica no escuro, como na cena 2D (o relevo dela é o do teto da caverna).
        if (tipoEm(fase, x, y) === 'vazio' || (fase.subsolo && tipoEm(fase, x, y) === 'parede') || cobertas.has(y * fase.largura + x)) continue;
        const [no, ne, se, so] = cantosDe(relevo, x, y);
        const base = pos.length / 3;
        pos.push(x, no * u, y, x + 1, ne * u, y, x + 1, se * u, y + 1, x, so * u, y + 1);
        const u0 = (x - b.bx) / w;
        const u1 = (x + 1 - b.bx) / w;
        const v0 = (y - b.by) / h;
        const v1 = (y + 1 - b.by) / h;
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
        // O vão com a vizinha de baixo (+y) e a da direita (+x): a face vertical entre os dois cantos de cada lado.
        if (relevo) {
          const [vno, vne] = cantosDe(relevo, x, y + 1);
          // D-221: o vão só entre chão e chão (na rocha em volta da caverna e no vazio virava lâminas no escuro).
          if (y + 1 < fase.altura && !semVao(x, y) && !semVao(x, y + 1) && (Math.abs(so - vno) * u > VAO || Math.abs(se - vne) * u > VAO)) vaos.push(x, so * u, y + 1, x + 1, se * u, y + 1, x + 1, vne * u, y + 1, x, vno * u, y + 1);
          const [hno, , , hso] = cantosDe(relevo, x + 1, y);
          if (x + 1 < fase.largura && !semVao(x, y) && !semVao(x + 1, y) && (Math.abs(ne - hno) * u > VAO || Math.abs(se - hso) * u > VAO)) vaos.push(x + 1, ne * u, y, x + 1, se * u, y + 1, x + 1, hso * u, y + 1, x + 1, hno * u, y);
        }
      }
    }
    const chao = new THREE.BufferGeometry();
    chao.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    chao.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    chao.setIndex(idx);
    chao.computeVertexNormals();
    let geoVaos: THREE.BufferGeometry | null = null;
    if (vaos.length > 0) {
      geoVaos = new THREE.BufferGeometry();
      geoVaos.setAttribute('position', new THREE.Float32BufferAttribute(vaos, 3));
      const iv: number[] = [];
      for (let q = 0; q < vaos.length / 12; q++) iv.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
      geoVaos.setIndex(iv);
      geoVaos.computeVertexNormals();
    }
    return { chao, vaos: geoVaos };
  };

  const colocarTextura = (b: Bloco, imagem: ImagemAssada) => {
    if (!b.malha) return;
    const t = new THREE.Texture(imagem);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 2;
    t.needsUpdate = true;
    b.textura?.dispose();
    b.textura = t;
    const antigo = b.malha.material;
    b.malha.material = new THREE.MeshLambertMaterial({ map: t });
    if (antigo !== matAntes && !Array.isArray(antigo)) antigo.dispose();
  };

  const montar = (b: Bloco) => {
    const { chao, vaos } = malhaDoBloco(b);
    b.malha = new THREE.Mesh(chao, matAntes);
    b.malha.receiveShadow = sombras;
    b.malha.matrixAutoUpdate = false;
    grupo.add(b.malha);
    if (vaos) {
      b.vaos = new THREE.Mesh(vaos, matPenhasco);
      b.vaos.receiveShadow = sombras;
      b.vaos.castShadow = sombras;
      b.vaos.matrixAutoUpdate = false;
      grupo.add(b.vaos);
    }
    b.chave = chaveDoAssado(fase, b.bx, b.by, Math.min(fase.largura, b.bx + BLOCO), Math.min(fase.altura, b.by + BLOCO), temaDoSolo);
    if (temAssado(b.chave)) {
      const img = pegarAssado(b.chave);
      if (img) colocarTextura(b, img);
    }
  };

  const pintar = (b: Bloco) => {
    const a = assador;
    if (!a || !solo || b.pedido || b.textura) return;
    b.pedido = true;
    emVoo++;
    const fimX = Math.min(fase.largura, b.bx + BLOCO);
    const fimY = Math.min(fase.altura, b.by + BLOCO);
    const pesos = pesosDoBloco(fase, solo.tema, b.bx, b.by, fimX - b.bx, fimY - b.by, solo.cfg, solo.semente);
    const chave = b.chave;
    void a.assar(pesos, b.bx * CELULA_PX, b.by * CELULA_PX, a.lado(fimX - b.bx), a.lado(fimY - b.by)).then((img) => {
      b.pedido = false;
      emVoo--;
      if (!img) return;
      guardarAssado(chave, img);
      if (!destruido && b.malha && b.chave === chave) colocarTextura(b, img);
      else soltarAssado(chave);
    });
  };

  const soltar = (b: Bloco) => {
    if (b.malha) {
      grupo.remove(b.malha);
      b.malha.geometry.dispose();
      if (b.malha.material !== matAntes && !Array.isArray(b.malha.material)) b.malha.material.dispose();
    }
    if (b.vaos) {
      grupo.remove(b.vaos);
      b.vaos.geometry.dispose();
    }
    b.textura?.dispose();
    if (b.textura) soltarAssado(b.chave);
    b.malha = null;
    b.vaos = null;
    b.textura = null;
  };

  return {
    altura,
    atualizar: ([x0, y0, x1, y1]) => {
      // D-221: até três malhas por quadro (montar é barato; com a cena cheia, uma por quadro deixava buracos no chão).
      let montadosNoQuadro = 0;
      for (let by = 0; by * BLOCO < fase.altura; by++) {
        for (let bx = 0; bx * BLOCO < fase.largura; bx++) {
          const k = by * porLinha + bx;
          const cx0 = bx * BLOCO;
          const cy0 = by * BLOCO;
          const perto = (f: number) => cx0 + BLOCO > x0 - f && cx0 < x1 + f && cy0 + BLOCO > y0 - f && cy0 < y1 + f;
          let b = blocos.get(k);
          if (perto(BLOCO / 2)) {
            if (!b) {
              b = { bx: cx0, by: cy0, malha: null, vaos: null, textura: null, chave: '', pedido: false };
              blocos.set(k, b);
            }
            if (!b.malha && montadosNoQuadro < 3) {
              montar(b);
              montadosNoQuadro++;
            }
            if (b.malha && !b.textura && emVoo < 3) pintar(b);
          } else if (b && !perto(BLOCO * 3)) {
            soltar(b);
            blocos.delete(k);
          }
        }
      }
    },
    contagem: () => {
      let montados = 0;
      let assados = 0;
      for (const b of blocos.values()) {
        if (b.malha) montados++;
        if (b.textura) assados++;
      }
      return { montados, assados };
    },
    destruir: () => {
      destruido = true;
      for (const b of blocos.values()) soltar(b);
      blocos.clear();
      assador?.soltar();
      matPenhasco.dispose();
      matAntes.dispose();
      cena.remove(grupo);
    },
  };
}
