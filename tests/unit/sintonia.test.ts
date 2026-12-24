// Marco 24 (24/10/2026, D-095): a sintonia pelas gerais das teclas 3 a 6 — Domínio com 2 da mesma família (marca a
// ultimate), vertente com 2 + 2 das famílias certas da classe.
import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { forcaDaSintonia, sintoniaDasGerais, sintoniaDe } from '../../src/progression/sintonia';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome = 'valor'): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function cena(classe = 'guerreiro', gerais: (string | null)[] = []) {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 5, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get(classe)), 'j', 3, 5, ctx.balance);
  const bolsa = obter(j.bolsa);
  gerais.forEach((id, i) => {
    if (id && !bolsa.conhecidas.some((c) => c.id === id)) bolsa.conhecidas.push({ id, rank: 1, caminhos: [] });
    bolsa.barra[2 + i] = id;
  });
  j.habilidades = bolsa.barra.filter((id): id is string => id !== null);
  estado.entidades.push(j, criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 4, 5, ctx.balance));
  const eventos: EventoSimulacao[] = [];
  const tick = (cmd?: Parameters<typeof lerComando>[0]) => {
    simular(estado, ctx, cmd ? [{ tick: estado.tick, entidadeId: 'j', cmd: obter(lerComando(cmd)) }] : [], eventos, DT_MS);
  };
  return { ctx, estado, j, eventos, tick };
}

describe('sintonia (D-095)', () => {
  it('os dados: 9 Domínios, a sintonia de cada classe com as 9 famílias, 21 vertentes e 21 encarnações duplas', () => {
    const s = CONTEUDO.sintonia;
    expect(Object.keys(s.dominios)).toHaveLength(9);
    for (const c of CONTEUDO.classes.values()) expect(Object.keys(obter(s.classes[c.id], c.id))).toHaveLength(9);
    expect(s.vertentes).toHaveLength(21); // marco 60 (D-215): as 3 do Alquimista; marco 63 (D-236): as 3 do Artífice
    for (const c of CONTEUDO.classes.values()) expect(s.vertentes.filter((v) => v.classe === c.id)).toHaveLength(3);
    expect(s.encarnacoesDuplas).toHaveLength(21);
  });

  it('conta as gerais de tecla por família; Domínio com 2; as passivas não contam', () => {
    const { ctx, j } = cena('guerreiro', ['investida', 'golpe_atordoante', 'curar', null]);
    const s = sintoniaDe(ctx, j);
    expect(s.familias).toEqual({ tecnica: 2, suporte: 1 });
    expect(s.dominios).toEqual(['tecnica']);
    expect(s.vertente).toBeNull();
    expect(forcaDaSintonia(s, 'tecnica')).toBe(2);
    expect(forcaDaSintonia(s, 'suporte')).toBe(1);
    expect(forcaDaSintonia(s, 'fogo')).toBe(0);
    expect(sintoniaDasGerais(ctx, 'guerreiro', ['pele_de_pedra', 'peso_da_rocha']).familias).toEqual({});
  });

  it('2 + 2 das famílias da classe ligam a vertente', () => {
    const { ctx, j } = cena('guerreiro', ['lanca_radiante', 'circulo_de_amparo', 'curar', 'barreira']);
    expect(sintoniaDe(ctx, j).vertente?.nome).toBe('Paladino');
    expect(sintoniaDasGerais(ctx, 'mago', ['lanca_radiante', 'circulo_de_amparo', 'curar', 'barreira']).vertente).toBeNull();
  });

  // Marco 40 (13/11/2026, D-160): as marcas de Domínio eram variantes das ultimates antigas, que saíram.
});
