// Marco 26 (26/10/2026, D-113): os enfeites que quebram. Nascem nos modos com objetos, não bloqueiam, quebram com o
// básico mirado na célula, com área e com projétil (só do lado do jogador) e soltam um saque determinístico.

import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { criarBomba, processarBombas } from '../../src/combat/alquimista/bombas';
import { movimentoRetorta } from '../../src/combat/alquimista/comandos';
import { FORMULAS, idFormula } from '../../src/combat/alquimista/tipos';
import { OBSTACULO } from '../../src/world/geografia';
import { quebrarEm, quebravelEm, saqueDe } from '../../src/combat/quebraveis';
import type { Comando } from '../../src/core/comandos';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { svgDoItem } from '../../src/data/arte-item';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import type { Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { contextoDaFase, estadoInicialDaFase, faseOficialOuGerada, faseSeguinte } from '../../src/save/fases-campanha';
import { TIPOS_DECORACAO } from '../../src/world/decoracao';
import { FIM_RECONSTRUCAO, INICIO_RECONSTRUCAO } from '../../src/world/reconstrucao';
import { processarObjetosDoMundo } from '../../src/mundo/objetos-mundo';
import { passavel } from '../../src/world/fase';
import { novoObjeto } from '../../src/world/objetos';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null, nome: string): T {
  if (v === undefined || v === null) throw new Error(`${nome} ausente`);
  return v;
}

function cenario(classeId = 'guerreiro', modo = 'campanha') {
  const ctx = contexto(faseDeTexto(SALA_ABERTA), BALANCE_PADRAO, modo);
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const classe = obter(CONTEUDO.classes.get(classeId), 'classe');
  estado.entidades.push(criarJogador(classe, 'j', 3, 5, BALANCE_PADRAO));
  const eventos: EventoSimulacao[] = [];
  const j = (): Entidade => obter(buscarEntidade(estado, 'j'), 'j');
  const tick = (...cmds: Comando[]) => {
    simular(estado, ctx, cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS);
  };
  const avancar = (n: number) => {
    for (let i = 0; i < n; i++) tick();
  };
  const barril = (x: number, y: number) => {
    const o = novoObjeto(`q:${x},${y}`, 'quebravel', x, y, { ref: 'barril' });
    estado.objetos.push(o);
    return o;
  };
  return { ctx, estado, eventos, j, tick, avancar, barril };
}

it('a Explosão do Mago espalha os escombros do próprio impacto', () => {
  const c = cenario('mago');
  comKit(c.j(), ['explosao']);
  const barril = c.barril(6,5);
  c.tick({ t:'usarHabilidade', id:'explosao', alvo:{x:5,y:5} });
  c.avancar(90);
  expect(barril.abertoTick).toBeGreaterThan(0);
  expect(c.estado.objetos.some(o => o.tipo==='destrocos' && o.x>6 && o.destrocos)).toBe(true);
});

describe('detonações do Alquimista no cenário', () => {
  it.each(FORMULAS)('%s quebra um barril com X mesmo sem inimigo e sem atingir o que está fora do raio', f => {
    const c = cenario('alquimista');
    const id = idFormula(f);
    comKit(c.j(), [id]);
    const perto = c.barril(5, 5), longe = c.barril(9, 5);
    const usar = { t: 'usarHabilidade', id, alvo: { x: 7, y: 5 } } as const;
    c.tick(usar, usar);
    for (let i=0; i<40 && !c.estado.bombas?.length; i++) c.tick();
    c.avancar(15);
    expect(perto.abertoTick).toBe(0);
    c.tick({ t: 'movimentoClasse', botao: 2 });
    expect(c.eventos.filter(ev => ev.t === 'quebrou')).toMatchObject([{ objetoId: perto.objetoId, porId: 'j' }]);
    expect(longe.abertoTick).toBe(0);
    expect(perto.reacao).toBe(f === 'fulminato' ? 'fogo' : f === 'oleo' ? 'gelo' : undefined);
  });

  it('a mistura explode no aliado e só quebra objetos no destino, inclusive quando o Éter implode depois', () => {
    const c = cenario('alquimista');
    const g = criarJogador(obter(CONTEUDO.classes.get('guerreiro'), 'classe'), 'g', 4, 5, c.ctx.balance);
    g.equipe = c.j().equipe;
    c.estado.entidades.push(g);
    const origem = c.barril(4, 4), destino = c.barril(8, 4);
    const a = { t: 'usarHabilidade', id: idFormula('resina'), alvo: g.id } as const;
    c.tick(a, { ...a, id: idFormula('eter') }, a);
    c.avancar(40);
    g.x = 8;
    c.tick({ t: 'movimentoClasse', botao: 2 });
    expect(destino.abertoTick).toBeGreaterThan(0);
    expect(origem.abertoTick).toBe(0);
    const novo = c.barril(9, 5);
    c.tick({ t: 'movimentoClasse', botao: 2 });
    expect(novo.abertoTick).toBeGreaterThan(0);
    expect(c.eventos.filter(ev => ev.t === 'quebrou')).toHaveLength(2);
  });

  it('só X quebra o cenário e respeita cobertura, posição fracionária e uma única coleta por árvore', () => {
    const c = cenario('alquimista', 'mundo');
    const mapa = SALA_ABERTA.slice();
    mapa[5] = '#.....#....#';
    const fase = faseDeTexto(mapa);
    const obstaculos = new Uint8Array(fase.largura * fase.altura);
    obstaculos[4 * fase.largura + 5] = OBSTACULO.arvore;
    const ctx = { ...c.ctx, fase: { ...fase, obstaculos } };
    const coberto = c.barril(7, 5), fora = c.barril(3, 5), dentro = c.barril(5, 7);
    c.estado.tick = 20;
    for (let i=0; i<2; i++) {
      const b = obter(criarBomba(c.estado, ctx, c.j(), 'eter', undefined, dentro), 'bomba');
      b.x = 5.2; b.y = 5; b.vx = b.vy = 0; b.pousada = true;
      b.desdeTick = 0; b.ateTick = c.estado.tick;
    }
    processarBombas(c.estado, ctx, c.eventos);
    expect(dentro.abertoTick).toBe(0);
    expect(movimentoRetorta(c.estado,ctx,c.j(),2,c.eventos)).toBe(true);
    processarBombas(c.estado, ctx, c.eventos);
    expect(coberto.abertoTick).toBe(0);
    expect(fora.abertoTick).toBe(0);
    expect(dentro.abertoTick).toBe(20);
    expect(c.estado.objetos.filter(o => o.ref === 'fonte_natural')).toMatchObject([{ x: 5, y: 4, abertoTick: 20 }]);
    expect(c.eventos.filter(ev => ev.t === 'quebrou')).toHaveLength(2);
  });
});

describe('madeiras da fogueira', () => {
  const madeiras = ['madeira_murcha', 'madeira_lunar', 'madeira_cantante'];

  it('distingue as quatro madeiras no inventário e explica o uso no fogo', () => {
    const desenhos = new Set<string>();
    for (const id of ['madeira_antiga', ...madeiras]) {
      const item = obter(CONTEUDO.itens.get(id), id);
      expect(item.tipo).toBe('material');
      expect(item.descricao).toContain('fogueira');
      desenhos.add(svgDoItem(item.icone));
    }
    expect(desenhos.size).toBe(4);
  });

  it('a árvore dá madeira especial junto da colheita normal, sem repetir a coleta nem gastar a sorte do combate', () => {
    const c = cenario('guerreiro', 'mundo');
    const { largura, altura } = c.ctx.fase;
    const obstaculos = new Uint8Array(largura * altura).fill(OBSTACULO.arvore);
    const ctx = { ...c.ctx, fase: { ...c.ctx.fase, obstaculos }, modo: { ...c.ctx.modo, perigo: 'perigoso' as const } };
    const antes = { ...c.estado.rng };
    const vistas = new Set<string>();
    for (let y = 1; y < altura - 1; y++) for (let x = 1; x < largura - 1; x++) {
      const eventos: EventoSimulacao[] = [];
      expect(quebrarEm(c.estado, ctx, [{ x, y }, { x, y }], c.j(), eventos)).toBe(1);
      const coleta = eventos.filter(ev => ev.t === 'coletado');
      if (!coleta.length) continue;
      expect(['lenha', 'madeira_antiga']).toContain(coleta[0]?.itemId);
      expect(coleta.length).toBeLessThanOrEqual(2);
      if (coleta[1]) {
        expect(coleta[1].qtd).toBe(coleta[0]?.qtd);
        vistas.add(coleta[1].itemId);
      }
    }
    expect(vistas).toEqual(new Set(madeiras));
    const bolsa = obter(c.j().bolsa, 'bolsa');
    for (const id of madeiras) expect(bolsa.mochila.some(i => i.itemId === id)).toBe(true);
    expect(c.estado.rng).toEqual(antes);
  });
});

describe('quebráveis', () => {
  it('os tipos do balance existem e o saque é determinístico e dentro da tabela', () => {
    const q = BALANCE_PADRAO.quebraveis;
    for (const t of q.tipos) expect(TIPOS_DECORACAO as readonly string[]).toContain(t);
    const ctx = contexto(faseDeTexto(SALA_ABERTA));
    const vistos = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const s = saqueDe(ctx, 'gerada-3', `q:${i},${i * 3}`);
      expect(saqueDe(ctx, 'gerada-3', `q:${i},${i * 3}`)).toEqual(s);
      vistos.add(s.tipo);
      if (s.tipo === 'ouro') {
        expect(s.ouro).toBeGreaterThanOrEqual(q.ouroMin);
        expect(s.ouro).toBeLessThanOrEqual(q.ouroMax);
      } else expect(s.ouro).toBe(0);
    }
    expect(vistos).toEqual(new Set(Object.keys(q.saque)));
  });

  it('nascem dos enfeites da fase com tema só nos modos com objetos, sem bloquear a passagem', () => {
    // Procura, nas primeiras fases geradas da campanha, uma com quebráveis.
    let ref = faseSeguinte({ tipo: 'oficial', id: 'fase-02' });
    let achou = false;
    for (let n = 0; n < 8 && ref && !achou; n++, ref = faseSeguinte(ref)) {
      const r = contextoDaFase(CONTEUDO, faseOficialOuGerada(ref, CONTEUDO));
      if (!r.ok) continue;
      const quebraveis = estadoInicialDaFase(r.ctx).objetos.filter((o) => o.tipo === 'quebravel');
      if (quebraveis.length === 0) continue;
      achou = true;
      for (const o of quebraveis) {
        expect(BALANCE_PADRAO.quebraveis.tipos).toContain(o.ref);
        expect(passavel(r.ctx.fase, o.x, o.y)).toBe(true);
        expect(o.objetoId).toBe(`q:${o.x},${o.y}`);
      }
      // Sem objetos de fase (a arena), nenhum.
      const arena = estadoInicialDaFase({ ...r.ctx, modo: { ...r.ctx.modo, objetosDeFase: false } });
      expect(arena.objetos.some((o) => o.tipo === 'quebravel')).toBe(false);
    }
    expect(achou).toBe(true);
  });

  it('o básico mirado na célula quebra o barril vizinho; andar por cima não quebra', () => {
    const c = cenario();
    c.barril(4, 5);
    c.barril(3, 6);
    c.tick({ t: 'ataqueBasico', alvo: { x: 4, y: 5 } });
    c.avancar(60);
    expect(quebravelEm(c.estado, 4, 5)).toBeUndefined();
    const ev = c.eventos.find((e) => e.t === 'quebrou');
    expect(ev).toMatchObject({ forma: 'barril', x: 4, y: 5, porId: 'j' });
    // Anda por cima do outro (não bloqueia, não quebra) e não o recolhe.
    c.tick({ t: 'irPara', x: 3, y: 8 });
    c.avancar(120);
    expect(c.j().y).toBe(8);
    expect(quebravelEm(c.estado, 3, 6)).toBeDefined();
  });

  it('só aceita outro golpe depois de reunir o último fragmento', () => {
    const c = cenario();
    const barril = c.barril(4, 5);
    const golpear = () => quebrarEm(c.estado, c.ctx, [barril], c.j(), c.eventos);
    expect(golpear()).toBe(1);
    for (const idade of [INICIO_RECONSTRUCAO - 1, INICIO_RECONSTRUCAO, FIM_RECONSTRUCAO - 1]) {
      c.estado.tick = barril.abertoTick + idade;
      processarObjetosDoMundo(c.estado, c.ctx);
      expect(golpear()).toBe(0);
    }
    c.estado.tick = barril.abertoTick + FIM_RECONSTRUCAO;
    processarObjetosDoMundo(c.estado, c.ctx);
    expect(golpear()).toBe(1);
  });

  it('o protocolo aceita o básico mirado numa célula', () => {
    expect(lerComando({ t: 'ataqueBasico', alvo: { x: 4, y: 5 } })).toEqual({ t: 'ataqueBasico', alvo: { x: 4, y: 5 } });
    expect(lerComando({ t: 'ataqueBasico', alvo: { x: 'a' } })).toBeNull();
  });

  it('a área quebra o que pega; o monstro não quebra', () => {
    const c = cenario();
    c.barril(6, 5);
    c.barril(6, 6);
    const n = quebrarEm(c.estado, c.ctx, [{ x: 6, y: 5 }, { x: 6, y: 6 }, { x: 7, y: 7 }], c.j(), []);
    expect(n).toBe(2);
    c.barril(8, 8);
    const monstro = criarInimigo(obter(CONTEUDO.presets.get('goblin'), 'goblin'), 'm', 8, 7, BALANCE_PADRAO);
    expect(quebrarEm(c.estado, c.ctx, [{ x: 8, y: 8 }], monstro, [])).toBe(0);
  });

  it('o projétil do jogador quebra o barril no caminho e para nele', () => {
    const c = cenario('arqueiro');
    comKit(c.j());
    c.barril(6, 5);
    c.tick({ t: 'ataqueBasico', alvo: { x: 8, y: 5 } });
    c.avancar(60);
    expect(quebravelEm(c.estado, 6, 5)).toBeUndefined();
    expect(c.eventos.some((e) => e.t === 'projetilFim' && e.motivo === 'acertou')).toBe(true);
  });

  // Correção de 31/10/2026: o básico do Necromante é um solo; o pulso dele quebra o que cobre.
  it('o solo amaldiçoado do Necromante quebra o barril', () => {
    const c = cenario('necromante');
    comKit(c.j());
    c.barril(5, 5);
    c.tick({ t: 'ataqueBasico', alvo: { x: 5, y: 5 } });
    c.avancar(120);
    expect(quebravelEm(c.estado, 5, 5)).toBeUndefined();
    expect(c.eventos.find((e) => e.t === 'quebrou')).toMatchObject({ forma: 'barril', porId: 'j' });
  });

  it('o saque nasce onde o barril estava (ou numa vizinha)', () => {
    const c = cenario();
    // Quebra vários até sair algum saque.
    for (let x = 2; x <= 9; x++) c.barril(x, 2);
    quebrarEm(c.estado, c.ctx, Array.from({ length: 8 }, (_, i) => ({ x: 2 + i, y: 2 })), c.j(), c.eventos);
    const surgiram = c.eventos.filter((e) => e.t === 'objetoSurgiu');
    expect(surgiram.length).toBeGreaterThan(0);
    for (const s of surgiram) expect(Math.abs(s.y - 2)).toBeLessThanOrEqual(1);
  });
});
