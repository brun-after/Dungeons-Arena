import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AcervoEquipado } from '../../src/render/vivos/acervo-equipado';
import { capa } from '../../src/render/vivos/pecas-sombrias';
import { construirVeste } from '../../src/render/vivos/cortes-de-veste';
import { Corpo } from '../../src/render/vivos/sombrio-base';
import { vestirCapa } from '../../src/render/vivos/capas-vestidas';
import { fundirPecas } from '../../src/render/vivos/fundir-pecas';
import { formaDoDesenho } from '../../src/data/formas-visuais';
import itens from '../../src/data/itens.json';

function modelo() {
  const ossos = new Map<string, THREE.Bone>();
  for (const [nome, x, y, z] of [
    ['spine_03', 0, 0, 0], ['neck_01', 0, 0.17, 0.04], ['pelvis', 0, -0.4, 0],
    ['upperarm_l', 0.16, 0.11, 0.12], ['upperarm_r', -0.16, 0.11, -0.12],
  ] as const) {
    const b = new THREE.Bone();
    b.name = nome;
    b.position.set(x, y, z);
    ossos.set(nome, b);
  }
  return new Corpo(ossos);
}
const familias = ['medieval', 'colorida', 'arcana'].flatMap(f =>
  ['', '~epica', '~lendaria', '~ultima'].map(s => 'capa-' + f + s));
const unicas = itens.itens.filter(i => i.slotPadrao === 'capa').map(i => 'fixo-' + i.id);

describe('Capas equipadas', () => {
  it.each([...familias, ...unicas])('%s cobre os ombros, fecha à frente e acompanha a bacia e o vento', chave => {
    const acervo = new AcervoEquipado(() => undefined);
    const { id, indice } = formaDoDesenho(chave);
    const extras = vestirCapa(modelo(), acervo, id, indice);
    const grupo = extras[0] as THREE.Group;
    expect(grupo.rotation.y).toBeCloseTo(-Math.atan2(0.12, 0.16));
    const costas = grupo.children[0] as THREE.Mesh;
    const uv = costas.geometry.getAttribute('uv');
    // O recorte de tecido exclui o fecho e o decote da ilustração.
    expect(Array.from(uv.array).every(v => v > 0 && v < 1)).toBe(true);
    const caixa = new THREE.Box3().setFromBufferAttribute(costas.geometry.getAttribute('position') as THREE.BufferAttribute);
    if (id.endsWith('_escamas')) expect(caixa.min.y).toBeGreaterThan(-0.55);
    else expect(caixa.min.y).toBeLessThan(-0.72);
    const malhas = fundirPecas(extras, ['spine_03', 'pelvis'], new THREE.Matrix4());
    expect(malhas).toHaveLength(id === 'capa-arcana' && indice >= 0 ? 4 : 3);
    const tecido = malhas.find(m => m.material === acervo.material(id))?.geometria;
    if (!tecido) throw new Error('Faltou o tecido da capa');
    const pos = tecido.getAttribute('position'), solto = tecido.getAttribute('solto');
    const p = new THREE.Vector3();
    let peito = false, esquerdo = false, direito = false, livre = false;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyAxisAngle(new THREE.Vector3(0, 1, 0), -grupo.rotation.y);
      if (p.y > 0.04 && solto.getX(i) === 0) {
        peito ||= p.z > 0.18 && Math.abs(p.x) < 0.11;
        esquerdo ||= p.x > 0.29;
        direito ||= p.x < -0.29;
      }
      livre ||= p.z < -0.18 && solto.getX(i) > 0.4 && tecido.getAttribute('skinWeight').getY(i) > 0.25;
    }
    expect({ peito, esquerdo, direito, livre }).toEqual({ peito: true, esquerdo: true, direito: true, livre: true });
    for (const { geometria } of malhas) {
      expect(Array.from(geometria.getAttribute('position').array).every(Number.isFinite)).toBe(true);
      geometria.dispose();
    }
    acervo.destruir();
  });
});

it.each(['medieval', 'colorida', 'arcana'])('a bainha da capa clássica %s segue o recorte do pano', estilo => {
  const c = modelo();
  const m = new THREE.MeshStandardMaterial();
  const extras = capa(c, 2, { panos: [m, m, m], forro: null, fecho: m, gola: null });
  construirVeste(c, 'capa', estilo, 2, { extras });
  const grupo = extras[0] as THREE.Group;
  const pano = grupo.children[0] as THREE.Mesh<THREE.CylinderGeometry>;
  const barra = grupo.children[4] as THREE.Mesh<THREE.TubeGeometry>;
  const p = pano.geometry.getAttribute('position'), b = barra.geometry.getAttribute('position');
  const { radialSegments: n, heightSegments: h } = pano.geometry.parameters;
  let distancia = 0;
  for (let j = 0; j <= n; j++) {
    const ponto = new THREE.Vector3().fromBufferAttribute(p, h * (n + 1) + j);
    let menor = Infinity;
    const v = new THREE.Vector3();
    for (let k = 0; k < b.count; k++) menor = Math.min(menor, ponto.distanceTo(v.fromBufferAttribute(b, k)));
    distancia = Math.max(distancia, menor);
  }
  expect(distancia).toBeLessThan(0.04);
  m.dispose();
});
