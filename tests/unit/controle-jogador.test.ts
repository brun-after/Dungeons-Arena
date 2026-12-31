import { describe, expect, it } from 'vitest';
import { aplicarEfeito, lentidaoPct, processarEfeitos } from '../../src/combat/efeitos';
import { empurrar, puxar } from '../../src/combat/efeitos-instantaneos';
import { construirEfeito, type TipoEfeito } from '../../src/combat/registro-efeitos';
import { protegidoDeControle } from '../../src/combat/controle-jogador';
import { ticksDe } from '../../src/core/tempo';
import { processarChefes } from '../../src/entities/criaturas/chefes';
import { comecarPerseguicao, criarEstadoIa } from '../../src/entities/ia';
import { clonarEntidade } from '../../src/entities/entidade';
import { processarMortes } from '../../src/progression/morte';
import { personagemNoInicio } from '../../src/save/transicao';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

function cena(pvp = false) {
  const ctx = contextoDoCenario(pvp ? 'livre' : 'mundo');
  const j = jogadorTipico(ctx, 'guerreiro', 40);
  const e = pvp ? jogadorTipico(ctx, 'mago', 40, 'j2', 9, 9) : inimigo(ctx, 'dragao_gelo', 60);
  const { estado, eventos } = mundo(ctx, 7, [j, e]);
  const aplicar = (tipo: TipoEfeito, ms = 1000, fonte = e) => {
    aplicarEfeito(estado, ctx, j, construirEfeito(tipo, { duracaoMs: ms }), fonte, null, eventos);
  };
  const ativo = (tipo: TipoEfeito) => j.efeitos.find(f => f.tipo === tipo && f.ateTick > estado.tick);
  return { ctx, j, e, estado, eventos, aplicar, ativo };
}

describe('Janela para reagir a controles', () => {
  it.each(['atordoar','silenciar','sem_movimento','sem_ataque','congelado','enraizado','petrificado','aterrorizado',
    'confuso','adormecido','enfeiticado','iludido','sem_visao','cego','desafiado','atolado'] as const)('%s respeita o fim efetivo e o limite exato', tipo => {
    const { aplicar, ativo, estado, eventos } = cena();
    aplicar(tipo);
    const fim = ativo(tipo)?.ateTick;
    if (!fim) throw Error(tipo);
    estado.tick++;
    aplicar(tipo, 9000);
    expect(ativo(tipo)?.ateTick).toBe(fim);
    estado.tick = fim + ticksDe(2000) - 1;
    aplicar(tipo);
    expect(ativo(tipo)).toBeUndefined();
    expect(eventos.filter(x => x.t === 'efeitoAplicado')).toHaveLength(1);
    estado.tick++;
    aplicar(tipo);
    expect(ativo(tipo)).toBeDefined();
  });

  it.each([['silenciar', 1750], ['atolado', 2000]] as const)('Livre dá a janela exata para %s após purificação', (tipo, ms) => {
    const { aplicar, ativo, estado, j } = cena(true);
    aplicar(tipo, 5000);
    expect(ativo(tipo)).toBeDefined();
    estado.tick++;
    aplicar('purificar', 0, j);
    expect(ativo(tipo)).toBeUndefined();
    estado.tick += ticksDe(ms) - 1;
    aplicar(tipo);
    expect(ativo(tipo)).toBeUndefined();
    estado.tick++;
    aplicar(tipo);
    expect(ativo(tipo)).toBeDefined();
  });

  it('o Dragão não renova silêncio a cada tick, nem o Silente emenda outro bloqueio', () => {
    const { ctx, j, e, estado, eventos, ativo, aplicar } = cena();
    const ia = e.ia = criarEstadoIa(estado, e, ctx.balance.ia);
    comecarPerseguicao(estado, ctx, e, ia, j.id, eventos);
    const passo = () => { processarChefes(estado, ctx, () => true, eventos); processarEfeitos(estado, ctx, eventos); };
    passo();
    estado.tick = ticksDe(1900);
    passo();
    estado.tick += ticksDe(1100);
    passo();
    const fim = ativo('silenciar')?.ateTick;
    if (!fim) throw Error('sem silêncio');
    const silente = inimigo(ctx, 'silente', 60, 'silente', 5, 9);
    for (estado.tick++; estado.tick < fim + ticksDe(2000); estado.tick++) {
      passo();
      aplicar('silenciar', 2000, silente);
      aplicar('atordoar');
      expect(ativo('atordoar')).toBeUndefined();
      expect(ativo('silenciar')?.ateTick).toBe(estado.tick < fim ? fim : undefined);
    }
    passo();
    expect(ativo('silenciar')).toBeDefined();
  });

  it('a purificação antecipa a janela e uma lentidão não a consome', () => {
    const { estado, ativo, aplicar, j } = cena();
    aplicar('atolado');
    aplicar('silenciar', 5000);
    expect(ativo('silenciar')).toBeDefined();
    estado.tick = ticksDe(50);
    aplicar('purificar', 0, j);
    aplicar('purificar', 0, j);
    expect(ativo('silenciar')).toBeUndefined();
    estado.tick += ticksDe(2000) - 1;
    aplicar('enraizado');
    expect(ativo('enraizado')).toBeUndefined();
    estado.tick++;
    aplicar('enraizado');
    expect(ativo('enraizado')).toBeDefined();
  });

  it('preserva a combinação de três frios e a proteção após congelar', () => {
    const { estado, aplicar, ativo } = cena();
    aplicar('resfriado');
    const fim = ativo('resfriado')?.ateTick;
    estado.tick++;
    aplicar('resfriado');
    expect(ativo('resfriado')?.ateTick).toBe(fim);
    aplicar('resfriado');
    expect(ativo('congelado')).toBeDefined();
    expect(ativo('resfriado')).toBeUndefined();
  });

  it('renovar o dano do vento não renova a lentidão', () => {
    const { estado, aplicar, ativo, j } = cena();
    aplicar('arrastado');
    const fim = ativo('arrastado')?.ateTick;
    if (!fim) throw Error('sem vento');
    estado.tick = fim - 1;
    aplicar('arrastado');
    expect(lentidaoPct(j, estado.tick)).toBeGreaterThan(0);
    expect(lentidaoPct(j, fim)).toBe(0);
    expect(ativo('arrastado')?.ateTick).toBeGreaterThan(fim);
  });

  it('compartilha a proteção de empurrão e puxão só quando há deslocamento', () => {
    const { estado, ctx, j, e } = cena();
    expect(empurrar(estado, ctx, j, j, 1)).toBe(false);
    expect(puxar(estado, ctx, j, e, 1)).toBe(true);
    estado.tick = ticksDe(2000) - 1;
    expect(empurrar(estado, ctx, j, e, 1)).toBe(false);
    estado.tick++;
    expect(empurrar(estado, ctx, j, e, 1)).toBe(true);
  });

  it('não dá proteção aos monstros e não carrega prazos para outra vida ou fase', () => {
    const { estado, eventos, ctx, j, e, aplicar } = cena();
    aplicar('silenciar');
    aplicarEfeito(estado, ctx, e, construirEfeito('silenciar'), j, null, eventos);
    const imune = (a: typeof j) => protegidoDeControle(a, 'silenciar', estado.tick);
    expect(imune(e)).toBe(false);
    expect(imune(clonarEntidade(j))).toBe(true);
    expect(imune(personagemNoInicio(j, { x: 4, y: 9 }))).toBe(false);
    expect(imune(j)).toBe(true);
    estado.tick = j.reviverEmTick = 50;
    j.hp = 0;
    j.morto = true;
    processarMortes(estado, ctx, eventos);
    expect(imune(j)).toBe(false);
  });
});
