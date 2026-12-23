// 23/12/2026 (D-231): sair do Mundo. Quem sai some na hora; quem cai fica `mundo.corpoAusenteS` e o corpo sai, com a
// sessão ainda reservada; voltando, o corpo reaparece onde estava. Os outros recebem o evento da desconexão.

import { describe, expect, it } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { buscarEntidade } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo } from '../../src/entities/fabrica';
import { fichaNova } from '../../src/mundo/ficha-mundo';
import { lerLugar } from '../../src/mundo/lugares';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import type { Reino } from '../../src/mundo/reino';
import { CONTEUDO } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

const REINO: Reino = obter(CONTEUDO.reinos.get('reino_central'), 'reino');
const AUSENTE = ticksDe(BALANCE_PADRAO.mundo.corpoAusenteS * 1000);
const RESERVA = ticksDe(BALANCE_PADRAO.mundo.reconexaoS * 1000);

const sala = () => new SalaMundo(REINO, obter(lerLugar(REINO, 'regiao:vila_do_centro'), 'lugar'), CONTEUDO, { semente: 9, agora: () => 1_000_000 });
const ficha = (nome: string) => obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', nome, `pers-${nome}`), 'ficha');

function entrar(s: SalaMundo, nome: string, f = ficha(nome)) {
  s.reservar(nome, f);
  const recebidas: MensagemServidor[] = [];
  const conexao = s.conectar((t) => recebidas.push(JSON.parse(t) as MensagemServidor), nome);
  conexao.receber(JSON.stringify({ t: 'entrar', nome: 'x', pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
  const bem = recebidas.find((m) => m.t === 'bemVindo');
  if (bem?.t !== 'bemVindo') throw new Error('não entrou');
  const id = bem.entidadeId;
  return {
    conexao, id, sessaoId: bem.sessaoId,
    corpo: () => buscarEntidade(s.estado, id),
    e: (): Entidade => obter(buscarEntidade(s.estado, id), 'corpo'),
    recusas: () => recebidas.flatMap((m) => (m.t === 'mundo' && m.aviso.tipo === 'recusa' ? [m.aviso.motivo] : [])),
    eventos: <T extends EventoSimulacao['t']>(t: T) => recebidas.flatMap((m) => (m.t === 'eventos' ? m.eventos : [])).filter((ev): ev is Extract<EventoSimulacao, { t: T }> => ev.t === t),
  };
}

const rodar = (s: SalaMundo, n = 1) => { for (let i = 0; i < n; i++) s.tick(DT_MS); };

/** Uma invocação de `dono` ao lado dele. */
function invocar(s: SalaMundo, dono: Entidade): Entidade {
  const e = criarInimigo(obter(CONTEUDO.presets.get('esqueleto_do_ossuario'), 'preset'), 'inv-teste', dono.x + 1, dono.y, BALANCE_PADRAO);
  e.tipo = 'invocacao';
  e.equipe = dono.equipe;
  e.invocacao = { donoId: dono.id, criadoTick: s.estado.tick, expiraTick: s.estado.tick + 1_000_000, dominado: false, comportamento: 'agressivo', avatar: false, golpesRestantes: 0, abates: 0, nivelDominacao: 0 };
  s.estado.entidades.push(e);
  return e;
}

/** A sala sem monstros nem outros, para nada mexer em quem espera. */
function salaCalma() {
  const s = sala();
  s.estado.entidades = [];
  s.estado.respawns = [];
  return s;
}

describe('sair do Mundo', () => {
  it('quem sai deixa o mundo na hora, com as invocações, e os outros recebem a desconexão uma vez', () => {
    const s = salaCalma(), a = entrar(s, 'sai'), b = entrar(s, 'fica');
    const inv = invocar(s, a.e()), onde = { x: a.e().px, y: a.e().py };
    rodar(s, 2);
    s.retirarPendencias();
    a.conexao.encerrar();
    expect(a.corpo()).toBeUndefined();
    expect(buscarEntidade(s.estado, inv.id)).toBeUndefined();
    rodar(s, 10);
    expect(b.eventos('desconectou')).toEqual([expect.objectContaining({ id: a.id, junto: [inv.id], ...onde })]);
    expect(s.jogadores).toBe(1);
  });

  it('a ficha gravada na saída tem o que mudou depois do último tick', () => {
    const s = salaCalma(), a = entrar(s, 'rico');
    rodar(s);
    obter(a.e().bolsa, 'bolsa').ouro = 4321;
    a.conexao.encerrar();
    const p = s.retirarPendencias().find((x) => x.tipo === 'gravar');
    expect(p?.tipo === 'gravar' && p.ficha.personagem.bolsa.ouro).toBe(4321);
  });

  it('a troca de sala não é uma desconexão', () => {
    const s = salaCalma(), a = entrar(s, 'viaja'), b = entrar(s, 'fica');
    rodar(s, 2);
    s.despedir(a.sessaoId, { tipo: 'trocarSala', lugar: 'mundo', bilhete: 'x', instancia: null });
    rodar(s, 10);
    expect(a.corpo()).toBeUndefined();
    expect(b.eventos('desconectou')).toEqual([]);
  });
});

describe('cair do Mundo', () => {
  it('grava já, o corpo sai no prazo e a sessão segue reservada até o fim dela', () => {
    const s = salaCalma(), a = entrar(s, 'cai'), b = entrar(s, 'fica');
    rodar(s, 2);
    s.retirarPendencias();
    a.conexao.fechar();
    expect(s.retirarPendencias()).toContainEqual(expect.objectContaining({ tipo: 'gravar', identidade: 'cai' }));
    rodar(s, AUSENTE - 2);
    expect(a.corpo()).toBeDefined();
    expect(b.eventos('desconectou')).toEqual([]);
    rodar(s, 4);
    expect(a.corpo()).toBeUndefined();
    expect(s.jogadores).toBe(2);
    expect(b.eventos('desconectou')).toHaveLength(1);
    s.estado.tick += RESERVA;
    s.retirarPendencias();
    rodar(s, 3);
    expect(s.jogadores).toBe(1);
    expect(s.retirarPendencias()).toContainEqual(expect.objectContaining({ tipo: 'gravar', identidade: 'cai' }));
    // O corpo já tinha saído: nada de segunda animação.
    expect(b.eventos('desconectou')).toHaveLength(1);
  });

  it('a queda curta não mexe no corpo', () => {
    const s = salaCalma(), a = entrar(s, 'pisca'), b = entrar(s, 'fica');
    rodar(s, 2);
    const corpo = a.e();
    a.conexao.fechar();
    rodar(s, AUSENTE / 2);
    a.conexao.retomar();
    rodar(s, AUSENTE);
    expect(a.e()).toBe(corpo);
    expect(b.eventos('desconectou')).toEqual([]);
    expect(b.eventos('reconectou')).toEqual([]);
  });

  it('quem volta reaparece onde estava, com a vida, a mochila e a comitiva, e sem tomar dano ao chegar', () => {
    const s = salaCalma(), a = entrar(s, 'volta'), b = entrar(s, 'fica');
    invocar(s, a.e());
    a.e().hp = 37;
    obter(a.e().bolsa, 'bolsa').ouro = 777;
    const onde = { x: a.e().x, y: a.e().y };
    rodar(s, 2);
    a.conexao.fechar();
    rodar(s, AUSENTE + 60);
    expect(s.estado.entidades.map((e) => e.id)).toEqual([b.id]);
    a.conexao.retomar();
    expect(a.e()).toMatchObject({ ...onde, desconectada: false });
    expect(a.e().hp).toBeGreaterThanOrEqual(37);
    expect(a.e().bolsa?.ouro).toBe(777);
    expect(a.e().efeitos.map((f) => f.tipo)).toContain('imune_dano');
    expect(s.estado.entidades.filter((e) => e.invocacao?.donoId === a.id)).toHaveLength(1);
    rodar(s, 6);
    expect(b.eventos('reconectou')).toEqual([expect.objectContaining({ id: a.id })]);
  });

  it('o ponto do corpo guardado ocupado por outro: a volta é ao lado', () => {
    const s = salaCalma(), a = entrar(s, 'volta'), b = entrar(s, 'fica');
    const onde = { x: a.e().x, y: a.e().y };
    a.conexao.fechar();
    rodar(s, AUSENTE + 2);
    posicionar(b.e(), onde.x, onde.y);
    a.conexao.retomar();
    expect([a.e().x, a.e().y]).not.toEqual([onde.x, onde.y]);
    expect(Math.max(Math.abs(a.e().x - onde.x), Math.abs(a.e().y - onde.y))).toBeLessThanOrEqual(2);
  });
});

describe('o teto de ouro da mochila', () => {
  const TETO = BALANCE_PADRAO.economia.ouroMax;

  it('o que passa do teto vai para o banco, com aviso, e a ficha guarda os dois', () => {
    const s = salaCalma(), a = entrar(s, 'rico');
    obter(a.e().bolsa, 'bolsa').ouro = TETO + 250_000;
    rodar(s, 1);
    expect(a.e().bolsa?.ouro).toBe(TETO);
    expect(a.recusas()).toEqual(['ouro_no_banco']);
    rodar(s, 5);
    expect(a.recusas()).toHaveLength(1);
    s.retirarPendencias();
    a.conexao.encerrar();
    const saida = obter(s.retirarPendencias().flatMap((p) => ('ficha' in p ? [p.ficha] : [])).at(-1), 'ficha gravada');
    expect([saida.personagem.bolsa.ouro, saida.banco.ouro]).toEqual([TETO, 250_000]);
  });

  it('a ficha gravada com ouro acima do teto entra sem perder nada', () => {
    const s = salaCalma(), f = ficha('antigo');
    f.personagem.bolsa.ouro = TETO + 10;
    f.banco.ouro = 5;
    const a = entrar(s, 'antigo', f);
    expect([a.e().bolsa?.ouro, f.banco.ouro]).toEqual([TETO, 15]);
  });
});

describe('o mercado entrega a quem está fora do mundo', () => {
  const entrega = { itens: [{ itemId: 'pocao_cura', invId: 'm1', qtd: 2, ref: null }], ouro: 50, ouroNoBanco: 25 };

  it('com o corpo guardado e antes de a entrada ser confirmada, vai para o banco', () => {
    const s = salaCalma(), a = entrar(s, 'caiu');
    a.conexao.fechar();
    rodar(s, AUSENTE + 2);
    s.retirarPendencias();
    expect(s.concluirMercado('caiu', entrega)).toBe(true);
    s.reservar('chegando', ficha('chegando'));
    expect(s.concluirMercado('chegando', entrega)).toBe(true);
    const gravadas = s.retirarPendencias().flatMap((p) => (p.tipo === 'gravar' ? [p] : []));
    expect(gravadas.map((p) => p.identidade)).toEqual(['caiu', 'chegando']);
    for (const p of gravadas) expect(p.ficha.banco).toMatchObject({ ouro: 75, itens: [expect.objectContaining({ itemId: 'pocao_cura', qtd: 2 })] });
    expect(s.concluirMercado('ninguem', entrega)).toBe(false);
  });
});
