import { Container, Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { lancarEntrega } from '../../src/combat/entrega/lancar';
import { criarEstado } from '../../src/core/estado';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { Barramento } from '../../src/core/events';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { EfeitosDeHabilidade } from '../../src/render/efeitos-habilidade';
import { ControladorImpacto } from '../../src/render/impacto';
import type { SistemaParticulas } from '../../src/render/particulas';
import { PRESETS_QUALIDADE } from '../../src/render/qualidade';
import { DiretorVfx } from '../../src/render/vfx/diretor';
import { previaDeVoo } from '../../src/render/vfx/grimorio/previa';
import { ficha, prepararForma } from '../../src/render/vfx/grimorio/cena';
import { COMBOS, RECEITAS } from '../../src/render/vfx/grimorio/receitas';
import type { NomeTextura } from '../../src/render/vfx/pincel';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(x: T | undefined | null): T {
  if (!x) throw new Error('Ficha de teste ausente');
  return x;
}

/** O barramento, efeitos, diretor, animações e sprites reais. Só a fonte de
 * texturas e a projeção são substituídas para rodar sem WebGL no Vitest. */
function montar(limite: number) {
  const estado = criarEstado({ semente: 23, faseId: 'teste' });
  const ator = criarJogador(obter(CONTEUDO.classes.get('mago')), 'm', 2, 4, ctx.balance);
  const alvo = criarInimigo(obter(CONTEUDO.presets.get('goblin')), 'g', 6, 4, ctx.balance);
  estado.entidades.push(ator, alvo);
  const bus = new Barramento<EventosDaSimulacao>();
  const pecas: NomeTextura[] = [];
  const tela = (x: number, y: number) => ({ x: x * 48, y: y * 48 });
  const particulas = {
    limite, iso: true, naTela: tela, noChao: tela, emitir: vi.fn(),
    texturaDoPincel(nome: NomeTextura) { pecas.push(nome); return Texture.WHITE; },
  } as unknown as SistemaParticulas;
  const impacto = new ControladorImpacto(() => false);
  const diretor = new DiretorVfx({ particulas, impacto, efeitos: new Container(), chao: new Container(), reduzido: () => false });
  const habilidades = (id: string) => CONTEUDO.habilidades.get(id) ?? resolverHabilidade(ctx, id);
  const efeitos = new EfeitosDeHabilidade({
    diretor, particulas, impacto, habilidades, fase: ctx.fase, idLocal: ator.id,
    visivel: () => true, qualidade: () => PRESETS_QUALIDADE.minimo,
  });
  efeitos.ligar(bus, () => estado, () => 0);
  const desenhar = (ms = 50) => {
    pecas.length = 0;
    efeitos.quadro(estado, ms, e => ({ x: e.x, y: e.y }));
    return [...pecas];
  };
  const reiniciar = () => {
    diretor.limpar();
    diretor.relogio(0);
  };
  const iniciar = (id: string, acaoId: number, lancamentoTick = 30) => {
    bus.emitir('acaoIniciada', {
      t: 'acaoIniciada', tick: 0, inicioTick: 0, acaoId, atorId: ator.id, alvoId: alvo.id, alvoX: alvo.x,
      alvoY: alvo.y, chave: id, habilidadeId: id, lancamentoTick, impactoPrevistoTick: 35,
    });
  };
  return { estado, ator, alvo, diretor, bus, desenhar, iniciar, reiniciar };
}

describe('Grimório no caminho da partida', () => {
  it.each([0, 300])('a conjuração da ficha e a do barramento pedem as mesmas texturas com limite %i', limite => {
    const { desenhar, reiniciar, iniciar, ator, alvo, diretor, bus } = montar(limite);
    let id = 0;
    for (const h of CONTEUDO.habilidades.values()) {
      reiniciar();
      iniciar(h.id, ++id);
      const emJogo = desenhar();
      bus.emitir('acaoCancelada', { t: 'acaoCancelada', tick: 3, atorId: ator.id, acaoId: id, motivo: 'interrompido' });
      if (h.passiva) {
        expect(emJogo, h.id).toEqual([]);
        continue;
      }
      expect(emJogo.length, h.id).toBeGreaterThan(0);
      reiniciar();
      prepararForma(diretor.cena(), h, 500, () => ator, () => alvo);
      expect(desenhar(), h.id).toEqual(emJogo);
    }
    for (const combo of Object.keys(COMBOS)) {
      reiniciar();
      bus.emitir('comboFeito', { t: 'comboFeito', tick: 0, id: ator.id, alvoId: alvo.id, combo });
      expect(desenhar().length, combo).toBeGreaterThan(0);
    }
    for (const mov of Object.keys(RECEITAS).filter(k => !CONTEUDO.habilidades.has(k))) {
      reiniciar();
      bus.emitir('movimentoClasse', { t: 'movimentoClasse', tick: 0, id: ator.id, mov, fase: 'inicio' });
      expect(desenhar().length, mov).toBeGreaterThan(0);
    }
  });

  it('mantém o leque dos frascos e os contornos da arma e do animal', () => {
    const { diretor, ator, alvo, desenhar, reiniciar } = montar(300);
    const voo = (id: string) => {
      reiniciar();
      const h = obter(CONTEUDO.habilidades.get(id));
      previaDeVoo(diretor.cena(), h, ator, alvo, 0);
      return desenhar(220);
    };
    expect(voo('frasco_cobre').filter(n => n === 'frasco')).toHaveLength(2);
    expect(voo('frasco_bandoleira').filter(n => n === 'frasco')).toHaveLength(3);
    expect(voo('basico_chakram')).toContain('disco');
    expect(voo('basico_shuriken')).toContain('shuriken');
    expect(ficha(obter(CONTEUDO.habilidades.get('fera_cervo_2'))).identidade?.animal).toBe('cervo_lunar');
  });

  it('desenha o gesto instantâneo e troca a matéria e a paleta quando recebe uma runa', () => {
    const { iniciar, desenhar } = montar(0);
    iniciar('projetil_gelo', 1, 0);
    expect(desenhar().filter(n => n === 'glifo')).toHaveLength(3);
    const h = obter(CONTEUDO.habilidades.get('orbe_instavel'));
    expect(ficha({ ...h, runa: 'fogo' })).toMatchObject({ textura: 'brasa', visual: { tinta: 'fogo' } });
    expect(ficha(h).visual?.tinta).toBe('lua');
  });

  it.each([0, 300])('a Lança de gelo em voo nasce em três pontos e respeita a espera e a invisibilidade, limite %i', limite => {
    const { estado, ator, alvo, desenhar } = montar(limite);
    const hab = obter(resolverHabilidade(ctx, 'projetil_gelo'));
    const fonte = fonteDaHabilidade(ator, ctx, 0, hab);
    expect(lancarEntrega(estado, ctx, ator, hab, { acaoId: 1, fonte, hab, mira: alvo }, ator, alvo, alvo, [])).toBe(true);
    expect(estado.projeteis).toHaveLength(3);
    for (const p of estado.projeteis) p.saiEm = 2;
    expect(desenhar()).toEqual([]);
    estado.tick = 2;
    expect(desenhar().filter(n => n === 'faceta')).toHaveLength(limite ? 6 : 3);
    for (const p of estado.projeteis) p.invisivel = true;
    expect(desenhar()).toEqual([]);
  });
});
