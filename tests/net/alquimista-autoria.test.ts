import { describe, expect, it } from 'vitest';
import { versaoDoConteudo, type MensagemServidor } from '../../src/arena/protocolo';
import { idFormula, type Formula } from '../../src/combat/alquimista/tipos';
import type { Comando } from '../../src/core/comandos';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo } from '../../src/entities/fabrica';
import { fichaNova } from '../../src/mundo/ficha-mundo';
import { SalaMundo } from '../../src/mundo/sala-mundo';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

function obter<T>(v: T | undefined | null): T {
  if (v == null) throw new Error('Faltou um dado da sala');
  return v;
}
const reino = obter(CONTEUDO.reinos.get('reino_central'));
const regiao = obter(reino.regioes.find(r => r.id === 'campos_do_oeste'));

function cena(grupo: string | null = null, classeAliado = 'guerreiro') {
  const ctx = contexto(faseDeTexto(Array.from({ length: 48 }, () => '.'.repeat(48))), undefined, 'mundo');
  const estado = criarEstado({ semente: 5, faseId: ctx.fase.id });
  const sala = new SalaMundo(reino, { tipo: 'regiao', regiao }, CONTEUDO, {
    agora: () => 1000, semente: 5, molde: { ctx, estado, exterior: null },
  });
  const s = sala.estado;
  function entrar(nome: string, classe: string, x: number) {
    sala.reservar(nome, obter(fichaNova(ctx, reino, classe, nome, 'pers-' + nome)), null, grupo);
    const recebidas: MensagemServidor[] = [];
    const c = sala.conectar(t => recebidas.push(JSON.parse(t) as MensagemServidor), nome);
    c.receber(JSON.stringify({ t: 'entrar', nome, pedidoFicha: null, versaoConteudo: versaoDoConteudo() }));
    const bem = obter(recebidas.find(m => m.t === 'bemVindo'));
    const e = obter(buscarEntidade(s, bem.entidadeId));
    posicionar(e, x, 20);
    e.autoAtaque = false;
    let seq = 0;
    const enviar = (cmd: Comando) => {
      c.receber(JSON.stringify({ t: 'cmd', pacote: {
        sessaoId: bem.sessaoId, epocaSala: sala.epoca, seq: ++seq, tickCliente: s.tick, cmd,
      } }));
    };
    return { e, enviar, eventos: () => recebidas.flatMap(m => m.t === 'eventos' ? m.eventos : []) };
  }
  const a = entrar('Ana', 'alquimista', 17);
  const bia = entrar('Bia', classeAliado, 20);
  const aliado = bia.e;
  function goblin(id: string, x: number) {
    const o = criarInimigo(obter(CONTEUDO.presets.get('goblin')), id, x, 20, ctx.balance);
    o.xpBase = 100;
    s.entidades.push(o);
    return o;
  }
  function avancar(n: number) { for (let i = 0; i < n; i++) sala.tick(DT_MS); }
  function lancar(alvo: string | { x: number; y: number }, formula: Formula = 'resina') {
    for (let i = 0; i < 2; i++) a.enviar({ t: 'usarHabilidade', id: idFormula(formula), alvo });
    avancar(32);
    return obter(s.bombas?.[0]);
  }
  function detonar() {
    a.enviar({ t: 'movimentoClasse', botao: 2 });
    for (let i = 0; i < 10 && s.bombas?.length; i++) avancar(1);
  }
  return { s, a, aliado, bia, goblin, avancar, lancar, detonar };
}

describe('Autoria do Alquimista na sala do Mundo', () => {
  it('a Resina lançada na célula de um aliado viaja com ele sem exigir seleção por ID', () => {
    const { a, aliado, lancar, avancar } = cena();
    const b = lancar({ x: aliado.x, y: aliado.y });
    expect(b).toMatchObject({ transportada: true, presa: aliado.id, aliadoXp: aliado.id, donoId: a.e.id });
    expect(aliado.retorta?.imbuida).toMatchObject({ a: 'resina', donoId: a.e.id });
    posicionar(aliado, 23, 18);
    avancar(1);
    expect(b).toMatchObject({ x: 23, y: 18 });
  });

  it('a Resina passa pelo aliado em voo, gruda nele ao pisar e cai uma única vez', () => {
    const { s, aliado, lancar, avancar } = cena();
    const b = lancar({ x: 22, y: 20 });
    avancar(30);
    expect(b.fixada).toBe(true);
    expect(aliado.retorta?.imbuida).toBeUndefined();
    expect(s.residuos?.some(r => r.frascoId === b.id)).toBe(true);
    posicionar(aliado, 22, 20);
    avancar(1);
    expect(b).toMatchObject({ transportada: true, presa: aliado.id, aliadoXp: aliado.id });
    expect(b.fixada).toBeUndefined();
    expect(s.residuos?.some(r => r.frascoId === b.id)).toBeFalsy();
    const prazo = aliado.retorta?.imbuida?.ateTick;
    expect(prazo).toBeDefined();
    posicionar(aliado, 23, 20);
    avancar(b.ateTick - s.tick + 5);
    expect(b).toMatchObject({ pousada: true, x: 23, y: 20 });
    expect(b.transportada).toBeUndefined();
    expect(aliado.retorta?.imbuida?.ateTick).toBe(prazo);
  });

  it('Posto dos Mortos reposiciona a carga do servo da passiva e o abate é do Necromante', () => {
    const { s, a, aliado, bia, avancar, lancar, detonar, goblin } = cena(null, 'necromante');
    avancar(2);
    const servo = obter(s.entidades.find(e => e.invocacao?.donoId === aliado.id && e.invocacao.necromancia === 'servo'));
    const b = lancar({ x: servo.x, y: servo.y }, 'eter');
    expect(b).toMatchObject({ transportada: true, presa: servo.id, aliadoXp: aliado.id, donoId: a.e.id });
    const destino = { x: 26, y: 20 };
    bia.enviar({ t: 'movimentoClasse', botao: 1, alvo: destino });
    avancar(3);
    const copia = obter(s.entidades.find(e => e.invocacao?.copiaPostoDe === servo.id));
    expect(servo.invocacao?.posto).toBeUndefined();
    expect(copia.invocacao?.posto).toMatchObject(destino);
    expect(b).toMatchObject({ ...destino, presa: copia.id, transportada: true, aliadoXp: aliado.id });
    const alvo = goblin('vitima', 27);
    alvo.hp = 1;
    detonar();
    expect(alvo.ultimoGolpe?.fonteId).toBe(aliado.id);
    expect(a.eventos()).toContainEqual(expect.objectContaining({ t: 'impacto', fonteId: a.e.id, alvoId: alvo.id }));
    expect(s.bombas?.length ?? 0).toBe(0);
  });

  it('o contato provoca o revide uma vez por inimigo sem causar dano nem participação', () => {
    const { s, a, aliado, goblin, avancar, lancar } = cena();
    const um = goblin('um', 22), dois = goblin('dois', 23);
    const b = lancar({ x: um.x, y: um.y });
    avancar(35);
    expect(b.presa).toBe(um.id);
    for (const o of [um, dois]) {
      expect(o.hp).toBe(o.hpMax);
      expect(o.participacao).toEqual([]);
      expect(o.ia).toMatchObject({ modo: 'perseguindo', alvoId: a.e.id });
      expect(a.eventos().filter(ev => ev.t === 'iaPerseguindo' && ev.id === o.id && ev.alvoId === a.e.id)).toHaveLength(1);
    }
    um.participacao.push({ id: aliado.id, tick: s.tick });
    avancar(2);
    expect(um.ia?.alvoId).toBe(aliado.id);
  });

  it.each([null, 'dupla'])('atribui o abate ao portador, respeitando a partilha do grupo %s', grupo => {
    const { s, a, aliado, goblin, lancar, detonar } = cena(grupo);
    const b = lancar(aliado.id);
    expect(b.transportada).toBe(true);
    const alvo = goblin('vitima', 21);
    alvo.hp = 1;
    // 23/12/2026 (D-235): o XP de um comum, abaixo do teto de um nível por abate; a partilha aparece inteira.
    alvo.xpBase = 10;
    detonar();
    expect(a.eventos()).toContainEqual(expect.objectContaining({ t: 'impacto', fonteId: a.e.id, alvoId: alvo.id }));
    expect(a.eventos()).toContainEqual(expect.objectContaining({ t: 'morreu', id: alvo.id, porId: aliado.id, creditado: aliado.id }));
    expect(alvo.ultimoGolpe?.fonteId).toBe(aliado.id);
    expect(alvo.participacao.map(p => p.id)).toEqual([aliado.id]);
    const orbes = s.objetos.filter(o => o.tipo === 'orbe_xp');
    expect(orbes).toHaveLength(grupo ? 2 : 1);
    const xp = obter(orbes.find(o => o.ref === aliado.id)).valor;
    expect(xp).toBeGreaterThan(0);
    if (grupo) expect(orbes.find(o => o.ref === a.e.id)?.valor).toBeCloseTo(xp * .75);
  });

  it('dar crédito ao aliado preserva o dano da mesma fórmula do Alquimista', () => {
    function atingir(comCredito: boolean) {
      const { a, aliado, goblin, lancar, detonar } = cena();
      const b = lancar(aliado.id);
      if (!comCredito) delete b.aliadoXp;
      const alvo = goblin('vitima', 21);
      alvo.hp = alvo.hpMax = 1000;
      detonar();
      expect(alvo.participacao.map(p => p.id)).toEqual([comCredito ? aliado.id : a.e.id]);
      return alvo.hpMax - alvo.hp;
    }
    const dano = atingir(false);
    expect(dano).toBeGreaterThan(0);
    expect(atingir(true)).toBe(dano);
  });

  it.each([true, false])('após a queda do frasco, revalida o portador presente (%s)', presente => {
    const { s, a, aliado, goblin, lancar, avancar, detonar } = cena();
    const b = lancar(aliado.id);
    avancar(b.ateTick - s.tick + 1);
    expect(b.transportada).toBeFalsy();
    if (!presente) s.entidades.splice(s.entidades.indexOf(aliado), 1);
    const alvo = goblin('vitima', 21);
    alvo.hp = 1;
    detonar();
    const dono = presente ? aliado : a.e;
    expect(alvo.ultimoGolpe?.fonteId).toBe(dono.id);
    expect(s.objetos.filter(o => o.tipo === 'orbe_xp').map(o => o.ref)).toEqual([dono.id]);
  });

  it('a implosão posterior do Éter preserva o crédito do aliado', () => {
    const { s, a, aliado, goblin, lancar, avancar, detonar } = cena();
    lancar(aliado.id, 'eter');
    detonar();
    const alvo = goblin('vitima', 21);
    alvo.hp = 1;
    a.enviar({ t: 'movimentoClasse', botao: 2 });
    for (let i = 0; i < 10 && !alvo.morto; i++) avancar(1);
    expect(alvo.morto).toBe(true);
    expect(s.objetos.filter(o => o.tipo === 'orbe_xp').map(o => o.ref)).toEqual([aliado.id]);
  });
});
