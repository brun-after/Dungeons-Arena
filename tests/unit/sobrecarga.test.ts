// Marco 62 (13/12/2026, D-225): a sobrecarga do Mago — enche com as magias do elemento, os estágios fortalecem a
// encarnação, o toque fere e cura, o básico com ela cheia solta a Descarga (e enche a mana), e segurada ela estoura.
import { describe, expect, it } from 'vitest';
import { ELEMENTOS_ENCARNAVEIS, multiplicadorEncarnacao, processarEncarnacoes, protecaoEncarnacao, velocidadeEncarnacao } from '../../src/combat/encarnacao';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { aoAgirComSobrecarga, descargaDe, descargaEntrePersonagens, estagioDaSobrecarga, processarSobrecarga, raioDaOnda, sobrecargaDe, valorDoToque } from '../../src/combat/sobrecarga';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import type { Entidade } from '../../src/entities/entidade';
import { desenhoDaTransformacao, transformacaoDe } from '../../src/render/transformacao-elemental';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const S = ctx.balance.ajustesClasses.mago.encarnacao.sobrecarga;

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v == null) throw new Error(`${nome} ausente`);
  return v;
}

function arena(bonecoX = 5, semente = 3) {
  const estado = criarEstado({ semente, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get('mago'), 'mago'), 'j', 3, 5, ctx.balance);
  j.autoAtaque = false;
  const boneco = criarInimigo(obter(CONTEUDO.presets.get('boneco'), 'boneco'), 'b', bonecoX, 5, ctx.balance);
  estado.entidades.push(j, boneco);
  const eventos: EventoSimulacao[] = [];
  const de = <T extends EventoSimulacao['t']>(t: T) => eventos.filter((e): e is Extract<EventoSimulacao, { t: T }> => e.t === t);
  return { estado, eventos, j, boneco, de };
}
const hab = (id: string, j: Entidade) => obter(habilidadeDoAtor(ctx, j, id), id);
const encarnado = (j: Entidade, el: NonNullable<Entidade['encarnacao']>, pct = 0) => {
  j.encarnacao = el;
  j.encarnacaoAteTick = 99_999;
  j.sobrecarga = pct;
};

describe('sobrecarga do Mago (D-225)', () => {
  it('cada elemento encarnável tem a sua Descarga interna, com o elemento certo', () => {
    for (const el of ELEMENTOS_ENCARNAVEIS) {
      const h = obter(ctx.conteudo.habilidades.get(descargaDe(el)), descargaDe(el));
      expect(h.elemento).toBe(el);
      expect(h.formulaDano).toBeTruthy();
    }
  });

  it('a magia do elemento encarnado enche; outra magia e o básico (sem estar cheia) não', () => {
    const a = arena();
    encarnado(a.j, 'fogo');
    aoAgirComSobrecarga(a.estado, ctx, a.j, hab('bola_de_fogo', a.j), false, false, a.boneco, a.eventos);
    expect(sobrecargaDe(a.j)).toBe(S.ganhoMagiaPct);
    aoAgirComSobrecarga(a.estado, ctx, a.j, hab('lanca_de_gelo', a.j), false, false, a.boneco, a.eventos);
    expect(sobrecargaDe(a.j)).toBe(S.ganhoMagiaPct);
    // O básico, sem a sobrecarga cheia, não descarrega: carrega um pouco.
    expect(aoAgirComSobrecarga(a.estado, ctx, a.j, hab('bola_de_fogo', a.j), true, false, a.boneco, a.eventos)).toBe(false);
    expect(sobrecargaDe(a.j)).toBe(S.ganhoMagiaPct + S.ganhoBasicoPct);
    // Trocando de elemento, a magia nova enche mais.
    a.j.encarnacao = 'gelo';
    aoAgirComSobrecarga(a.estado, ctx, a.j, hab('lanca_de_gelo', a.j), false, true, a.boneco, a.eventos);
    expect(sobrecargaDe(a.j)).toBe(Math.min(100, 2 * S.ganhoMagiaPct + S.ganhoTrocaPct + S.ganhoBasicoPct));
  });

  it('os estágios fortalecem a encarnação e tiram a lentidão', () => {
    const a = arena();
    encarnado(a.j, 'fogo', 0);
    expect(estagioDaSobrecarga(ctx, a.j)).toBe(0);
    const fogo0 = multiplicadorEncarnacao(ctx, a.j, hab('bola_de_fogo', a.j));
    a.j.sobrecarga = 100;
    expect(estagioDaSobrecarga(ctx, a.j)).toBe(3);
    expect(multiplicadorEncarnacao(ctx, a.j, hab('bola_de_fogo', a.j))).toBeGreaterThan(fogo0);
    a.j.encarnacao = 'gelo';
    expect(protecaoEncarnacao(ctx, a.j)).toBeLessThan(0.9);
    a.j.encarnacao = 'raio';
    expect(velocidadeEncarnacao(ctx, a.j)).toBeGreaterThan(1.15 * 0.8);
  });

  it('o toque fere quem está encostado, aplica o elemento e cura o Mago no dano causado', () => {
    const a = arena(4);
    encarnado(a.j, 'gelo', 100);
    a.j.hp = Math.max(1, a.j.hpMax - 50);
    const hpBoneco = a.boneco.hp;
    const hpMago = a.j.hp;
    a.estado.tick = 0;
    processarSobrecarga(a.estado, ctx, a.eventos);
    const causado = hpBoneco - a.boneco.hp;
    expect(causado).toBeGreaterThan(0);
    expect(a.boneco.efeitos.some((f) => f.tipo === 'resfriado')).toBe(true);
    expect(a.j.hp - hpMago).toBe(Math.min(50, Math.round((causado * S.toqueCuraPct) / 100)));
    // Longe, ninguém é tocado.
    // Antes do estágio mínimo, o toque não fere.
    const cedo = arena(4);
    encarnado(cedo.j, 'gelo', 0);
    cedo.estado.tick = 0;
    const hpCedo = cedo.boneco.hp;
    processarSobrecarga(cedo.estado, ctx, cedo.eventos);
    expect(S.toqueEstagioMin).toBeGreaterThan(0);
    expect(cedo.boneco.hp).toBe(hpCedo);
    const longe = arena(8);
    encarnado(longe.j, 'gelo');
    longe.estado.tick = 0;
    const antes = longe.boneco.hp;
    processarSobrecarga(longe.estado, ctx, longe.eventos);
    expect(longe.boneco.hp).toBe(antes);
    expect(valorDoToque(ctx, a.j)).toBeGreaterThan(valorDoToque(ctx, longe.j));
  });

  it('cura já no primeiro contato entre pulsos, uma vez por segundo por inimigo', () => {
    const a = arena(4);
    a.j.hp = 1;
    encarnado(a.j, 'gelo', 34);
    a.estado.tick = 17;
    processarSobrecarga(a.estado, ctx, a.eventos);
    const inicial = a.j.hp;
    expect(inicial).toBe(1 + Math.round(valorDoToque(ctx, a.j) * .5));
    a.estado.tick += ticksDe(1000) - 1;
    processarSobrecarga(a.estado, ctx, a.eventos);
    expect(a.j.hp).toBe(inicial);
    a.estado.tick++;
    processarSobrecarga(a.estado, ctx, a.eventos);
    expect(a.j.hp).toBe(inicial * 2 - 1);
  });

  it.each([false, true])('a onda e o impacto curam sobre o dano efetivo (instável = %s)', instavel => {
    const a = arena(4, 4);
    a.j.hp = 1;
    encarnado(a.j, 'gelo', 100);
    a.j.sobrecargaCheiaTick = 0;
    const antes = a.boneco.hp;
    if (instavel) {
      a.estado.tick = ticksDe(S.instavelMs);
      processarSobrecarga(a.estado, ctx, a.eventos);
    } else aoAgirComSobrecarga(a.estado, ctx, a.j, hab('dardo_arcano', a.j), true, false, a.boneco, a.eventos);
    const onda = antes - a.boneco.hp;
    expect(onda).toBeGreaterThan(0);
    expect(a.j.hp).toBe(1 + Math.round(onda * .2));
    const depois = a.boneco.hp, vida = a.j.hp;
    const preparo = obter(ctx.conteudo.habilidades.get(descargaDe('gelo'))).conjuracaoMs;
    for (let i=0;i<=ticksDe(preparo)+1;i++) simular(a.estado,ctx,[],a.eventos,DT_MS);
    const impacto = depois - a.boneco.hp;
    expect(impacto).toBeGreaterThan(0);
    expect(a.j.hp).toBe(vida + Math.round(impacto * .2));
  });

  it('errar a explosão após acertar a onda não cura de novo', () => {
    const a = arena(4, 3);
    a.j.hp = 1;
    encarnado(a.j, 'gelo', 100);
    aoAgirComSobrecarga(a.estado, ctx, a.j, hab('dardo_arcano', a.j), true, false, a.boneco, a.eventos);
    const vida = a.j.hp;
    const preparo = obter(ctx.conteudo.habilidades.get(descargaDe('gelo'))).conjuracaoMs;
    for (let i=0;i<=ticksDe(preparo)+1;i++) simular(a.estado,ctx,[],a.eventos,DT_MS);
    expect(a.de('impacto').at(-1)?.falha).toBe(true);
    expect(a.j.hp).toBe(vida);
  });

  it('o excesso letal da onda não vira vida', () => {
    const a = arena(4);
    a.boneco.hp = 1;
    a.j.hp = 1;
    encarnado(a.j, 'gelo', 100);
    aoAgirComSobrecarga(a.estado, ctx, a.j, hab('dardo_arcano', a.j), true, false, a.boneco, a.eventos);
    expect(a.boneco.hp).toBe(0);
    expect(a.j.hp).toBe(1);
  });

  it('cheia, o básico solta a Descarga no alvo, zera a sobrecarga e enche a mana', () => {
    const a = arena();
    encarnado(a.j, 'raio', 100);
    a.j.mana = 0;
    const desc = aoAgirComSobrecarga(a.estado, ctx, a.j, hab('bola_de_fogo', a.j), true, false, a.boneco, a.eventos);
    expect(desc).toBe(true);
    expect(sobrecargaDe(a.j)).toBe(0);
    expect(a.j.mana).toBe(a.j.manaMax);
    expect(a.de('descargaElemental')).toEqual([expect.objectContaining({ id: 'j', elementos: ['raio'], instavel: false, x: 5, y: 5, origemX: 3, origemY: 5, raioOnda: raioDaOnda(ctx, a.j) })]);
    expect(a.estado.fases?.map((f) => f.chave)).toEqual([descargaDe('raio')]);
    // A fase sai depois do preparo e fere o alvo com o elemento.
    const hp = a.boneco.hp;
    const preparo = obter(ctx.conteudo.habilidades.get(descargaDe('raio'))).conjuracaoMs;
    expect(preparo).toBeGreaterThanOrEqual(200);
    for (let i = 0; i <= ticksDe(preparo) + 1; i++) simular(a.estado, ctx, [], a.eventos, DT_MS);
    expect(obter(buscarEntidade(a.estado, 'b')).hp).toBeLessThan(hp);
  });

  it('a onda da descarga fere em volta do Mago no instante, com o raio crescendo com o nível', () => {
    expect(raioDaOnda(ctx, { nivel: 1 })).toBe(S.ondaRaioBase);
    expect(raioDaOnda(ctx, { nivel: 1 + S.ondaNiveisPorCelula })).toBe(S.ondaRaioBase + 1);
    expect(raioDaOnda(ctx, { nivel: 100 })).toBe(S.ondaRaioMax);
    const a = arena(4);
    encarnado(a.j, 'fogo', 100);
    const hp = a.boneco.hp;
    aoAgirComSobrecarga(a.estado, ctx, a.j, hab('bola_de_fogo', a.j), true, false, a.boneco, a.eventos);
    expect(a.boneco.hp).toBeLessThan(hp);
  });

  it('o básico do Mago é fraco; a Descarga entre personagens fere só uma parte', () => {
    const a = arena();
    const basico = obter(habilidadeDoAtor(ctx, a.j, obter(a.j.ataqueBasico, 'básico')), 'básico');
    expect(multiplicadorEncarnacao(ctx, a.j, basico)).toBeCloseTo(S.basicoMult);
    const outro = arena();
    const descarga = obter(ctx.conteudo.habilidades.get(descargaDe('fogo')));
    expect(descargaEntrePersonagens(ctx, a.j, outro.j, descarga)).toBeCloseTo(S.descargaPvpPct / 100);
    expect(descargaEntrePersonagens(ctx, a.j, a.boneco, descarga)).toBe(1);
  });

  it('segurada cheia por tempo demais, estoura sozinha em volta do Mago', () => {
    const a = arena();
    encarnado(a.j, 'fogo', 100);
    a.j.sobrecargaCheiaTick = 0;
    a.estado.tick = ticksDe(S.instavelMs) - 1;
    processarSobrecarga(a.estado, ctx, a.eventos);
    expect(a.de('descargaElemental')).toHaveLength(0);
    a.estado.tick = ticksDe(S.instavelMs);
    processarSobrecarga(a.estado, ctx, a.eventos);
    expect(a.de('descargaElemental')).toEqual([expect.objectContaining({ instavel: true, x: 3, y: 5 })]);
  });

  it('o fim da encarnação zera a sobrecarga (com 0 e null, que a rede leva)', () => {
    const a = arena();
    encarnado(a.j, 'trevas', 80);
    a.j.sobrecargaCheiaTick = null;
    a.j.encarnacaoAteTick = 0;
    processarEncarnacoes(a.estado, ctx, a.eventos);
    expect(a.j.sobrecarga).toBe(0);
    expect(a.j.sobrecargaCheiaTick).toBeNull();
  });

  it('a tela: o elemento, a força pelo estágio e a dupla dividindo o corpo', () => {
    const a = arena();
    expect(transformacaoDe(ctx, a.j, 0)).toBeNull();
    encarnado(a.j, 'gelo', 0);
    expect(transformacaoDe(ctx, a.j, 0)).toBeNull();
    expect(desenhoDaTransformacao(ctx, a.j, 0)).toBeNull();
    a.j.sobrecarga = 1;
    const fraco = obter(transformacaoDe(ctx, a.j, 0));
    a.j.sobrecarga = 100;
    const forte = obter(transformacaoDe(ctx, a.j, 0));
    expect(forte.forca).toBeGreaterThan(fraco.forca);
    expect(forte.cheia).toBe(true);
    const dupla = obter(ctx.conteudo.sintonia.encarnacoesDuplas.find((d) => d.elementos.includes('gelo')), 'dupla de gelo');
    a.j.encarnacaoDupla = dupla.id;
    a.j.encarnacaoDuplaAteTick = 99_999;
    const d = obter(desenhoDaTransformacao(ctx, a.j, 0));
    expect(d.b).toBeGreaterThanOrEqual(0);
    expect(d.a).not.toBe(d.b);
    a.j.sobrecarga = 0;
    expect(desenhoDaTransformacao(ctx, a.j, 0)).toBeNull();
    expect(a.j.encarnacao).toBe('gelo');
  });
});
