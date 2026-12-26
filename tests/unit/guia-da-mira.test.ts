// D-253 (26/12/2026): o mouse que se mexe conduz a mira de precisão do Arqueiro; parado, ela segue o alvo.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MiraDePrecisao } from '../../src/combat/mira-de-precisao';
import type { Comando } from '../../src/core/comandos';
import type { Entidade } from '../../src/entities/entidade';
import { vetorDaTela } from '../../src/input/direcao';
import { criarGuiaDaMira } from '../../src/ui/guia-da-mira';
import { contexto, faseDeTexto } from '../apoio/fases';

const ctx = contexto(faseDeTexto(['...']));
let mover: (ev: unknown) => void = () => undefined;
const soltos: string[] = [];
beforeEach(() => {
  soltos.length = 0;
  vi.stubGlobal('window', { addEventListener: (_: string, f: typeof mover) => { mover = f; }, removeEventListener: (nome: string) => { soltos.push(nome); } });
});
afterEach(() => { vi.unstubAllGlobals(); });

function cena() {
  const estado = { tick: 1000 }, enviados: Comando[] = [];
  const mira: MiraDePrecisao = { habilidadeId: 'flecha_perfurante', desdeTick: 1000, rumoX: 1000, rumoY: 0, de: 5, ate: 8, cargaTicks: 54, guia: 'alvo', alvoId: 'a', refX: 0, refY: 0, maoX: 0, maoY: 0 };
  const j = { miraPrecisao: mira as MiraDePrecisao | null };
  const guia = criarGuiaDaMira({
    ctx, estado: () => estado, jogador: () => j as Entidade, rumoDoMouse: (ev) => vetorDaTela(ev.clientX, ev.clientY, false),
    emitir: (c) => { enviados.push(c); if (c.t === 'guiarMira') j.miraPrecisao = { ...mira, guia: 'mouse' }; },
  });
  const mouse = (x: number, y: number, pointerType = 'mouse') => { mover({ pointerType, clientX: x, clientY: y }); };
  const correr = (n: number) => { for (let i = 0; i < n; i++) { estado.tick++; guia.atualizar(); } };
  return { estado, j, mira, guia, enviados, mouse, correr };
}

describe('o mouse na mira de precisão', () => {
  it('parado, a linha segue o alvo; mexeu, ela vai para onde ele aponta', () => {
    const c = cena();
    c.mouse(100, 0);
    c.correr(30);
    expect(c.enviados).toEqual([]);
    // Um tremor da mão não conta.
    c.mouse(103, 2);
    c.correr(5);
    expect(c.enviados).toEqual([]);
    c.mouse(0, 100);
    c.correr(1);
    expect(c.enviados).toEqual([{ t: 'guiarMira', dx: 0, dy: 1000 }]);
  });

  it('no toque rápido o mouse não puxa a linha, e o dedo na tela nunca puxa', () => {
    const c = cena();
    c.mouse(100, 0);
    c.correr(2);
    c.mouse(0, 100);
    c.correr(5);
    expect(c.enviados).toEqual([]);
    const dedo = cena();
    dedo.mouse(100, 0, 'touch');
    dedo.correr(30);
    dedo.mouse(0, 100, 'touch');
    dedo.correr(30);
    expect(dedo.enviados).toEqual([]);
  });

  it('manda no máximo 20 rumos por segundo, e o último sai junto com o tiro', () => {
    const c = cena();
    c.mouse(100, 0);
    c.correr(30);
    for (let i = 0; i < 60; i++) { c.mouse(100 * Math.cos(i / 9), 100 * Math.sin(i / 9)); c.correr(1); }
    expect(c.enviados.length).toBeGreaterThan(10);
    expect(c.enviados.length).toBeLessThanOrEqual(20);
    c.mouse(0, -100);
    c.guia.fechar();
    expect(c.enviados.at(-1)).toEqual({ t: 'guiarMira', dx: 0, dy: -1000 });
    // Parado, não gasta a rede.
    const n = c.enviados.length;
    c.correr(60);
    expect(c.enviados).toHaveLength(n);
  });

  it('com o direcional em uso, ele espera; solto, só volta quando o mouse se mexer de novo', () => {
    const c = cena();
    c.mouse(100, 0);
    c.correr(30);
    c.j.miraPrecisao = { ...c.mira, guia: 'mao' };
    c.mouse(0, 100);
    c.correr(10);
    expect(c.enviados).toEqual([]);
    c.j.miraPrecisao = { ...c.mira, guia: 'solta' };
    c.correr(10);
    expect(c.enviados).toEqual([]);
    c.mouse(-100, 0);
    c.correr(1);
    expect(c.enviados).toEqual([{ t: 'guiarMira', dx: -1000, dy: 0 }]);
    c.guia.desligar();
    expect(soltos).toEqual(['pointermove']);
  });
});
