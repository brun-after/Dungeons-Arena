// As escadarias com peça de arte na cena 3D (10/12/2026, D-221): o mesmo modelo que a ferramenta renderiza em imagem
// para a cena 2D (procedural/descidas.ts: os degraus de pedra gasta, as paredes da vala, o arco escuro do fim com as
// tochas, a balaustrada e, na entrada do exterior, a fachada), em geometria, no lugar dele. As tochas da peça viram
// fontes de luz da cena (o conjunto fixo de luz3d.ts), não luzes próprias: luz nova recompila os shaders.
// As escadarias sem peça (o desenho simples de render/escadarias-iso.ts) continuam na cena 2D, por cima.

import * as THREE from 'three';
import type { Fase } from '../../world/fase';
import { pegadaDaPeca } from '../../world/pecas-de-descida';
import { temPeca } from '../descidas-iso';
import { montarPeca } from '../procedural/descidas';
import { parar, pararTudo } from './parados';
import type { FonteDeLuz } from './luz3d';
import { unidadesPorNivel } from './escala';

export interface Descidas3d {
  /** Monta no máximo uma peça próxima e retorna se a montou. */
  atualizar: (vista: readonly [number, number, number, number], luzes: FonteDeLuz[], dx: number, dy: number) => boolean;
  destruir: () => void;
}

export function criarDescidas3d(pai: THREE.Object3D, fase: Pick<Fase, 'escadarias'>, pxPorNivel: number, sombras: boolean, raioTocha: number): Descidas3d | null {
  const escadarias = (fase.escadarias ?? []).filter(temPeca);
  if (escadarias.length === 0) return null;
  const u = unidadesPorNivel(pxPorNivel);
  const grupo = parar(new THREE.Group());
  grupo.name = 'descidas-3d';
  pai.add(grupo);
  const pendentes = escadarias.map(e => ({ e, ...pegadaDaPeca(e) }));
  // A margem inclui as tochas que podem iluminar a vista antes de a fachada aparecer.
  const margem = Math.max(12, raioTocha + 2);
  const geometrias: THREE.BufferGeometry[] = [];
  const v = new THREE.Vector3();
  const atualizar: Descidas3d['atualizar'] = ([esq, topo, dir, fundo], luzes, dx, dy) => {
    const i = pendentes.findIndex(p => p.x1 >= esq - margem && p.y1 >= topo - margem
      && p.x0 <= dir + margem && p.y0 <= fundo + margem);
    const proxima = pendentes[i];
    if (!proxima) return false;
    pendentes.splice(i, 1);
    const { e, x0, y0 } = proxima;
    const m = montarPeca(e);
    m.grupo.position.set(x0, e.chao * u, y0);
    m.grupo.updateMatrixWorld(true);
    const apagar: THREE.Object3D[] = [];
    m.grupo.traverse((o) => {
      if (o instanceof THREE.PointLight) {
        o.getWorldPosition(v);
        luzes.push({ x: v.x + dx, y: v.z + dy, z: v.y, cor: o.color.getHex(), forca: o.intensity * 0.7, raio: raioTocha });
        apagar.push(o);
      } else if (o instanceof THREE.Mesh && o.userData['parte'] === 'oclusor') {
        // 12/12/2026: o oclusor (só profundidade) escondia o chão em volta da vala na imagem da ferramenta; aqui o chão é
        // o de verdade, e ele abria um buraco com o fundo à mostra em volta da entrada da masmorra.
        apagar.push(o);
      } else if (o instanceof THREE.Mesh) {
        o.castShadow = sombras;
        o.receiveShadow = sombras;
        geometrias.push(o.geometry as THREE.BufferGeometry);
      }
    });
    for (const o of apagar) o.removeFromParent();
    grupo.add(m.grupo);
    pararTudo(m.grupo);
    return true;
  };
  return {
    atualizar,
    destruir: () => {
      for (const g of geometrias) g.dispose();
      pai.remove(grupo);
    },
  };
}
