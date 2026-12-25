// 25/12/2026 (D-247): a rotação cheia do Druida (as duas quimeras da dupla sem voltar a humano) e o respingo do básico.
import { describe, expect, it } from 'vitest';
import { recargaRestante } from '../../src/combat/acao';
import { velocidadeDaForma } from '../../src/combat/druida/formas';
import { respingarDaFera, RESPINGO_DA_FERA } from '../../src/combat/druida/respingo';
import { areaDaRotacao, passoDaRotacao, ritmoDaRotacao, rotacaoCheia } from '../../src/combat/druida/rotacao';
import { lerComando } from '../../src/arena/protocolo';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { aplicarBagagem, recolherBagagem } from '../../src/mundo/bagagem';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null): T {
  if (v === undefined || v === null) throw new Error('Ausente no cenário do Druida');
  return v;
}

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'j', 3, 5, ctx.balance);
  j.autoAtaque = false;
  j.manaMax = j.mana = 1000;
  estado.entidades.push(j);
  const boneco = (id: string, x: number, y: number) => {
    const b = criarInimigo(obter(CONTEUDO.presets.get('boneco')), id, x, y, ctx.balance);
    b.hp = b.hpMax = 1000;
    estado.entidades.push(b);
    return b;
  };
  const eventos: EventoSimulacao[] = [];
  const tick = (cmd?: Parameters<typeof lerComando>[0]) => {
    simular(estado, ctx, cmd ? [{ tick: estado.tick, entidadeId: 'j', cmd: obter(lerComando(cmd)) }] : [], eventos, DT_MS);
  };
  /** Usa a forma assim que ela volta (a recarga começa na saída). */
  const forma = (id: string) => {
    for (let i = 0; i < 40 || recargaRestante(estado, 'j', id) > 0; i++) {
      estado.recargas['j_' + id] = Math.min(estado.recargas['j_' + id] ?? 0, estado.tick + 60);
      tick();
    }
    tick({ t: 'usarHabilidade', id, alvo: 'b' });
  };
  return { ctx, estado, j, eventos, tick, forma, boneco };
}

describe('rotação das formas do Druida (D-247)', () => {
  it('fecha com as duas quimeras da dupla, dura as formas seguintes e zera ao voltar a humano', () => {
    const c = cena();
    c.boneco('b', 4, 5);
    const { ctx, estado, j, forma } = c;
    const r = ctx.balance.ajustesClasses.aventureiro.druida.rotacao;
    forma('forma_lobo');
    forma('forma_urso');
    expect([j.formaCorpo, j.formaDoador]).toEqual(['lobo', 'urso']);
    expect(rotacaoCheia(j)).toBe(false);
    expect([passoDaRotacao(ctx, j), ritmoDaRotacao(ctx, j, estado.tick), areaDaRotacao(ctx, j)]).toEqual([1, 1, 0]);
    forma('forma_lobo'); // tira o lobo e fica o urso
    expect([j.formaCorpo, j.formaDoador ?? null]).toEqual(['urso', null]);
    const sem = velocidadeDaForma(ctx, j);
    forma('forma_lobo');
    expect([j.formaCorpo, j.formaDoador]).toEqual(['urso', 'lobo']);
    expect(rotacaoCheia(j)).toBe(true);
    expect([passoDaRotacao(ctx, j), ritmoDaRotacao(ctx, j, estado.tick), areaDaRotacao(ctx, j)]).toEqual([1 + r.velocidadePct / 100, 1 + r.ataquePct / 100, r.areaPct]);
    forma('forma_lobo');
    expect(j.formaDoador ?? null).toBeNull();
    expect(rotacaoCheia(j)).toBe(true);
    expect(velocidadeDaForma(ctx, j)).toBeCloseTo(sem * (1 + r.velocidadePct / 100));
    forma('forma_urso');
    expect(j.formaCorpo).toBeNull();
    expect([rotacaoCheia(j), j.quimerasSeguidas]).toEqual([false, null]);
  });

  it('a mesma quimera duas vezes não fecha, e a Forma Primordial não ganha o ritmo', () => {
    const { ctx, j, estado } = cena();
    Object.assign(j, { formaCorpo: 'lobo', formaDoador: 'urso', quimerasSeguidas: ['lobo+urso'] });
    expect(rotacaoCheia(j)).toBe(false);
    j.quimerasSeguidas = ['lobo+urso', 'urso+lobo'];
    expect(ritmoDaRotacao(ctx, j, estado.tick)).toBeGreaterThan(1);
    j.giganteAteTick = estado.tick + 100;
    expect(ritmoDaRotacao(ctx, j, estado.tick)).toBe(1);
  });

  it('a rotação viaja na troca de região e não é dividida com a cópia do estado', () => {
    const { ctx, estado, j } = cena();
    Object.assign(j, { formaCorpo: 'lobo', formaDoador: 'urso', formaAteTick: 900, quimerasSeguidas: ['lobo+urso', 'urso+lobo'] });
    const copia = obter(clonarEstado(estado).entidades[0]);
    expect(rotacaoCheia(copia)).toBe(true);
    const bagagem = recolherBagagem(estado, j);
    const outro = criarEstado({ semente: 8, faseId: 'outra' });
    const chega = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'j', 3, 5, ctx.balance);
    outro.entidades.push(chega);
    aplicarBagagem(outro, ctx, chega, bagagem, 0);
    expect(rotacaoCheia(chega)).toBe(true);
  });
});

describe('respingo do básico da quimera (D-247)', () => {
  it('pega quem está encostado no primeiro alvo, pela forma, e nunca o próprio alvo', () => {
    const { ctx, estado, j, eventos, boneco } = cena();
    const r = ctx.balance.ajustesClasses.aventureiro.druida.respingo;
    const alvo = boneco('b', 4, 5), perto = boneco('c', 5, 6), longe = boneco('d', 7, 5);
    const respingo = () => {
      perto.hp = 1000;
      respingarDaFera(estado, ctx, j, alvo, 100, eventos);
      return 1000 - perto.hp;
    };
    expect(respingo()).toBe(0); // humano
    j.formaCorpo = 'lobo';
    expect(respingo()).toBe(0); // um animal só
    j.formaDoador = 'urso';
    expect(respingo()).toBe(r.quimeraPct);
    j.quimerasSeguidas = ['lobo+urso', 'urso+lobo'];
    expect(respingo()).toBe(r.quimeraPct + ctx.balance.ajustesClasses.aventureiro.druida.rotacao.areaPct);
    j.giganteAteTick = 9999;
    expect(respingo()).toBe(r.primordialPct);
    expect([alvo.hp, longe.hp]).toEqual([1000, 1000]);
    expect(eventos.filter((e) => e.t === 'efeitoResultado' && e.habilidadeId === RESPINGO_DA_FERA)).toHaveLength(3);
  });

  it('sai do básico em jogo, e a skill comum não respinga', () => {
    const { estado, j, eventos, tick, boneco } = cena();
    boneco('b', 4, 5);
    const perto = boneco('c', 5, 5);
    Object.assign(j, { formaCorpo: 'lobo', formaDoador: 'urso', formaAteTick: 99999 });
    j.alvoSelecionado = 'b';
    tick({ t: 'autoAtaque', ligado: true });
    for (let i = 0; i < 240; i++) tick();
    const respingos = eventos.filter((e) => e.t === 'efeitoResultado' && e.habilidadeId === RESPINGO_DA_FERA);
    expect(respingos.length).toBeGreaterThan(0);
    expect(perto.hp).toBeLessThan(1000);
    expect(estado.entidades.find((e) => e.id === 'b')?.hp).toBeLessThan(1000);
  });
});
