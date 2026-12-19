// Marco 18 (17/10/2026, D-068): aprender uma habilidade é um estudo. O tempo vem do grau (B 15 min, A 30 min, S 1 h),
// a Inteligência encurta, só anda com o jogo rodando (tick de simulação, nos modos em que vale), um por vez, e cada
// D-075: a aceleração por ponto foi retirada; os consumíveis aumentam a velocidade.

import { describe, expect, it } from 'vitest';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import type { Comando, ComandoDoTick } from '../../src/core/comandos';
import { ticksDe } from '../../src/core/tempo';
import { criarJogador } from '../../src/entities/fabrica';
import { acordar } from '../../src/progression/descanso';
import { ticksDeEstudo } from '../../src/progression/habilidades-personagem';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined, nome: string): T {
  if (v === undefined) throw new Error(`${nome} ausente`);
  return v;
}

function cena(modoId = 'campanha') {
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, modoId);
  const estado = criarEstado({ semente: 2, faseId: 'teste' });
  estado.entidades.push(criarJogador(obter(CONTEUDO.classes.get('mago'), 'mago'), 'j', 3, 3, ctx.balance));
  const eventos: EventoSimulacao[] = [];
  const j = obter(buscarEntidade(estado, 'j'), 'j');
  const bolsa = obter(j.bolsa ?? undefined, 'bolsa');
  const tick = (cmd?: Comando) => {
    const pendentes: ComandoDoTick[] = cmd ? [{ tick: estado.tick, entidadeId: 'j', cmd }] : [];
    simular(estado, ctx, pendentes, eventos, DT_MS);
  };
  return { ctx, estado, eventos, j, bolsa, tick };
}

describe('estudo de habilidades', () => {
  it('o estudo realmente avança com as fases do sono, e mana e estudo voltam ao normal depois do bônus', () => {
    const c = cena();
    c.bolsa.pontosHabilidade = 1;
    c.bolsa.liberadas = ['pedregulho'];
    c.tick({ t: 'subirRank', id: 'pedregulho' });
    const estudo = obter(c.bolsa.estudo ?? undefined, 'estudo');
    const medir = (segundos: number) => {
      const antes = estudo.restanteTicks;
      c.j.mana = 0;
      c.j.manaMax = 10000;
      for (let n = 0; n < ticksDe(1000 * segundos); n++) c.tick();
      return { progresso: antes - estudo.restanteTicks, mana: c.j.mana };
    };
    const normal = medir(10);
    for (const [segundos, pct] of [[0, 10], [120, 20], [300, 30]] as const) {
      c.estado.tick = ticksDe(1000 * segundos);
      c.j.sono = { inicio: 0, objetoId: 'tenda' };
      expect(medir(10).progresso).toBe(normal.progresso * (100 + pct) / 100);
    }
    c.estado.tick = ticksDe(480000);
    acordar(c.j, c.estado.tick);
    const depois = medir(10);
    expect(depois.progresso).toBe(normal.progresso * 110 / 100);
    expect(depois.mana).toBeGreaterThan(normal.mana);
    c.estado.tick = ticksDe(1080000);
    expect(medir(10)).toEqual(normal);
  });

  it('o grau decide o tempo, e a Inteligência encurta', () => {
    const c = cena();
    const b = c.ctx.balance.habilidades.estudo;
    c.j.atributos = { ...c.j.atributos, inteligencia: 10 };
    expect(ticksDeEstudo(c.ctx, c.j, 'barreira')).toBe(ticksDe(b.B));
    expect(ticksDeEstudo(c.ctx, c.j, 'bola_de_fogo')).toBe(ticksDe(b.A));
    expect(ticksDeEstudo(c.ctx, c.j, 'nova_glacial')).toBe(ticksDe(b.S));
    c.j.atributos = { ...c.j.atributos, inteligencia: 20 };
    expect(ticksDeEstudo(c.ctx, c.j, 'nova_glacial')).toBe(ticksDe(b.S * (1 - Math.min(b.reducaoMaxPct, 10 * b.reducaoPorIntPct) / 100)));
  });

  it('aprender gasta o ponto e estuda; um por vez; termina sozinho com o jogo rodando', () => {
    const c = cena();
    c.bolsa.pontosHabilidade = 2;
    // Marco 24 (D-094): só as gerais liberadas por livro se aprendem com ponto.
    c.tick({ t: 'subirRank', id: 'pedregulho' });
    expect(c.eventos.at(-1)).toMatchObject({ t: 'habilidadeRecusada', motivo: 'nao_liberada' });
    c.bolsa.liberadas = ['pedregulho', 'seta_arcana'];
    c.tick({ t: 'subirRank', id: 'pedregulho' });
    expect(c.bolsa.pontosHabilidade).toBe(1);
    expect(c.bolsa.estudo?.id).toBe('pedregulho');
    expect(c.bolsa.conhecidas.some((x) => x.id === 'pedregulho')).toBe(false);
    c.tick({ t: 'subirRank', id: 'seta_arcana' });
    expect(c.eventos.at(-1)).toMatchObject({ t: 'habilidadeRecusada', motivo: 'estudando' });
    // Encurta o estudo para o teste: o que importa é a contagem por tick.
    const estudo = obter(c.bolsa.estudo ?? undefined, 'estudo');
    estudo.restanteTicks = 5;
    for (let i = 0; i < 5; i++) c.tick();
    expect(c.bolsa.estudo).toBeNull();
    expect(c.bolsa.conhecidas.some((x) => x.id === 'pedregulho')).toBe(true);
    expect(c.eventos.some((e) => e.t === 'estudoConcluido')).toBe(true);
  });

  it('comando legado não acelera nem gasta pontos', () => {
    const c = cena();
    c.bolsa.pontosHabilidade = 5;
    c.bolsa.liberadas = ['seta_arcana'];
    c.tick({ t: 'subirRank', id: 'seta_arcana' });
    const estudo = obter(c.bolsa.estudo ?? undefined, 'estudo');
    const antes = estudo.restanteTicks;
    c.tick({ t: 'acelerarEstudo' });
    expect(estudo.restanteTicks).toBe(antes - 1);
    expect(c.bolsa.pontosHabilidade).toBe(4);
    expect(c.eventos.at(-1)).toMatchObject({ t: 'habilidadeRecusada', motivo: 'usar_acelerador' });
  });

  it('na arena (modo sem estudo) a contagem não anda', () => {
    const c = cena('livre');
    c.bolsa.estudo = { id: 'nova_glacial', totalTicks: 100, restanteTicks: 100, aceleracoes: 0 };
    for (let i = 0; i < 20; i++) c.tick();
    expect(c.bolsa.estudo.restanteTicks).toBe(100);
  });
});
