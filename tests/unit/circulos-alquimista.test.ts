// Os círculos do Alquimista (marco 60, 05/12/2026, D-215): onde nascem, quanto o Liberar fere com e sem carga, o que a
// alimentação faz (a Petrificação e a Natureza não ferem ao alimentar), a ultimate que vira círculo (06/12/2026) e
// o Artífice que põe o elemento do frasco na arma dos aliados.

import { describe, expect, it } from 'vitest';
import { fatorDaUltimateDireta } from '../../src/combat/circulos';
import { alimentar } from '../../src/combat/circulos/respostas';
import type { Celula, Comando } from '../../src/core/comandos';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import type { Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { basicoElemental } from '../../src/combat/movimento-extras';
import { processarRiosDePrata, usarMovimentoAlquimico, type FerramentasDoMovimento } from '../../src/combat/movimento-alquimista';
import type { ParametrosMovimento } from '../../src/combat/movimentos-dados';
import { pedraDe, raioVisual } from '../../src/render/circulos-alquimicos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { modoDoCirculo } from '../../src/ui/escolha-de-circulo';
import { dentroDoAlcance } from '../../src/ui/alvo-suporte';
import { ptBR } from '../../src/i18n/pt-BR';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const KIT = ['circulo_refracao', 'circulo_petrificacao', 'circulo_natureza'] as const;

function obter<T>(v: T | undefined, nome: string): T {
  if (v === undefined) throw new Error(`${nome} ausente`);
  return v;
}

/** O Alquimista em (2,5) e bonecos (sem IA) nas células pedidas. */
function arena(bonecos: Celula[] = [{ x: 6, y: 5 }]) {
  const estado = criarEstado({ semente: 3, faseId: 'teste' });
  const classe = obter(CONTEUDO.classes.get('alquimista'), 'alquimista');
  const boneco = obter(CONTEUDO.presets.get('boneco'), 'boneco');
  estado.entidades.push(comKit(criarJogador(classe, 'j', 2, 5, ctx.balance), KIT));
  bonecos.forEach((c, i) => {
    const b = criarInimigo(boneco, `b${String(i)}`, c.x, c.y, ctx.balance);
    b.hpMax = 5000;
    b.hp = 5000;
    estado.entidades.push(b);
  });
  const eventos: EventoSimulacao[] = [];
  const ent = (id: string): Entidade => obter(buscarEntidade(estado, id), id);
  const tick = (cmds: Comando[] = []) => {
    simular(estado, ctx, cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS);
  };
  const ticks = (n: number) => {
    for (let i = 0; i < n; i++) tick();
  };
  const de = <T extends EventoSimulacao['t']>(t: T) => eventos.filter((e): e is Extract<EventoSimulacao, { t: T }> => e.t === t);
  return { estado, eventos, ent, tick, ticks, de };
}

/** Inscreve o círculo da skill na célula e espera a conjuração. */
function inscrever(a: ReturnType<typeof arena>, id: string, alvo: Celula) {
  a.tick([{ t: 'usarHabilidade', id, alvo }]);
  a.ticks(ticksDe(400));
  return obter(a.estado.circulos?.find((c) => c.habilidadeId === id), `círculo de ${id}`);
}

const danoEm = (a: ReturnType<typeof arena>, id: string): number => a.de('impacto').filter((e) => e.alvoId === id).reduce((s, e) => s + e.dano, 0);

describe('círculos do Alquimista', () => {
  it('o círculo nasce na célula pedida, sem hostil escolhido', () => {
    const a = arena([{ x: 9, y: 9 }]);
    const c = inscrever(a, 'circulo_refracao', { x: 5, y: 3 });
    expect({ x: c.x, y: c.y }).toEqual({ x: 5, y: 3 });
    expect(a.ent('j').alvoSelecionado).toBeNull();
  });

  it('o contorno usa o prazo de cada círculo do dono, independente de carga e recarga', () => {
    const a = arena();
    const j = a.ent('j');
    const h = obter(resolverHabilidade(ctx, KIT[0]), KIT[0]);
    const outro = obter(resolverHabilidade(ctx, KIT[1]), KIT[1]);
    const c = inscrever(a, h.id, { x: 5, y: 3 });
    expect(modoDoCirculo(a.estado, a.ent('b0'), h)).toEqual({});
    expect(modoDoCirculo(a.estado, j, outro)).toEqual({});
    a.ticks((c.ateTick + c.desdeTick) / 2 - a.estado.tick);
    c.carga = c.cargaMax;
    const botao = modoDoCirculo(a.estado, j, h);
    expect(botao).toMatchObject({ duracao: 0.5, icone: 'hab_liberar_circulo' });
    expect(botao.dica).toContain('100%');
    const segundo = inscrever(a, outro.id, { x: 4, y: 4 });
    expect(modoDoCirculo(a.estado, j, outro)).toMatchObject({ duracao: (segundo.ateTick - a.estado.tick) / (segundo.ateTick - segundo.desdeTick) });
    a.ticks(c.ateTick - a.estado.tick + 1);
    expect(modoDoCirculo(a.estado, j, h)).toEqual({});
    expect(modoDoCirculo(a.estado, j, outro)).toHaveProperty('duracao');
  });

  it('a mira do cursor é puxada para dentro do alcance', () => {
    expect(dentroDoAlcance({ x: 2, y: 5 }, { x: 20, y: 5 }, 6)).toEqual({ x: 8, y: 5 });
    expect(dentroDoAlcance({ x: 2, y: 5 }, { x: 4, y: 6 }, 6)).toEqual({ x: 4, y: 6 });
  });

  it('no fim do tempo, o círculo libera sozinho em vez de sumir', () => {
    const a = arena([{ x: 6, y: 5 }]);
    const c = inscrever(a, 'circulo_refracao', { x: 6, y: 5 });
    c.carga = 3;
    c.mistura = { veneno: 3 };
    const antes = danoEm(a, 'b0');
    a.ticks(c.ateTick - a.estado.tick + 2);
    expect(a.de('circulo').some((e) => e.circuloId === c.id && e.fase === 'liberado' && (e.peso ?? 0) === 3)).toBe(true);
    expect(a.de('circulo').some((e) => e.circuloId === c.id && e.fase === 'sumiu')).toBe(false);
    expect(a.estado.circulos?.some((x) => x.id === c.id) ?? false).toBe(false);
    expect(danoEm(a, 'b0')).toBeGreaterThan(antes);
  });

  it('o Liberar vazio fere bem menos que o cheio', () => {
    const vazio = arena([{ x: 6, y: 5 }]);
    inscrever(vazio, 'circulo_refracao', { x: 6, y: 5 });
    vazio.ticks(ticksDe(400));
    vazio.tick([{ t: 'usarHabilidade', id: 'circulo_refracao' }]);
    vazio.ticks(2);
    const fracoTotal = danoEm(vazio, 'b0');

    const cheio = arena([{ x: 6, y: 5 }]);
    const c = inscrever(cheio, 'circulo_refracao', { x: 6, y: 5 });
    c.carga = c.cargaMax;
    c.mistura = { veneno: c.cargaMax };
    cheio.ticks(ticksDe(400));
    const antes = danoEm(cheio, 'b0');
    cheio.tick([{ t: 'usarHabilidade', id: 'circulo_refracao' }]);
    cheio.ticks(2);
    const forteTotal = danoEm(cheio, 'b0') - antes;

    expect(vazio.de('circulo').some((e) => e.fase === 'liberado' && (e.peso ?? 0) === 0)).toBe(true);
    expect(fracoTotal).toBeGreaterThan(0);
    expect(forteTotal).toBeGreaterThan(fracoTotal * 3);
  });

  // 13/12/2026 (D-226): o círculo alimentado deixa o chão amaldiçoado pelo elemento dominante; o vazio, não.
  it('o Liberar alimentado deixa o chão amaldiçoado do elemento, mais longo quanto mais cheio', () => {
    const chaoCom = (carga: number) => {
      const a = arena([{ x: 6, y: 5 }]);
      const c = inscrever(a, 'circulo_refracao', { x: 6, y: 5 });
      c.carga = carga;
      c.mistura = carga > 0 ? { fogo: carga } : {};
      a.tick([{ t: 'usarHabilidade', id: 'circulo_refracao' }]);
      a.ticks(2);
      return { a, chao: a.estado.camposTaticos?.find((x) => x.tipo === 'amaldicoado') };
    };
    expect(chaoCom(0).chao).toBeUndefined();
    const meio = obter(chaoCom(3).chao, 'chão pela metade');
    const { a, chao } = chaoCom(6);
    const cheio = obter(chao, 'chão cheio');
    expect(cheio.elemento).toBe('fogo');
    expect(cheio.efeito?.tipo).toBe('queimando');
    expect(cheio.ateTick - a.estado.tick).toBeGreaterThan(meio.ateTick - a.estado.tick);
    expect(obter(cheio.efeito ?? undefined, 'efeito').valor).toBeGreaterThan(obter(meio.efeito ?? undefined, 'efeito').valor);
    a.ticks(ticksDe(1100));
    expect(a.ent('b0').efeitos.some((f) => f.tipo === 'queimando' && f.ateTick > a.estado.tick)).toBe(true);
    expect(a.ent('j').efeitos.some((f) => f.tipo === 'queimando')).toBe(false);
  });

  it('alimentar a Petrificação e a Natureza não fere quem está dentro (o dano fica para o Liberar)', () => {
    for (const id of ['circulo_petrificacao', 'circulo_natureza']) {
      const a = arena([{ x: 6, y: 5 }]);
      const c = inscrever(a, id, { x: 6, y: 5 });
      const antes = danoEm(a, 'b0');
      const saida: EventoSimulacao[] = [];
      alimentar(a.estado, ctx, c, { tick: a.estado.tick, peso: 1, partes: ['fogo'], origemId: 'j', direta: true }, saida);
      expect(saida.filter((e) => e.t === 'impacto' && e.alvoId === 'b0' && e.dano > 0)).toHaveLength(0);
      expect(danoEm(a, 'b0')).toBe(antes);
      if (id === 'circulo_petrificacao') expect(c.doses.b0).toBe(1);
      else expect(a.ent('b0').alquimia?.natureza?.elemento).toBe('fogo');
    }
  });

  // 06/12/2026: a ultimate e os círculos (combat/circulos/ultimate.ts).
  const ULT = 'ult_jardim_de_cristal';
  const danoDaUltimate = (a: ReturnType<typeof arena>, id: string): number => a.de('impacto').filter((e) => e.alvoId === id && e.habilidadeId.startsWith(ULT)).reduce((s, e) => s + e.dano, 0);
  /** Usa a ultimate (o par refração + petrificação) com o medidor cheio e espera o espetáculo inteiro. */
  function ultimate(a: ReturnType<typeof arena>, alvo?: Celula) {
    const j = a.ent('j');
    j.classeId = 'alquimista';
    j.autoAtaque = false;
    j.cargaUltimate = ctx.balance.ultimate.max;
    a.tick([alvo ? { t: 'usarUltimate', alvo } : { t: 'usarUltimate' }]);
    a.ticks(ticksDe(3000));
  }

  it('a ultimate mirada no círculo escolhido fica toda nele, e o Liberar a solta do centro', () => {
    const a = arena([{ x: 6, y: 5 }]);
    const c = inscrever(a, 'circulo_refracao', { x: 6, y: 5 });
    a.tick([{ t: 'selecionarAlvo', alvo: null, circulo: c.id }]);
    ultimate(a);
    expect(c.ultimate?.id).toBe(ULT);
    expect(a.de('circulo').some((e) => e.fase === 'convertido' && e.circuloId === c.id)).toBe(true);
    expect(danoDaUltimate(a, 'b0')).toBe(0);
    // Alimentado, só enche: fica no elemento da ultimate e não responde.
    const respostas = a.de('circulo').filter((e) => e.fase === 'resposta').length;
    alimentar(a.estado, ctx, c, { tick: a.estado.tick, peso: 1, partes: ['fogo'], origemId: 'j', direta: true }, a.eventos);
    expect(c.mistura.fogo).toBeUndefined();
    expect(a.de('circulo').filter((e) => e.fase === 'resposta')).toHaveLength(respostas);
    a.tick([{ t: 'usarHabilidade', id: 'circulo_refracao' }]);
    a.ticks(ticksDe(2500));
    expect(a.estado.circulos?.some((x) => x.id === c.id) ?? false).toBe(false);
    expect(danoDaUltimate(a, 'b0')).toBeGreaterThan(0);
  });

  it('a ultimate mirada no hostil fere enfraquecida e converte o círculo que a área atinge', () => {
    const a = arena([{ x: 6, y: 5 }]);
    const c = inscrever(a, 'circulo_refracao', { x: 7, y: 5 });
    ultimate(a, { x: 6, y: 5 });
    expect(c.ultimate?.id).toBe(ULT);
    expect(danoDaUltimate(a, 'b0')).toBeGreaterThan(0);
    const ult = obter(a.de('acaoIniciada').find((e) => e.habilidadeId === ULT), 'ultimate');
    const hab = obter(resolverHabilidade(ctx, ult.chave), 'habilidade');
    expect(fatorDaUltimateDireta(ctx, a.ent('j'), hab)).toBeCloseTo(ctx.balance.circulosAlquimicos.ultimate.diretaPct / 100);
    expect(fatorDaUltimateDireta(ctx, a.ent('j'), { ...hab, doCirculo: true })).toBe(1);
    expect(fatorDaUltimateDireta(ctx, { classeId: 'guerreiro' }, hab)).toBe(1);
  });

  it('o círculo da ultimate cheio fere mais e cresce a área', () => {
    const liberarCom = (carga: number) => {
      const a = arena([{ x: 6, y: 5 }]);
      const c = inscrever(a, 'circulo_refracao', { x: 6, y: 5 });
      a.tick([{ t: 'selecionarAlvo', alvo: null, circulo: c.id }]);
      ultimate(a);
      c.carga = carga;
      a.tick([{ t: 'usarHabilidade', id: 'circulo_refracao' }]);
      a.ticks(ticksDe(2500));
      const ev = obter(a.de('circulo').find((e) => e.fase === 'liberado' && e.ultimateId === ULT), 'liberado');
      return { dano: danoDaUltimate(a, 'b0'), mais: ev.raioMais ?? 0 };
    };
    const vazio = liberarCom(0);
    const cheio = liberarCom(6);
    expect(vazio.mais).toBe(0);
    expect(cheio.mais).toBe(ctx.balance.circulosAlquimicos.ultimate.raioMaisCheio);
    expect(cheio.dano).toBeGreaterThan(vazio.dano * 1.4);
  });

  it('o círculo é desenhado com 70% do tamanho vazio e cresce até o inteiro cheio (o jogo não muda)', () => {
    expect(raioVisual(2, 0)).toBeCloseTo(1.25);
    expect(raioVisual(2, 0.5)).toBeCloseTo(1.625);
    expect(raioVisual(2, 1)).toBeCloseTo(2);
  });

  it('com o Artífice, o aliado no círculo leva o elemento do frasco no básico', () => {
    const a = arena([{ x: 9, y: 9 }]);
    const classe = obter(CONTEUDO.classes.get('guerreiro'), 'guerreiro');
    const aliado = criarJogador(classe, 'g', 6, 5, ctx.balance);
    aliado.equipe = a.ent('j').equipe;
    a.estado.entidades.push(aliado);
    const c = inscrever(a, 'circulo_refracao', { x: 6, y: 5 });
    const j = a.ent('j');
    // Sem o Artífice, nada muda.
    alimentar(a.estado, ctx, c, { tick: a.estado.tick, peso: 1, partes: ['gelo'], origemId: 'j', direta: true }, []);
    expect(aliado.alquimia?.armaAlquimica).toBeUndefined();
    // Com o Artífice (a trilha publicada, como a dos outros jogadores no online), o frasco de gelo arma o aliado.
    j.bolsa = null;
    j.trilhaClasse = { chaves: { aliadosNoCirculoPct: 25 }, degraus: 1 };
    alimentar(a.estado, ctx, c, { tick: a.estado.tick, peso: 1, partes: ['gelo'], origemId: 'j', direta: true }, []);
    expect(aliado.alquimia?.armaAlquimica?.elemento).toBe('gelo');
    expect(j.alquimia?.armaAlquimica).toBeUndefined();
    const basico = obter(resolverHabilidade(ctx, aliado.ataqueBasico), 'básico');
    expect(basicoElemental(a.estado, ctx, aliado, basico, true).elemento).toBe('gelo');
  });

  it('toda melhoria de estilo do Alquimista tem o texto da ficha', () => {
    const chaves = (CONTEUDO.estilos.get('alquimista') ?? []).flatMap((e) => e.melhorias.map((m) => m.chave));
    expect(chaves.length).toBeGreaterThan(5);
    const dicionario: Readonly<Record<string, string>> = ptBR;
    for (const c of chaves) expect(dicionario[`marco.${c}`], c).toBeTypeOf('string');
  });

  it('o rio do Caminho de Prata acelera os aliados em cima dele, atola os hostis e seca no fim', () => {
    const a = arena([{ x: 7, y: 5 }]);
    const classe = obter(CONTEUDO.classes.get('guerreiro'), 'guerreiro');
    const aliado = criarJogador(classe, 'g', 5, 5, ctx.balance);
    aliado.equipe = a.ent('j').equipe;
    a.estado.entidades.push(aliado);
    const j = a.ent('j');
    const p = ctx.balance.circulosAlquimicos.prata;
    a.estado.tick = ticksDe(p.pulsoMs) * 4;
    j.alquimia = { rio: { celulas: [5, 6, 7].map((x) => ({ x, y: 5 })), ateTick: a.estado.tick + ticksDe(p.rastroMs) } };
    processarRiosDePrata(a.estado, ctx, []);
    expect(aliado.efeitos.some((f) => f.tipo === 'acelerado' && f.pct === p.aliadosPct)).toBe(true);
    expect(a.ent('b0').efeitos.some((f) => f.tipo === 'atolado')).toBe(true);
    expect(j.efeitos.some((f) => f.tipo === 'acelerado')).toBe(false);
    a.estado.tick += ticksDe(p.rastroMs) + 1;
    processarRiosDePrata(a.estado, ctx, []);
    expect(j.alquimia.rio).toBeUndefined();
  });

  // 06/12/2026 (balanceamento do D-215): um fragmento por hostil, três hostis levam um cada.
  it('a Refração fere com o respingo só quando ele chega ao hostil, um por hostil', () => {
    const a = arena([{ x: 9, y: 5 }, { x: 9, y: 6 }, { x: 9, y: 4 }]);
    const c = inscrever(a, 'circulo_refracao', { x: 6, y: 5 });
    const saida: EventoSimulacao[] = [];
    alimentar(a.estado, ctx, c, { tick: a.estado.tick, peso: 1, partes: ['fogo'], origemId: 'j', direta: true }, saida);
    expect(saida.filter((e) => e.t === 'impacto')).toHaveLength(0);
    const resposta = saida.find((e) => e.t === 'circulo' && e.fase === 'resposta');
    expect(resposta?.t === 'circulo' && resposta.chegaEm?.length).toBe(3);
    expect(c.respingos?.every((r) => r.tick > a.estado.tick)).toBe(true);
    a.eventos.length = 0;
    a.ticks(ticksDe(600));
    const feridos = a.de('impacto').filter((e) => e.dano > 0).map((e) => e.alvoId);
    expect(new Set(feridos)).toEqual(new Set(['b0', 'b1', 'b2']));
    expect(feridos).toHaveLength(3);
    expect(c.respingos).toBeUndefined();
  });

  // 06/12/2026: o círculo escolhido longe do alcance do básico: anda até ele e o alimenta com o frasco.
  it('escolher um círculo fora do alcance do básico leva até ele, e o frasco o alimenta', () => {
    const a = arena([]);
    const c = inscrever(a, 'circulo_refracao', { x: 8, y: 5 });
    a.tick([{ t: 'irPara', x: 1, y: 9 }]);
    a.ticks(ticksDe(3000));
    const longe = (): number => Math.max(Math.abs(a.ent('j').x - c.x), Math.abs(a.ent('j').y - c.y));
    expect(longe()).toBeGreaterThan(5);
    a.eventos.length = 0;
    a.tick([{ t: 'selecionarAlvo', alvo: null, circulo: c.id }]);
    a.ticks(ticksDe(4000));
    expect(longe()).toBeLessThanOrEqual(5);
    expect(a.de('circulo').some((e) => e.fase === 'alimentado' && e.circuloId === c.id)).toBe(true);
  });

  it('o direcional cancela a ida ao círculo até ele ser escolhido de novo', () => {
    const a = arena([]);
    const c = inscrever(a, 'circulo_refracao', { x: 8, y: 5 });
    a.tick([{ t: 'irPara', x: 1, y: 9 }]);
    a.ticks(ticksDe(3000));
    a.tick([{ t: 'selecionarAlvo', alvo: null, circulo: c.id }]);
    a.ticks(2);
    expect(a.ent('j').alquimia?.rumoCirculo).toBe(c.id);
    a.tick([{ t: 'mover', dir: 'parado' }]);
    a.tick([{ t: 'mover', dir: 'S' }]);
    a.tick([{ t: 'mover', dir: 'parado' }]);
    const onde = { x: a.ent('j').x, y: a.ent('j').y };
    a.ticks(ticksDe(2000));
    expect(a.ent('j').alquimia?.rumoCirculo).toBeUndefined();
    expect({ x: a.ent('j').x, y: a.ent('j').y }).toEqual(onde);
    a.tick([{ t: 'selecionarAlvo', alvo: null, circulo: c.id }]);
    a.ticks(ticksDe(4000));
    expect(Math.max(Math.abs(a.ent('j').x - c.x), Math.abs(a.ent('j').y - c.y))).toBeLessThanOrEqual(5);
  });

  describe('Solve et Coagula só entre os círculos', () => {
    const def = obter(CONTEUDO.movimentos.get('alquimista')?.find((m) => m.id === 'solve_et_coagula'), 'solve');
    const params = { alcance: 6, velocidade: 14 } as ParametrosMovimento;
    function usar(a: ReturnType<typeof arena>, mira: { x: number; y: number }) {
      const recusas: string[] = [];
      const f: FerramentasDoMovimento = { gastar: () => true, recusar: (m) => { recusas.push(m); }, iniciar: () => undefined, destino: mira, mira, rumo: { dx: 1, dy: 0 } };
      const saida: EventoSimulacao[] = [];
      usarMovimentoAlquimico(a.estado, ctx, a.ent('j'), def, params, 6, f, saida);
      return { recusas, saida };
    }

    it('sem círculo, recusa (não é um teleporte solto)', () => {
      const a = arena([{ x: 9, y: 9 }]);
      const r = usar(a, { x: 5, y: 5 });
      expect(r.recusas).toEqual(['sem_circulo']);
      expect(a.ent('j').x).toBe(2);
    });

    it('de fora, vai ao círculo a até 5 células e o libera na chegada; mais longe, recusa', () => {
      const perto = arena([{ x: 9, y: 9 }]);
      inscrever(perto, 'circulo_refracao', { x: 8, y: 5 });
      const r = usar(perto, { x: 8, y: 5 });
      expect(r.recusas).toEqual([]);
      expect({ x: perto.ent('j').x, y: perto.ent('j').y }).toEqual({ x: 8, y: 5 });
      expect(r.saida.some((e) => e.t === 'circulo' && e.fase === 'liberado')).toBe(true);
      expect(perto.estado.circulos ?? []).toHaveLength(0);

      const longe = arena([{ x: 9, y: 9 }]);
      inscrever(longe, 'circulo_refracao', { x: 7, y: 3 });
      longe.ent('j').x = 1;
      longe.ent('j').y = 10;
      expect(usar(longe, { x: 7, y: 3 }).recusas).toEqual(['circulo_longe']);
    });

    it('de dentro de um círculo, vai a outro a qualquer distância', () => {
      const a = arena([{ x: 1, y: 1 }]);
      inscrever(a, 'circulo_refracao', { x: 2, y: 5 });
      a.ticks(ticksDe(400));
      const j = a.ent('j');
      j.x = 9;
      j.y = 9;
      inscrever(a, 'circulo_petrificacao', { x: 9, y: 9 });
      j.x = 9;
      j.y = 9;
      const r = usar(a, { x: 2, y: 5 });
      expect(r.recusas).toEqual([]);
      expect({ x: j.x, y: j.y }).toEqual({ x: 2, y: 5 });
      expect(a.estado.circulos?.map((c) => c.habilidadeId)).toEqual(['circulo_petrificacao']);
    });
  });

  it('a pedra pinta o corpo: inteiro no petrificado, aos poucos com as doses', () => {
    const a = arena([{ x: 6, y: 5 }]);
    const b = a.ent('b0');
    expect(pedraDe(a.estado, b, () => 3)).toBe(0);
    const c = inscrever(a, 'circulo_petrificacao', { x: 6, y: 5 });
    c.doses.b0 = 1.5;
    expect(pedraDe(a.estado, b, () => 3)).toBeCloseTo(0.35);
    aplicarEfeito(a.estado, ctx, b, construirEfeito('petrificado', { duracaoMs: 1000 }), { id: 'j', x: 2, y: 5 }, null, []);
    expect(pedraDe(a.estado, b, () => 3)).toBe(1);
  });
});
