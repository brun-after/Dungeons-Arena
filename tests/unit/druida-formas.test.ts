// Marco 61 (12/12/2026, D-223): as formas do Druida (o id técnico continua `aventureiro`): a skill de classe transforma,
// a segunda ativação desfaz, a outra skill sem desfazer faz a quimera (a ordem importa), a recarga começa na saída, o
// básico muda com a forma, as garras curam, e a Forma Primordial deixa a forma gigante.
import { describe, expect, it } from 'vitest';
import { recargaRestante } from '../../src/combat/acao';
import { ajustesDaForma, golpeDaForma, transicaoDe } from '../../src/combat/druida/formas';
import { iniciarAcao } from '../../src/combat/acao';
import { escalaDoGigante } from '../../src/combat/druida/gigante';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { lerComando } from '../../src/arena/protocolo';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { formaDaSkill } from '../../src/ui/nome-da-forma';
import { aplicarBagagem, recolherBagagem } from '../../src/mundo/bagagem';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get('aventureiro')), 'j', 3, 5, ctx.balance);
  const b = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 4, 5, ctx.balance);
  j.autoAtaque = false;
  estado.entidades.push(j, b);
  const eventos: EventoSimulacao[] = [];
  const tick = (cmd?: Parameters<typeof lerComando>[0]) => {
    simular(estado, ctx, cmd ? [{ tick: estado.tick, entidadeId: 'j', cmd: obter(lerComando(cmd)) }] : [], eventos, DT_MS);
  };
  const esperar = (n: number) => { for (let i = 0; i < n; i++) tick(); };
  return { ctx, estado, j, eventos, tick, esperar };
}

describe('formas do Druida (D-223)', () => {
  it('a classe é o Druida, com o lobo e o urso de início e as garras na mão', () => {
    const c = obter(CONTEUDO.classes.get('aventureiro'));
    expect(c.nome).toBe('Druida');
    expect(c.iniciais).toEqual(['forma_lobo', 'forma_urso']);
    expect(c.exclusivas).toHaveLength(7);
    expect(CONTEUDO.druida.animais.size).toBe(7);
    expect(CONTEUDO.armas.naturalDaClasse.get('aventureiro')).toBe('garras');
  });

  it('a skill transforma, a segunda ativação desfaz e a recarga começa só na saída', () => {
    const { estado, j, tick, esperar, eventos } = cena();
    tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    expect(j.formaCorpo).toBe('lobo');
    expect(eventos.some((e) => e.t === 'formaMudou' && e.corpo === 'lobo')).toBe(true);
    expect(recargaRestante(estado, 'j', 'forma_lobo')).toBe(0);
    esperar(40);
    tick({ t: 'usarHabilidade', id: 'forma_lobo' });
    expect(j.formaCorpo).toBeNull();
    expect(recargaRestante(estado, 'j', 'forma_lobo')).toBeGreaterThan(0);
  });

  // 12/12/2026: a forma tem prazo. A quimera o renova; no fim dela fica só o 2º animal, renovado mais uma vez; no fim
  // dele, humano. Tirar uma parte com a skill não renova.
  it('a forma acaba no prazo; a quimera renova, e no fim dela fica o 2º animal até o último prazo', () => {
    const { ctx, estado, j, tick, esperar } = cena();
    const d = ctx.balance.ajustesClasses.aventureiro.druida.duracao;
    const ticks = (ms: number) => Math.round(ms / DT_MS);
    tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    esperar(ticks(d.formaMs) - 60);
    tick({ t: 'usarHabilidade', id: 'forma_urso', alvo: 'b' });
    esperar(5);
    expect([j.formaCorpo, j.formaDoador]).toEqual(['lobo', 'urso']);
    // A quimera passou do prazo da forma do lobo: o prazo dela é novo.
    esperar(120);
    expect(j.formaDoador).toBe('urso');
    esperar(ticks(d.quimeraMs));
    expect([j.formaCorpo, j.formaDoador]).toEqual(['urso', null]);
    expect(recargaRestante(estado, 'j', 'forma_lobo')).toBeGreaterThan(0);
    expect(recargaRestante(estado, 'j', 'forma_urso')).toBe(0);
    esperar(ticks(d.formaMs) + 2);
    expect(j.formaCorpo).toBeNull();
    expect(recargaRestante(estado, 'j', 'forma_urso')).toBeGreaterThan(0);
  });

  it('a barra acompanha a quimera, a retirada manual e a viagem sem encher de novo', () => {
    const { ctx, estado, j, tick, esperar } = cena();
    const lobo = obter(resolverHabilidade(ctx, 'forma_lobo'));
    const urso = obter(resolverHabilidade(ctx, 'forma_urso'));
    tick({ t: 'usarHabilidade', id: lobo.id, alvo: 'b' });
    esperar(40);
    expect(formaDaSkill(ctx, j, urso, estado.tick)).toEqual({});
    tick({ t: 'usarHabilidade', id: urso.id, alvo: 'b' });
    const total = obter(j.formaAteTick) - obter(j.formaDesdeTick);
    esperar(obter(j.formaAteTick) - estado.tick - total / 2);
    for (const h of [lobo, urso]) {
      expect(formaDaSkill(ctx, j, h, estado.tick)).toMatchObject({ ligada: true, duracao: 0.5 });
    }
    tick({ t: 'usarHabilidade', id: urso.id });
    expect(formaDaSkill(ctx, j, urso, estado.tick)).toEqual({});
    expect(formaDaSkill(ctx, j, lobo, estado.tick)).toMatchObject({ duracao: (total / 2 - 1) / total });

    const destino = cena();
    aplicarBagagem(destino.estado, ctx, destino.j, recolherBagagem(estado, j), 10);
    expect(formaDaSkill(ctx, destino.j, lobo, destino.estado.tick)).toMatchObject({ duracao: (total / 2 - 11) / total });
    destino.esperar(total / 2);
    expect(formaDaSkill(ctx, destino.j, lobo, destino.estado.tick)).toEqual({});
  });

  it('tirar uma parte da quimera não renova o prazo', () => {
    const { ctx, j, tick, esperar } = cena();
    const d = ctx.balance.ajustesClasses.aventureiro.druida.duracao;
    tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    esperar(40);
    tick({ t: 'usarHabilidade', id: 'forma_urso', alvo: 'b' });
    esperar(40);
    const ate = obter(j.formaAteTick);
    tick({ t: 'usarHabilidade', id: 'forma_urso' });
    expect([j.formaCorpo, j.formaDoador, j.formaAteTick]).toEqual(['lobo', null, ate]);
    esperar(Math.round(d.quimeraMs / DT_MS));
    expect(j.formaCorpo).toBeNull();
  });

  it('a outra skill sem desfazer faz a quimera; a ordem decide o corpo; cada skill tira a sua parte', () => {
    const { j, tick, esperar } = cena();
    tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    esperar(40);
    tick({ t: 'usarHabilidade', id: 'forma_urso', alvo: 'b' });
    expect([j.formaCorpo, j.formaDoador]).toEqual(['lobo', 'urso']);
    esperar(40);
    tick({ t: 'usarHabilidade', id: 'forma_lobo' });
    expect([j.formaCorpo, j.formaDoador]).toEqual(['urso', null]);
    expect(transicaoDe(j, 'lobo')).toBe('quimera');
  });

  it('o básico muda com a forma: os golpes do animal; na quimera, garras, corpo e peça', () => {
    const { ctx, j } = cena();
    expect(golpeDaForma(ctx, j, j.ataqueBasico, 0)).toBeNull();
    j.formaCorpo = 'urso';
    expect([0, 1, 2].map((n) => golpeDaForma(ctx, j, j.ataqueBasico, n))).toEqual(['fera_urso_1', 'fera_urso_2', 'fera_urso_3']);
    j.formaDoador = 'falcao';
    expect([0, 1, 2].map((n) => golpeDaForma(ctx, j, j.ataqueBasico, n))).toEqual([j.ataqueBasico, 'fera_urso_1', 'peca_falcao']);
  });

  it('a quimera soma o doador em parte e leva mais dano pelo corpo grande', () => {
    const { ctx, j } = cena();
    j.formaCorpo = 'urso';
    const so = ajustesDaForma(ctx, j);
    j.formaDoador = 'falcao';
    const q = ajustesDaForma(ctx, j);
    expect(q.danoRecebidoPct).toBeGreaterThan(so.danoRecebidoPct);
    expect(q.velocidadePct).toBeGreaterThan(so.velocidadePct);
  });

  // 25/12/2026 (D-247): toda troca de forma cura, também sair (antes, só se transformar).
  it('cada troca de forma cura uma fração da vida perdida, também a saída', () => {
    const { ctx, j, tick, esperar } = cena();
    j.hp = 20;
    const perdida = j.hpMax - j.hp;
    tick({ t: 'usarHabilidade', id: 'forma_urso', alvo: 'b' });
    expect(j.hp - 20).toBe(Math.round((perdida * ctx.balance.armas.garras.curaAoTrocarPct) / 100));
    esperar(40);
    const antes = j.hp;
    tick({ t: 'usarHabilidade', id: 'forma_urso' });
    expect(j.formaCorpo).toBeNull();
    expect(j.hp - antes).toBe(Math.round(((j.hpMax - antes) * ctx.balance.armas.garras.curaAoTrocarPct) / 100));
  });

  // 13/12/2026: sem ninguém em volta (o Mundo calmo) ela também desperta; antes só saía se acertasse alguém.
  it('a Forma Primordial desperta sem inimigo por perto', () => {
    const { ctx, estado, j, tick, esperar } = cena();
    estado.entidades = estado.entidades.filter((e) => e.id === 'j');
    j.formaUltima = 'urso';
    j.cargaUltimate = ctx.balance.ultimate.max;
    tick({ t: 'usarUltimate' });
    esperar(150);
    expect(j.giganteAteTick ?? 0).toBeGreaterThan(estado.tick);
    expect(j.formaCorpo).toBe('urso');
  });

  it('o tamanho do gigante cresce com o nível: 20% no 1, o tamanho cheio no fim', () => {
    const { ctx } = cena();
    const p = ctx.conteudo.druida.primordial;
    expect(escalaDoGigante(ctx, { nivel: 1 })).toBeCloseTo(1.2);
    expect(escalaDoGigante(ctx, { nivel: p.nivelEscalaMax })).toBeCloseTo(p.escala);
    expect(escalaDoGigante(ctx, { nivel: 50 })).toBeGreaterThan(1.2);
    expect(escalaDoGigante(ctx, { nivel: 50 })).toBeLessThan(p.escala);
  });

  it('a Forma Primordial cura a vida máxima, e o que passa vira escudo', () => {
    const { ctx, j, tick, esperar } = cena();
    j.formaUltima = 'lobo';
    j.hp = j.hpMax - 3;
    j.cargaUltimate = ctx.balance.ultimate.max;
    tick({ t: 'usarUltimate' });
    esperar(150);
    expect(j.giganteAteTick ?? 0).toBeGreaterThan(0);
    expect(j.hp).toBe(j.hpMax);
    const escudo = j.efeitos.find((f) => f.tipo === 'escudo');
    expect(escudo?.valor).toBe(Math.round((j.hpMax * ctx.balance.ajustesClasses.aventureiro.druida.primordial.curaPct) / 100) - 3);
  });

  it('na Forma Primordial a skill de classe só fere (a forma fica) e as comuns saem na hora, sem mana e recarregando menos', () => {
    const { ctx, estado, j, eventos } = cena();
    j.formaCorpo = 'lobo';
    j.giganteAteTick = estado.tick + 10_000;
    j.habilidades.push('bola_de_fogo');
    expect(iniciarAcao(estado, ctx, j, 'forma_urso', 'b', eventos)).toBe(true);
    expect([j.formaCorpo, j.formaDoador ?? null]).toEqual(['lobo', null]);
    expect(recargaRestante(estado, 'j', 'forma_urso')).toBeGreaterThan(0);
    Object.assign(j, { acao: null });
    const bola = obter(resolverHabilidade(ctx, 'bola_de_fogo'));
    j.mana = 0;
    expect(iniciarAcao(estado, ctx, j, 'bola_de_fogo', 'b', eventos)).toBe(true);
    expect(obter(j.acao).lancamentoTick).toBe(estado.tick);
    const ticks = recargaRestante(estado, 'j', 'bola_de_fogo');
    expect(ticks).toBeLessThanOrEqual(Math.ceil((bola.recargaMs * 0.5 * 1.5) / DT_MS));
    expect(ticks).toBeLessThan(Math.round(bola.recargaMs / DT_MS));
  });

  it('trocar de forma cura (as garras)', () => {
    const { j, tick } = cena();
    j.hp = Math.round(j.hpMax / 2);
    const antes = j.hp;
    tick({ t: 'usarHabilidade', id: 'forma_urso', alvo: 'b' });
    expect(j.hp).toBeGreaterThan(antes);
  });

  it('a Forma Primordial é a ultimate única: desperta a última forma, gigante, e acaba no tempo', () => {
    const { ctx, j, tick, esperar, eventos } = cena();
    j.formaUltima = 'lobo';
    j.cargaUltimate = ctx.balance.ultimate.max;
    tick({ t: 'usarUltimate' });
    expect(eventos.find((e) => e.t === 'ultimateUsada')).toMatchObject({ ultimateId: 'ult_forma_primordial' });
    esperar(150);
    expect(j.formaCorpo).toBe('lobo');
    expect(j.giganteAteTick ?? 0).toBeGreaterThan(0);
    esperar(1000);
    expect(j.giganteAteTick ?? null).toBeNull();
  });

  // 12/12/2026: a ultimate prolonga a forma atual até, no mínimo, o fim dela; o prazo da quimera espera o gigante.
  it('a Forma Primordial segura a forma (e a quimera) até o fim dela', () => {
    const { ctx, j, tick, esperar } = cena();
    tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    esperar(40);
    tick({ t: 'usarHabilidade', id: 'forma_urso', alvo: 'b' });
    esperar(Math.round(ctx.balance.ajustesClasses.aventureiro.druida.duracao.quimeraMs / DT_MS) - 30);
    j.cargaUltimate = ctx.balance.ultimate.max;
    tick({ t: 'usarUltimate' });
    esperar(150);
    const gigante = obter(j.giganteAteTick);
    expect(obter(j.formaAteTick)).toBeGreaterThanOrEqual(gigante);
    // Passou do prazo que a quimera tinha, e ela segue inteira enquanto o gigante dura.
    expect([j.formaCorpo, j.formaDoador]).toEqual(['lobo', 'urso']);
  });

  // 13/12/2026: no meio do espetáculo da ultimate, a skill da forma atual não a desfaz (antes o lobo voltava a humano e
  // despertava de novo por cima).
  it('durante a conjuração da Forma Primordial a skill de forma não troca o corpo', () => {
    const { ctx, j, tick, esperar, eventos } = cena();
    tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    esperar(40);
    j.cargaUltimate = ctx.balance.ultimate.max;
    tick({ t: 'usarUltimate' });
    esperar(10);
    eventos.length = 0;
    tick({ t: 'usarHabilidade', id: 'forma_lobo', alvo: 'b' });
    expect(j.formaCorpo).toBe('lobo');
    expect(eventos.some((e) => e.t === 'formaMudou')).toBe(false);
    esperar(150);
    expect(j.formaCorpo).toBe('lobo');
    expect(eventos.filter((e) => e.t === 'formaMudou')).toHaveLength(0);
  });
});
