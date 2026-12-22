import { novoObjeto } from '../../src/world/objeto-novo';
// Marco 26 (28/10/2026, D-121): seguir alvo — mantém o alvo no alcance do básico, segue dentro da folga, troca depois
// do abate e cede ao direcional (o contrário cancela).

import { describe, expect, it } from 'vitest';
import { alcanceDe } from '../../src/combat/acao';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { alcanceDeAproximar, limiteDeSeguir, raioDeTroca } from '../../src/combat/seguir-alvo';
import type { Comando } from '../../src/core/comandos';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import type { Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { verificarInvariantes } from '../sim/harness';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const SALA = ['######################', ...Array.from({ length: 10 }, () => '#....................#'), '######################'];

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function cena(classeId: string, inimigos: [string, number, number][], modo = 'campanha') {
  const ctx = contexto(faseDeTexto(SALA), undefined, modo);
  const estado = criarEstado({ semente: 5, faseId: 'teste' });
  estado.entidades.push(criarJogador(obter(CONTEUDO.classes.get(classeId), classeId), 'j', 2, 5, BALANCE_PADRAO));
  const boneco = obter(CONTEUDO.presets.get('boneco'), 'boneco');
  for (const [id, x, y] of inimigos) estado.entidades.push(criarInimigo(boneco, id, x, y, BALANCE_PADRAO));
  const eventos: EventoSimulacao[] = [];
  const j = (): Entidade => obter(buscarEntidade(estado, 'j'), 'j');
  const ent = (id: string): Entidade => obter(buscarEntidade(estado, id), id);
  const tick = (...cmds: Comando[]) => {
    simular(estado, ctx, cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS);
  };
  const ticks = (n: number) => {
    for (let i = 0; i < n; i++) {
      tick();
      expect(verificarInvariantes(estado, ctx)).toEqual([]);
    }
  };
  const alcance = () => alcanceDe(ctx, j(), obter(habilidadeDoAtor(ctx, j(), j().ataqueBasico, 0), 'básico'), 0);
  return { ctx, estado, eventos, j, ent, tick, ticks, alcance };
}

/** O alcance do básico da classe (o boneco vai para a célula logo além dele). */
function alcanceDaClasse(classeId: string): number {
  return cena(classeId, []).alcance();
}

describe('seguir alvo (D-121)', () => {
  it('o corredor rápido planeja o flanco livre e não invade o corpo do inimigo', () => {
    const c = cena('guerreiro', [['b', 5, 5], ['obstaculo', 4, 5]]);
    c.j().atributos.destreza = 100;
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: true });
    const fim = [...c.j().waypoints, ...c.j().caminho].at(-1);
    expect(fim?.x).toBe(4);
    expect(Math.abs((fim?.y ?? 0) - 5)).toBe(1);
    for (let i = 0; i < 80; i++) {
      c.tick();
      expect(Math.hypot(c.j().px - 5, c.j().py - 5)).toBeGreaterThan(0.85);
    }
    expect(c.j().x).toBe(4);
  });

  it('acompanha sem bater no alvo, para em 5 células e só ganha mais 5 com uma habilidade manual aceita', () => {
    const c = cena('guerreiro', [['b', 5, 5]]);
    c.j().atributos.destreza = 100;
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: true });
    const b = c.ent('b');
    const distancia = (x: number, y: number) => Math.hypot(c.j().px - x, c.j().py - y);
    for (let i = 1; i <= 120; i++) {
      b.px = 5 + 0.035 * i;
      b.x = Math.round(b.px);
      c.tick();
      expect(b.px - c.j().px).toBeGreaterThan(0.85);
      expect(distancia(2, 5)).toBeLessThanOrEqual(5 + 1e-9);
    }
    expect(distancia(2, 5)).toBeCloseTo(5);
    expect(c.j().alvoSelecionado).toBe('b');
    expect(c.j().ultimoBasicoTick).toBeDefined();
    c.estado.recargas.j_redemoinho = c.estado.tick + 100;
    c.tick({ t: 'usarHabilidade', id: 'redemoinho' });
    c.ticks(15);
    expect(c.j().origemSeguimento).toEqual({ x: 2, y: 5 });
    delete c.estado.recargas.j_redemoinho;
    const { px, py } = c.j();
    c.tick({ t: 'usarHabilidade', id: 'redemoinho' });
    expect(c.j().origemSeguimento).toEqual({ x: px, y: py });
    c.ticks(25);
    for (let i = 1; i <= 165; i++) {
      b.px = 9.2 + 0.035 * i;
      b.x = Math.round(b.px);
      c.tick();
      expect(distancia(px, py)).toBeLessThanOrEqual(5 + 1e-9);
    }
    expect(distancia(px, py)).toBeCloseTo(5);
  });

  it('respeita o círculo na diagonal mesmo com origem fracionária e alta velocidade', () => {
    const c = cena('guerreiro', [['b', 5, 8]]);
    c.j().px = 2.25;
    c.j().atributos.destreza = 100;
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: true });
    const b = c.ent('b');
    const distancia = () => Math.hypot(c.j().px - 2.25, c.j().py - 5);
    for (let i = 1; i <= 120; i++) {
      b.px = 5 + 0.035 * i;
      b.py = Math.min(10, 8 + 0.035 * i);
      b.x = Math.round(b.px);
      b.y = Math.round(b.py);
      c.tick();
      expect(distancia()).toBeLessThanOrEqual(5 + 1e-9);
    }
    expect(distancia()).toBeCloseTo(5);
  });

  it('mantém o centro entre abates e trocas de alvo, sem limitar a caminhada manual', () => {
    const c = cena('guerreiro', [['a', 6, 5], ['b', 9, 5], ['c', 11, 5]]);
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'a', travar: false });
    for (const id of ['a', 'b']) {
      c.ticks(70);
      c.ent(id).morto = true;
      c.ent(id).hp = 0;
      c.tick();
    }
    c.ticks(50);
    expect(c.j().alvoSelecionado).toBe('c');
    expect(c.j().px).toBeCloseTo(7);
    c.tick({ t: 'selecionarAlvo', alvo: null });
    c.tick({ t: 'selecionarAlvo', alvo: 'c', travar: true });
    c.ticks(10);
    expect(c.j().px).toBeCloseTo(7);
    c.tick({ t: 'mover', dir: 'E' });
    c.ticks(5);
    expect(c.j().px).toBeGreaterThan(7);
  });

  it('na barreira ampliada da party pausa o básico e a perseguição, mas permite sair a pé', () => {
    const c = cena('guerreiro', [['b', 4, 5]], 'mundo');
    c.estado.objetos.push(novoObjeto('fogo', 'fogueira', 2, 2, { protecao: { circulo: false, selos: [], raio: 4 } }));
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: true });
    const hp = c.ent('b').hp;
    c.ticks(50);
    expect(c.ent('b').hp).toBe(hp);
    expect(c.j().seguindo).toBeUndefined();
    expect(c.j().px).toBe(2);
    c.tick({ t: 'mover', dir: 'S' });
    c.ticks(10);
    expect(c.j().py).toBeGreaterThan(5);
  });

  it('as folgas: à distância 1/3 do alcance, corpo a corpo 100%; a troca em 1× e 4×', () => {
    const ctx = contexto(faseDeTexto(SALA));
    expect(limiteDeSeguir(ctx, 6, true)).toBeCloseTo(8, 1);
    expect(limiteDeSeguir(ctx, 1, false)).toBe(2);
    expect(raioDeTroca(ctx, 6, true)).toBe(6);
    expect(raioDeTroca(ctx, 1, false)).toBe(4);
  });

  it('corpo a corpo: segue o alvo que saiu do alcance dentro da folga e para no alcance', () => {
    const a = alcanceDaClasse('guerreiro');
    const c = cena('guerreiro', [['b', 2 + a + 1, 5]]);
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: false });
    c.ticks(200);
    expect(Math.max(Math.abs(c.j().x - (2 + a + 1)), Math.abs(c.j().y - 5))).toBeLessThanOrEqual(a);
    expect(c.j().x).toBeGreaterThan(2);
  });

  it('à distância: segue só até 1/3 do alcance a mais', () => {
    const a = alcanceDaClasse('arqueiro');
    const fora = 2 + Math.floor(a * (1 + 1 / 3)) + 1;
    const c = cena('arqueiro', [['b', fora, 5]]);
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: false });
    c.ticks(200);
    expect([c.j().x, c.j().y]).toEqual([2, 5]);
  });

  it('além da folga não persegue', () => {
    const a = alcanceDaClasse('guerreiro');
    const c = cena('guerreiro', [['b', 2 + 2 * a + 1, 5]]);
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: false });
    c.ticks(200);
    expect([c.j().x, c.j().y]).toEqual([2, 5]);
  });

  it('desligado, não anda', () => {
    const c = cena('guerreiro', [['b', 2 + alcanceDaClasse('guerreiro') + 1, 5]]);
    c.tick({ t: 'selecionarAlvo', alvo: 'b', travar: false });
    c.ticks(200);
    expect([c.j().x, c.j().y]).toEqual([2, 5]);
  });

  it('o direcional contrário cancela; outra direção só pausa', () => {
    const c = cena('guerreiro', [['b', 2 + alcanceDaClasse('guerreiro') + 1, 5]]);
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: false });
    // Para o oeste (contrário ao alvo, a leste): cancela.
    c.tick({ t: 'mover', dir: 'O' });
    expect(c.j().seguirCanceladoDe).toBe('b');
    c.tick({ t: 'mover', dir: 'parado' });
    const x = c.j().x;
    c.ticks(200);
    expect(c.j().x).toBeLessThanOrEqual(x);
    // Escolher o alvo de novo desfaz o cancelamento; para o norte (90°) só pausa.
    c.tick({ t: 'selecionarAlvo', alvo: 'b', travar: false });
    c.tick({ t: 'mover', dir: 'N' });
    expect(c.j().seguirCanceladoDe).toBeUndefined();
  });

  it('morto o seguido, troca para o mais perto pela regra do corpo a corpo (até 4×)', () => {
    const c = cena('guerreiro', [['b', 3, 5], ['perto', 5, 7], ['longe', 15, 5]]);
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: false });
    c.ticks(5);
    c.ent('b').morto = true;
    c.ent('b').hp = 0;
    c.ticks(3);
    expect(c.j().alvoSelecionado).toBe('perto');
  });
  // Marco 26 (29/10/2026): aproxima até a skill ofensiva pronta de menor alcance (o Redemoinho do Guerreiro, 1 célula).
  it('com o Redemoinho pronto, o Guerreiro chega a 1 célula; em recarga, fica no alcance do básico', () => {
    const a = alcanceDaClasse('guerreiro');
    expect(a).toBeGreaterThan(1);
    const c = cena('guerreiro', [['b', 2 + a, 5]]);
    expect(c.j().habilidades).toContain('redemoinho');
    expect(alcanceDeAproximar(c.estado, c.ctx, c.j(), a)).toBe(1);
    c.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: false });
    c.ticks(200);
    expect(Math.max(Math.abs(c.j().x - (2 + a)), Math.abs(c.j().y - 5))).toBe(1);

    const r = cena('guerreiro', [['b', 2 + a, 5]]);
    for (const id of r.j().habilidades) if (id !== r.j().ataqueBasico) r.estado.recargas[`j_${id}`] = 1e9;
    expect(alcanceDeAproximar(r.estado, r.ctx, r.j(), a)).toBe(a);
    r.tick({ t: 'seguirAlvo', ligado: true }, { t: 'selecionarAlvo', alvo: 'b', travar: false });
    r.ticks(200);
    expect([r.j().x, r.j().y]).toEqual([2, 5]);
  });
});
