import { describe, expect, it } from 'vitest';
import { usarConstruto } from '../../src/combat/artifice/construtos';
import { usarMovimento } from '../../src/combat/movimento-classe';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { beber } from '../../src/combat/alquimista/corpo';
import { ferir } from '../../src/combat/alquimista/impactos';
import type { Bomba } from '../../src/combat/alquimista/tipos';
import { aplicarForma } from '../../src/combat/druida/formas';
import { marcarApoio } from '../../src/combat/druida/travessia';
import { aplicarEfeito, processarEfeitos } from '../../src/combat/efeitos';
import { aplicarImpacto, type Impacto } from '../../src/combat/golpe';
import { trocarPostura } from '../../src/combat/guerreiro/estado';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { confirmarEsquiva, perfuraNoGolpe, perfuraPorEstado, reservarPerfuracao } from '../../src/combat/perfuracao-placas';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { ticksDe } from '../../src/core/tempo';
import { vidaDaPlaca } from '../../src/entities/criaturas/placas-vida';
import { criarEstadoIa } from '../../src/entities/ia';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

function cena(classe: string) {
  const ctx = contextoDoCenario('mundo');
  const j = jogadorTipico(ctx, classe, 60);
  const e = inimigo(ctx, 'orc', 100);
  e.hp = e.hpMax = 100000;
  const { estado: s, eventos } = mundo(ctx, 7, [j, e]);
  j.movimentoClasse = { ativo: '', cargas: {} };
  const h = habilidadeDoAtor(ctx, j, j.ataqueBasico);
  if (!h) throw Error('Sem básico');
  const ataque = (acaoId: number): Impacto => ({
    acaoId, hab: h, indice: 0, fonte: { ...fonteDaHabilidade(j, ctx, s.tick, h), d20Minimo: 20, bonusAtributo: 100 },
  });
  const golpear = (i: Impacto) => {
    const antes = e.hp, placa = vidaDaPlaca(e);
    aplicarImpacto(s, ctx, e, i, eventos);
    return { corpo: antes - e.hp, placa: placa - vidaDaPlaca(e) };
  };
  const servo = (id: string) => {
    const o = inimigo(ctx, 'servo_ossuario', 60, id);
    o.equipe = j.equipe;
    o.invocacao = { donoId: j.id, expiraTick: 9999, dominado: false, comportamento: 'agressivo', avatar: false,
      golpesRestantes: 1, abates: 0, criadoTick: 0, nivelDominacao: 0 };
    s.entidades.push(o);
    return o;
  };
  return { ctx, j, e, s, eventos, ataque, golpear, servo };
}

describe('Perfuração das placas por ação de classe', () => {
  it('Guerreiro desgasta só a placa no básico e acerta as duas reservas no primeiro golpe de cada postura', () => {
    const { ctx, j, s, ataque, golpear } = cena('guerreiro');
    const comum = golpear(ataque(1));
    expect(comum.corpo).toBe(0);
    expect(comum.placa).toBeGreaterThan(0);
    expect(trocarPostura(ctx, j, 1, s.tick)).toBe(true);
    const golpe = golpear(ataque(2));
    expect(golpe.corpo).toBeGreaterThan(0);
    expect(golpe.corpo).toBe(golpe.placa);
    expect(golpear(ataque(3)).corpo).toBe(0);
    expect(trocarPostura(ctx, j, 2, s.tick)).toBe(true);
    expect(golpear(ataque(4)).corpo).toBeGreaterThan(0);
  });

  it('Guerreiro tem três segundos de corrida, calculados pelo tick do dano', () => {
    const { j, s, e, ctx, eventos } = cena('guerreiro');
    j.movimentoClasse = { ativo: 'marcha_de_guerra', cargas: {} };
    usarMovimento(s, ctx, j, eventos, 1, 0);
    expect(j.perfuracao?.janelaAte).toBe(ticksDe(3000));
    s.tick = 179;
    expect(perfuraPorEstado(s, j, e)).toBe(true);
    s.tick++;
    expect(perfuraPorEstado(s, j, e)).toBe(false);
  });

  it('Necromante exige mais de 95, respeita o dono do isco e gasta um ataque por servo possuído', () => {
    const { ctx, s, j, e, servo } = cena('necromante');
    const a = servo('a'), b = servo('b'), isca = servo('c');
    j.dominioMortos = { pontos: 95, ativoAte: 0, participou: 0, revisao: 0, limites: {} };
    expect(perfuraPorEstado(s, a, e)).toBe(false);
    j.dominioMortos.pontos++;
    expect(perfuraPorEstado(s, a, e)).toBe(true);
    expect(perfuraPorEstado(s, j, e)).toBe(true);
    j.dominioMortos.pontos = 40;
    e.ia = criarEstadoIa(s, e, ctx.balance.ia);
    e.ia.enganoAte = 10;
    e.ia.alvoId = isca.id;
    if (!isca.invocacao) throw Error('Sem cópia');
    isca.invocacao.copiaPostoDe = a.id;
    expect(perfuraPorEstado(s, j, e)).toBe(true);
    isca.invocacao.donoId = 'outro';
    expect(perfuraPorEstado(s, a, e)).toBe(false);
    isca.invocacao.donoId = j.id;
    s.tick = 10;
    expect(perfuraPorEstado(s, j, e)).toBe(false);
    j.posseId = a.id;
    expect([1,1,2].map(i => reservarPerfuracao(s, a, i))).toEqual([true,true,false]);
    j.posseId = b.id;
    expect(reservarPerfuracao(s, b, 3)).toBe(true);
    j.posseId = a.id;
    expect(reservarPerfuracao(s, a, 4)).toBe(false);
  });

  it.each(['mago','arqueiro'])('%s reserva o primeiro disparo no ar mesmo se o projétil chegar após pousar', classe => {
    const { j, s, ataque, e } = cena(classe);
    const m = j.movimentoClasse;
    if (!m) throw Error('Sem movimento');
    m.modo = classe === 'mago' ? { tipo: 'voo', id: 'voo_arcano', desdeTick: 0 }
      : { tipo: 'tirolesa', id: 'chegada', desdeTick: 0 };
    const i = ataque(1);
    i.fonte.perfuraPlaca = reservarPerfuracao(s, j, 1);
    expect(reservarPerfuracao(s, j, 1)).toBe(true);
    expect(reservarPerfuracao(s, j, 2)).toBe(false);
    delete m.modo;
    expect(perfuraNoGolpe(s, j, e, i)).toBe(true);
  });

  it('Mago perfura em toda descarga e mantém a origem do dano periódico, inclusive após a troca de skill', () => {
    const { j, e, s, ataque, ctx, eventos } = cena('mago');
    const i = ataque(1);
    i.hab = { ...i.hab, id: 'descarga_fogo' };
    expect(perfuraNoGolpe(s, j, e, i)).toBe(true);
    expect(perfuraNoGolpe(s, j, e, { ...i, acaoId: 2 })).toBe(true);
    for (const habilidadeId of ['moncao_arcana', 'projetil_fogo']) {
      e.efeitos = [];
      const antes = e.hp, placa = vidaDaPlaca(e);
      aplicarEfeito(s, ctx, e, construirEfeito('queimando', { valor: 80, duracaoMs: 4000 }),
        { id: j.id, x: j.x, y: j.y, habilidadeId }, null, eventos);
      const f = e.efeitos.find(a => a.tipo === 'queimando');
      if (!f) throw Error('Sem queimadura');
      s.tick = f.proximoTick;
      processarEfeitos(s, ctx, eventos);
      expect(vidaDaPlaca(e)).toBeLessThan(placa);
      expect(e.hp < antes).toBe(habilidadeId === 'moncao_arcana');
    }
  });

  it('Arqueiro não recebe a vantagem por recuar no vazio e consome uma única ação após a esquiva', () => {
    const { j, s, e, ataque, ctx, eventos } = cena('arqueiro');
    const x = j.x;
    j.movimentoClasse = { ativo: 'salto_atras', cargas: {} };
    usarMovimento(s, ctx, j, eventos, -1, 0);
    expect(j.x).not.toBe(x);
    expect(reservarPerfuracao(s, j, 1)).toBe(false);
    confirmarEsquiva(s, ctx, e, j, ponto => ponto.x === x);
    expect([2,2,3].map(i => reservarPerfuracao(s, j, i))).toEqual([true,true,false]);
    const i = ataque(4);
    i.projetil = { espelhado: 0 } as NonNullable<Impacto['projetil']>;
    expect(perfuraNoGolpe(s, j, e, i)).toBe(true);
  });

  it('Alquimista perfura com mistura ou instabilidade, bebida ativa e por dois segundos de movimento', () => {
    const { j, s, e, ataque, ctx, eventos } = cena('alquimista');
    const i = ataque(1);
    expect(perfuraNoGolpe(s, j, e, i)).toBe(false);
    for (const formula of [{ b: 'oleo' }, { instabilidade: 1 }, { b: 'oleo', instabilidade: 2 }] as const) {
      const frasco = { id: 50, a: 'resina', x: e.x, y: e.y, ...formula,
        fonte: { ...i.fonte, d20Minimo: 20 } } as Bomba;
      const vida = e.hp, placa = vidaDaPlaca(e);
      ferir(s, ctx, j, e, 'resina', 1, eventos, frasco);
      expect(e.hp).toBeLessThan(vida);
      expect(vidaDaPlaca(e)).toBeLessThan(placa);
    }
    usarMovimento(s, ctx, j, eventos, 1, 0, undefined, 0);
    s.tick = 119;
    expect(perfuraPorEstado(s, j, e)).toBe(true);
    s.tick++;
    expect(perfuraPorEstado(s, j, e)).toBe(false);
    beber(s, ctx, j, 'resina', undefined, eventos);
    expect(perfuraPorEstado(s, j, e)).toBe(true);
    s.tick = j.retorta?.curas?.[0]?.ateTick ?? 0;
    expect(perfuraPorEstado(s, j, e)).toBe(false);
  });

  it('Artífice compartilha a janela com o construto e ganha só uma ação após remanejar', () => {
    const { j, s, e, ctx, eventos } = cena('tecnoartifice');
    const id = 'construto_canhao';
    expect(usarConstruto(s, ctx, j, id, undefined, eventos, 0)).toBe(true);
    expect(j.perfuracao?.janelaAte).toBe(120);
    s.tick = 130;
    expect(usarConstruto(s, ctx, j, id, { x: 5, y: 8 }, eventos, 0)).toBe(true);
    const p = s.entidades.find(o => o.invocacao?.tecno === 'peca');
    if (!p) throw Error('Sem peça plantada');
    s.tick = 249;
    expect(perfuraPorEstado(s, p, e)).toBe(true);
    s.tick++;
    expect(perfuraPorEstado(s, p, e)).toBe(false);
    usarMovimento(s, ctx, j, eventos, 1, 0, { x: 9, y: 8 }, 2);
    expect(perfuraPorEstado(s, j, e)).toBe(false);
    const deslocada = s.entidades.find(o => o.invocacao?.tecno === 'peca');
    if (!deslocada) throw Error('Sem peça deslocada');
    expect(reservarPerfuracao(s, deslocada, 1)).toBe(true);
    expect(reservarPerfuracao(s, j, 2)).toBe(false);
  });

  it('Druida reconhece a primeira ação por alvo marcado e conta ações da quimera, não parcelas', () => {
    const { j, s, ctx, eventos, e, ataque } = cena('aventureiro');
    marcarApoio(j, e, s.tick);
    expect([1,1,2].map(n => perfuraNoGolpe(s, j, e, ataque(n)))).toEqual([true,true,false]);
    aplicarForma(s, ctx, j, 'lobo', eventos);
    aplicarForma(s, ctx, j, 'urso', eventos);
    expect([3,3,4,5,6].map(n => reservarPerfuracao(s, j, n))).toEqual([true,true,true,true,false]);
  });
});
