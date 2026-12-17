import { describe, expect, it } from 'vitest';
import { BufferGeometry, Group, InstancedMesh, MeshLambertMaterial } from 'three';
import CATALOGO from '../../src/assets/cenario/catalogo.json';
import { criarCenario3d, criarModelosDoCenario, montarMalha, RECEITAS } from '../../src/render/cena3d/cenario3d';
import { decoracaoDoTema } from '../../src/render/decoracao-iso';
import { ehFlora } from '../../src/render/procedural/folhagem';
import { faseDeTexto } from '../apoio/fases';

describe('flora do Mundo', () => {
  it('mantém o recorte, o atlas único e o orçamento das variantes depois da fusão do cenário', () => {
    const materiais = new Set();
    const formas = new Set<string>();
    for (const [nome, receita] of RECEITAS) {
      if (!ehFlora(nome.replace(/_\d+$/, ''))) continue;
      expect(CATALOGO).toHaveProperty(nome);
      const partes = montarMalha(receita);
      expect(partes, nome).toHaveLength(1);
      const parte = partes?.[0];
      if (!parte || !(parte.material instanceof MeshLambertMaterial)) throw new Error(nome);
      const { geometria, material } = parte;
      materiais.add(material);
      expect(material.map).toBeTruthy();
      expect(material.alphaTest).toBeGreaterThan(0);
      const pos = geometria.getAttribute('position');
      expect(geometria.getAttribute('uv').count).toBe(pos.count);
      expect(geometria.index, nome).toBeTruthy();
      expect((geometria.index?.count ?? pos.count) / 3, nome).toBeLessThan(950);
      expect(Number.isFinite(geometria.boundingSphere?.radius)).toBe(true);
      geometria.computeBoundingBox();
      const assinatura = JSON.stringify(geometria.boundingBox);
      expect(formas.has(assinatura), nome).toBe(false);
      formas.add(assinatura);
      geometria.dispose();
    }
    expect(materiais.size).toBe(1);
    expect(formas.size).toBeGreaterThanOrEqual(28);
  });

  it('divide os modelos entre quadros e conserva a geometria da vizinha ao retirar a primeira região', () => {
    const biblioteca = criarModelosDoCenario();
    const fase = faseDeTexto(['#####', '#...#', '#...#', '#...#', '#####']);
    const itens = (['carvalho_1', 'faia_1', 'carvalho_2'] as const).map((nome, i) => ({ nome, x: i + 1, y: 2, escala: 1 }));
    const cena1 = new Group();
    const cena2 = new Group();
    const a = criarCenario3d(cena1, fase, () => 0, true, itens, biblioteca);
    const b = criarCenario3d(cena2, fase, () => 0, true, itens, biblioteca);
    if (!a || !b) throw new Error('Cenário vazio');
    const quadro = () => {
      biblioteca.iniciarQuadro();
      a.atualizar([0, 0, 5, 5]);
      b.atualizar([0, 0, 5, 5]);
    };
    quadro();
    expect(a.contagem().blocos + b.contagem().blocos).toBe(0);
    quadro();
    quadro();
    const primeiro = cena1.getObjectByName('cenario-3d')?.children[0];
    const segundo = cena2.getObjectByName('cenario-3d')?.children[0];
    if (!(primeiro instanceof InstancedMesh) || !(segundo instanceof InstancedMesh)) throw new Error('Lote ausente');
    expect(primeiro.geometry).toBe(segundo.geometry);
    if (!(primeiro.geometry instanceof BufferGeometry)) throw new Error('Geometria ausente');
    let descartes = 0;
    primeiro.geometry.addEventListener('dispose', () => { descartes++; });
    a.destruir();
    expect(descartes).toBe(0);
    expect(b.contagem().instancias).toBe(3);
    b.destruir();
    biblioteca.destruir();
    expect(descartes).toBe(1);
  });

  it('desenha a muda uma vez, deixa o arbusto quebrável com a simulação e reproduz o lote ao voltar', () => {
    const mapa = faseDeTexto(['#####', '#...#', '#...#', '#...#', '#####']);
    const enfeitesDoMapa = [
      { x: 1, y: 1, tipo: 'arvore', variante: 0.1 },
      { x: 2, y: 1, tipo: 'arbusto', variante: 0.2 },
    ] as const;
    const fase = { ...mapa, enfeites: enfeitesDoMapa };
    const { pecas, enfeites } = decoracaoDoTema(fase, null, new Set(['arbusto']));
    expect(enfeites.size).toBe(0);
    expect(pecas).toHaveLength(1);
    expect(pecas[0]).toMatchObject({ x: 1, y: 1, solido: false });
    const cena = new Group();
    const cenario = criarCenario3d(cena, { ...fase, cenario: pecas }, () => 0, true);
    if (!cenario) throw new Error('Cenário vazio');
    const montar = () => {
      cenario.atualizar([0, 0, 5, 5]);
      const lote = cena.getObjectByName('cenario-3d')?.children[0];
      if (!(lote instanceof InstancedMesh)) throw new Error('Lote ausente');
      expect(lote.instanceColor).toBeTruthy();
      return [lote.instanceMatrix.array, lote.instanceColor?.array];
    };
    const inicial = montar();
    cenario.atualizar([100, 100, 105, 105]);
    expect(cenario.contagem().instancias).toBe(0);
    expect(montar()).toEqual(inicial);
    cenario.destruir();
    expect(cena.children).toHaveLength(0);
  });
});
