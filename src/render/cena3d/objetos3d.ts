// Os objetos do estado na cena 3D (protótipo, 09/12/2026, D-220): o poste de tocha e a fogueira com o mesmo modelo
// do cenário (as receitas de procedural/receitas-cenario.ts, em geometria) e a luz deles; o baú, a loja, o ouro e o
// santuário como placas com os webp de hoje (src/assets/objetos, a escolha de render/objetos.ts). O resto (os NPCs, o
// portal, as pedras, os orbes) fica de fora do protótipo.

import * as THREE from 'three';
import CATALOGO from '../../assets/objetos/catalogo.json';
import type { EstadoJogo, ObjetoNoMundo } from '../../core/estado';
import { montarMalha, RECEITAS, type Parte } from './cenario3d';
import type { FonteDeLuz } from './luz3d';

const URLS = import.meta.glob<string>('../../assets/objetos/*.webp', { eager: true, query: '?url', import: 'default' });
const PX_POR_UNIDADE = 96;

type NomeObjeto = keyof typeof CATALOGO;
const ehNome = (n: string): n is NomeObjeto => Object.hasOwn(CATALOGO, n);

/** O webp do objeto (o mesmo critério de render/objetos.ts), ou null. */
function placaDe(o: ObjetoNoMundo): string | null {
  if (o.tipo === 'bau') return o.abertoTick > 0 ? 'bau_aberto' : o.chave ? 'bau_trancado' : 'bau_fechado';
  if (o.tipo === 'caixa_acampamento') return 'bau_fechado';
  if (o.tipo === 'loja') return 'loja';
  if (o.tipo === 'ouro') return 'ouro_2';
  if (o.tipo === 'santuario') return o.abertoTick === 0 ? 'santuario_aceso' : 'santuario_apagado';
  return null;
}

export interface Objetos3d {
  /** Põe os objetos à vista e devolve as luzes deles (as fogueiras e os postes acesos). */
  desenhar: (estado: EstadoJogo, altura: (x: number, y: number) => number, vista: readonly [number, number, number, number]) => FonteDeLuz[];
  destruir: () => void;
}

export function criarObjetos3d(cena: THREE.Scene, sombras: boolean): Objetos3d {
  const grupo = new THREE.Group();
  grupo.name = 'objetos-3d';
  cena.add(grupo);
  const malhas = new Map<string, Parte[] | null>();
  const placas = new Map<string, THREE.SpriteMaterial>();
  const carregador = new THREE.TextureLoader();
  const postos = new Map<string, THREE.Object3D>();
  const vistos = new Set<string>();
  const materialDaPlaca = (nome: NomeObjeto): THREE.SpriteMaterial | null => {
    const pronto = placas.get(nome);
    if (pronto) return pronto;
    const url = Object.entries(URLS).find(([c]) => c.endsWith(`/${nome}.webp`))?.[1];
    if (!url) return null;
    const t = carregador.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.SpriteMaterial({ map: t, alphaTest: 0.4 });
    placas.set(nome, m);
    return m;
  };
  const montar = (o: ObjetoNoMundo): THREE.Object3D | null => {
    const receita = RECEITAS.get(o.tipo);
    if (receita) {
      let partes = malhas.get(o.tipo);
      if (partes === undefined) {
        partes = montarMalha(receita);
        malhas.set(o.tipo, partes);
      }
      if (!partes) return null;
      const g = new THREE.Group();
      for (const p of partes) {
        const m = new THREE.Mesh(p.geometria, p.material);
        m.castShadow = sombras && p.sombra;
        g.add(m);
      }
      return g;
    }
    const nome = placaDe(o);
    if (!nome || !ehNome(nome)) return null;
    const mat = materialDaPlaca(nome);
    if (!mat) return null;
    const c = CATALOGO[nome];
    const s = new THREE.Sprite(mat);
    s.center.set(c.ancoraX / c.largura, 1 - c.ancoraY / c.altura);
    s.scale.set(c.largura / PX_POR_UNIDADE, c.altura / PX_POR_UNIDADE, 1);
    return s;
  };
  return {
    desenhar: (estado, altura, [x0, y0, x1, y1]) => {
      const luzes: FonteDeLuz[] = [];
      vistos.clear();
      for (const o of estado.objetos) {
        if (o.x < x0 || o.y < y0 || o.x > x1 || o.y > y1) continue;
        const chave = `${o.objetoId}|${placaDe(o) ?? o.tipo}`;
        let obj = postos.get(chave);
        if (obj === undefined) {
          const novo = montar(o);
          if (!novo) continue;
          obj = novo;
          obj.position.set(o.x + 0.5, altura(o.x, o.y), o.y + 0.5);
          grupo.add(obj);
          postos.set(chave, obj);
        }
        vistos.add(chave);
        const luz = RECEITAS.get(o.tipo)?.luz;
        if (luz) luzes.push({ x: o.x + 0.5 + luz.p[0], y: o.y + 0.5 + luz.p[2], z: obj.position.y + luz.p[1], cor: luz.cor, forca: luz.forca, raio: 5 });
      }
      for (const [chave, obj] of postos) {
        if (vistos.has(chave)) continue;
        grupo.remove(obj);
        postos.delete(chave);
      }
      return luzes;
    },
    destruir: () => {
      for (const partes of malhas.values()) for (const p of partes ?? []) p.geometria.dispose();
      for (const m of placas.values()) {
        m.map?.dispose();
        m.dispose();
      }
      cena.remove(grupo);
    },
  };
}
