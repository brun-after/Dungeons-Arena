import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Vivos3d } from '../../src/render/cena3d/vivos3d';
import type { PedidoVivo } from '../../src/render/vivos/classes-vivas';

it('o jogador entra em 3D e conserva o corpo anterior durante a troca de modelo', async () => {
  let concluir!: () => void;
  let compilou = false;
  const renderer = {
    capabilities: { getMaxAnisotropy: () => 1 },
    compileAsync: () => new Promise<void>(resolve => { concluir = resolve; }),
    // 24/12/2026 (D-240): quem espera a roupa pergunta ao driver se ela já compilou.
    compile: () => undefined,
    // A estreia de cada peça, num recorte de um pixel.
    getScissor: (v: THREE.Vector4) => v, getScissorTest: () => false, setScissor: () => undefined, setScissorTest: () => undefined,
    getContext: () => ({}), render: () => undefined, clearDepth: () => undefined, autoClear: false,
    properties: { get: () => ({ programs: new Map([['p', { id: 1, isReady: () => compilou }]]) }) },
  } as unknown as THREE.WebGLRenderer;
  const cena = new THREE.Scene();
  const vivos = new Vivos3d(renderer, cena, new THREE.Camera(), () => 2, false);
  const lugar = { jogador: true, x: 3, y: 4, escala: 1, alturaPx: 0 };
  // As formas do Druida usam o mesmo carregamento de shaders, sem depender da rede.
  const pedido: PedidoVivo = {
    id: 'j', modelo: 'forma:lobo', estado: 'parado', angulo: 0, tempoMs: 0, fracao: 0,
    pecas: {}, arma: null, secundaria: null,
  };
  const quadro = () => {
    expect(vivos.pedir(pedido, lugar)).not.toBeNull();
    vivos.desenhar();
    expect(vivos.contagem()).toBe(1);
    const ator = cena.children.find(o => o.visible && o.position.x === lugar.x + 0.5);
    expect(ator?.position.toArray()).toEqual([lugar.x + 0.5, 2, 4.5]);
    return ator;
  };
  try {
    expect(vivos.pedir(pedido, { ...lugar, jogador: false })).toBeNull();
    const reserva = quadro();
    lugar.x++;
    expect(quadro()).toBe(reserva);
    concluir();
    await Promise.resolve();
    // O modelo chegou, mas os programas da roupa ainda compilam: no lugar dele fica o viajante, e nunca um vazio.
    const espera = quadro();
    expect(vivos.pedir(pedido, lugar)).not.toBeNull();
    expect(cena.children.filter(o => o.visible && o.position.x === lugar.x + 0.5)).toEqual([espera]);
    compilou = true;
    for (let i = 0; i < 12 && quadro() === espera; i++) {
      vivos.antesDoQuadro();
      vivos.depoisDoQuadro();
    }
    const lobo = quadro();
    expect(lobo).not.toBe(espera);
    expect(espera?.parent).toBeNull();
    expect(reserva?.parent).toBeNull();

    // Ao receber o despertar, o mesmo corpo volta à vertical já no primeiro passo.
    expect(vivos.pedir(pedido, { ...lugar, deitarMs: 1500 })).not.toBeNull();
    vivos.desenhar();
    expect(lobo?.rotation.x).toBeCloseTo(-Math.PI / 2);
    lugar.x++;
    pedido.estado = 'andar';
    expect(quadro()).toBe(lobo);
    expect(lobo?.rotation.x).toBeCloseTo(0);
    expect(lobo?.rotation.z).toBeCloseTo(0);

    pedido.modelo = 'forma:urso';
    lugar.x++;
    expect(quadro()).toBe(lobo);
    concluir();
    await Promise.resolve();
    quadro();
    expect(lobo?.parent).toBeNull();
    vivos.desenhar();
    expect(vivos.contagem()).toBe(0);
  } finally {
    vivos.destruir();
  }
});
