// O cenário em pé da cena 3D (protótipo, 09/12/2026, D-220): as mesmas árvores, rochas, postes e fogueiras que a
// cena 2D desenha em sprites (render/cenario-iso.ts), agora em geometria. Cada receita do cenário
// (procedural/receitas-cenario.ts) com peças procedurais (`p:`) é montada uma vez e fundida numa geometria por
// material; cada bloco de 16×16 células põe um InstancedMesh por geometria, para o recorte da câmera tirar os blocos
// fora da vista. O que vem dos pacotes CC0 (`q:`, `k:`, só na ferramenta) fica como placa com o webp de hoje.
// A posição, a variante e o tamanho de cada item vêm de `itensDoCenario` (puro, o mesmo da cena 2D).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import CATALOGO from '../../assets/cenario/catalogo.json';
import type { Fase } from '../../world/fase';
import { itensDoCenario, type ItemDoCenario } from '../../world/itens-do-cenario';
import { ehFlora } from '../procedural/folhagem';
import { modeloProcedural } from '../procedural/procedurais';
import { RECEITAS_CENARIO } from '../procedural/receitas-cenario';
import type { Receita } from '../procedural/receita';
import { parar } from './parados';

const URLS = import.meta.glob<string>('../../assets/cenario/*.webp', { eager: true, query: '?url', import: 'default' });
const BLOCO = 16;
/** As imagens do cenário estão a 96 px por célula de tela. */
const PX_POR_UNIDADE = 96;
/** Natureza gira à vontade (cada árvore mostra outro lado); o que foi composto (cerca, banco) fica como veio. */
const GIRA = /^(rocha|rochedo|cacto|juncos|toco|tora)/;

export interface Parte {
  geometria: THREE.BufferGeometry;
  material: THREE.Material;
  sombra: boolean;
}

type Modelo = { tipo: 'malha'; partes: Parte[] } | { tipo: 'placa'; material: THREE.SpriteMaterial; largura: number; altura: number; centroY: number; centroX: number };

/** Uma luz que mora numa receita (o poste de tocha, a fogueira), na posição do mundo. */
export interface LuzDoCenario {
  x: number;
  y: number;
  z: number;
  cor: number;
  forca: number;
}

export interface Cenario3d {
  atualizar: (vista: readonly [number, number, number, number]) => void;
  /** As luzes das receitas acesas no mundo (todas, a luz escolhe as perto). */
  luzes: readonly LuzDoCenario[];
  contagem: () => { blocos: number; instancias: number };
  destruir: () => void;
}

export const RECEITAS = new Map<string, Receita>(RECEITAS_CENARIO.map((r) => [r.nome, r]));

function hash(x: number, y: number, s: number): number {
  let h = (Math.imul(Math.round(x * 31), 374_761_393) + Math.imul(Math.round(y * 31), 668_265_263) + Math.imul(s, 1_013_904_223)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}

// 20/12/2026: mesmo exemplar antes e depois de erguer as raízes. A semente
// é o ponto original na região, inclusive o deslocamento dentro da célula.
export function variarPlanta(it: ItemDoCenario, giro: THREE.Quaternion, escala: THREE.Vector3, cor: THREE.Color): void {
  const vigor = hash(it.x, it.y, 8);
  const tom = hash(it.x, it.y, 10);
  const meioGiro = hash(it.x, it.y, 7) * Math.PI;
  giro.set(0, Math.sin(meioGiro), 0, Math.cos(meioGiro));
  escala.set(it.escala * (0.85 + hash(it.x, it.y, 9) * 0.3), it.escala * (0.88 + vigor * 0.24), it.escala);
  cor.setRGB(0.82 + tom * 0.32, 0.86 + vigor * 0.23, 1.09 - tom * 0.25);
}

/** A chave do material para fundir as malhas que podem ir juntas (mesmo jeito de desenhar). */
function chaveDoMaterial(m: THREE.Material): string {
  if (!(m instanceof THREE.MeshStandardMaterial)) return m.type;
  return [m.map?.uuid, m.alphaTest, m.vertexColors, m.flatShading, m.side, m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity, Math.round(m.roughness * 10), Math.round(m.metalness * 10)].join('|');
}

/** Os Lambert já feitos, pela chave do material de origem (as receitas repetem os mesmos). */
const LAMBERTS = new Map<string, THREE.Material>();

/**
 * D-221 (11/12/2026): no tempo real o cenário vai em Lambert (difuso por fragmento, sem o reflexo do ambiente nem o
 * brilho físico): na tela inteira de mato e telhado, o Standard com 8 luzes pontuais pesava na GPU integrada. A cor de
 * vértice, o sombreado chapado, o lado e a emissão (as brasas) ficam.
 */
function emLambert(m: THREE.Material, chave: string): THREE.Material {
  if (!(m instanceof THREE.MeshStandardMaterial)) return m;
  const pronto = LAMBERTS.get(chave);
  if (pronto) return pronto;
  const l = new THREE.MeshLambertMaterial({ map: m.map, alphaTest: m.alphaTest, shadowSide: m.shadowSide, color: m.color, vertexColors: m.vertexColors, flatShading: m.flatShading, side: m.side, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity });
  LAMBERTS.set(chave, l);
  return l;
}

/** Monta a receita com as peças procedurais, já na pose e no giro dela, e funde por material (null: tem peça de pacote). */
export function montarMalha(receita: Receita): Parte[] | null {
  if (!receita.pecas.every((p) => p.m.startsWith('p:'))) return null;
  const grupo = new THREE.Group();
  for (const peca of receita.pecas) {
    const o = modeloProcedural(peca.m);
    if (!o) return null;
    const k = peca.escala ?? 1;
    const [ex = 1, ey = 1, ez = 1] = peca.estica ?? [];
    o.scale.set(k * ex, k * ey, k * ez);
    const [x = 0, y = 0, z = 0] = peca.p ?? [];
    o.position.set(x, y, z);
    o.rotation.y = ((peca.giro ?? 0) * Math.PI) / 180;
    grupo.add(o);
  }
  grupo.rotation.y = ((receita.giro ?? 0) * Math.PI) / 180;
  grupo.updateMatrixWorld(true);
  const porChave = new Map<string, { material: THREE.Material; geos: THREE.BufferGeometry[] }>();
  grupo.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const mat = o.material as THREE.Material;
    const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
    // A flora já compartilha os vértices entre faces. Expandir os índices
    // aqui duplicava os dados de cada variante em todas as regiões.
    const solta = g.index && !(mat instanceof THREE.MeshStandardMaterial && mat.map) ? g.toNonIndexed() : g;
    if (!(mat instanceof THREE.MeshStandardMaterial && mat.map)) solta.deleteAttribute('uv');
    if (!solta.hasAttribute('normal')) solta.computeVertexNormals();
    const chave = chaveDoMaterial(mat) + (solta.index ? '|i' : '') + (solta.hasAttribute('color') ? '|c' : '|-');
    const lista = porChave.get(chave) ?? { material: emLambert(mat, chave), geos: [] };
    lista.geos.push(solta);
    porChave.set(chave, lista);
  });
  const partes: Parte[] = [];
  for (const { material, geos } of porChave.values()) {
    const fundida = geos.length === 1 && geos[0] ? geos[0] : mergeGeometries(geos, false);
    fundida.computeBoundingSphere();
    const emissivo = material instanceof THREE.MeshStandardMaterial && material.emissiveIntensity > 0 && material.emissive.getHex() !== 0;
    partes.push({ geometria: fundida, material, sombra: !emissivo });
  }
  return partes;
}

type NomeCatalogo = keyof typeof CATALOGO;
const ehNome = (n: string): n is NomeCatalogo => Object.hasOwn(CATALOGO, n);

/** O catálogo é compartilhado pelas regiões desta cena. As instâncias saem com o bloco,
 * as geometrias e as texturas ficam disponíveis para a região vizinha e para a volta. */
export function criarModelosDoCenario() {
  const carregador = new THREE.TextureLoader();
  const modelos = new Map<string, Modelo | null>();
  const modelo = (nome: string): Modelo | null => {
    const pronto = modelos.get(nome);
    if (pronto !== undefined) return pronto;
    const receita = RECEITAS.get(nome);
    const partes = receita ? montarMalha(receita) : null;
    let m: Modelo | null = null;
    if (partes) m = { tipo: 'malha', partes };
    else if (ehNome(nome)) {
      const url = Object.entries(URLS).find(([c]) => c.endsWith(`/${nome}.webp`))?.[1];
      if (!url) {
        modelos.set(nome, null);
        return null;
      }
      const t = carregador.load(url);
      t.colorSpace = THREE.SRGBColorSpace;
      const c = CATALOGO[nome];
      m = {
        tipo: 'placa',
        material: new THREE.SpriteMaterial({ map: t, alphaTest: 0.4, transparent: false }),
        largura: c.largura / PX_POR_UNIDADE,
        altura: c.altura / PX_POR_UNIDADE,
        centroX: c.ancoraX / c.largura,
        centroY: 1 - c.ancoraY / c.altura,
      };
    }
    modelos.set(nome, m);
    return m;
  };

  let novos = 0;
  let inicio = 0;
  return {
    modelo,
    iniciarQuadro: () => { novos = 0; },
    // Uma receita pode fundir muitas geometrias. Não começar outra depois de 3 ms,
    // nem mais de duas novas no mesmo quadro, mesmo com várias regiões e painéis.
    preparar: (itens: readonly ItemDoCenario[]) => {
      for (const it of itens) {
        if (modelos.has(it.nome)) continue;
        if (novos >= 2 || (novos && performance.now() - inicio >= 3)) return false;
        if (novos++ === 0) inicio = performance.now();
        modelo(it.nome);
      }
      return true;
    },
    destruir: () => {
      for (const m of modelos.values()) {
        if (!m) continue;
        if (m.tipo === 'placa') {
          m.material.map?.dispose();
          m.material.dispose();
        } else for (const p of m.partes) p.geometria.dispose();
      }
      modelos.clear();
    },
  };
}

export function criarCenario3d(cena: THREE.Object3D, fase: Fase, altura: (x: number, y: number) => number, sombras: boolean, itens = itensDoCenario(fase, fase.cenario ?? []), compartilhados?: ReturnType<typeof criarModelosDoCenario>, ocultas?: import('../fontes-ocultas').FontesOcultas, dx = 0, dy = 0): Cenario3d | null {
  if (itens.length === 0) return null;
  const grupo = parar(new THREE.Group());
  grupo.name = 'cenario-3d';
  cena.add(grupo);
  const biblioteca = compartilhados ?? criarModelosDoCenario();
  const cor = new THREE.Color();
  // As luzes das receitas (o poste de tocha, a fogueira, a lanterna), no mundo.
  const luzes: LuzDoCenario[] = [];
  for (const it of itens) {
    const l = RECEITAS.get(it.nome)?.luz;
    if (!l) continue;
    const [lx, ly, lz] = l.p;
    luzes.push({ x: it.x + 0.5 + lx * it.escala, y: it.y + 0.5 + lz * it.escala, z: altura(it.x, it.y) + ly * it.escala, cor: l.cor, forca: l.forca });
  }

  const porLinha = Math.ceil(fase.largura / BLOCO);
  const blocos = new Map<number, { itens: ItemDoCenario[]; objetos: THREE.Object3D[] | null }>();
  for (const it of itens) {
    const k = Math.floor(it.y / BLOCO) * porLinha + Math.floor(it.x / BLOCO);
    const b = blocos.get(k) ?? { itens: [], objetos: null };
    b.itens.push(it);
    blocos.set(k, b);
  }
  const revisoes = new WeakMap<THREE.Object3D[], number>();
  const fontes = new WeakMap<THREE.Object3D, ItemDoCenario[]>();
  const originais = new WeakMap<THREE.Object3D, Map<number, THREE.Matrix4>>();
  const invisivel = new THREE.Matrix4().makeScale(0, 0, 0);
  let instancias = 0;
  const matriz = new THREE.Matrix4();
  const giro = new THREE.Quaternion();
  const eixoY = new THREE.Vector3(0, 1, 0);
  const posicao = new THREE.Vector3();
  const escala = new THREE.Vector3();

  const montar = (b: { itens: ItemDoCenario[]; objetos: THREE.Object3D[] | null }) => {
    const porModelo = new Map<string, ItemDoCenario[]>();
    for (const it of b.itens) {
      const lista = porModelo.get(it.nome);
      if (lista) lista.push(it);
      else porModelo.set(it.nome, [it]);
    }
    const objetos: THREE.Object3D[] = [];
    for (const [nome, lista] of porModelo) {
      const m = biblioteca.modelo(nome);
      if (!m) continue;
      if (m.tipo === 'placa') {
        for (const it of lista) {
          const s = new THREE.Sprite(m.material);
          s.center.set(m.centroX, m.centroY);
          s.scale.set(m.largura * it.escala, m.altura * it.escala, 1);
          s.position.set(it.x + 0.5, altura(it.x, it.y), it.y + 0.5);
          grupo.add(parar(s));
          objetos.push(s);
          if (it.natural) fontes.set(s, [it]);
        }
        continue;
      }
      const planta = ehFlora(nome.replace(/_\d+$/, ''));
      for (const parte of m.partes) {
        const im = new THREE.InstancedMesh(parte.geometria, parte.material, lista.length);
        im.castShadow = sombras && parte.sombra;
        im.receiveShadow = sombras;
        lista.forEach((it, i) => {
          posicao.set(it.x + 0.5, altura(it.x, it.y), it.y + 0.5);
          if (planta) {
            variarPlanta(it, giro, escala, cor);
            im.setColorAt(i, cor);
          } else {
            giro.setFromAxisAngle(eixoY, GIRA.test(nome) ? hash(it.x, it.y, 7) * Math.PI * 2 : 0);
            escala.setScalar(it.escala);
          }
          im.setMatrixAt(i, matriz.compose(posicao, giro, escala));
        });
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        grupo.add(parar(im));
        objetos.push(im);
        if (lista.some(it => it.natural)) fontes.set(im, lista);
        instancias += lista.length;
      }
    }
    b.objetos = objetos;
  };
  const soltar = (b: { itens: ItemDoCenario[]; objetos: THREE.Object3D[] | null }) => {
    for (const o of b.objetos ?? []) {
      grupo.remove(o);
      if (o instanceof THREE.InstancedMesh) {
        instancias -= o.count;
        o.dispose();
      }
    }
    b.objetos = null;
  };

  return {
    luzes,
    atualizar: ([x0, y0, x1, y1]) => {
      let montados = 0;
      if (!compartilhados) biblioteca.iniciarQuadro();
      for (const [k, b] of blocos) {
        const cx0 = (k % porLinha) * BLOCO;
        const cy0 = Math.floor(k / porLinha) * BLOCO;
        const perto = (f: number) => cx0 + BLOCO > x0 - f && cx0 < x1 + f && cy0 + BLOCO > y0 - f && cy0 < y1 + f;
        if (!b.objetos && perto(BLOCO / 2) && montados < 2) {
          if (!biblioteca.preparar(b.itens)) continue;
          montar(b);
          montados++;
        } else if (b.objetos && !perto(BLOCO * 3)) soltar(b);
        if (ocultas && b.objetos && revisoes.get(b.objetos) !== ocultas.revisao) {
          revisoes.set(b.objetos, ocultas.revisao);
          for (const obj of b.objetos) fontes.get(obj)?.forEach((it, i) => {
            if (!it.natural) return;
            const esconder = ocultas.em(dx + it.x, dy + it.y);
            if (!(obj instanceof THREE.InstancedMesh)) { obj.visible = !esconder; return; }
            const salvas = originais.get(obj);
            const original = salvas?.get(i);
            if (esconder && !original) {
              const copia = new THREE.Matrix4();
              obj.getMatrixAt(i, copia);
              const mapa = salvas ?? new Map<number, THREE.Matrix4>();
              mapa.set(i, copia);
              originais.set(obj, mapa);
              obj.setMatrixAt(i, invisivel);
            } else if (!esconder && original) {
              obj.setMatrixAt(i, original);
              salvas?.delete(i);
            } else return;
            obj.instanceMatrix.needsUpdate = true;
          });
        }
      }
    },
    contagem: () => ({ blocos: [...blocos.values()].filter((b) => b.objetos).length, instancias }),
    destruir: () => {
      for (const b of blocos.values()) soltar(b);
      if (!compartilhados) biblioteca.destruir();
      cena.remove(grupo);
    },
  };
}
