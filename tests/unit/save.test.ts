import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { aplicarRetratoNoSave, atualizarPersonagemNoSave, conferirPersonagem, pedidoDoPersonagem } from '../../src/coop/personagem';
import { concederXpDeProgressao, perderXp } from '../../src/progression/nivel';
import { digest } from '../../src/core/digest';
import { criarEstado, type EstadoJogo } from '../../src/core/estado';
import { criarJogador } from '../../src/entities/fabrica';
import { esquecerConexao, gravarNoBanco } from '../../src/plataforma/banco';
import { lerPreferencias, prepararPreferencias } from '../../src/plataforma/preferencias';
import { apagarSlot, carregarSlot, criarAutosave, gravarRegistro, listarSlots } from '../../src/plataforma/saves';
import {
  exportarRegistro,
  importarRegistro,
  lerRegistro,
  VERSAO_SCHEMA,
  type RegistroProgresso,
} from '../../src/save/esquema';
import { povoarFase } from '../../src/world/populacao';
import { CONTEUDO, contexto, faseOficial01 } from '../apoio/fases';
import { criarBotAleatorio, rodar } from '../sim/harness';

const ctx = contexto(faseOficial01());

/** Campanha jogada por um bot por alguns segundos: estado com mochila, inimigos, recargas e respawns. */
function estadoJogado(ticks = 600): EstadoJogo {
  const estado = criarEstado({ semente: 11, faseId: ctx.fase.id });
  const classe = CONTEUDO.classes.get('aventureiro');
  if (!classe) throw new Error('classe');
  const spawn = ctx.fase.spawns[0] ?? { x: 1, y: 1 };
  estado.entidades.push(criarJogador(classe, 'j1', spawn.x, spawn.y, ctx.balance));
  povoarFase(estado, ctx);
  rodar({ estado, ctx }, ticks, criarBotAleatorio(3));
  return estado;
}

it('refaz só o bônus de dano antigo ao abrir o save e mantém a carga de sobrevida', () => {
  const r = registro(1, estadoJogado(0));
  const j = r.estado.entidades.find(e => e.bolsa);
  if (!j?.bolsa) throw Error('personagem');
  j.bolsa.equipamento.arma_principal = { invId: 'a', itemId: 'gi_espada_30_lendario_1', qtd: 1, ref: 'sobrevida_lendario' };
  j.danoItensPct = 39.6;
  const leitura = lerRegistro(r);
  if (!leitura.ok) throw Error(leitura.erro);
  const aberto = leitura.registro.estado.entidades.find(e => e.id === j.id);
  expect(aberto?.danoItensPct).toBe(5.6);
  expect(aberto?.bolsa?.equipamento.arma_principal).toEqual(j.bolsa.equipamento.arma_principal);
  expect(j.danoItensPct).toBe(39.6);
});

function registro(slot: number, estado = estadoJogado()): RegistroProgresso {
  return {
    versaoSchema: VERSAO_SCHEMA,
    slot,
    criadoEm: 1,
    atualizadoEm: 2,
    faseRef: { tipo: 'oficial', id: 'fase-01' },
    nomeFase: ctx.fase.nome,
    estado,
    fasesVisitadas: {},
    certificado: null,
    estatisticas: { inimigosDerrotados: 3, mortes: 1 },
  };
}

describe('crédito da antiga faixa de 2 pontos por nível', () => {
  function antigo(nivel: number) {
    const r = registro(1, estadoJogado(0));
    const j = r.estado.entidades[0];
    if (!j?.bolsa) throw new Error('jogador');
    j.nivel = nivel;
    j.bolsa.atributosBase.vontade += 40;
    j.bolsa.pontosAtributo = 87 + 2 * (nivel - 30) - 40;
    return { r, j, bolsa: j.bolsa };
  }

  it.each([[30, 0], [31, 1], [50, 20], [100, 70]])('nível %i recebe +%i uma vez e preserva a distribuição', (nivel, extra) => {
    const { r, j, bolsa } = antigo(nivel);
    const livres = bolsa.pontosAtributo;
    r.fasesVisitadas.antes = r.estado;
    const lido = lerRegistro(r);
    if (!lido.ok) throw new Error(lido.erro);
    for (const estado of [lido.registro.estado, lido.registro.fasesVisitadas.antes]) {
      expect(estado?.entidades[0]?.bolsa).toEqual({ ...bolsa, pontosAtributo: livres + extra });
    }
    const b = lido.registro.estado.entidades[0]?.bolsa;
    if (!b) throw new Error('bolsa');
    b.atributosBase.destreza += extra;
    b.pontosAtributo -= extra;
    const volta = importarRegistro(exportarRegistro(lido.registro), 2);
    if (!volta.ok) throw new Error(volta.erro);
    expect(volta.registro.estado.entidades[0]?.bolsa).toEqual(b);
    expect(j.bolsa?.pontosAtributo).toBe(livres);
    expect(b.atributosBase.destreza).toBe(bolsa.atributosBase.destreza + extra);
  });

  it('dá 70 pontos livres mesmo com os 227 já investidos em qualquer classe', () => {
    for (const classe of CONTEUDO.classes.values()) {
      const j = criarJogador(classe, 'j1', 1, 1, ctx.balance);
      if (!j.bolsa) throw new Error('bolsa');
      j.nivel = 100;
      j.bolsa.atributosBase.vontade += 80;
      j.bolsa.atributosBase.constituicao += 80;
      j.bolsa.atributosBase.destreza += 67;
      const r = registro(1, estadoJogado(0));
      r.estado.entidades[0] = j;
      const lido = lerRegistro(r);
      if (!lido.ok) throw new Error(lido.erro);
      expect(lido.registro.estado.entidades[0]?.bolsa).toMatchObject({ atributosBase: j.bolsa.atributosBase, pontosAtributo: 70 });
    }
  });

  it('conta o saldo parcial e não repete o crédito na conferência ou na volta do grupo', () => {
    const { r, j, bolsa } = antigo(50);
    bolsa.pontosAtributo += 8;
    const pedido = pedidoDoPersonagem(j);
    if (!pedido) throw new Error('pedido');
    const conferido = conferirPersonagem(pedido, ctx, 'j1', 'j1');
    if (!conferido) throw new Error('conferência');
    expect(conferido.alteracoes).toEqual([]);
    expect(conferido.entidade.bolsa?.pontosAtributo).toBe(107);
    for (const volta of [aplicarRetratoNoSave(r, pedido, ctx, 3), atualizarPersonagemNoSave(r, conferido.entidade, ctx, 3)]) {
      expect(volta.estado.entidades[0]?.bolsa?.pontosAtributo).toBe(107);
    }
    expect(pedido.bolsa.pontosAtributo).toBe(95);
  });

  it('perder e recuperar o nível 31 não rende outro crédito', () => {
    const lido = lerRegistro(antigo(31).r);
    if (!lido.ok) throw new Error(lido.erro);
    const j = lido.registro.estado.entidades[0];
    if (!j?.bolsa) throw new Error('jogador');
    expect(perderXp(j, ctx, 1, true)).toBe(1);
    expect(j.bolsa.pontosAtributo).toBe(47);
    concederXpDeProgressao(j, ctx, 1, 0, []);
    expect(j.nivel).toBe(31);
    const relido = lerRegistro(lido.registro);
    if (!relido.ok) throw new Error(relido.erro);
    expect(relido.registro.estado.entidades[0]?.bolsa?.pontosAtributo).toBe(50);
  });
});

describe('registro de save (puro)', () => {
  it('converte uma vez a mana do save 34, inclusive frações, efeitos, orbes e fases visitadas', () => {
    const r = registro(1, estadoJogado(0));
    const j = r.estado.entidades[0];
    if (!j?.bolsa) throw new Error('jogador');
    j.bolsa.creditoMana = { cura: 25_000_000 };
    const antigo = { ...j, mana: 7.5, manaMax: 12, efeitos: [{ tipo: 'recuperar_recurso', valor: 2, pct: 5 }] };
    const fase = { ...r.estado, entidades: [antigo], objetos: [
      { tipo: 'orbe_recurso', modo: 'abs', valor: 3 },
      { tipo: 'orbe_recurso', modo: 'pct', valor: 50 },
      { tipo: 'orbe_hp', modo: 'abs', valor: 3 },
    ] };
    const lido = lerRegistro({ ...r, versaoSchema: 34, estado: fase, fasesVisitadas: { antes: fase } });
    if (!lido.ok) throw new Error(lido.erro);
    const relido = lerRegistro(lido.registro);
    if (!relido.ok) throw new Error(relido.erro);
    for (const estado of [lido.registro.estado, relido.registro.estado, relido.registro.fasesVisitadas.antes]) {
      expect(estado?.entidades[0]).toMatchObject({
        hp: j.hp, mana: 75, manaMax: 120, bolsa: { creditoMana: { cura: 250_000_000 } },
        efeitos: [{ tipo: 'recuperar_recurso', valor: 20, pct: 5 }],
      });
      expect(estado?.objetos.map(o => o.valor)).toEqual([30, 50, 3]);
    }
    expect(antigo.mana).toBe(7.5);
  });

  it('exportar e importar preserva o estado exatamente (mesmo digest)', () => {
    const r = registro(1);
    const lido = importarRegistro(exportarRegistro(r), 2);
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.registro.slot).toBe(2);
    expect(digest(lido.registro.estado)).toBe(digest(r.estado));
    expect(lido.registro.estatisticas).toEqual(r.estatisticas);
  });

  it('recusa arquivo de outro formato, versão futura, slot fora, estado sem jogador e números não finitos', () => {
    const r = registro(1);
    expect(importarRegistro('{"nao":"save"}', 1)).toEqual({ ok: false, erro: 'formato' });
    expect(importarRegistro('não é json', 1)).toEqual({ ok: false, erro: 'formato' });
    expect(lerRegistro({ ...r, versaoSchema: VERSAO_SCHEMA + 1 })).toEqual({ ok: false, erro: 'versao_futura' });
    expect(lerRegistro({ ...r, slot: 11 })).toEqual({ ok: false, erro: 'slot' });
    expect(lerRegistro({ ...r, faseRef: { tipo: 'outra', id: 'x' } })).toEqual({ ok: false, erro: 'fase' });
    const semJogador = { ...r.estado, entidades: r.estado.entidades.filter((e) => e.bolsa === null) };
    expect(lerRegistro({ ...r, estado: semJogador })).toEqual({ ok: false, erro: 'estado' });
    expect(lerRegistro({ ...r, estatisticas: { mortes: Infinity } })).toEqual({ ok: false, erro: 'nao_finito' });
  });

  it('migra degrau a degrau até a versão alvo', () => {
    const r = registro(1);
    const v0 = { ...r, versaoSchema: 0, estatisticas: undefined, legado: true };
    const migracoes = [
      (x: Record<string, unknown>) => ({ ...x, estatisticas: { inimigosDerrotados: 0, mortes: 0 } }),
      (x: Record<string, unknown>) => ({ ...x, nomeFase: `${String(x.nomeFase)} (v2)` }),
    ];
    const lido = lerRegistro(v0, migracoes, 2);
    expect(lido.ok).toBe(true);
    if (!lido.ok) return;
    expect(lido.registro.versaoSchema).toBe(2);
    expect(lido.registro.nomeFase).toBe(`${ctx.fase.nome} (v2)`);
    // Sem o degrau que falta, recusa em vez de adivinhar.
    expect(lerRegistro(v0, [], 1)).toEqual({ ok: false, erro: 'formato' });
  });
});

describe('slots no IndexedDB', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    esquecerConexao();
  });

  it('grava, lista com resumo, carrega igual e apaga', async () => {
    const r = registro(2);
    await gravarRegistro(r);
    const slots = await listarSlots();
    expect(slots.map((s) => s.tipo)).toEqual(['vazio', 'ok', ...Array<string>(8).fill('vazio')]);
    expect(slots[1]).toMatchObject({ tipo: 'ok', resumo: { slot: 2, nivel: r.estado.entidades.find((e) => e.bolsa)?.nivel, nomeFase: ctx.fase.nome } });
    const lido = await carregarSlot(2);
    expect(lido !== null && lido !== 'invalido' && digest(lido.estado)).toBe(digest(r.estado));
    await apagarSlot(2);
    expect(await carregarSlot(2)).toBeNull();
  });

  it('save ilegível aparece como inválido e nunca como vazio', async () => {
    await gravarNoBanco('progresso', { slot: 3, versaoSchema: 1, lixo: true });
    expect((await listarSlots())[2]?.tipo).toBe('invalido');
    expect(await carregarSlot(3)).toBe('invalido');
  });

  it('autosave junta pedidos do mesmo instante e grava uma cópia, fora do tick', async () => {
    const estado = estadoJogado(60);
    let gravacoes = 0;
    const auto = criarAutosave({
      slot: 1,
      faseRef: { tipo: 'oficial', id: 'fase-01' },
      nomeFase: 'x',
      criadoEm: 1,
      fasesVisitadas: {},
      estado: () => {
        gravacoes++;
        return estado;
      },
      estatisticas: () => ({ inimigosDerrotados: 0, mortes: 0 }),
    });
    auto.pedir();
    auto.pedir();
    auto.pedir();
    expect(gravacoes).toBe(0);
    await new Promise((r) => setTimeout(r, 20));
    expect(gravacoes).toBe(1);
    const tickGravado = estado.tick;
    estado.tick += 100;
    const lido = await carregarSlot(1);
    expect(lido !== null && lido !== 'invalido' && lido.estado.tick).toBe(tickGravado);
    await auto.agora();
    const depois = await carregarSlot(1);
    expect(depois !== null && depois !== 'invalido' && depois.estado.tick).toBe(tickGravado + 100);
  });
});

describe('preferências no perfil', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    esquecerConexao();
  });

  it('migram do localStorage para o IndexedDB uma vez', async () => {
    const memoria = new Map<string, string>([['dungeons-arena:preferencias', JSON.stringify({ controle: 'dpad', camera: 'centralizada' })]]);
    globalThis.localStorage = {
      getItem: (k: string) => memoria.get(k) ?? null,
      setItem: (k: string, v: string) => void memoria.set(k, v),
      removeItem: (k: string) => void memoria.delete(k),
    } as unknown as Storage;
    await prepararPreferencias();
    expect(lerPreferencias()).toMatchObject({ controle: 'dpad', camera: 'centralizada' });
    expect(memoria.size).toBe(0);
    // Segunda carga: vem do banco, mesmo sem o localStorage.
    esquecerConexao();
    await prepararPreferencias();
    expect(lerPreferencias()).toMatchObject({ controle: 'dpad', camera: 'centralizada' });
  });
});
