import { Container, Particle, ParticleContainer, RenderTexture, Texture, type IParticle, type Renderer } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { ControladorImpacto } from '../../src/render/impacto';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { RastrosDeMovimento } from '../../src/render/movimento/rastros-movimento';
import { SistemaParticulas } from '../../src/render/particulas';
import { PRESETS_PARTICULA, type Emissao } from '../../src/render/presets-particula';
import { criarProjecao } from '../../src/render/projecao';
import { DiretorVfx } from '../../src/render/vfx/diretor';
import { prepararEfeitos } from '../../src/render/vfx/preparar';

function ehCamada(c: Container | undefined): c is ParticleContainer {
  return c instanceof ParticleContainer;
}

const ponto: Emissao = {
  textura: 'ponto', quantidade: 1, vidaMs: [100, 100], velocidade: [0, 0], direcao: 'livre',
  gravidade: 0, escala: [1, 1], alpha: [1, 1], aditivo: false, raio: 0, cor: null,
};

function montar(limite = 600) {
  const stage = new Container();
  const efeitos = stage.addChild(new Container());
  const chao = stage.addChild(new Container());
  const render = vi.fn();
  const renderer = { render, generateTexture: () => RenderTexture.create({ width: 544, height: 32 }) } as unknown as Renderer;
  const proj = criarProjecao('cima', 10, 10);
  const particulas = new SistemaParticulas(efeitos, renderer, () => proj);
  particulas.limite = limite;
  const impacto = new ControladorImpacto(() => true);
  const diretor = new DiretorVfx({ efeitos, chao, particulas, impacto, reduzido: () => false });
  return { stage, renderer, render, particulas, diretor, impacto, efeitos };
}

describe('Aquecimento e ritmo dos efeitos', () => {
  it.each([[60, 75], [120, 150], [300, 375], [600, 750]])('prepara uma reserva acima do teto de %i sem aumentar o número visível', (limite, esperado) => {
    const app = montar(limite);
    const { particulas, diretor, impacto, render } = app;
    const reserva = new Set<IParticle>();
    render.mockImplementation(({ container, target }: { container: Container; target: RenderTexture }) => {
      expect(target).toBeInstanceOf(RenderTexture);
      if (container === app.stage) expect(diretor.animacoes).toBeGreaterThan(0);
      else for (const camada of container.children.filter(ehCamada)) {
        if (camada.blendMode === 'add') expect(camada.particleChildren).toHaveLength(limite);
        for (const p of camada.particleChildren) reserva.add(p);
      }
    });
    prepararEfeitos(app, particulas, diretor);
    expect(reserva.size).toBe(esperado);
    expect(render).toHaveBeenCalledTimes(2);
    expect(impacto.ativosAgora).toBe(0);
    expect(diretor.animacoes).toBe(0);
    expect(diretor.cena().agora).toBe(0);
    for (let i = 0; i < 4; i++) particulas.atualizar(16);
    expect(particulas.quantidade).toBe(0);
    const aditiva = app.efeitos.getChildByLabel('particulas')?.children.filter(ehCamada).find(c => c.blendMode === 'add');
    if (!aditiva) throw new Error('Camada aditiva ausente');
    for (let i = 0; i < 2; i++) {
      particulas.emitirNaTela([{ ...ponto, quantidade: 2 * limite, aditivo: true }], 0, 0, 0);
      expect(particulas.quantidade).toBe(limite);
      expect(new Set(aditiva.particleChildren).size).toBe(limite);
      expect(aditiva.particleChildren.every(p => reserva.has(p))).toBe(true);
      particulas.atualizar(100);
      expect(aditiva.particleChildren).toHaveLength(0);
    }
    diretor.destruir();
    particulas.destruir();
  });

  it('preserva a ordem ao reciclar e emite as filhas uma só vez a partir da posição e cor da mãe', () => {
    const { particulas: p, efeitos } = montar(4);
    const camada = efeitos.getChildByLabel('particulas')?.children[0];
    if (!ehCamada(camada)) throw new Error('Camada de partículas ausente');
    const filha = { ...ponto, quantidade: 2, aoMorrer: [ponto] };
    const mae: Emissao = { ...ponto, vidaMs: [10, 10], aoMorrer: [filha] };
    p.emitirNaTela([ponto, mae], 1, 2, 0xab3210);
    p.emitirNaTela([ponto, mae], 3, 4, 0x123456);
    const [a, , b] = camada.particleChildren;
    p.atualizar(10);
    expect(p.quantidade).toBe(4);
    expect(camada.particleChildren[0]).toBe(a);
    expect(camada.particleChildren[1]).toBe(b);
    expect(camada.particleChildren[2]).toMatchObject({ x: 3, y: 4, color: 0xff563412 | 0 });
    expect(camada.particleChildren[3]).toMatchObject({ x: 1, y: 2, color: 0xff1032ab | 0 });
    p.atualizar(90);
    expect(p.quantidade).toBe(2);
    p.atualizar(10);
    expect(camada.particleChildren).toHaveLength(0);
    expect(p.quantidade).toBe(0);
  });

  it('entrega a mesma cor do Pixi com paradas, alpha e reutilização da partícula', () => {
    const { particulas: p, efeitos } = montar(1);
    const camada = efeitos.getChildByLabel('particulas')?.children[0];
    if (!ehCamada(camada)) throw new Error('Camada de partículas ausente');
    const pixi = new Particle(Texture.WHITE);
    p.emitirNaTela([{ ...ponto, cores: [null, 0x8899aa], cor: 0xff0000, alpha: [1, 0] }], 0, 0, 0x224466);
    const [usada] = camada.particleChildren;
    pixi.tint = 0x224466;
    expect(usada?.color).toBe(pixi.color);
    p.atualizar(50);
    pixi.alpha = 0.5;
    pixi.tint = 0x556f88;
    expect(usada?.color).toBe(pixi.color);
    p.limpar();
    p.emitirNaTela([ponto], 1, 3, 0x010203);
    p.atualizar(50);
    expect(camada.particleChildren[0]).toBe(usada);
    expect(usada).toMatchObject({ x: 1, y: 3, color: 0xff030201 | 0 });
  });

  it('completa a reserva uma vez ao subir a qualidade e preserva os efeitos em andamento', () => {
    const { particulas: p, renderer, render, efeitos } = montar(120);
    const camada = efeitos.getChildByLabel('particulas')?.children[0];
    if (!ehCamada(camada)) throw new Error('Camada de partículas ausente');
    p.preparar(renderer);
    p.emitirNaTela([ponto], 12, 24, 0x123456);
    const antes = camada.particleChildren[0];
    p.limite = 600;
    p.preparar(renderer);
    p.preparar(renderer);
    expect(render).toHaveBeenCalledTimes(2);
    expect(camada.particleChildren).toHaveLength(1);
    expect(camada.particleChildren[0]).toBe(antes);
    p.atualizar(100);
    expect(p.quantidade).toBe(0);
    p.destruir();
  });

  it('limpa os traços dos movimentos mesmo se a renderização falhar', () => {
    const app = montar();
    const posicao = () => ({ x: 0, y: 0 });
    const corpo = new CorpoEmMovimento({ tipoDe: () => null, posicao });
    const rastros = new RastrosDeMovimento(new Container(), app.efeitos, corpo, {
      posicao, projecao: () => criarProjecao('iso', 10, 10), reduzido: () => false,
      corDaPonta: () => 0, aliadoDoLocal: () => true, formarAcelerarMs: 300, limitePosto: 5,
    });
    const limpar = vi.spyOn(rastros, 'limpar');
    app.render.mockImplementationOnce(() => undefined).mockImplementationOnce(() => { throw new Error('falha'); });
    expect(() => { prepararEfeitos(app, app.particulas, app.diretor, rastros); }).toThrow('falha');
    expect(limpar).toHaveBeenCalledOnce();
    expect(app.particulas.quantidade).toBe(0);
    expect(app.diretor.animacoes).toBe(0);
    rastros.destruir();
  });

  it('dispensa o aquecimento no mínimo', () => {
    const app = montar(0);
    prepararEfeitos(app, app.particulas, app.diretor);
    expect(app.render).not.toHaveBeenCalled();
  });

  it('espalha a explosão em três quadros e mantém a quantidade original', () => {
    const { particulas: p } = montar();
    p.emitir('explosao', 1, 1, 0);
    const total = PRESETS_PARTICULA.explosao.reduce((n, e) => n + e.quantidade, 0);
    const contagens = [1, 2, 3].map(() => { p.atualizar(16); return p.quantidade; });
    expect(contagens).toEqual([22, 43, total]);
    p.limpar();
    p.reduzido = true;
    p.emitir('explosao', 1, 1, 0);
    p.atualizar(16);
    expect(p.quantidade).toBeLessThan(total / 2);
    p.atualizar(16);
    expect(p.quantidade).toBe(total / 2);
  });

  it('mantém os rastros imediatos, respeita o teto e cancela a fila ao limpar', () => {
    const { particulas: p } = montar(70);
    p.emitir('explosao', 0, 0, 0, { x: 2, y: 0 });
    expect(p.quantidade).toBe(62);
    p.emitir('explosao', 1, 1, 0);
    for (let i = 0; i < 3; i++) p.atualizar(16);
    expect(p.quantidade).toBe(70);
    p.limpar();
    p.emitir('explosao', 0, 0, 0);
    p.limpar();
    for (let i = 0; i < 3; i++) p.atualizar(16);
    expect(p.quantidade).toBe(0);
  });

  it('sob carga, conserva o tempo das partículas e só pula o movimento dos detalhes', () => {
    const { particulas: p, efeitos } = montar(2);
    const base: Emissao = { textura: 'fumaca', quantidade: 1, vidaMs: [250, 250], velocidade: [60, 60],
      direcao: 'cima', abertura: 0, gravidade: 0, escala: [1, 1], alpha: [1, 1], aditivo: false, raio: 0, cor: null };
    p.emitirNaTela([base, { ...base, textura: 'flecha' }], 0, 0, 0);
    const camada = efeitos.getChildByLabel('particulas')?.children[0];
    if (!ehCamada(camada)) throw new Error('Camada de partículas ausente');
    const [fumaca, flecha] = camada.particleChildren;
    expect(p.atualizar(1000 / 60)).toBe(false);
    expect(fumaca?.y).toBe(0);
    expect(flecha?.y).toBeCloseTo(-1);
    expect(p.atualizar(1000 / 60)).toBe(true);
    expect(fumaca?.y).toBeCloseTo(-2);
    expect(flecha?.y).toBeCloseTo(-2);
    for (let i = 0; i < 7; i++) expect(p.atualizar(1000 / 30)).toBe(true);
    expect(p.quantidade).toBe(0);
  });
});
