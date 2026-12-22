import { describe, expect, it } from 'vitest';
import { autoAlvo, iniciarAcao } from '../../src/combat/acao';
import { aplicarImpacto } from '../../src/combat/golpe';
import { processarMortes } from '../../src/progression/morte';
import { registrarParticipacao } from '../../src/combat/participacao';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import type { TipoArvore } from '../../src/entities/arvore';
import { criarEntidade, posicionar } from '../../src/entities/entidade';
import { podeFerir, relacao } from '../../src/modos/relacao';
import { contexto, faseDeTexto } from '../apoio/fases';

function bosque(tipo: TipoArvore, semente = 5) {
  const ctx = contexto(faseDeTexto(Array.from({ length: 41 }, () => '.'.repeat(41))));
  const s = criarEstado({ semente, faseId: 'teste' });
  const arvore = criarEntidade({ id: 't', tipo: 'inimigo', equipe: 'flora', x: 20, y: 20, hpMax: 400,
    ataqueBasico: 'cabecada_arvore', habilidades: ['folhas_arvore'] });
  arvore.arvore = { tipo, modo: 'dormindo', visual: { nome: 'carvalho_2', escala: 1, x: 20, y: 20 },
    proximoTick: ticksDe(30000), expiraTick: ticksDe(90000) };
  const jogador = criarEntidade({ id: 'j', tipo: 'jogador', x: 22, y: 20, hpMax: 400, autoAtaque: false,
    habilidades: ['seta_arcana', 'explosao'] });
  const monstro = criarEntidade({ id: 'm', tipo: 'inimigo', x: 23, y: 19, hpMax: 400, habilidades: ['explosao'] });
  const eventos: EventoSimulacao[] = [];
  s.entidades.push(arvore, jogador);
  function avancar(ms: number) {
    for (let i = 0; i < ticksDe(ms); i++) simular(s, ctx, [], eventos, DT_MS);
  }
  const provocar = (agressor = jogador) => { registrarParticipacao(arvore, agressor.id, s.tick, ctx); };
  const golpes = () => eventos.filter(ev => ev.t === 'acaoIniciada' && ev.atorId === arvore.id);
  const atingidos = () => eventos.flatMap(ev => ev.t === 'impacto' && ev.fonteId === arvore.id ? [ev.alvoId] : []);
  return { s, ctx, arvore, a: arvore.arvore, jogador, monstro, eventos, avancar, provocar, golpes, atingidos };
}

describe('árvores vivas no ciclo de simulação', () => {
  it.each(['cabecada_arvore', 'folhas_arvore'])('%s respeita o piso de vida até num golpe letal', id => {
    const { s, ctx, arvore, jogador, eventos, provocar, avancar, golpes } = bosque('cacadora');
    const hab = ctx.conteudo.habilidades.get(id);
    if (!hab) throw new Error('Sem ataque da árvore');
    jogador.hp = jogador.hpMax = 101;
    const fonte = { id: arvore.id, equipe: arvore.equipe, bonusAtributo: 0, multRolagem: 1, potencia: 1,
      d20Minimo: 20, carisma: 0, multDano: 1, multCura: 1 };
    const atingir = () => aplicarImpacto(s, ctx, jogador, { acaoId: 1, hab: { ...hab, formulaDano: '500' }, fonte, indice: 0 }, eventos);
    atingir();
    expect(jogador.hp).toBe(21);
    provocar();
    avancar(1500);
    expect(golpes()).toHaveLength(0);
    jogador.hp = 9;
    atingir();
    expect(jogador.hp).toBe(9);
  });

  it.each([400, 250])('curar com %i PV entrega a recompensa sem abate nem dano', hp => {
    const { s, ctx, arvore, jogador, eventos, avancar } = bosque('pacifica');
    arvore.hp = hp;
    jogador.habilidades.push('curar');
    jogador.manaMax = jogador.mana = 300;
    expect(iniciarAcao(s, ctx, jogador, 'curar', arvore.id, eventos)).toBe(true);
    expect(jogador.acao?.alvoId).toBe(arvore.id);
    avancar(1500);
    expect(s.entidades).not.toContain(arvore);
    expect(jogador.hp).toBe(jogador.hpMax);
    expect(eventos.some(ev => ev.t === 'morreu')).toBe(false);
    expect(eventos.filter(ev => ev.t === 'redemoinhoDeFolhas')).toHaveLength(1);
    expect(s.objetos.filter(o => o.itemId === 'runa_de_fusao')).toHaveLength(1);
    expect(s.objetos.some(o => o.tipo === 'ouro' && o.valor === 450)).toBe(true);
    expect(s.objetos.some(o => o.itemId === 'orquidea_fenix' && o.valor === 2)).toBe(true);
  });

  it('a morte natural dá um único tesouro e a da árvore plantada não dá nenhum', () => {
    const { s, ctx, arvore, a, eventos } = bosque('raivosa');
    s.entidades.push({ ...arvore, id: 'plantada', arvore: { ...a, plantada: true }, hp: 0 });
    arvore.hp = 0;
    processarMortes(s, ctx, eventos);
    processarMortes(s, ctx, eventos);
    expect(eventos.filter(ev => ev.t === 'redemoinhoDeFolhas')).toHaveLength(1);
    expect(s.objetos.filter(o => o.itemId === 'runa_de_fusao')).toHaveLength(1);
  });

  it.each(['raivosa', 'cacadora', 'pacifica', 'fujona'] as const)('%s repousa, caminha e se planta de novo sem iniciar combate', tipo => {
    const { s, ctx, jogador, arvore, a, avancar, golpes } = bosque(tipo);
    jogador.autoAtaque = true;
    expect(relacao(jogador, arvore, ctx.modo)).toBe('neutro');
    expect(autoAlvo(s, ctx, jogador, 10)).toBeNull();
    a.proximoTick = ticksDe(500);
    avancar(500);
    expect(a.modo).toBe('dormindo');
    avancar(200);
    expect(a.modo).toBe('andando');
    expect(autoAlvo(s, ctx, jogador, 10)).toBeNull();
    avancar(5600);
    expect(a.modo).toBe('dormindo');
    expect([arvore.x, arvore.y]).not.toEqual([20, 20]);
    expect(a.proximoTick).toBeGreaterThan(s.tick);
    expect(arvore.hp).toBe(arvore.hpMax);
    expect(golpes()).toHaveLength(0);
  });

  it.each(['ataque_basico', 'seta_arcana', 'explosao'])('o golpe manual na célula com %s acorda o tronco', habilidade => {
    const { s, ctx, jogador, arvore, a, eventos, avancar } = bosque('raivosa');
    expect(iniciarAcao(s, ctx, jogador, habilidade, { x: 20, y: 20 }, eventos)).toBe(true);
    expect(a.modo).toBe('dormindo');
    avancar(1200);
    expect(arvore.hp).toBeLessThan(arvore.hpMax);
    expect(a.modo).toBe('perseguindo');
    expect(a.alvoId).toBe(jogador.id);
  });

  it('um projétil que falha na rolagem não quebra o disfarce', () => {
    const { s, ctx, jogador, arvore, a, eventos, avancar } = bosque('raivosa', 3);
    expect(iniciarAcao(s, ctx, jogador, 'seta_arcana', { x: 20, y: 20 }, eventos)).toBe(true);
    avancar(1200);
    expect(eventos.some(ev => ev.t === 'impacto' && ev.alvoId === arvore.id && ev.falha)).toBe(true);
    expect(a.modo).toBe('dormindo');
  });

  it('a raivosa se volta contra o monstro mais próximo e as folhas atingem os dois lados', () => {
    const { s, ctx, jogador, monstro, arvore, a, avancar, provocar, atingidos } = bosque('raivosa');
    posicionar(jogador, 24, 20);
    s.entidades.push(monstro);
    provocar();
    avancar(50);
    expect(a.alvoId).toBe(monstro.id);
    expect(arvore.acao?.habilidadeId).toBe('folhas_arvore');
    expect(podeFerir(arvore, monstro, ctx.modo)).toBe(true);
    avancar(900);
    expect(atingidos().sort()).toEqual(['j', 'm']);
  });

  it('a caçadora persegue um jogador em movimento e as folhas poupam o monstro no caminho', () => {
    const { s, ctx, jogador, monstro, arvore, a, avancar, provocar, atingidos } = bosque('cacadora');
    posicionar(jogador, 27, 20);
    s.entidades.push(monstro);
    provocar();
    avancar(500);
    expect(a.alvoId).toBe(jogador.id);
    expect(arvore.px).toBeGreaterThan(20);
    expect(podeFerir(arvore, monstro, ctx.modo)).toBe(false);
    posicionar(jogador, 25, 20);
    avancar(1600);
    expect(atingidos()).toEqual(['j']);
  });

  it('a pacífica dá só uma cabeçada, mesmo com mais um impacto durante o revide, e muda de lugar', () => {
    const { s, jogador, monstro, a, arvore, avancar, provocar, golpes, atingidos } = bosque('pacifica');
    s.entidades.push(monstro);
    provocar();
    avancar(150);
    expect(arvore.acao?.habilidadeId).toBe('cabecada_arvore');
    provocar(monstro);
    avancar(650);
    expect(a.modo).toBe('andando');
    expect(a.alvoId).toBeUndefined();
    avancar(7100);
    expect(atingidos()).toEqual([jogador.id]);
    expect(golpes()).toHaveLength(1);
    expect([arvore.x, arvore.y]).not.toEqual([20, 20]);
    expect(a.modo).toBe('dormindo');
  });

  it('a pacífica atingida pela área de um inimigo só devolve as folhas a ele', () => {
    const { s, ctx, monstro, arvore, eventos, avancar, atingidos } = bosque('pacifica');
    s.entidades.push(monstro);
    expect(iniciarAcao(s, ctx, monstro, 'explosao', { x: 20, y: 20 }, eventos)).toBe(true);
    avancar(2350);
    expect(arvore.hp).toBeLessThan(arvore.hpMax);
    expect(atingidos()).toEqual([monstro.id]);
  });

  it('a fujona dispara no sentido oposto, inclusive na diagonal, sem atacar', () => {
    const { jogador, arvore, a, avancar, provocar, golpes } = bosque('fujona');
    posicionar(jogador, 21, 22);
    provocar();
    avancar(500);
    expect(a.modo).toBe('fugindo');
    expect(arvore.px).toBeLessThan(19);
    expect(arvore.py).toBeLessThan(18);
    expect((arvore.py - 20) / (arvore.px - 20)).toBeCloseTo(2, 2);
    avancar(3200);
    expect(golpes()).toHaveLength(0);
    expect(a.modo).toBe('dormindo');
  });
});
