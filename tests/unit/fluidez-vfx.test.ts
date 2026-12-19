import { Container, ParticleContainer, RenderTexture, type Renderer } from 'pixi.js';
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
  it('prepara o teto da qualidade fora da tela e não deixa resíduos de combate', () => {
    const app = montar();
    const { particulas, diretor, impacto, render } = app;
    let reserva = 0;
    render.mockImplementation(({ container, target }: { container: Container; target: RenderTexture }) => {
      expect(target).toBeInstanceOf(RenderTexture);
      if (container === app.stage) expect(diretor.animacoes).toBeGreaterThan(0);
      else for (const filho of container.children) if (filho instanceof ParticleContainer) reserva += filho.particleChildren.length;
    });
    prepararEfeitos(app, particulas, diretor);
    expect(reserva).toBe(600);
    expect(render).toHaveBeenCalledTimes(2);
    expect(impacto.ativosAgora).toBe(0);
    expect(diretor.animacoes).toBe(0);
    expect(diretor.cena().agora).toBe(0);
    for (let i = 0; i < 4; i++) particulas.atualizar(16);
    expect(particulas.quantidade).toBe(0);
    diretor.destruir();
    particulas.destruir();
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
