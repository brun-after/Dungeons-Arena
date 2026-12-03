// Marco 40 (14/11/2026, D-164): o corpo do movimento da classe no desenho — o Salto de Guerra sai do chão num arco.
import { describe, expect, it } from 'vitest';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import type { EventoSimulacao, EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { topoDosRotulosEmVoo } from '../../src/render/movimento-visual';
import { movimentosDosBotoes, usarMovimento } from '../../src/combat/movimento-classe';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

describe('corpo do movimento da classe (D-164)', () => {
  it('a barra e a runa acompanham a projeção do voo do Mago e voltam no pouso', () => {
    const classe = CONTEUDO.classes.get('mago');
    if (!classe) throw Error('Mago ausente');
    const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
    const mago = criarJogador(classe, 'mago', 2, 5, ctx.balance);
    estado.entidades.push(mago);
    const botao = movimentosDosBotoes(ctx, mago).findIndex(m => m.id === 'voo_arcano');
    expect(botao).toBeGreaterThanOrEqual(0);
    expect(topoDosRotulosEmVoo(mago, -40, 62)).toBe(-40);
    usarMovimento(estado, ctx, mago, [], undefined, undefined, {x:5,y:5}, botao);
    expect(topoDosRotulosEmVoo(mago, -40, 62)).toBe(-102);
    estado.tick += 80;
    usarMovimento(estado, ctx, mago, [], undefined, undefined, {x:5,y:5}, botao);
    expect(topoDosRotulosEmVoo(mago, -40, 62)).toBe(-40);
  });
  it('sincroniza o ápice do duende com a metade do avanço e aterrissa no fim declarado', () => {
    const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
    const preset = CONTEUDO.presets.get('duende_saltador');
    if (!preset) throw Error('Duende ausente.');
    const duende = criarInimigo(preset, 'duende', 4, 5, ctx.balance);
    estado.entidades.push(duende);
    const bus = new Barramento<EventosDaSimulacao>();
    const corpo = new CorpoEmMovimento({ tipoDe: () => null, posicao: e => ({ x:e.px, y:e.py }), petDoMovimento: () => null });
    corpo.ligar(bus, () => estado, () => 10);
    bus.emitir('deslocado', { t:'deslocado', tick:0, id:duende.id, origemId:duende.id, habilidadeId:'salto_do_duende', deX:2,deY:5,paraX:4,paraY:5,causa:'avanco',ms:200 });
    expect(corpo.ajuste(duende, 10, estado)?.alturaPx).toBe(0);
    expect(corpo.ajuste(duende, 110, estado)).toMatchObject({ estado:'saltar', alturaPx:36 });
    expect(corpo.ajuste(duende, 210, estado)?.alturaPx ?? 0).toBe(0);
  });
  const saltar = (comEventos: boolean) => {
    const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
    const classe = CONTEUDO.classes.get('guerreiro');
    if (!classe) throw new Error('sem guerreiro');
    const j = criarJogador(classe, 'j', 2, 5, ctx.balance);
    estado.entidades.push(j);
    const bus = new Barramento<EventosDaSimulacao>();
    let agora = 0;
    const tipos = new Map([...ctx.conteudo.movimentos.values()].flat().map((m) => [m.id, m.tipo] as const));
    const corpo = new CorpoEmMovimento({ tipoDe: (id) => tipos.get(id) ?? null, posicao: (e) => ({ x: e.px, y: e.py }), petDoMovimento: () => null });
    if (comEventos) corpo.ligar(bus, () => estado, () => agora);
    const alturas: (number | null)[] = [];
    const passo = (cmds: Comando[]) => {
      const eventos: EventoSimulacao[] = [];
      simular(estado, ctx, cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS);
      for (const ev of eventos) bus.emitir(ev.t, ev);
      agora += DT_MS;
      const a = corpo.ajuste(j, agora, estado);
      alturas.push(a?.estado === 'saltar' ? a.alturaPx : null);
    };
    passo([{ t: 'movimentoClasse', dx: 1, dy: 0 }]);
    for (let i = 0; i < 180; i++) passo([]);
    return alturas.filter((h): h is number => h !== null);
  };
  for (const [nome, comEventos] of [['com os eventos', true], ['sem os eventos (online)', false]] as const) {
    it(`o Salto de Guerra sobe num arco e volta ao chão, com a pose de salto (${nome})`, () => {
      const noAr = saltar(comEventos);
      expect(noAr.length).toBeGreaterThan(10);
      // 15/11/2026: parado, o salto cobre 5 células (o arco é mais baixo que o do salto de 8).
      expect(Math.max(...noAr)).toBeGreaterThan(35);
      // Sobe e desce: o pico fica no meio do salto.
      const pico = noAr.indexOf(Math.max(...noAr));
      expect(pico).toBeGreaterThan(noAr.length * 0.25);
      expect(pico).toBeLessThan(noAr.length * 0.75);
    });
  }
});
