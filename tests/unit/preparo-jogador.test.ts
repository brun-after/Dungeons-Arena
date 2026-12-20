import { Container, RenderTexture, Texture, type Renderer } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { idDaFusao } from '../../src/combat/fusao/receita';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { criarJogador } from '../../src/entities/fabrica';
import type { SistemaParticulas } from '../../src/render/particulas';
import { Pincel } from '../../src/render/vfx/pincel';
import { PreparoJogador, repertorio } from '../../src/render/vfx/preparo-jogador';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function jogador(classe: string) {
  const dados = ctx.conteudo.classes.get(classe);
  if (!dados) throw Error(classe);
  return criarJogador(dados, 'j', 2, 4, ctx.balance);
}

function montar() {
  const render = vi.fn<(o: { container: Container; target: RenderTexture }) => void>();
  const tela = (x: number, y: number) => ({ x: x * 48, y: y * 48 });
  const particulas = {
    limite: 300, iso: true, reduzido: false, naTela: tela, noChao: tela,
    emitir: vi.fn(), limpar: vi.fn(), texturaDoPincel: () => Texture.WHITE,
  };
  const preparo = new PreparoJogador({ render } as unknown as Renderer, particulas as unknown as SistemaParticulas, ctx);
  return { render, particulas, preparo };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('preparação visual do jogador', () => {
  it('desenha a barra real, fusão, básico, ultimate e etapa sem interagir com a partida', async () => {
    const fusao = idDaFusao({ partes: ['explosao_sagrado', 'investida_fisico'], runas: [], material: null });
    const j = comKit(jogador('mago'), ['forja_de_auras', 'olho_do_ciclone', fusao]);
    const antes = JSON.stringify(j);
    const barra = j.habilidades.map(id => habilidadeDoAtor(ctx, j, id) ?? null);
    const r = repertorio(ctx, j, [...barra, null, ...barra], 0);
    const ids = r.habilidades.map(h => h.id);
    expect(ids).toEqual(expect.arrayContaining([...j.habilidades, j.ataqueBasico, 'ult_sentenca_runica', 'ult_sentenca_runica_1']));
    expect(ids.length).toBe(new Set(ids).size);
    expect(r.movimentos.map(m => m.id)).toEqual(['voo_arcano', 'acelerar', 'ancora_runica']);
    const { preparo, particulas, render } = montar();
    preparo.sincronizar(j, barra, 'inicial', 0);
    await preparo.carregar();
    expect(render).toHaveBeenCalledTimes(ids.length + r.movimentos.length);
    for (const [{ target, container }] of render.mock.calls) {
      expect(target).toBeInstanceOf(RenderTexture);
      expect(container.parent).toBeNull();
    }
    expect(particulas.emitir).not.toHaveBeenCalled();
    expect(particulas.limpar).not.toHaveBeenCalled();
    expect(JSON.stringify(j)).toBe(antes);
    preparo.destruir();
    expect(render.mock.calls[0]?.[0].target.destroyed).toBe(true);
  });

  it('prepara os movimentos das seis classes e só agenda a novidade entre quadros', async () => {
    vi.useFakeTimers();
    const { preparo, render } = montar();
    const movimentos = ['guerreiro', 'mago', 'arqueiro', 'necromante', 'aventureiro', 'alquimista']
      .flatMap(classe => repertorio(ctx, jogador(classe), [], 0).movimentos);
    expect(movimentos).toHaveLength(18);
    const r = { habilidades: [], movimentos, tier: 0, estilo: undefined };
    preparo.atualizar(r);
    const carga = preparo.carregar();
    await vi.runAllTimersAsync();
    await carga;
    expect(render).toHaveBeenCalledTimes(18);
    const j = jogador('mago');
    const h = habilidadeDoAtor(ctx, j, 'lanca_de_gelo');
    if (!h) throw Error('lança ausente');
    preparo.atualizar({ ...r, habilidades: [h] });
    expect(render).toHaveBeenCalledTimes(18);
    await vi.runAllTimersAsync();
    expect(render).toHaveBeenCalledTimes(19);
    preparo.atualizar({ ...r, habilidades: [h] });
    expect(vi.getTimerCount()).toBe(0);
    preparo.atualizar({ ...r, habilidades: [{ ...h, chave: h.chave + '-outra' }] });
    preparo.destruir();
    await vi.runAllTimersAsync();
    expect(render).toHaveBeenCalledTimes(19);
  });

  it('reaproveita o mesmo sprite em cada camada quando a ordem dos efeitos se inverte', () => {
    const palco = new Container();
    const p = new Pincel(palco, () => Texture.WHITE);
    p.reservar(2);
    const desenhar = (...lista: boolean[]) => {
      p.comecar();
      for (const aditivo of lista) p.desenhar('ponto', 0, 0, { aditivo });
      p.terminar();
    };
    desenhar(true, false);
    const [normal, luz] = palco.children.map(c => c.children[0]);
    desenhar(false, true);
    expect(palco.children[0]?.children[0]).toBe(normal);
    expect(palco.children[1]?.children[0]).toBe(luz);
    desenhar(true);
    expect(normal?.visible).toBe(false);
    expect(luz?.visible).toBe(true);
    expect(p.emUso).toBe(1);
    p.destruir();
    palco.destroy();
  });
});
