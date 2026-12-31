// Marco 40 (14/11/2026, D-164): o corpo do movimento da classe no desenho — o Salto de Guerra sai do chão num arco.
import { describe, expect, it } from 'vitest';
import { Container } from 'pixi.js';
import { erguer } from '../../src/combat/necromancia';
import { ENVOLVER_POSTO_MS } from '../../src/combat/posto-dos-mortos';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { Barramento } from '../../src/core/events';
import type { EventoSimulacao, EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CorpoEmMovimento, viradoNevoa } from '../../src/render/movimento/corpo-movimento';
import { RastrosDeMovimento } from '../../src/render/movimento/rastros-movimento';
import { criarProjecao } from '../../src/render/projecao';
import { topoDosRotulosEmVoo } from '../../src/render/movimento-visual';
import { movimentosDosBotoes, processarMovimentoClasse, usarMovimento } from '../../src/combat/movimento-classe';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

describe('corpo do movimento da classe (D-164)', () => {
  function horda(no3d: boolean) {
    const necro = CONTEUDO.classes.get('necromante'), mago = CONTEUDO.classes.get('mago');
    if (!necro || !mago) throw Error('Sem as classes');
    const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
    const dono = criarJogador(necro, 'necro', 3, 5, ctx.balance);
    const aliado = criarJogador(mago, 'aliado', 5, 5, ctx.balance);
    estado.entidades.push(dono, aliado);
    erguer(estado, ctx, dono, 'servo', null, []);
    const servo = estado.entidades[2];
    if (!servo?.invocacao) throw Error('Sem servo');
    const posicao = (e: typeof aliado) => ({ x: e.px, y: e.py });
    const corpo = new CorpoEmMovimento({ tipoDe: () => null, posicao, no3d: () => no3d });
    return { estado, dono, aliado, servo, inv: servo.invocacao, corpo, posicao };
  }

  it('sem eventos, o estado da névoa oculta os três corpos sem passes translúcidos em 3D', () => {
    const { estado, dono, aliado, servo, inv, corpo } = horda(true);
    dono.movimentoClasse = { ativo: 'forma_de_nevoa', cargas: {}, modo: { tipo: 'nevoa', id: 'forma_de_nevoa', desdeTick: 0 } };
    aliado.movimentoClasse = { ativo: 'voo_arcano', cargas: {}, passageiroDe: dono.id };
    inv.nevoaAteTick = 300;
    for (const e of [dono, aliado, servo]) {
      expect(viradoNevoa(e, estado)).toBe(true);
      for (let tick = 0; tick <= 20; tick++) {
        estado.tick = tick;
        expect([0, 1]).toContain(corpo.ajuste(e, tick * DT_MS, estado)?.alfa);
      }
      expect(corpo.ajuste(e, 400, estado)?.alfa).toBe(0);
    }
    delete aliado.movimentoClasse.passageiroDe;
    expect(corpo.ajuste(aliado, 410, estado)).toBeNull();
  });

  it.each([true, false])('o manto envolve o aliado, libera e recompõe o servo por último (3D = %s)', no3d => {
    const { estado, aliado, servo, inv, corpo, posicao } = horda(no3d);
    const bus = new Barramento<EventosDaSimulacao>();
    const rastros = new RastrosDeMovimento(new Container(), new Container(), corpo, {
      posicao, projecao: () => criarProjecao('iso', 10, 10), reduzido: () => false,
      corDaPonta: () => 0, aliadoDoLocal: () => true, formarAcelerarMs: 300, limitePosto: 5,
    });
    rastros.ligar(bus, () => estado, () => 400);
    const alfas = (ms: number) => {
      rastros.quadro(estado, ms);
      return [aliado, servo].map(e => corpo.ajuste(e, ms, estado)?.alfa ?? 1);
    };
    const travessiaTick = Math.round(ENVOLVER_POSTO_MS / DT_MS);
    const posto = { x: servo.x, y: servo.y, aliadoId: aliado.id, travessiaTick };
    inv.posto = posto;
    estado.tick = travessiaTick - 1;
    expect(alfas(380)).toEqual([0, 0]);
    delete inv.posto;
    expect(alfas(390)).toEqual([1, 1]); // cancelamento sem teleporte
    bus.emitir('deslocado', { t: 'deslocado', tick: travessiaTick, id: aliado.id, origemId: servo.id, causa: 'teleporte',
      habilidadeId: 'posto_dos_mortos', deX: 1, deY: 2, paraX: aliado.x, paraY: aliado.y });
    inv.posto = posto; // o evento chegou antes da atualização das posições
    expect(alfas(400)).toEqual([0, 0]);
    delete inv.posto;
    expect(alfas(430)).toEqual([0, 0]);
    expect(alfas(730)).toEqual([1, 0]);
    expect(alfas(1100)).toEqual([1, 1]);
    rastros.destruir();
  });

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
    // O segundo toque tenta descarregar a Sobrecarga e mantém a projeção até o pouso.
    expect(topoDosRotulosEmVoo(mago, -40, 62)).toBe(-102);
    const fim = mago.movimentoClasse?.modo?.ateTick;
    if (fim === undefined) throw Error('Voo sem prazo');
    estado.tick = fim;
    processarMovimentoClasse(estado, ctx, []);
    expect(topoDosRotulosEmVoo(mago, -40, 62)).toBe(-40);
  });
  it('sincroniza o ápice do duende com a metade do avanço e aterrissa no fim declarado', () => {
    const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
    const preset = CONTEUDO.presets.get('duende_saltador');
    if (!preset) throw Error('Duende ausente.');
    const duende = criarInimigo(preset, 'duende', 4, 5, ctx.balance);
    estado.entidades.push(duende);
    const bus = new Barramento<EventosDaSimulacao>();
    const corpo = new CorpoEmMovimento({ tipoDe: () => null, posicao: e => ({ x:e.px, y:e.py }) });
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
    const corpo = new CorpoEmMovimento({ tipoDe: (id) => tipos.get(id) ?? null, posicao: (e) => ({ x: e.px, y: e.py }) });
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
