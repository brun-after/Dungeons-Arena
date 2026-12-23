// 23/12/2026 (D-231): a animação de quem se desconecta. A simulação já tirou a entidade; a camada das entidades segue com a
// última aparência dela até o corpo se desfazer, no último lugar desenhado.

import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import type { EstadoJogo } from '../../src/core/estado';
import type { Entidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { alfaDoDesfeito, CLASSE_DESCONEXAO, DESCONEXAO_MS, Desconexoes, graoDesfeito } from '../../src/render/movimento/desconexao';
import { corposEmCena } from '../../src/render/vfx/deslizes';
import { CONTEUDO } from '../apoio/fases';

function pessoa(id: string, x = 5, y = 7): Entidade {
  const classe = CONTEUDO.classes.get('guerreiro');
  if (!classe) throw new Error('guerreiro');
  return criarJogador(classe, id, x, y, BALANCE_PADRAO);
}
const estado = (...entidades: Entidade[]) => ({ entidades }) as unknown as EstadoJogo;

describe('a animação da desconexão', () => {
  it('o corpo segue em cena, parado onde foi visto, até se desfazer; depois some', () => {
    const d = new Desconexoes(), e = pessoa('a');
    const visto = { anterior: e, visualX: 5.4, visualY: 7.2 };
    d.desconectou(['a'], 1000);
    const [corpo] = corposEmCena(estado(), new Map([['a', visto]]), d, 1100);
    expect(corpo).toMatchObject({ id: 'a', px: 5.4, py: 7.2, acao: null });
    if (!corpo) throw new Error('corpo');
    const t = d.travessia(corpo, { x: 0, y: 0 }, 1000 + DESCONEXAO_MS / 2, false);
    expect(t).toMatchObject({ classe: CLASSE_DESCONEXAO, x: 5.4, y: 7.2, t: 0.5, alfa: 0 });
    expect(corposEmCena(estado(), new Map([['a', visto]]), d, 1000 + DESCONEXAO_MS)).toEqual([]);
    expect(d.travessia(corpo, { x: 0, y: 0 }, 1000 + DESCONEXAO_MS, false)).toBeNull();
  });

  it('o estado sem a entidade pode chegar antes do evento; tarde demais, nada volta', () => {
    const d = new Desconexoes(), e = pessoa('a');
    d.lembrar('a', { anterior: e, visualX: 5, visualY: 7 }, 1000);
    d.desconectou(['a'], 1030);
    expect(corposEmCena(estado(), new Map(), d, 1030)).toHaveLength(1);
    const tarde = new Desconexoes();
    tarde.desconectou(['nunca-visto'], 1000);
    expect(corposEmCena(estado(), new Map(), tarde, 1010)).toEqual([]);
  });

  it('sem o evento (foi para longe, trocou de sala), ninguém fica para trás', () => {
    const d = new Desconexoes(), e = pessoa('a'), b = pessoa('b');
    d.lembrar('a', { anterior: e }, 1000);
    const s = estado(b);
    expect(corposEmCena(s, new Map([['a', { anterior: e }]]), d, 1010)).toBe(s.entidades);
  });

  it('quem volta se refaz ao contrário, e o corpo do estado não se repete', () => {
    const d = new Desconexoes(), e = pessoa('a');
    d.desconectou(['a'], 1000);
    d.reconectou('a', 1200);
    expect(corposEmCena(estado(e), new Map([['a', { anterior: e }]]), d, 1200)).toEqual([e]);
    const [inicio, fim] = [1210, 2080].map((ms) => d.travessia(e, { x: 5, y: 7 }, ms, false)?.alfa ?? 1);
    expect(inicio).toBe(0);
    expect(fim).toBeGreaterThan(0.95);
  });

  it('o evento leva o dono e as invocações; o ajuste do corpo recebe a transparência e a pose', () => {
    const bus = new Barramento<EventosDaSimulacao>(), e = pessoa('dono'), s = estado(e);
    const corpo = new CorpoEmMovimento({ tipoDe: () => null, posicao: (x) => ({ x: x.px, y: x.py }) });
    corpo.ligar(bus, () => s, () => 1000);
    bus.emitir('desconectou', { t: 'desconectou', tick: 1, id: 'dono', x: 5, y: 7, junto: ['servo'] });
    const servo: Entidade = { ...pessoa('servo'), arquetipo: 'perseguidor' };
    expect(corpo.ajuste(e, 1000 + DESCONEXAO_MS * 0.6, s)).toMatchObject({ estado: 'saltar', travessia: { classe: CLASSE_DESCONEXAO, alfa: 0 } });
    expect(corpo.ajuste(servo, 1000 + DESCONEXAO_MS * 0.6, s)).toMatchObject({ estado: null, travessia: { alfa: 0 } });
    expect(corpo.ajuste(pessoa('outro'), 1500, s)).toBeNull();
  });

  it('os grãos partem do corpo, sobem e somem; com movimento reduzido, sobem menos', () => {
    expect(alfaDoDesfeito(0)).toBe(1);
    const g = { dx: 0, dy: 0, alto: 0, tamanho: 0 };
    let subiu = 0;
    for (let i = 0; i < 60; i++) {
      expect(graoDesfeito(i, 0, false, g).tamanho).toBe(0);
      const cedo = graoDesfeito(i, 0.25, false, g).alto;
      const tarde = graoDesfeito(i, 0.8, false, g).alto;
      expect(tarde).toBeGreaterThanOrEqual(cedo);
      expect(graoDesfeito(i, 0.8, true, g).alto).toBeLessThanOrEqual(tarde);
      subiu += tarde - cedo;
      expect(graoDesfeito(i, 1, false, g).tamanho).toBe(0);
    }
    expect(subiu / 60).toBeGreaterThan(0.6);
  });
});
