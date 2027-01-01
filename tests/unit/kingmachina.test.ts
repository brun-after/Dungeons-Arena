import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { PECAS } from '../../src/combat/artifice/dados';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { criarJogador } from '../../src/entities/fabrica';
import { skinPorId } from '../../src/entities/skins';
import { escreverOssos } from '../../src/render/cena3d/artifice/assar';
import { Copia } from '../../src/render/cena3d/artifice/copia';
import { forno, idDaFundida, variante } from '../../src/render/cena3d/artifice/forno';
import { modelosDe, Tecnomagia3d } from '../../src/render/cena3d/artifice/tecnomagia3d';
import type { Ator } from '../../src/render/vivos/elenco-vivo';
import { CARCACA, semBraco } from '../../src/render/vivos/carcaca-kingmachina';
import { KINGMACHINA, vesteKingMachina } from '../../src/render/vivos/kingmachina';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { magoComClipes } from '../apoio/mago-com-clipes';

afterEach(() => vi.unstubAllGlobals());

it('prende a armadura ao rig publicado sem cortar a pele compartilhada do Artífice', async () => {
  expect(skinPorId(KINGMACHINA)).toMatchObject({ classe: 'tecnoartifice', nome: 'KingMachina' });
  const { scene } = await magoComClipes('alquimista');
  const pele = scene.getObjectByName('Male_Peasant_Arms_2') as THREE.SkinnedMesh;
  const original = pele.geometry, contagem = original.index?.count ?? 0;
  const { extras } = vesteKingMachina({ modelo: scene, get: nome => pele.skeleton.getBoneByName(nome) });
  expect(extras.map(o => o.parent?.name)).toEqual(expect.arrayContaining(['Head', 'clavicle_r', 'lowerarm_r']));
  expect(scene.getObjectsByProperty('name', CARCACA)).toHaveLength(1);
  const [corpo] = scene.getObjectsByProperty('name', CARCACA) as THREE.SkinnedMesh[];
  if (!corpo) throw new Error('Carcaça ausente');
  const g = corpo.geometry;
  // Mede a geometria de referência sem iluminação, textura ou shader.
  const posicao = g.getAttribute('position');
  const limite = new THREE.Box3().setFromBufferAttribute(posicao as THREE.BufferAttribute);
  expect(limite.max.z).toBeGreaterThan(.20);
  // Na pose de referência o eixo e os êmbolos ficam separados por ar.
  // Um tronco ou uma panturrilha maciços voltariam a interceptar esses raios.
  const referencia = new THREE.Mesh(g, corpo.material);
  function profundidade(x: number, y: number) {
    const raio = new THREE.Raycaster(new THREE.Vector3(x,y,-.3),new THREE.Vector3(0,0,1));
    return raio.intersectObject(referencia)[0]?.point.z ?? Infinity;
  }
  expect(profundidade(0,1.437)).toBeLessThan(-.2);
  expect(profundidade(0,1.096)).toBeLessThan(-.14);
  for (const lado of [-1,1]) {
    expect(profundidade(lado*.092,1.103)).toBeGreaterThan(-.04);
    expect(profundidade(lado*.075,.33)).toBeGreaterThan(-.085);
  }
  const indices = g.getAttribute('skinIndex'), pesos = g.getAttribute('skinWeight');
  const juntas = new Set<string>();
  for (let i = 0; i < indices.count; i++) {
    const osso = corpo.skeleton.bones[indices.getX(i)];
    if (osso) juntas.add(osso.name);
    const soma = pesos.getX(i)+pesos.getY(i)+pesos.getZ(i)+pesos.getW(i);
    if (!Number.isFinite(soma) || Math.abs(soma-1)>.0005) throw new Error(`Pesos inválidos no vértice ${i}`);
  }
  for (const nome of ['Head', 'spine_03', 'upperarm_r', 'lowerarm_r', 'hand_r', 'index_01_r', 'calf_l']) {
    expect(juntas).toContain(nome);
  }
  expect(semBraco(g)?.index?.count).toBeLessThan(g.index?.count ?? 0);
  expect(semBraco(g)?.getAttribute('position')).toBe(g.getAttribute('position'));
  expect(pele.geometry).not.toBe(original);
  expect(original.index?.count).toBe(contagem);
  expect(pele.geometry.index?.count).toBeGreaterThan(0);
  expect(pele.geometry.index?.count).toBeLessThan(contagem);
});

it('deixa o núcleo à vista pelo esterno e as duas coxas livres da cintura', async () => {
  const { scene } = await magoComClipes('alquimista');
  const pele = scene.getObjectByName('Male_Peasant_Arms_2') as THREE.SkinnedMesh;
  const { extras } = vesteKingMachina({ modelo: scene, get: nome => pele.skeleton.getBoneByName(nome) });
  const corpo = scene.getObjectByName(CARCACA) as THREE.SkinnedMesh;
  const malha = new THREE.Mesh(corpo.geometry,corpo.material);
  const nucleo = extras.find(o => o.parent?.name === 'spine_03')?.children.find(
    (o): o is THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial> =>
      o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && o.material.name === 'nucleo-kingmachina');
  if (!nucleo) throw new Error('Núcleo ausente');
  expect(nucleo.material.emissiveIntensity).toBeGreaterThan(0);
  const luz = nucleo.clone();
  luz.updateMatrixWorld();
  const raio = new THREE.Raycaster(new THREE.Vector3(0,1.38,.3),new THREE.Vector3(0,0,-1));
  const foco = raio.intersectObjects([malha,luz])[0];
  expect(foco?.object).toBe(luz);
  expect(foco?.point.z).toBeLessThan(.15);
  expect(extras.some(o => o.parent?.name === 'pelvis')).toBe(false);
  const juntas = corpo.geometry.getAttribute('skinIndex');
  for (const lado of [-1,1]) {
    raio.ray.origin.set(lado*.103,.8,.3);
    const face = raio.intersectObject(malha)[0]?.face;
    if (!face) throw new Error('Proteção da coxa ausente');
    expect(corpo.skeleton.bones[juntas.getX(face.a)]?.name).toBe(lado<0 ? 'thigh_r' : 'thigh_l');
  }
});

it('separa os moldes dos sete construtos e dos quatro encaixes nos dois modos', async () => {
  const ids = PECAS.flatMap(p => modelosDe([p], undefined, true));
  for (const [i, p] of PECAS.entries()) {
    for (const q of PECAS.slice(i + 1)) {
      for (const modo of ['vestido', 'plantado'] as const) {
        const par = idDaFundida(p, q, modo);
        if (par) ids.push(variante(par, true));
      }
    }
  }
  expect(new Set(ids).size).toBe(22);
  await forno.adiantar([...ids, 'lente:vestido']);
  for (const id of ids) expect(forno.pegar(id)?.molde.triangulos, id).toBeGreaterThan(0);
  expect(forno.pegar('lente:vestido')?.modelo.onde).toBe('corpo');
  expect(forno.pegar('king:lente:vestido')?.modelo.onde).toBe('olho');
  expect(forno.pegar('king:canhao:vestido')?.modelo.onde).toBe('braco');
}, 20000);

it('substitui o braço pelo Colosso e o devolve quando a peça sai', async () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: ctx.fase.id });
  const classe = CONTEUDO.classes.get('tecnoartifice');
  if (!classe) throw new Error('Artífice ausente');
  const id = 'construto_braco';
  const e = comKit(criarJogador(classe, 'j', 5, 6, ctx.balance), [id]);
  estado.entidades.push(e);
  simular(estado, ctx, [{ tick: estado.tick, entidadeId: e.id, cmd: { t: 'usarHabilidade', id } }], [], DT_MS);
  e.aparencia = { skin: KINGMACHINA, arma: null, secundaria: null, cabeca: null, corpo: null,
    capa: null, formaArma: null, elementoArma: null, formaMaxima: null };
  await forno.adiantar([variante('braco:vestido', true)]);
  const cena = new Tecnomagia3d(new THREE.Scene(), new THREE.Camera(), () => 0);
  const { scene } = await magoComClipes('alquimista');
  const pele = scene.getObjectByName('Male_Peasant_Arms_2') as THREE.SkinnedMesh;
  const { extras } = vesteKingMachina({ modelo: scene, get: nome => pele.skeleton.getBoneByName(nome) });
  const corpo = scene.getObjectByName(CARCACA) as THREE.SkinnedMesh;
  const inteira = corpo.geometry;
  const projecoes = new Set<THREE.Mesh>();
  for (const parte of extras) parte.traverse(o => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.Material && o.material.name === 'braco-kingmachina') {
      o.name = o.material.name;
      projecoes.add(o as THREE.Mesh);
    }
  });
  expect(projecoes.size).toBe(4);
  const ator = { raiz: new THREE.Object3D().add(scene), doCorpo: projecoes, esqueleto: pele.skeleton } as Ator;
  try {
    cena.pedir(e, { x: e.px, y: e.py, angulo: 0, escala: 1, alturaPx: 0,
      visivel: true, local: true, tick: 100, agoraMs: 2000, ctx, cor: () => 0xffffff }, ator);
    cena.quadro(estado);
    expect(cena.vestidas(e.id)).toHaveLength(1);
    expect(corpo.geometry).toBe(semBraco(inteira));
    expect(corpo.visible).toBe(true);
    for (const m of projecoes) expect(m.visible).toBe(false);
    cena.quadro(estado);
    expect(corpo.geometry).toBe(inteira);
    for (const m of projecoes) expect(m.visible).toBe(true);
  } finally {
    cena.destruir();
  }
});

it('monta o canhão plantado a partir da mão e apaga a projeção quando o aço chega', async () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  const id = variante('canhao:plantado', true);
  await forno.adiantar([id]);
  const assado = forno.pegar(id);
  if (!assado) throw new Error('Canhão ausente');
  const { molde } = assado, origem = new THREE.Vector3(-3, 1, 2);
  const saida = new Float32Array(molde.nos.length * 16);
  escreverOssos(molde, saida, { monta: 0, origem });
  const i = molde.nasce.findIndex(t => t >= 0);
  expect(i).toBeGreaterThanOrEqual(0);
  expect([...saida.slice(i * 16 + 12, i * 16 + 15)]).toEqual(origem.toArray());
  const c = new Copia(id, assado, new THREE.Scene());
  try {
    const malhas = c.raiz.children.length;
    c.escrever(.1, 100, origem);
    expect(c.raiz.children).toHaveLength(malhas + 1);
    const holograma = c.raiz.children[malhas];
    expect(holograma?.visible).toBe(true);
    c.escrever(undefined, 1200);
    expect(holograma?.visible).toBe(false);
    c.escrever(.1, 1500);
    expect(holograma?.visible).toBe(false);
  } finally {
    c.destruir();
  }
});
