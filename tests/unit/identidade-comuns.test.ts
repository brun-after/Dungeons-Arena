import { describe, expect, it } from 'vitest';
import { alvoAtual, iniciarAcao } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito, type TipoEfeito } from '../../src/combat/registro-efeitos';
import { armadilhaCobre, clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { descreverHabilidade } from '../../src/ui/descrever';
import { comKit, contexto, faseDeTexto } from '../apoio/fases';

const ctx = contexto(faseDeTexto(['##################', ...Array.from({ length: 14 }, () => '#................#'), '##################']));
function obter<T>(x: T | undefined | null): T {
  if (x == null) throw new Error('dado ausente');
  return x;
}
function cena(id: string, semente = 42) {
  const estado = criarEstado({ faseId: ctx.fase.id, semente });
  const eventos: EventoSimulacao[] = [];
  const skill = obter(resolverHabilidade(ctx, id));
  function heroi(nome: string, y: number) {
    const j = comKit(criarJogador(obter(ctx.conteudo.classes.get('mago')), nome, 6, y, ctx.balance), [id]);
    j.hpMax = 2000;
    j.hp = 500;
    j.manaMax = 400;
    j.mana = 200;
    j.autoAtaque = false;
    estado.entidades.push(j);
    return j;
  }
  function bot(nome: string, x: number, y: number) {
    const e = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), nome, x, y, ctx.balance);
    e.hpMax = e.hp = 5000;
    e.controlador = 'local';
    e.autoAtaque = false;
    estado.entidades.push(e);
    return e;
  }
  const j = heroi('j', 7);
  const a = bot('a', 10, 7);
  const u = heroi('u', 8);
  const usar = (mira: string | { x: number; y: number } | undefined = 'a') => {
    expect(iniciarAcao(estado, ctx, j, id, mira, eventos), id).toBe(true);
  };
  const passar = (n: number) => {
    for (let i = 0; i < n; i++) simular(estado, ctx, [], eventos, DT_MS);
  };
  const efeitos = (e: Entidade, tipo: TipoEfeito) => e.efeitos.find(f => f.tipo === tipo && f.ateTick > estado.tick);
  const curas = (e: Entidade) => eventos.filter(t => t.t === 'efeitoResultado').filter(t => t.alvoId === e.id && t.cura > 0);
  const impactos = () => eventos.filter(t => t.t === 'impacto').filter(t => t.habilidadeId === id);
  return { j, a, u, eventos, usar, passar, bot, efeitos, curas, impactos, estado, skill };
}

describe('entrega das comuns auditadas', () => {
  it('aplica o bônus de encontro antes da rolagem da segunda metade', () => {
    const executar = (pct: number) => {
      const c = cena('amarra_gelo');
      const regras = ctx.balance.entrega;
      const local = { ...ctx, balance: { ...ctx.balance, entrega: { ...regras, convergente: { ...regras.convergente, encontroPct: pct } } } };
      c.usar();
      for (let i = 0; i < 95; i++) simular(c.estado, local, [], c.eventos, DT_MS);
      return c.impactos().map(t => t.dano);
    };
    const sem = executar(0), com = executar(ctx.balance.entrega.convergente.encontroPct);
    expect(com).toHaveLength(2);
    expect(com[0]).toBe(sem[0]);
    expect(obter(com[1])).toBeGreaterThan(obter(sem[1]));
  });

  it('solta a seleção hostil travada mesmo após a invisibilidade e preserva a do aliado', () => {
    const c = cena('recuo_psiquico');
    for (const e of [c.a, c.u]) { e.alvoSelecionado = c.j.id; e.alvoTravado = true; }
    expect(alvoAtual(c.estado, ctx, c.a)).toBe(c.j);
    c.usar({ x: 9, y: 7 });
    c.passar(120);
    expect(c.j.x).toBe(9);
    expect(c.a.alvoTravado).toBe(false);
    expect(c.a.alvoSelecionado).toBeNull();
    expect(c.u.alvoSelecionado).toBe(c.j.id);
  });

  it('leva também a cura de afinidade da seta até o regresso', () => {
    const c = cena('projetil_trevas');
    c.usar();
    c.passar(40);
    expect(c.a.hp).toBeLessThan(c.a.hpMax);
    expect(c.j.hp).toBe(500);
    c.passar(50);
    expect(c.curas(c.j)).toHaveLength(1);
    expect(c.j.hp).toBeGreaterThan(500);
  });

  it('o servo do livro lança fogo de longe sem insistir durante a recarga', () => {
    const c = cena('invocar_fogo');
    posicionar(c.a, 9, 7);
    c.usar();
    c.passar(120);
    const servo = obter(c.estado.entidades.find(e => e.invocacao));
    expect(servo.acao?.habilidadeId).toBe('bola_de_fogo');
    expect(Math.abs(servo.x - c.a.x)).toBeGreaterThan(1);
    c.passar(400);
    expect(c.eventos.some(t => t.t === 'efeitoAplicado' && t.tipo === 'queimando' && t.alvoId === c.a.id)).toBe(true);
    expect(c.eventos.some(t => t.t === 'acaoRecusada' && t.atorId === servo.id)).toBe(false);
  });

  it('os espinhos cobrem exatamente a mira em oito direções sem acertar durante a montagem', () => {
    for (const dx of [-4, 0, 4]) for (const dy of [-4, 0, 4]) {
      if (!dx && !dy) continue;
      const c = cena('armadilha_veneno', 3);
      posicionar(c.a, 15, 12);
      const x = c.j.x + dx, y = c.j.y + dy;
      c.usar({ x, y });
      c.passar(100);
      expect(armadilhaCobre(obter(c.estado.armadilhas[0]), x, y)).toBe(true);
      expect(c.impactos()).toHaveLength(0);
      posicionar(c.a, x, y);
      c.passar(1);
      expect(c.efeitos(c.a, 'envenenado')?.pct).toBe(50);
      expect(descreverHabilidade(c.skill).join(' ')).toContain('2×2');
    }
  });
});

describe('decisões de posição e tempo', () => {
  it('brasas expõem a defesa em três pulsos e perdem a sequência se a presa sair', () => {
    const c = cena('campo_fogo');
    c.usar({ x: 10, y: 7 });
    c.passar(60);
    for (const pct of [8,16,24]) {
      expect(c.efeitos(c.a, 'exposto')?.pct).toBe(pct);
      c.passar(60);
    }
    expect(c.efeitos(c.a, 'exposto')?.pct).toBe(24);
    const d = cena('campo_fogo');
    d.usar({ x: 10, y: 7 });
    d.passar(60);
    posicionar(d.a, 14, 7);
    d.passar(60);
    posicionar(d.a, 10, 7);
    d.passar(60);
    expect(d.efeitos(d.a, 'exposto')?.pct).toBe(8);
  });

  it('Tremor arremessa no espaço livre e atordoa na colisão', () => {
    const c = cena('nova_terra');
    posicionar(c.a, 7, 7);
    const livre = c.bot('b', 7, 6);
    c.bot('c', 8, 7);
    c.usar();
    c.passar(32);
    expect(c.efeitos(c.a, 'atordoar')).toBeDefined();
    expect(livre.x).toBe(9);
    expect(c.efeitos(livre, 'atordoar')).toBeUndefined();
  });

  it('conserva o vão central da Muralha nos dois eixos', () => {
    for (const [x, y] of [[10,7], [6,11]] as const) {
      const c = cena('muro_terra');
      posicionar(c.a, 14, 7);
      c.usar({ x, y });
      c.passar(80);
      const muros = obter(c.estado.camposTaticos).filter(f => f.tipo === 'muralha');
      expect(muros.map(m => y === 7 ? m.y-y : m.x-x).sort((a,b) => a-b)).toEqual([-2,-1,1,2]);
      expect(muros.every(m => y === 7 ? m.x === x : m.y === y)).toBe(true);
    }
  });

  it('Sangue roubado só purifica e triplica a cura no limiar da emergência', () => {
    for (const vida of [800, 801]) {
      const c = cena('cura_trevas');
      c.j.hp = vida;
      aplicarEfeito(c.estado, ctx, c.j, construirEfeito('resfriado'), c.a, null, c.eventos);
      c.usar();
      c.passar(60);
      expect(c.j.hp - vida).toBe(vida === 800 ? 15 : 5);
      expect(!!c.efeitos(c.j, 'resfriado')).toBe(vida > 800);
    }
  });

  it('Dentes mantém o puxão e pune só o movimento posterior', () => {
    const c = cena('armadilha_fisico');
    posicionar(c.a, 13, 7);
    c.usar({ x: 10, y: 7 });
    c.passar(100);
    posicionar(c.a, 10, 7);
    c.passar(68);
    expect(c.a.x).toBeLessThan(10);
    posicionar(c.a, 10, 9);
    c.passar(120);
    const sangrou = c.eventos.filter(e => e.t === 'efeitoResultado').filter(e => e.tipo === 'sangrando');
    // O multiplicador entra antes da resistência e do arredondamento.
    expect(sangrou.map(e => e.dano)).toEqual([1, 4, 1]);
  });

  it('a Mina queima vizinhos sem repetir a parcela de vida nem atingir o aliado', () => {
    const c = cena('armadilha_fogo');
    posicionar(c.a, 11, 7);
    const perto = c.bot('b', 10, 6), fora = c.bot('c', 12, 7);
    posicionar(c.u, 9, 6);
    c.usar({ x: 10, y: 7 });
    c.passar(100);
    posicionar(c.a, 10, 7);
    c.passar(1);
    expect(c.efeitos(perto, 'queimando')).toBeDefined();
    expect(perto.hp).toBeLessThan(5000);
    expect(perto.hp).toBeGreaterThan(c.a.hp);
    expect(fora.hp).toBe(5000);
    expect(c.u.hp).toBe(500);
  });

  it('Fio elétrico percorre dois vizinhos e leva a origem de cada salto ao cliente', () => {
    const c = cena('armadilha_raio');
    posicionar(c.a, 11, 7);
    const b = c.bot('b', 10, 5), d = c.bot('d', 10, 2), f = c.bot('f', 12, 1);
    c.usar({ x: 10, y: 7 });
    c.passar(100);
    posicionar(c.a, 10, 7);
    c.passar(1);
    const cargas = c.eventos.filter(e => e.t === 'efeitoAplicado').filter(e => e.tipo === 'eletrizado');
    expect(cargas.map(e => [e.alvoId, e.saltoDeId])).toEqual([['a', undefined], ['b','a'], ['d','b']]);
    expect(c.efeitos(b, 'atordoar')).toBeDefined();
    expect(c.efeitos(d, 'atordoar')).toBeDefined();
    expect(c.efeitos(f, 'eletrizado')).toBeUndefined();
  });

  it('o Pavio explode onde o portador está ao vencer a contagem', () => {
    const c = cena('marca_fogo');
    const junto = c.bot('b', 10, 11), longe = c.bot('c', 12, 7);
    c.usar();
    c.passar(130);
    posicionar(c.a, 10, 10);
    c.passar(100);
    expect(junto.hp).toBeLessThan(5000);
    expect(junto.hp).toBeGreaterThan(c.a.hp);
    expect(longe.hp).toBe(5000);
  });

  it('um só foco de esporos silencia inclusive quem entrou depois do impacto', () => {
    const c = cena('fragmentos_veneno');
    const b = c.bot('b', 14, 7);
    c.usar();
    c.passar(100);
    expect(c.estado.camposTaticos).toHaveLength(1);
    expect(c.efeitos(b,'silenciar')).toBeUndefined();
    posicionar(b, 10, 6);
    c.passar(30);
    expect(c.efeitos(b,'silenciar')).toBeDefined();
    c.passar(150);
    expect(c.estado.camposTaticos).toHaveLength(0);
  });

  it('só a liberação deliberada de Sorver brasa após três acertos dá escudo', () => {
    const c = cena('fio_fogo');
    c.usar();
    c.passar(148);
    const n = obter(c.j.canal?.brasas);
    expect(n).toBeGreaterThanOrEqual(3);
    expect(clonarEstado(c.estado).entidades[0]?.canal?.brasas).toBe(n);
    c.usar();
    expect(c.efeitos(c.j, 'escudo')?.valor).toBe(2*n);
    for (const t of [65, 190]) {
      const d = cena('fio_fogo');
      d.usar();
      d.passar(t);
      if (d.j.canal) d.usar();
      expect(d.efeitos(d.j, 'escudo')).toBeUndefined();
    }
  });
});

describe('sustento durante os feixes', () => {
  it('Drenar vida paga a cura fixa uma vez e devolve 70% da perda efetiva por pulso', () => {
    const c = cena('dreno_trevas');
    c.usar();
    c.passar(180);
    const perda = c.impactos().reduce((s,x) => s + Math.round(obter(x.danoEfetivo) * .7), 0);
    expect(perda).toBeGreaterThan(0);
    expect(c.j.hp - 500).toBe(4 + perda);
    expect(c.eventos.filter(e => e.t === 'efeitoAplicado' && e.tipo === 'marcado')).toHaveLength(1);
  });

  it('a luz sustenta os próximos sem reaplicar a consagração, e respeita a saída do aliado', () => {
    const c = cena('feixe_sagrado');
    c.usar();
    c.passar(110);
    const junto = c.u.hp;
    expect(junto).toBeGreaterThan(500);
    posicionar(c.u, 14, 12);
    c.passar(120);
    expect(c.u.hp).toBe(junto);
    expect(c.impactos().filter(e => e.dano > 0).length).toBe(c.j.hp - 500);
    expect(c.eventos.filter(e => e.t === 'efeitoAplicado' && e.tipo === 'consagrado')).toHaveLength(1);
  });

  it.each(['feixe_sagrado', 'dreno_trevas'])('%s não cria vida a partir de dano absorvido', id => {
    const c = cena(id);
    aplicarEfeito(c.estado, ctx, c.a, construirEfeito('escudo', { valor: 5000, duracaoMs: 5000 }), c.a, null, c.eventos);
    c.usar();
    c.passar(220);
    expect(c.j.hp).toBe(500);
    expect(c.impactos().some(e => (e.absorvidoEscudo ?? 0) > 0)).toBe(true);
  });
});
