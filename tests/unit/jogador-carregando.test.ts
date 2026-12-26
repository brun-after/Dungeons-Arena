import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ALMA_MS, Vivos3d } from '../../src/render/cena3d/vivos3d';
import { vultoDe } from '../../src/render/cena3d/vultos3d';
import type { PedidoVivo } from '../../src/render/vivos/classes-vivas';

// 24/12/2026 (D-244): quem chega sem corpo é um vulto, nunca um vazio, e o corpo entra no lugar dele.
let compilou = false;
let agora = 0;
beforeEach(() => {
  compilou = false;
  agora = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => agora);
});
afterEach(() => { vi.restoreAllMocks(); });

function mundo() {
  const renderer = {
    capabilities: { getMaxAnisotropy: () => 1 },
    compile: () => undefined,
    // A estreia de cada peça, num recorte de um pixel.
    getScissor: (v: THREE.Vector4) => v, getScissorTest: () => false, setScissor: () => undefined, setScissorTest: () => undefined,
    getContext: () => ({}), getContextAttributes: () => ({ stencil: true }), render: () => undefined, clearDepth: () => undefined, autoClear: false,
    properties: { get: () => ({ programs: new Map([['p', { id: 1, isReady: () => compilou }]]) }) },
  } as unknown as THREE.WebGLRenderer;
  const cena = new THREE.Scene();
  const vivos = new Vivos3d(renderer, cena, new THREE.Camera(), () => 2, false);
  const lotes = cena.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);
  /** Um quadro inteiro do jogo com este pedido: quem está à vista no lugar dele. */
  const quadro = async (p: PedidoVivo, lugar: Parameters<Vivos3d['pedir']>[1] & object) => {
    agora += 16;
    const r = vivos.pedir(p, lugar);
    vivos.desenhar();
    const corpos = cena.children.filter((o) => o.visible && o.position.x === lugar.x + 0.5);
    vivos.antesDoQuadro();
    vivos.depoisDoQuadro();
    await Promise.resolve();
    return { r, corpos, vultos: vivos.preparo().vultos };
  };
  return { cena, vivos, lotes, quadro };
}
// As formas do Druida usam o mesmo carregamento de shaders, sem depender da rede.
const forma = (modelo: string): PedidoVivo => ({ id: 'j', modelo, estado: 'parado', angulo: 0, tempoMs: 0, fracao: 0, pecas: {}, arma: null, secundaria: null });

describe('quem chega sem corpo', () => {
  it('é um vulto até o corpo compilar, e conserva o corpo anterior durante a troca de modelo', async () => {
    const { cena, vivos, quadro } = mundo();
    const lugar = { jogador: true, x: 3, y: 4, escala: 1, alturaPx: 0 };
    const pedido = forma('forma:lobo');
    try {
      for (let i = 0; i < 6; i++) {
        const q = await quadro(pedido, lugar);
        expect(q.r).not.toBeNull();
        expect(q.corpos).toEqual([]);
        expect(q.vultos).toBe(1);
        expect(vivos.contagem()).toBe(1);
      }
      compilou = true;
      let lobo: THREE.Object3D | undefined;
      for (let i = 0; i < 40 && !lobo; i++) {
        const q = await quadro(pedido, lugar);
        lobo = q.corpos[0];
        expect(q.vultos).toBe(lobo ? 0 : 1); // um ou outro, nunca os dois nem nenhum
      }
      expect(lobo?.position.toArray()).toEqual([3.5, 2, 4.5]);

      // Ao receber o despertar, o mesmo corpo volta à vertical já no primeiro passo.
      expect((await quadro(pedido, { ...lugar, deitarMs: 1500 })).r).not.toBeNull();
      expect(lobo?.rotation.x).toBeCloseTo(-Math.PI / 2);
      lugar.x++;
      pedido.estado = 'andar';
      expect((await quadro(pedido, lugar)).corpos).toEqual([lobo]);
      expect(lobo?.rotation.x).toBeCloseTo(0);
      expect(lobo?.rotation.z).toBeCloseTo(0);

      // A forma nova se prepara fora da vista: até lá, o lobo anda no lugar dela.
      compilou = false;
      pedido.modelo = 'forma:urso';
      let urso: THREE.Object3D | undefined;
      for (let i = 0; i < 60 && !urso; i++) {
        if (i === 10) compilou = true;
        lugar.x++;
        const q = await quadro(pedido, lugar);
        expect(q.vultos).toBe(0);
        expect(vivos.contagem()).toBe(1);
        if (!lobo?.parent) urso = cena.children.find((o) => o.visible && !(o instanceof THREE.InstancedMesh) && o.position.x === lugar.x + 0.5);
      }
      expect(urso).toBeDefined();
      vivos.desenhar();
      vivos.desenhar();
      expect(vivos.contagem()).toBe(0);
    } finally {
      vivos.destruir();
    }
  });

  it('também vale para quem não é jogador, e a sombra é a dos chefes e das criaturas', async () => {
    const { vivos, quadro } = mundo();
    const q = await quadro(forma('forma:sapo'), { x: 1, y: 1, escala: 1, alturaPx: 0 });
    expect(q.r).not.toBeNull();
    expect(q.vultos).toBe(1);
    vivos.destruir();
    expect(['chefe:servo_ossuario', 'chefe:boss', 'npc:banqueiro', 'mago', 'skin:ceifador'].map(vultoDe)).toEqual(['alma', 'sombra', 'viajante', 'viajante', 'viajante']);
    expect(['sino_raspa', 'sino_ceifaluz', 'chefe:sino_vaelthor', 'forma_urso'].map(vultoDe)).toEqual(['sombra', 'sombra', 'sombra', 'sombra']);
  });

  it('o corpo fora da vista se prepara sem aparecer, e chega inteiro', async () => {
    const { vivos, quadro } = mundo();
    const lugar = { x: 1, y: 1, escala: 1, alturaPx: 0 };
    const pedido = forma('forma:tatu');
    compilou = true;
    for (let i = 0; i < 60; i++) {
      const q = await quadro(pedido, { ...lugar, foraDaVista: true });
      expect(q.corpos).toEqual([]);
      expect(q.vultos).toBe(0);
    }
    const q = await quadro(pedido, lugar);
    expect(q.corpos).toHaveLength(1);
    expect(q.vultos).toBe(0);
    vivos.destruir();
  });

  it('o vulto não entrega quem se esconde', async () => {
    const { vivos, quadro } = mundo();
    const lugar = { x: 1, y: 1, escala: 1, alturaPx: 0 };
    expect((await quadro(forma('forma:cervo'), lugar)).vultos).toBe(1);
    agora += 16;
    vivos.pedir(forma('forma:cervo'), lugar);
    vivos.aparencia('j', { tinta: 0xffffff, alfa: 0.2 });
    vivos.desenhar();
    expect(vivos.preparo().vultos).toBe(0);
    vivos.destruir();
  });
});

describe('a alma dos mortos do Necromante', () => {
  it('vem antes do corpo mesmo com ele pronto, e some por dentro dele', async () => {
    const { vivos, quadro } = mundo();
    const lugar = { x: 1, y: 1, escala: 1, alturaPx: 0 };
    const pedido = forma('forma:falcao');
    compilou = true;
    for (let i = 0; i < 60; i++) await quadro(pedido, { ...lugar, foraDaVista: true });
    expect(await quadro(pedido, { ...lugar, almaMs: 0 })).toMatchObject({ corpos: [], vultos: 1 });
    expect(await quadro(pedido, { ...lugar, almaMs: ALMA_MS - 1 })).toMatchObject({ corpos: [], vultos: 1 });
    const q = await quadro(pedido, { ...lugar, almaMs: ALMA_MS });
    expect(q.corpos).toHaveLength(1);
    expect(q.vultos).toBe(0);
    vivos.destruir();
  });

  it('a dos que são placas dura o mesmo, espera a imagem do corpo, e quem já estava de pé não a mostra', () => {
    const { vivos, lotes } = mundo();
    const alma = (id: string, ms: number, pronto = true) => {
      agora += 16;
      const sem = vivos.alma(id, 1, 1, 0, 1, ms, pronto);
      vivos.desenhar();
      return [sem, lotes.reduce((n, l) => n + l.count, 0)];
    };
    expect(alma('novo', 0)).toEqual([true, 1]);
    expect(alma('novo', ALMA_MS - 1)).toEqual([true, 1]);
    expect(alma('novo', ALMA_MS)).toEqual([false, 1]); // some aos poucos, com o corpo já à vista
    agora += 1000;
    expect(alma('novo', ALMA_MS + 1000)).toEqual([false, 0]);
    expect(alma('antigo', 60_000)).toEqual([false, 0]);
    expect(alma('de longe', 60_000, false)).toEqual([true, 1]);
    vivos.destruir();
  });
});
