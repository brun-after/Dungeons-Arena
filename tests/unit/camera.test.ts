import { describe, expect, it } from 'vitest';
import { Container } from 'pixi.js';
import { Camera } from '../../src/render/camera';
import { centroNoChao } from '../../src/render/cena3d/escala';
import { criarProjecao } from '../../src/render/projecao';
import {
  aproximar,
  CELULA_PX,
  janelaMortaEixo,
  limitarEixo,
  limitarZoom,
  tamanhoCelulaTela,
  telaParaCelula,
  velocidadeMaximaCamera,
  zoomAncorado,
} from '../../src/render/camera-calculo';

describe('câmera de janela morta (§2.4)', () => {
  const vista = 1000; // px de mundo visíveis no eixo
  const margem = 0.2; // 200 px de cada lado
  const histerese = CELULA_PX * 0.25; // 12 px

  it('não se mexe enquanto o jogador está dentro da janela', () => {
    expect(janelaMortaEixo(0, 500, vista, margem)).toBe(0);
    expect(janelaMortaEixo(0, 200 - histerese + 1, vista, margem)).toBe(0);
  });

  it('a histerese de 25% da célula absorve o arredondamento na borda', () => {
    expect(janelaMortaEixo(0, 805, vista, margem)).toBe(0);
    expect(janelaMortaEixo(0, 800 + histerese + 1, vista, margem)).toBeCloseTo(13);
  });

  it('desloca o necessário para recolocar o jogador na margem', () => {
    expect(janelaMortaEixo(1000, 1100, vista, margem)).toBe(900);
    expect(janelaMortaEixo(0, 900, vista, margem)).toBe(100);
  });
});

describe('limites e conversões', () => {
  it('limita a câmera à fase e centraliza fase menor que a vista', () => {
    expect(limitarEixo(-50, 2000, 1000)).toBe(0);
    expect(limitarEixo(1500, 2000, 1000)).toBe(1000);
    expect(limitarEixo(300, 600, 1000)).toBe(-200);
  });

  it('zoom fica entre 0.375 e 3.0 e SZ = round(48 × zoom)', () => {
    expect(limitarZoom(0.1)).toBe(0.375);
    expect(limitarZoom(5)).toBe(3);
    expect(tamanhoCelulaTela(1.1)).toBe(53);
  });

  it('zoom ancorado mantém o ponto do mundo sob a âncora', () => {
    const cam = { x: 100, y: 50 };
    const r = zoomAncorado(cam, 1, 2, 400, 300);
    const antes = { x: cam.x + 400 / 1, y: cam.y + 300 / 1 };
    const depois = { x: r.x + 400 / r.zoom, y: r.y + 300 / r.zoom };
    expect(depois).toEqual(antes);
    expect(r.zoom).toBe(2);
  });

  it('converte px de tela em célula', () => {
    expect(telaParaCelula({ x: 0, y: 0 }, 1, 47, 48)).toEqual({ x: 0, y: 1 });
    expect(telaParaCelula({ x: 96, y: 0 }, 2, 100, 0)).toEqual({ x: 3, y: 0 });
  });
});

describe('suavização', () => {
  it('velocidade máxima é max(15, v × 1.5) células/s', () => {
    expect(velocidadeMaximaCamera(2.5)).toBe(15 * CELULA_PX);
    expect(velocidadeMaximaCamera(20)).toBe(30 * CELULA_PX);
  });

  it('aproxima sem passar do alvo', () => {
    expect(aproximar(0, 100, 600, 0.1)).toBe(60);
    expect(aproximar(0, 100, 600, 1)).toBe(100);
    expect(aproximar(100, 0, 600, 0.1)).toBe(40);
  });
});

describe('enquadramento no celular', () => {
  const jogador = { x: 70, y: 70 };
  const vista = { largura: 844, altura: 390 };

  it('mantém o meio do corpo abaixo do centro ao andar, girar e mudar o zoom, com mira na mesma célula', () => {
    const cam = new Camera(criarProjecao('iso', 140, 140, () => 12), 'centralizada', true);
    const p = { x: 70.25, y: 69.75 };
    for (const [largura, altura] of [[844, 390], [390, 844], [568, 320], [1280, 720]] as const) {
      cam.definirVista({ largura, altura });
      cam.centralizar(jogador);
      for (const zoom of [0.375, 1, 1.75, 3]) {
        cam.zoomEm(zoom, 250, 180);
        cam.atualizar(1 / 60, p, 3);
        const pes = cam.paraTela(p.x, p.y);
        expect(pes.x).toBeCloseTo(largura / 2);
        expect(pes.y - CELULA_PX * zoom / 2).toBeCloseTo(altura * 0.55);
        expect(cam.celulaSob(pes.x, pes.y)).toEqual(jogador);
        expect(cam.pontoSob(pes.x, pes.y)).toEqual(p);
      }
    }
  });

  it('usa o centro da área segura independentemente do lado do recorte', () => {
    const cam = new Camera(criarProjecao('iso', 140, 140), 'centralizada', true);
    for (const esq of [0, 40]) {
      cam.definirVista({ largura: 900, altura: 420, seguro: { esq, dir: 40 - esq, topo: 12, base: 28 } });
      cam.centralizar(jogador);
      const pes = cam.paraTela(jogador.x, jogador.y);
      expect(pes.x).toBeCloseTo(esq + 430);
      expect(pes.y).toBeCloseTo(12 + 380 * 0.55 + CELULA_PX / 2);
      expect(cam.celulaSob(pes.x, pes.y)).toEqual(jogador);
    }
  });

  it('o chão da cena 3D coincide com os pés na tela do Pixi, com arredondamento de até meio pixel', () => {
    const proj = criarProjecao('iso', 140, 140);
    const cam = new Camera(proj, 'centralizada', true);
    cam.definirVista(vista);
    cam.centralizar(jogador);
    const mundo = new Container();
    cam.aplicar(mundo);
    const c = centroNoChao(mundo.scale.x, mundo.x, mundo.y, vista.largura, vista.altura, proj.matriz.tx);
    const centro = proj.projetar(c.x * CELULA_PX, c.y * CELULA_PX);
    const pes = proj.projetar((jogador.x + 0.5) * CELULA_PX, (jogador.y + 0.5) * CELULA_PX);
    const tela = cam.paraTela(jogador.x, jogador.y);
    expect(Math.abs(vista.largura / 2 + pes.x - centro.x - tela.x)).toBeLessThanOrEqual(0.50001);
    expect(Math.abs(vista.altura / 2 + pes.y - centro.y - tela.y)).toBeLessThanOrEqual(0.50001);
    mundo.destroy();
  });

  it('o duplo toque recupera o enquadramento de entrada sem prender a câmera ao próximo passo', () => {
    const cam = new Camera(criarProjecao('iso', 140, 140), 'janela', true);
    cam.definirVista(vista);
    cam.centralizar(jogador);
    const inicial = cam.paraTela(jogador.x, jogador.y);
    expect(inicial.y).toBeCloseTo(238.5);
    cam.arrastar(90, 80);
    expect(cam.estaSolta).toBe(true);
    cam.recentralizar();
    cam.atualizar(1, jogador, 3);
    expect(cam.estaSolta).toBe(false);
    expect(cam.paraTela(jogador.x, jogador.y)).toEqual(inicial);
    const proximo = { x: jogador.x + 1, y: jogador.y };
    cam.seguirCelula(proximo);
    cam.atualizar(1, proximo, 3);
    expect(cam.paraTela(jogador.x, jogador.y)).toEqual(inicial);
  });

  it('respeita a margem inferior mesmo no zoom máximo e os limites da fase', () => {
    const proj = criarProjecao('iso', 140, 140);
    const cam = new Camera(proj, 'janela', true);
    cam.definirVista(vista);
    cam.zoom = 3;
    cam.centralizar(jogador);
    expect(cam.paraTela(jogador.x, jogador.y).y).toBeCloseTo(vista.altura * 0.7);
    cam.centralizar({ x: 0, y: 0 });
    expect(cam.y).toBe(0);
    cam.centralizar({ x: 139, y: 139 });
    expect(cam.y).toBeCloseTo(proj.altura - vista.altura / cam.zoom);
  });

  it('mantém o centro geométrico no computador e nos painéis da party', () => {
    for (const toque of [false, true]) {
      const cam = new Camera(criarProjecao('iso', 140, 140), 'centralizada', toque);
      cam.definirVista(vista);
      cam.centralizar(jogador, toque ? 'grupo' : 'jogador');
      expect(cam.paraTela(jogador.x, jogador.y)).toEqual({ x: 422, y: 195 });
    }
  });
});
