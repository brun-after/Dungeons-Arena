// Marco 40 (13/11/2026, D-164): o movimento da classe — o alcance que cresce com o nível, as viagens limitadas por
// espaço e tempo (o bônus sai ao atacar ou ser atingido), o salto do Guerreiro, os telhados, a imunidade ao chão e o
// Posto dos Mortos.
import { describe, expect, it } from 'vitest';
import { alvoOfensivoValido, fonteDaHabilidade } from '../../src/combat/acao';
import { aplicarImpacto } from '../../src/combat/golpe';
import { alcanceNoNivel, atravessaCorpos, fatorDeVelocidade, movimentoAtivo, movimentosLiberados, noAr, parametros, postoDormente } from '../../src/combat/movimento-classe';
import { velocidadeDeViagem } from '../../src/world/movimento';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { lerComando } from '../../src/arena/protocolo';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { clonarEntidade, posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { carregarFase } from '../../src/world/fase';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const obter = <T,>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('ausente');
  return v;
};
const ctx = contexto(faseDeTexto(SALA_ABERTA));
const viagem = 1 + ctx.balance.movimentoClasse.viagemPct / 100;

function cena(classe: string, nivel = 1, c = ctx) {
  const estado = criarEstado({ semente: 3, faseId: c.fase.id });
  const j = criarJogador(obter(CONTEUDO.classes.get(classe)), 'j', 2, 5, c.balance);
  j.nivel = nivel;
  estado.entidades.push(j);
  const eventos: EventoSimulacao[] = [];
  const passo = (cmds: Comando[] = [], ms = DT_MS) => {
    for (let t = 0; t < ms; t += DT_MS) {
      simular(estado, c, t === 0 ? cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })) : [], eventos, DT_MS);
    }
  };
  const orc = (x: number, y: number) => {
    const o = criarInimigo(obter(CONTEUDO.presets.get('orc')), `o${x}${y}`, x, y, c.balance);
    estado.entidades.push(o);
    return o;
  };
  return { estado, j, eventos, passo, orc };
}
const modo = (e: Entidade) => e.movimentoClasse?.modo?.tipo;
const golpear = (c: ReturnType<typeof cena>, alvo: Entidade, de: Entidade) => {
  const hab = obter(habilidadeDoAtor(ctx, de, de.ataqueBasico));
  aplicarImpacto(c.estado, ctx, alvo, { acaoId: 1, fonte: { ...fonteDaHabilidade(de, ctx, 0, hab), d20Minimo: 20 }, hab, indice: 0 }, c.eventos);
  return hab;
};

describe('movimento da classe (D-164)', () => {
  it('três mecânicas por classe, todas no nível 1 (D-167); a de longa distância cobre 10 células no 1 e 20 no 100', () => {
    for (const classe of ['mago', 'arqueiro', 'guerreiro', 'necromante', 'aventureiro']) {
      const lista = obter(CONTEUDO.movimentos.get(classe));
      // Marco 40 (14/11/2026): as três liberadas desde o nível 1 (D-167). Marco 61 (D-223): a do Druida é a Disparada.
      expect(lista.map((m) => m.nivel)).toEqual([1, 1, 1]);
      const longa = obter(lista[0]);
      expect(['voo', 'tirolesa', 'salto', 'nevoa', 'marcha']).toContain(longa.tipo);
      // 15/11/2026: o salto parado cobre 5; a corrida ou a Arremetida somam `extensao` (o máximo continua 10 a 20).
      const extra = longa.tipo === 'salto' ? ctx.balance.movimentoClasse.salto.extensao : 0;
      expect(alcanceNoNivel(parametros(longa, 1), 1) + extra).toBe(10);
      expect(alcanceNoNivel(parametros(longa, 55), 55) + extra).toBe(15);
      expect(alcanceNoNivel(parametros(longa, 100), 100) + extra).toBe(20);
    }
    const { j, passo } = cena('mago', 1);
    expect(movimentosLiberados(ctx, j)).toHaveLength(3);
    expect(movimentoAtivo(ctx, j)?.id).toBe('voo_arcano');
    passo([{ t: 'trocarMovimento' }]);
    expect(movimentoAtivo(ctx, j)?.id).toBe('acelerar');
  });

  it('o Voo Arcano dura o tempo de andar o alcance, sem limite de dano, e perde a velocidade ao atacar', () => {
    const c = cena('mago');
    const { j, eventos, passo } = c;
    passo([{ t: 'movimentoClasse' }]);
    expect(modo(j)).toBe('voo');
    expect(noAr(j)).toBe(true);
    expect(fatorDeVelocidade(ctx, j)).toBeCloseTo(viagem);
    const m = obter(j.movimentoClasse?.modo);
    const duracaoS = ((m.ateTick ?? 0) - m.desdeTick) * DT_MS / 1000;
    expect(duracaoS).toBeGreaterThan(1);
    expect(duracaoS).toBeLessThan(6);
    c.orc(4, 5);
    passo([{ t: 'ataqueBasico', alvo: 'o45' }]);
    expect(eventos.some((e) => e.t === 'acaoRecusada' && e.motivo === 'movimento')).toBe(false);
    passo([], 1500);
    expect(eventos.some((e) => e.t === 'movimentoClasse' && e.fase === 'perdeu')).toBe(true);
    expect(fatorDeVelocidade(ctx, j)).toBe(1);
    passo([], 6000);
    expect(modo(j)).toBeUndefined();
  });

  it('pousa mesmo entre centros de células quando há piso para o corpo', () => {
    const { j, eventos, passo } = cena('mago');
    passo([{ t: 'movimentoClasse' }]);
    j.px = j.x + 0.25;
    passo([{ t: 'movimentoClasse' }]);
    expect(modo(j)).toBeUndefined();
    expect(eventos.some(e => e.t === 'movimentoClasse' && e.fase === 'recusado')).toBe(false);
  });

  it('o golpe de perto, do chão, não alcança quem voa', () => {
    const c = cena('mago');
    const o = c.orc(3, 5);
    c.j.movimentoClasse = { ativo: 'voo_arcano', cargas: {}, modo: { tipo: 'voo', id: 'voo_arcano', desdeTick: 0, ateTick: 9999 } };
    const hp = c.j.hp;
    expect(golpear(c, c.j, o).politicaImpacto).toBe('contato');
    expect(c.j.hp).toBe(hp);
    expect(c.eventos.some((e) => e.t === 'esquivou')).toBe(true);
  });

  it('voando, sobe no telhado; não pousa lá, e quando o voo acaba desce fora dele', () => {
    const mapa = ['##########', '#........#', '#...##...#', '#...##...#', '#........#', '##########'];
    const fase = carregarFase({ id: 't', nome: 't', ordem: 1, tipo: 'campanha', mapa, spawns: [{ x: 1, y: 1 }], telhados: [{ x: 4, y: 2, largura: 2, altura: 2, revela: 'perto', estilo: 'telha' }] });
    const c = contexto(fase);
    const { j, eventos, passo } = cena('mago', 1, c);
    j.movimentoClasse = { ativo: 'voo_arcano', cargas: {}, modo: { tipo: 'voo', id: 'voo_arcano', desdeTick: 0, ateTick: 99_999 } };
    posicionar(j, 2, 2);
    passo([{ t: 'mover', dir: 'E', dx: 1000, dy: 0 }], 500);
    passo([{ t: 'mover', dir: 'parado' }]);
    expect(j.x).toBeGreaterThanOrEqual(4);
    expect(j.x).toBeLessThanOrEqual(5);
    passo([{ t: 'movimentoClasse' }]);
    expect(modo(j)).toBe('voo');
    expect(eventos.some((e) => e.t === 'movimentoClasse' && e.motivo === 'pouso')).toBe(true);
    obter(obter(j.movimentoClasse).modo).ateTick = 0;
    passo();
    expect(modo(j)).toBeUndefined();
    expect(fase.celulas[j.y * fase.largura + j.x]).not.toBe(fase.celulas[2 * fase.largura + 4]);
  });

  it('a Chegada só corrige o rumo na ancoragem seguinte e limita a curva a 60 graus', () => {
    const { j, passo } = cena('arqueiro');
    passo([{ t: 'movimentoClasse', dx: 1000, dy: 0 }]);
    passo([{ t: 'mover', dir: 'S', dx: 0, dy: 1000 }], 520);
    expect(j.movimentoClasse?.modo?.rumoX).toBeCloseTo(0.5);
    expect(j.movimentoClasse?.modo?.rumoY).toBeCloseTo(Math.sqrt(3) / 2);
    expect(j.py).toBeGreaterThan(5);
  });

  it('a Chegada mantém o rumo no mesmo arco e para na parede', () => {
    const { j, passo } = cena('arqueiro');
    passo([{ t: 'movimentoClasse', dx: 1000, dy: 0 }]);
    expect(modo(j)).toBe('tirolesa');
    passo([{ t: 'mover', dir: 'S', dx: 0, dy: 1000 }], 200);
    expect(j.y).toBe(5);
    passo([{ t: 'mover', dir: 'parado' }], 1500);
    expect(modo(j)).toBeUndefined();
    expect(j.x).toBe(10);
    expect(j.y).toBe(5);
  });

  it('o Salto de Guerra cai o mais longe que cabe e atordoa os inimigos em volta da queda', () => {
    const c = cena('guerreiro');
    const perto = c.orc(8, 4);
    const longe = c.orc(5, 9);
    c.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0 }]);
    expect(modo(c.j)).toBe('salto');
    expect(noAr(c.j)).toBe(true);
    // O voo acompanha a corrida: entra no ar devagar e cai antes de o atordoamento (1 s) acabar.
    for (let i = 0; i < 400 && modo(c.j); i++) c.passo([], DT_MS);
    expect(modo(c.j)).toBeUndefined();
    // 15/11/2026: parado, o salto cobre só 5 células (de x=2 a x=7).
    expect(c.j.x).toBe(7);
    expect(perto.efeitos.some((f) => f.tipo === 'atordoar')).toBe(true);
    expect(longe.efeitos.some((f) => f.tipo === 'atordoar')).toBe(false);
  });

  it('o Salto de Guerra ganha de 1 a 5 células com a Marcha (metade da corrida dá tudo) e 5 no fim da Arremetida', () => {
    const alcanca = (antes: (c: ReturnType<typeof cena>) => void) => {
      const c = cena('guerreiro');
      antes(c);
      c.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0, botao: 2 }]);
      c.passo([], 3000);
      return c.j.x;
    };
    const marcha = (c: ReturnType<typeof cena>, ms: number) => {
      c.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0, botao: 1 }]);
      expect(modo(c.j)).toBe('marcha');
      c.passo([], ms);
    };
    // A sala vai até x=10 (de x=2 são 8 células), então o máximo (5+5) aparece cortado na parede.
    expect(alcanca(() => undefined)).toBe(7);
    expect(alcanca((c) => { marcha(c, DT_MS); })).toBe(8);
    expect(alcanca((c) => { marcha(c, 3000); })).toBe(10);
    expect(alcanca((c) => { c.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0, botao: 0 }]); })).toBe(10);
  });

  it('o voo do Salto de Guerra acompanha a corrida: parado é mais lento que ela, depois de correr é um pouco mais rápido', () => {
    const veloz = (corre: boolean) => {
      const c = cena('guerreiro');
      if (corre) {
        c.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0, botao: 1 }]);
        c.passo([], 3000);
      }
      c.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0, botao: 2 }]);
      return obter(obter(c.j.movimentoClasse).modo).velocidade ?? 0;
    };
    const base = veloz(false);
    const c = cena('guerreiro');
    const corrida = velocidadeDeViagem(c.j, c.estado, ctx) * viagem;
    expect(base).toBeLessThan(corrida);
    expect(veloz(true)).toBeGreaterThan(corrida);
    expect(veloz(true)).toBeLessThan(corrida * 1.5);
  });

  const v: Comando = { t: 'movimentoClasse', botao: 1, dx: 1, dy: 0 };
  const x: Comando = { ...v, botao: 2 };
  const shift: Comando = { t: 'movimentoClasse', botao: 0 };
  const campo = contexto(faseDeTexto(['#'.repeat(80), ...Array<string>(10).fill('#' + '.'.repeat(78) + '#'), '#'.repeat(80)]));

  it('corre como o animal de 1 sem atacar, atropelar ou alertar o monstro', () => {
    const c = cena('aventureiro');
    const o = c.orc(3, 5);
    const hp = o.hp;
    const bolsa = obter(c.j.bolsa);
    bolsa.barra[0] = 'forma_cervo';
    c.passo([shift], 400);
    expect(c.j.movimentoClasse?.modo?.astral).toBe('cervo');
    expect(atravessaCorpos(c.j)).toBe(true);
    expect(fatorDeVelocidade(ctx, c.j)).toBeGreaterThan(1);
    expect(o.hp).toBe(hp);
    expect(o.ia?.alvoId).toBeNull();
    expect(alvoOfensivoValido(c.estado, ctx, o, c.j)).toBe(false);
    expect(c.j.formaCorpo).toBeFalsy();
  });

  it('dois saltos no total, uma carga e impulso do outro animal, exceto na quimera', () => {
    for (const forma of [null, 'revoada', 'urso', 'quimera'] as const) {
      const c = cena('aventureiro', 1, campo);
      const bolsa = obter(c.j.bolsa);
      bolsa.barra[0] = 'forma_revoada';
      bolsa.barra[1] = 'forma_urso';
      c.j.formaCorpo = forma === 'quimera' ? 'urso' : forma;
      if (forma === 'quimera') c.j.formaDoador = 'revoada';
      c.passo([v], 250);
      expect(noAr(c.j)).toBe(true);
      c.passo([v]);
      const m = obter(c.j.movimentoClasse?.modo);
      expect(m.saltosV).toBe(2);
      expect(m.alturaInicial).toBeGreaterThan(0);
      expect(m.impulso).toBe(forma === 'quimera' ? undefined : forma === 'revoada' ? 'urso' : 'revoada');
      c.passo([v]);
      expect(c.j.movimentoClasse?.modo?.desdeTick).toBe(m.desdeTick);
      expect(c.j.movimentoClasse?.cargas.salto_druida).toHaveLength(1);
      c.passo([], 900);
      expect(noAr(c.j)).toBe(false);
    }
  });

  it('X recusa a 3 células sem gastar carga, mas pode começar a 5 no ar', () => {
    const c = cena('aventureiro', 1, campo);
    const o = c.orc(5, 5);
    c.passo([x]);
    expect(c.j.movimentoClasse?.cargas.esquiva).toBeUndefined();
    c.passo([v], 100);
    posicionar(o, c.j.x + 5, 5);
    c.passo([x]);
    expect(c.j.movimentoClasse?.modo?.apoioId).toBe(o.id);
  });

  it.each([[1, 3], [22, 6], [50, 10], [100, 10]])('nível %i suporta %i apoios distintos', (nivel, total) => {
    const c = cena('aventureiro', nivel, campo);
    for (let i = 0; i < 11; i++) c.orc(4 + 5 * i, 5).arquetipo = 'boneco';
    c.passo([x]);
    let mais = 0;
    for (let i = 0; i < 300 && noAr(c.j); i++) {
      const ids = c.j.movimentoClasse?.modo?.atingidos ?? [];
      expect(new Set(ids).size).toBe(ids.length);
      mais = Math.max(mais, ids.length);
      c.passo();
    }
    expect(mais).toBe(total);
    expect(noAr(c.j)).toBe(false);
  });

  it('V atravessa o intervalo de 6 células sem reiniciar a contagem do X', () => {
    for (const usar of [false, true]) {
      const c = cena('aventureiro', 1, campo);
      for (const i of [4, 10, 15, 20]) c.orc(i, 5).arquetipo = 'boneco';
      c.passo([x], 150);
      c.passo(usar ? [v] : [], 2300);
      expect(c.j.x).toBe(usar ? 16 : 5);
    }
  });

  it('cada apoio entra em perseguição, salvo ao iniciar sob Shift', () => {
    for (const sigilo of [false, true]) {
      const c = cena('aventureiro', 1, campo);
      c.j.formaCorpo = 'tatu';
      const o = c.orc(4, 5);
      if (sigilo) {
        c.passo([shift]);
        const m = obter(c.j.movimentoClasse?.modo);
        expect(m.astral).toBe('tatu');
        m.ateTick = c.estado.tick + 2;
      }
      c.passo([x], 390);
      expect(o.ia?.modo === 'perseguindo').toBe(!sigilo);
      expect(o.ia?.alvoId).toBe(sigilo ? null : 'j');
      expect(c.j.movimentoClasse?.modo?.atingidos).toEqual([o.id]);
      expect(o.efeitos.some(f => f.tipo === 'atordoar')).toBe(false);
    }
  });

  it('mantém a corrida que ainda tem tempo ao pousar e restaura a detecção ao desligar', () => {
    const c = cena('aventureiro', 1, campo);
    const alvo = c.orc(4, 5);
    c.passo([shift]);
    const ate = c.j.movimentoClasse?.modo?.ateTick;
    c.passo([x], 750);
    expect(modo(c.j)).toBe('marcha');
    expect(c.j.movimentoClasse?.modo?.ateTick).toBe(ate);
    expect(alvoOfensivoValido(c.estado, campo, alvo, c.j)).toBe(false);
    c.passo([shift]);
    expect(alvoOfensivoValido(c.estado, campo, alvo, c.j)).toBe(true);
  });

  it('não ganha outra carga de V quando intercala X e muda o rumo no ar', () => {
    const c = cena('aventureiro', 1, campo);
    c.orc(6, 5).arquetipo = 'boneco';
    c.passo([v], 120);
    c.passo([x], 100);
    c.passo([{ ...v, dx: 0, dy: 1 }], 340);
    const salto = obter(c.j.movimentoClasse?.modo);
    expect(salto.y).toBe(10);
    expect(salto.saltosV).toBe(2);
    expect(salto.atingidos).toHaveLength(1);
    expect(c.j.movimentoClasse?.cargas.salto_druida).toHaveLength(1);
    expect(c.j.movimentoClasse?.cargas.esquiva).toHaveLength(1);
  });

  it('a Forma de Névoa deixa intocável; o clone copia o estado; a rede aceita os comandos', () => {
    const { j, passo } = cena('necromante');
    passo([{ t: 'movimentoClasse' }]);
    expect(modo(j)).toBe('nevoa');
    expect(j.efeitos.some((f) => f.tipo === 'imune_dano')).toBe(true);
    const copia = clonarEntidade(j);
    obter(copia.movimentoClasse).cargas['forma_de_nevoa']?.push(99);
    expect(obter(j.movimentoClasse).cargas['forma_de_nevoa']).toHaveLength(1);
    expect(lerComando({ t: 'movimentoClasse', dx: 1000, dy: -1000 })).toEqual({ t: 'movimentoClasse', dx: 1000, dy: -1000 });
    expect(lerComando({ t: 'movimentoClasse' })).toEqual({ t: 'movimentoClasse' });
    expect(lerComando({ t: 'movimentoClasse', dx: 5000, dy: 0 })).toBeNull();
    expect(lerComando({ t: 'trocarMovimento' })).toEqual({ t: 'trocarMovimento' });
  });

  it('o Posto dos Mortos (D-168): o 1º uso manda o servo ao ponto mirado; ele espera sem chamar os monstros; o 2º troca', () => {
    const c = cena('necromante', 20);
    c.passo([], 1500);
    const servo = obter(c.estado.entidades.find((e) => e.invocacao?.donoId === 'j' && e.invocacao.necromancia));
    c.passo([{ t: 'trocarMovimento' }]);
    c.passo([{ t: 'trocarMovimento' }]);
    expect(movimentoAtivo(ctx, c.j)?.id).toBe('posto_dos_mortos');
    c.passo([{ t: 'movimentoClasse', alvo: { x: 8, y: 3 } }]);
    expect(servo.invocacao?.posto).toMatchObject({ x: 8, y: 3 });
    expect(servo.x).toBe(8);
    expect(postoDormente(c.estado, ctx, servo)).toBe(true);
    // O monstro perto não o vê (os jogadores, sim).
    const orc = c.orc(8, 4);
    expect(alvoOfensivoValido(c.estado, ctx, orc, servo)).toBe(false);
    expect(alvoOfensivoValido(c.estado, ctx, c.j, orc)).toBe(true);
    c.passo([], 2000);
    expect(servo.x).toBe(8);
    expect(servo.y).toBe(3);
    // O 2º uso troca de lugar, a qualquer distância.
    const antes = { x: c.j.x, y: c.j.y };
    c.passo([{ t: 'movimentoClasse' }]);
    expect(c.j.x).toBe(8);
    expect(c.j.y).toBe(3);
    expect(servo.x).toBe(antes.x);
    expect(servo.invocacao?.posto).toBeUndefined();
    // O ponto longe demais é puxado para o alcance (10 + 2 no nível 20).
    expect(lerComando({ t: 'movimentoClasse', alvo: { x: 3, y: 4 } })).toEqual({ t: 'movimentoClasse', alvo: { x: 3, y: 4 } });
  });
});
