// 22/12/2026. O render inclui tanto as alturas dos caminhos quanto as das células de rocha intransponíveis.
import { Container } from 'pixi.js';
import { Group, Mesh, Raycaster, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { CELULA_PX } from '../../src/render/camera-calculo';
import { criarChao3d } from '../../src/render/cena3d/chao3d';
import { unidadesPorNivel } from '../../src/render/cena3d/escala';
import { facesDaCelula, temPiso, type FaceDoPenhasco } from '../../src/render/penhascos';
import { criarProjecao } from '../../src/render/projecao';
import { criarPenhascosIso } from '../../src/render/relevo-iso';
import { criarRelevoDaTela } from '../../src/render/relevo-tela';
import { verticesDaCelula } from '../../src/render/solo/malha-relevo';
import { pesosDoBloco } from '../../src/render/solo/mascaras';
import { carregarFase, type Fase } from '../../src/world/fase';
import { OBSTACULO } from '../../src/world/geografia';
import { SOLO_PADRAO } from '../../src/world/solo';

function terreno(mapa: string[], alturas: number[]): Fase {
  return {
    ...carregarFase({ id: 'colina', nome: 'Colina', ordem: 0, tipo: 'campanha', mapa, spawns: [] }),
    alturas: Uint8Array.from(alturas), exterior: true, bioma: 'colinas',
    obstaculos: Uint8Array.from(mapa.join(''), c => c === '#' ? OBSTACULO.montanha : OBSTACULO.nenhum),
  };
}

const { pxPorNivel, encostaMax } = BALANCE_PADRAO.relevo;

describe('continuidade das faces do relevo', () => {
  it('encaixa os quatro cantos provisórios da encosta com os vizinhos, inclusive entre blocos de 16', () => {
    const mapa = Array<string>(18).fill(','.repeat(18));
    const alturas = Array.from({ length: 18 * 18 }, (_, i) => Math.max(0, i % 18 - 12) + Math.max(0, Math.floor(i / 18) - 12));
    const r = criarRelevoDaTela(terreno(mapa, alturas), encostaMax, pxPorNivel);
    if (!r) throw new Error('relevo ausente');
    const cantos = (x: number, y: number) => {
      const v = verticesDaCelula(r, x, y);
      return [v.slice(0, 2), v.slice(2, 4), v.slice(4, 6), v.slice(6, 8)];
    };
    const [no, ne, se, so] = cantos(15, 15);
    expect([no, ne]).toEqual([cantos(15, 14)[3], cantos(15, 14)[2]]);
    expect([no, so]).toEqual([cantos(14, 15)[1], cantos(14, 15)[2]]);
    expect([ne, se]).toEqual([cantos(16, 15)[0], cantos(16, 15)[3]]);
    expect([so, se]).toEqual([cantos(15, 16)[0], cantos(15, 16)[1]]);
    // Uma grade plana também encaixaria, mas aqui o canto SE é dois níveis mais alto que o NO.
    const posicao = (celula: number, nivel: number) => celula * CELULA_PX - nivel * pxPorNivel / Math.SQRT1_2;
    expect(no?.[0]).toBeCloseTo(posicao(15, 5));
    expect(se?.[1]).toBeCloseTo(posicao(16, 7));
  });

  it('fecha da crista ao pé e dá volume à rocha, inclusive na passagem entre blocos 3D', () => {
    const f = terreno(['...............#.'], [...Array<number>(15).fill(0), 9, 0]);
    const cena = new Group();
    const chao = criarChao3d(cena, f, null, pxPorNivel, false);
    chao.atualizar([0, 0, 17, 1]);
    expect(chao.contagem().montados).toBe(2);
    const malha = cena.children[0]?.children.find((m): m is Mesh => m instanceof Mesh && !!(m.geometry as BufferGeometry).getAttribute('color'));
    if (!malha) throw new Error('faltou o penhasco');
    const u = unidadesPorNivel(pxPorNivel);
    const raios = new Raycaster();
    let alcance = 0;
    for (const t of [0.01, 0.23, 0.5, 0.87, 0.99]) for (const nivel of [0.01, 1.5, 4, 7.7, 8.99]) {
      raios.set(new Vector3(17, nivel * u, t), new Vector3(-1, 0, 0));
      const x = raios.intersectObject(malha)[0]?.point.x ?? 0;
      expect(x).toBeGreaterThanOrEqual(16 - 1e-6);
      expect(x).toBeLessThan(16.2);
      alcance = Math.max(alcance, x);
    }
    expect(alcance).toBeGreaterThan(16.04);
    chao.destruir();
    expect(cena.children).toHaveLength(0);
  });

  it('separa duas rampas que cruzam em vez de projetar um quadrilátero torcido', () => {
    const f = terreno(['..'], [0, 0]);
    const r = criarRelevoDaTela(f, encostaMax, pxPorNivel);
    if (!r) throw new Error('relevo ausente');
    r.cantos.set([0, 7, 2, 0, 1, 0, 0, 4]);
    const faces: FaceDoPenhasco[] = [];
    facesDaCelula(f, r, new Set(), 0, 0, face => { if (!face.limite) faces.push(face); });
    expect(faces).toHaveLength(2);
    expect(faces[0]).toMatchObject({ inicio: 0, fim: 0.75, altoB: 3.25, peB: 3.25, frente: true });
    expect(faces[1]).toMatchObject({ inicio: 0.75, fim: 1, altoA: 3.25, peA: 3.25, frente: false });
    // A altura do pé segue o mesmo triângulo NO–SE usado no Pixi e no Three.
    expect(r.alturaPx(0.5 * CELULA_PX, 0.5 * CELULA_PX)).toBeCloseTo(pxPorNivel);
  });

  it('mantém a sustentação da divisa por baixo do chão 2D e libera as duas camadas', () => {
    const f = terreno(['#.', '..'], [8, 1, 1, 1]);
    const fundo = new Container();
    const plano = fundo.addChild(new Container());
    const dePe = fundo.addChild(new Container());
    const penhascos = criarPenhascosIso(dePe, f, criarProjecao('iso', 2, 2), fundo);
    expect(fundo.children[1]).toBe(plano);
    expect(fundo.children[0]?.height).toBeGreaterThan(0);
    expect(dePe.children[0]?.height).toBeGreaterThanOrEqual((8 - 1) * pxPorNivel);
    penhascos?.destruir();
    expect(fundo.children[0]).toBe(plano);
    expect(dePe.children).toHaveLength(0);
    fundo.destroy({ children: true });
  });

  it('reserva a escadaria com peça e os vazios da caverna', () => {
    const f = terreno(['.# '], [2, 9, 2]);
    expect(temPiso(f, new Set([0]), 0, 0)).toBe(false);
    expect(temPiso({ ...f, subsolo: 'caverna' }, new Set(), 1, 0)).toBe(false);
    expect(temPiso(f, new Set(), 2, 0)).toBe(false);
  });

  it('não fabrica faixa escura nem desnível no fim de uma região plana', () => {
    const f = terreno([',,', ',,'], [3, 3, 3, 3]);
    const p = pesosDoBloco(f, SOLO_PADRAO, 0, 0, 2, 2, BALANCE_PADRAO.visual.solo, 3);
    expect(p.camadas.map(c => c.camada)).toEqual([SOLO_PADRAO.mato]);
    expect(Math.max(...p.ao)).toBe(0);
    expect(Math.max(...(p.relevoSombra ?? []))).toBeCloseTo(0);
  });
});
