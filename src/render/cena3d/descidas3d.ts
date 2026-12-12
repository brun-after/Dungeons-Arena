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
import type { FonteDeLuz } from './luz3d';
import { unidadesPorNivel } from './escala';

export interface Descidas3d {
  luzes: FonteDeLuz[];
  destruir: () => void;
}

export function criarDescidas3d(pai: THREE.Object3D, fase: Fase, pxPorNivel: number, sombras: boolean, raioTocha: number): Descidas3d | null {
  const escadarias = (fase.escadarias ?? []).filter(temPeca);
  if (escadarias.length === 0) return null;
  const u = unidadesPorNivel(pxPorNivel);
  const grupo = new THREE.Group();
  grupo.name = 'descidas-3d';
  pai.add(grupo);
  const luzes: FonteDeLuz[] = [];
  const geometrias: THREE.BufferGeometry[] = [];
  const v = new THREE.Vector3();
  for (const e of escadarias) {
    const m = montarPeca(e);
    const { x0, y0 } = pegadaDaPeca(e);
    m.grupo.position.set(x0, e.chao * u, y0);
    m.grupo.updateMatrixWorld(true);
    const apagar: THREE.Object3D[] = [];
    m.grupo.traverse((o) => {
      if (o instanceof THREE.PointLight) {
        o.getWorldPosition(v);
        luzes.push({ x: v.x, y: v.z, z: v.y, cor: o.color.getHex(), forca: o.intensity * 0.7, raio: raioTocha });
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
  }
  return {
    luzes,
    destruir: () => {
      for (const g of geometrias) g.dispose();
      pai.remove(grupo);
    },
  };
}
