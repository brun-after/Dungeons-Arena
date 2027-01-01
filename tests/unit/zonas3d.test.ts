import { Container } from 'pixi.js';
import { Mesh, Scene, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import { ticksDe } from '../../src/core/tempo';
import { criaturasDaDimensao } from '../../src/entities/criaturas/dimensoes';
import { CONJURADORES, type ZonaControle } from '../../src/entities/criaturas/zona-formas';
import { ChaosElementais3d, type AreaNoChao3d } from '../../src/render/cena3d/chao-elemental3d';
import { Zonas3d } from '../../src/render/cena3d/zonas3d';
import { atualizarMarcaDoChefe } from '../../src/render/marca-de-chefe';
import { contextoDoCenario, inimigo } from '../../tools/balanceamento/cenarios';

const ctx = contextoDoCenario('mundo');
const S = ticksDe(1000);
const ehMalha = (objeto: unknown): objeto is Mesh<BufferGeometry> => objeto instanceof Mesh;

describe('Zonas de Controle no mundo 3D', () => {
  it.each([...ctx.conteudo.dimensoes.keys()])('eleva %s, respeita a câmera e solta a malha e o chão junto com o dono', dimensao => {
    const cena = new Scene();
    const altura = (x: number) => .05 * x;
    const zonas = new Zonas3d(cena, altura);
    const piso = new ChaosElementais3d(cena, altura);
    const s = criarEstado({ semente: 9, faseId: 'teste' });
    const z: ZonaControle = { dimensao, x: 12, y: 10, raio: 10, semente: 192, dono: 'a', nivel: 50, inicio: S, fim: 12 * S, hostil: false };
    if (dimensao === 'hiemalia') z.gelo = { a: { x: 12, y: 9, desde: S, atingiu: true } };
    s.zonasControle = [z];
    const quadro = (tick: number, simples = false, fora = false) => {
      const areas: AreaNoChao3d[] = [];
      s.tick = tick;
      zonas.quadro(s, fora ? [40, 50, 80, 90] : [0, 0, 25, 25], simples, areas);
      piso.quadro(areas, tick * 1000 / S, 0);
      return areas;
    };
    const malha = () => cena.getObjectByName('Zona de Controle');
    expect(quadro(0, false, true)).toHaveLength(0);
    expect(malha()).toBeUndefined();
    expect(quadro(S / 2)).toHaveLength(0);
    const m = malha();
    if (!ehMalha(m)) throw Error('Faltou o aviso');
    for (const t of [S, S + 9, S + 49, 3 * S, 6 * S]) {
      expect(quadro(t, t >= 3 * S)).toHaveLength(1);
      expect(malha()).toBe(m);
      const pos = m.geometry.getAttribute('position');
      let topo = 0;
      for (let k = 0; k < m.geometry.drawRange.count; k++) {
        const h = pos.getY(k) - altura(pos.getX(k) - .5);
        if (!Number.isFinite(h + pos.getZ(k))) throw Error('Vértice inválido');
        topo = Math.max(topo, h);
      }
      expect(topo).toBeGreaterThan(.55);
    }
    expect(piso.contagem()).toBe(1);
    delete s.zonasControle;
    quadro(6 * S + 1);
    expect(piso.contagem()).toBe(0);
    expect(malha()).toBeUndefined();
    zonas.destruir();
    piso.destruir();
    expect(cena.children).toHaveLength(0);
  });

  it.each([false, true])('o selo do conjurador segue a vida da zona e preserva a marca de chefe (%s)', chefe => {
    const grupo = criaturasDaDimensao(ctx.conteudo.presets, 'ignarea');
    const especie = chefe ? grupo.chefes[0] : grupo.comuns.find(p => CONJURADORES.has(p.id));
    if (!especie) throw Error('Sem espécie');
    const e = inimigo(ctx, especie.id, 50, 'a', 10, 10);
    const sobre = new Container();
    const atualizar = (id?: string) => { atualizarMarcaDoChefe(sobre, -60, .5, 1, e, ctx, 0, false, id); };
    atualizar();
    expect(sobre.children.length).toBe(chefe ? 2 : 0);
    atualizar('ignarea');
    const selo = sobre.children[1];
    expect(selo?.visible).toBe(true);
    expect(selo?.y).toBeLessThan(-100);
    expect(sobre.children[0]?.visible).toBe(chefe);
    atualizar('ignarea');
    expect(sobre.children).toHaveLength(2);
    atualizar();
    expect(selo?.visible).toBe(chefe);
    e.morto = true;
    atualizar('ignarea');
    expect(selo?.visible).toBe(false);
    sobre.destroy({ children: true });
  });
});
