import { describe, expect, it } from 'vitest';
import { Group, InstancedMesh, Matrix4, Mesh, Scene } from 'three';
import { criarEntidade, type Entidade } from '../../src/entities/entidade';
import type { ArvoreViva } from '../../src/entities/arvore';
import { Arvores3d } from '../../src/render/cena3d/arvores3d';
import { criarCenario3d, criarModelosDoCenario } from '../../src/render/cena3d/cenario3d';
import { RAMOS, FOLHAS } from '../../src/render/cena3d/gestos-arvore';
import { faseDeTexto } from '../apoio/fases';

const vista = [0, 0, 16, 16] as const;
const altura = (x: number, y: number) => (x + y) / 5;
function exemplar(tipo: ArvoreViva['tipo'], nome: ArvoreViva['visual']['nome']): Entidade & { arvore: ArvoreViva } {
  const e = criarEntidade({ id: 'raiz', tipo: 'inimigo', x: 2, y: 2 });
  return { ...e, arvore: { tipo, modo: 'dormindo', visual: { nome, escala: 1.07, x: 2.12, y: 1.91 }, expiraTick: 0, proximoTick: 0 } };
}

describe('árvores vivas na cena 3D', () => {
  it('usa malha, material, giro, porte e tonalidade do lote original e volta ao disfarce na nova posição', () => {
    const modelos = criarModelosDoCenario();
    const fase = faseDeTexto(['#####', '#...#', '#...#', '#...#', '#####']);
    const cena = new Scene(), mata = new Scene();
    const e = exemplar('pacifica', 'faia_3');
    const cenario = criarCenario3d(mata, fase, altura, true, [e.arvore.visual], modelos);
    cenario?.atualizar(vista);
    const normal = mata.getObjectByName('cenario-3d')?.children[0];
    const arvores = new Arvores3d(cena, modelos.modelo, altura, true);
    const quadro = (ms: number) => { arvores.quadro({ entidades: [e], tick: 0 }, vista, ms, 0); };
    quadro(0);
    const base = cena.children[0], tronco = base?.children[0];
    if (!(normal instanceof InstancedMesh && base instanceof Group && tronco instanceof InstancedMesh)) throw new Error('Sem árvores');
    expect(base.children).toHaveLength(1);
    expect(tronco.geometry).toBe(normal.geometry);
    expect(tronco.material).toBe(normal.material);
    expect(tronco.instanceColor?.array).toEqual(normal.instanceColor?.array);
    const matriz = new Matrix4();
    tronco.getMatrixAt(0, matriz);
    cena.updateMatrixWorld(true);
    const original = new Float32Array(matriz.clone().premultiply(tronco.matrixWorld).elements);
    expect(original).toEqual(normal.instanceMatrix.array);
    expect(arvores.cobre(1, 1)).toBe(true);
    e.arvore.modo = 'andando';
    e.px += 4;
    for (let i = 1; i <= 3; i++) quadro(100 * i);
    expect(arvores.cobre(1, 1)).toBe(false);
    expect(arvores.cobre(6, 1)).toBe(true);
    expect(tronco.position.y).toBeGreaterThan(0);
    e.arvore.modo = 'dormindo';
    for (let i = 4; i <= 6; i++) quadro(100 * i);
    expect(base.children.filter(o => o.visible)).toEqual([tronco]);
    expect(tronco.position.y).toBe(0);
    expect(base.position.x).toBeCloseTo(6.62);
    expect(base.position.y).toBeCloseTo(altura(6.12, 1.91));
    arvores.destruir();
    expect(cena.children).toHaveLength(0);
    cenario?.destruir();
    modelos.destruir();
  });

  it('alterna os painéis da party sem reconstruir a árvore ou animá-la no painel distante', () => {
    const modelos = criarModelosDoCenario(), cena = new Scene();
    const arvores = new Arvores3d(cena, modelos.modelo, altura, true);
    const e = exemplar('raivosa', 'faia_3');
    e.arvore.modo = 'andando';
    const estado = { entidades: [e], tick: 0 };
    const alcance = [0, 0, 5000, 5000] as const;
    const longe = [80, 80, 96, 96];
    arvores.quadro(estado, vista, 0, 0, alcance);
    const base = cena.children[0], ramos = base?.children[2];
    if (!(ramos instanceof InstancedMesh)) throw new Error('Sem raízes');
    const matrizes = ramos.instanceMatrix.version, cores = ramos.instanceColor?.version;
    arvores.quadro(estado, longe, 16, 0, alcance);
    expect(base?.visible).toBe(false);
    expect(arvores.cobre(1, 1)).toBe(false);
    expect(ramos.instanceMatrix.version).toBe(matrizes);
    arvores.quadro(estado, vista, 32, 0, alcance);
    expect(cena.children[0]).toBe(base);
    expect(base?.visible).toBe(true);
    expect(ramos.instanceMatrix.version).toBeGreaterThan(matrizes);
    expect(ramos.instanceColor?.version).toBe(cores);
    arvores.quadro(estado, longe, 48, 0);
    expect(cena.children).toHaveLength(0);
    arvores.destruir();
    modelos.destruir();
  });

  it('as raízes se arrastam, a fujona levanta mais o tronco e a copa ataca sem alterar a geometria compartilhada', () => {
    const modelos = criarModelosDoCenario(), cena = new Scene();
    const arvores = new Arvores3d(cena, modelos.modelo, altura, true);
    const e = exemplar('raivosa', 'pinheiro_neve_3');
    e.arvore.modo = 'perseguindo';
    const quadro = (tick: number) => { arvores.quadro({ entidades: [e], tick }, vista, tick * 16, 0); };
    quadro(0);
    const [tronco, face, ramos, folhas] = cena.children[0]?.children ?? [];
    if (!(tronco instanceof InstancedMesh && face instanceof Mesh && ramos instanceof InstancedMesh && folhas instanceof InstancedMesh)) throw new Error('Sem peças');
    expect(ramos.count).toBeLessThanOrEqual(RAMOS);
    const inicio = ramos.instanceMatrix.array.slice();
    quadro(10);
    expect(inicio).not.toEqual(ramos.instanceMatrix.array);
    e.acao = { habilidadeId: 'folhas_arvore', acaoId: 1, inicioTick: 10, lancamentoTick: 58,
      impactoPrevistoTick: 58, chave: '', alvoId: null, alvoX: 4, alvoY: 2 };
    quadro(36);
    expect(folhas.visible).toBe(true);
    expect(folhas.count).toBe(FOLHAS);
    e.acao = null;
    quadro(65);
    expect(folhas.visible).toBe(true);
    quadro(85);
    expect(folhas.visible).toBe(false);
    e.acao = { habilidadeId: 'cabecada_arvore', acaoId: 2, inicioTick: 90, lancamentoTick: 126,
      impactoPrevistoTick: 126, chave: '', alvoId: null, alvoX: 4, alvoY: 2 };
    quadro(113);
    expect(tronco.rotation.z).toBeGreaterThan(0);
    quadro(126);
    expect(tronco.rotation.z).toBeLessThan(-0.5);
    e.acao = null;
    e.arvore.tipo = 'fujona';
    e.arvore.modo = 'fugindo';
    quadro(150);
    const pe = cena.children[0]?.children[0];
    if (!(pe instanceof InstancedMesh)) throw new Error('Sem tronco');
    expect(pe.position.y).toBeGreaterThan(tronco.position.y);
    expect(pe.geometry).toBe(tronco.geometry);
    e.morto = true;
    quadro(151);
    expect(cena.children).toHaveLength(0);
    arvores.destruir();
    modelos.destruir();
  });
});
