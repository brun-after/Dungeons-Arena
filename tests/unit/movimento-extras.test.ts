// Marco 40 (14/11/2026, D-168): o que as mecânicas fazem além de mover — a névoa que reúne os servos, o Acelerar, a
// Âncora com o eco, os marcos elementais (a queda do salto, a armadilha do recuo, os tiros na corda), a Arremetida no ponto
// mirado e (marco 61) a Disparada do Druida no nível 30.
import { describe, expect, it } from 'vitest';
import { iniciarAcao } from '../../src/combat/acao';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { processarCirculos } from '../../src/combat/movimento-extras';
import { movimentoAtivo } from '../../src/combat/movimento-classe';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { velocidadeDeViagem } from '../../src/world/movimento';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const obter = <T,>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('ausente');
  return v;
};
const ctxCampanha = contexto(faseDeTexto(SALA_ABERTA));
const ctxMundo = contexto(faseDeTexto(SALA_ABERTA), undefined, 'mundo');
const ctx = ctxCampanha;

function cena(classe: string, nivel = 1, ctx = ctxCampanha) {
  const estado = criarEstado({ semente: 3, faseId: ctx.fase.id });
  const j = criarJogador(obter(CONTEUDO.classes.get(classe)), 'j', 2, 5, ctx.balance);
  j.nivel = nivel;
  estado.entidades.push(j);
  const eventos: EventoSimulacao[] = [];
  const passo = (cmds: Comando[] = [], ms = DT_MS) => {
    for (let t = 0; t < ms; t += DT_MS) {
      simular(estado, ctx, t === 0 ? cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })) : [], eventos, DT_MS);
    }
  };
  const orc = (x: number, y: number) => {
    const o = criarInimigo(obter(CONTEUDO.presets.get('orc')), `o${x}${y}`, x, y, ctx.balance);
    estado.entidades.push(o);
    return o;
  };
  /** Troca até a mecânica pedida ficar ativa. */
  const ativar = (id: string) => {
    for (let i = 0; i < 3 && movimentoAtivo(ctx, j)?.id !== id; i++) passo([{ t: 'trocarMovimento' }]);
    expect(movimentoAtivo(ctx, j)?.id).toBe(id);
  };
  return { estado, j, eventos, passo, orc, ativar };
}
const modo = (e: Entidade) => e.movimentoClasse?.modo?.tipo;
const dist = (a: Entidade, b: Entidade) => Math.max(Math.abs(a.px - b.px), Math.abs(a.py - b.py));

describe('Voo Arcano, Âncora Rúnica e Acelerar', () => {
  const voo = { t: 'movimentoClasse', botao: 0 } as const;
  const ancora = { t: 'movimentoClasse', botao: 1, alvo: { x: 7, y: 3 } } as const;
  const acelerar = { t: 'movimentoClasse', botao: 2, alvo: { x: 7, y: 5 } } as const;

  it('finca o totem na mira sem interromper o voo e a segunda ativação volta a esse ponto', () => {
    const c = cena('mago');
    c.passo([voo]);
    const antes = { ...c.j.movimentoClasse?.modo };
    c.passo([ancora], 100);
    expect(c.j.movimentoClasse?.ancora).toMatchObject(ancora.alvo);
    expect(c.j.movimentoClasse?.modo).toEqual(antes);
    expect(c.j.movimentoClasse?.ativo).toBe('voo_arcano');
    c.passo([{ ...ancora, alvo: { x: 8, y: 5 } }]);
    expect(c.j).toMatchObject(ancora.alvo);
    expect(c.j.movimentoClasse?.ancora).toBeUndefined();
    expect(modo(c.j)).toBeUndefined();
  });

  it('recusa parede e mira fora do raio de retorno sem pousar nem consumir a carga', () => {
    const c = cena('mago');
    c.passo([voo]);
    for (const alvo of [{ x: 0, y: 5 }, { x: 10, y: 9 }]) c.passo([{ ...ancora, alvo }]);
    expect(c.eventos).toContainEqual(expect.objectContaining({ motivo: 'bloqueado' }));
    expect(c.eventos).toContainEqual(expect.objectContaining({ motivo: 'ancora_longe' }));
    expect(c.j.movimentoClasse?.ancora).toBeUndefined();
    expect(c.j.movimentoClasse?.cargas.ancora_runica).toBeUndefined();
    c.passo([ancora]);
    expect(c.j.movimentoClasse?.ancora).toMatchObject(ancora.alvo);
    expect(modo(c.j)).toBe('voo');
  });

  it('no chão o totem continua nos pés do Mago mesmo se vier uma mira', () => {
    const c = cena('mago');
    c.passo([ancora]);
    expect(c.j.movimentoClasse?.ancora).toMatchObject({ x: 2, y: 5 });
  });

  it('decolando no círculo ativo, dobra a duração calculada à velocidade atual e pousa no novo prazo', () => {
    const c = cena('mago');
    c.passo([acelerar]);
    posicionar(c.j, 7, 5);
    c.passo([], 800);
    const duracao = ticksDe(10000 / velocidadeDeViagem(c.j, c.estado, ctx));
    const fim = c.estado.tick + 2 * duracao;
    c.passo([voo]);
    expect(c.j.movimentoClasse?.modo).toMatchObject({ vooEstendido: true, ateTick: fim });
    while (c.estado.tick < fim) c.passo();
    expect(modo(c.j)).toBe('voo');
    c.passo();
    expect(modo(c.j)).toBeUndefined();
  });

  it('passando pelo círculo entre pulsos, dobra só o restante e não repete ao reentrar', () => {
    const c = cena('mago');
    c.passo([acelerar], 650);
    c.passo([voo], 200);
    const antes = obter(c.j.movimentoClasse?.modo?.ateTick);
    const tick = c.estado.tick;
    expect(tick % ticksDe(ctx.balance.movimentoClasse.acelerar.pulsoMs)).not.toBe(0);
    posicionar(c.j, 4.49, 5);
    c.passo([{ t: 'mover', dir: 'E' }]);
    expect(c.j.px).toBeGreaterThan(4.5);
    const fim = tick + 2 * (antes - tick);
    expect(c.j.movimentoClasse?.modo?.ateTick).toBe(fim);
    c.passo([{ t: 'mover', dir: 'O' }], 100);
    expect(c.j.px).toBeLessThan(4.5);
    c.passo([{ t: 'mover', dir: 'E' }], 200);
    expect(c.j.px).toBeGreaterThan(4.5);
    expect(c.j.movimentoClasse?.modo?.ateTick).toBe(fim);
  });

  it.each([100, 8500])('sem um círculo vigente (%i ms), nem prolonga o voo nem desvia o rumo', (ms) => {
    const c = cena('mago');
    c.passo([acelerar], ms);
    posicionar(c.j, 5, 5);
    c.passo([voo, { t: 'mover', dir: 'S' }], 100);
    expect(c.j.movimentoClasse?.modo?.vooEstendido).toBeUndefined();
    expect(c.j.px).toBe(5);
    expect(c.j.py).toBeGreaterThan(5);
  });

  it('respeita um destino clicado mesmo em tangente ao círculo do Mago', () => {
    const c = cena('mago');
    c.passo([acelerar], 600);
    posicionar(c.j, 5, 5);
    c.passo([{ t: 'irPara', x: 5, y: 8 }], 300);
    expect(c.j.px).toBe(5);
    expect(c.j.py).toBeGreaterThan(5);
    c.passo([], 1200);
    expect(c.j.py).toBeCloseTo(8, 1);
  });

  it.each([-1, 1])('ajuda a completar uma volta com oito direções (sentido %i) e deixa sair em linha reta', (sentido) => {
    const c = cena('mago');
    c.passo([acelerar], 600);
    posicionar(c.j, 8.5, 5);
    const direcoes = ['E', 'SE', 'S', 'SO', 'O', 'NO', 'N', 'NE'] as const;
    let volta = 0;
    for (let i = 0; i < 300 && volta < 2 * Math.PI; i++) {
      const x = c.j.px - 7, y = c.j.py - 5;
      const indice = Math.round(Math.atan2(y, x) * 4 / Math.PI) + 2 * sentido;
      c.passo([{ t: 'mover', dir: obter(direcoes[(indice + 8) % 8]) }]);
      const nx = c.j.px - 7, ny = c.j.py - 5;
      expect(Math.hypot(nx, ny)).toBeCloseTo(1.5, 6);
      volta += sentido * Math.atan2(x * ny - y * nx, x * nx + y * ny);
    }
    expect(volta).toBeGreaterThanOrEqual(2 * Math.PI);
    const y = c.j.py;
    c.passo([{ t: 'mover', dir: 'E' }], 800);
    expect(c.j.py).toBe(y);
    expect(c.j.px).toBeGreaterThan(9.5);
  });
});

describe('movimento da classe: o que cada mecânica faz (D-168)', () => {
  it('a névoa leva todos os servos, mesmo os longe, para junto do Necromante, sem lutar, e acaba sem o escudo amarelo', () => {
    const c = cena('necromante', 20);
    c.passo([], 1500);
    const servo = obter(c.estado.entidades.find((e) => e.invocacao?.donoId === 'j' && e.invocacao.necromancia));
    posicionar(servo, 11, 8);
    c.orc(11, 9);
    c.passo([{ t: 'movimentoClasse' }]);
    expect(modo(c.j)).toBe('nevoa');
    expect(servo.invocacao?.nevoaAteTick).toBeGreaterThan(c.estado.tick);
    c.passo([], 1000);
    expect(dist(servo, c.j)).toBeLessThanOrEqual(2);
    expect(servo.alvoSelecionado).toBeNull();
    obter(obter(c.j.movimentoClasse).modo).ateTick = c.estado.tick;
    c.passo();
    expect(modo(c.j)).toBeUndefined();
    expect(servo.invocacao?.nevoaAteTick).toBeUndefined();
    for (const q of [c.j, servo]) expect(q.efeitos.some((f) => f.tipo === 'imune_dano' && f.origemId === 'j')).toBe(false);
  });

  it('Mana Zone distribui 3% por segundo no solo e 4,5% voando, inclusive sobrepostas', () => {
    const { j, orc, estado, eventos } = cena('mago', 30);
    const outro = orc(3,5);
    const fora = orc(8,5);
    for (const e of [j,outro,fora]) { e.manaMax = 200; e.mana = 0; }
    const circulo = { x:2,y:5,raio:2.4,pct:3,desdeTick:0,ateTick:5000 };
    j.movimentoClasse = { ativo:'voo_arcano', cargas:{}, circulo, modo:{ tipo:'voo',id:'voo_arcano',desdeTick:0 } };
    outro.movimentoClasse = { ativo:'acelerar', cargas:{}, circulo };
    for (let tick=ticksDe(1000);tick<ticksDe(2000);tick++) {
      estado.tick = tick;
      processarCirculos(estado,ctx,eventos);
    }
    expect([j.mana,outro.mana,fora.mana]).toEqual([9,6,0]);
  });

  it('Mana Zone regenera mana no ponto mirado sem aumentar a velocidade', () => {
    const c = cena('mago', 30);
    c.ativar('acelerar');
    const perto = c.orc(8, 6);
    perto.manaMax = 1000;
    perto.mana = 0;
    const longe = c.orc(4, 8);
    c.passo([{ t: 'movimentoClasse', alvo: { x: 8, y: 5 } }]);
    expect(c.j.movimentoClasse?.circulo).toMatchObject({ x: 8, y: 5, ponta: 'fogo' });
    // Ainda se formando: ninguém acelera.
    c.passo([], 200);
    expect(perto.efeitos.some((f) => f.tipo === 'acelerado')).toBe(false);
    c.passo([], 1100);
    expect(perto.efeitos.some((f) => f.tipo === 'acelerado')).toBe(false);
    // Três pulsos já formados dão 22 pontos, além da regeneração natural.
    expect(perto.mana).toBeGreaterThanOrEqual(22);
    // O Mago, fora do círculo, não acelera.
    expect(c.j.efeitos.some((f) => f.tipo === 'acelerado')).toBe(false);
    expect(longe.efeitos.some((f) => f.tipo === 'acelerado')).toBe(false);
    expect(perto.efeitos.some((f) => f.tipo === obter(ctx.conteudo.elementos.get('fogo')).estado.tipo)).toBe(true);
    // Mesmo depois de sair, não há efeito de velocidade residual.
    posicionar(perto, 2, 2);
    c.passo([], 600);
    expect(perto.efeitos.some((f) => f.tipo === 'acelerado' && f.ateTick > c.estado.tick)).toBe(false);
  });

  it('o Acelerar (D-170): entre 5 e 7 células no começo; as duas crescem com o nível até os pés', () => {
    const longe = cena('mago', 1);
    longe.ativar('acelerar');
    longe.passo([{ t: 'movimentoClasse', alvo: { x: 10, y: 5 } }]);
    expect(longe.j.movimentoClasse?.circulo).toMatchObject({ x: 9, y: 5 });
    const semMira = cena('mago', 1);
    semMira.ativar('acelerar');
    semMira.j.olhando = 'E';
    semMira.passo([{ t: 'movimentoClasse' }]);
    expect(semMira.j.movimentoClasse?.circulo).toMatchObject({ x: 7, y: 5 });
    const mestre = cena('mago', 100);
    mestre.ativar('acelerar');
    mestre.passo([{ t: 'movimentoClasse', alvo: { x: 2, y: 5 } }]);
    expect(mestre.j.movimentoClasse?.circulo).toMatchObject({ x: 2, y: 5 });
  });

  it('a Âncora finca o totem; perto dele, a 2ª volta (longe, recusa); no nível 30, a volta deixa o eco que provoca', () => {
    const c = cena('mago', 30);
    c.ativar('ancora_runica');
    c.passo([{ t: 'movimentoClasse' }]);
    const ancora = obter(c.j.movimentoClasse?.ancora);
    expect({ x: ancora.x, y: ancora.y }).toEqual({ x: 2, y: 5 });
    // O alcance começa em 8 células (+1,2 a cada 10 níveis): 11 no 30.
    expect(ancora.raio).toBe(11);
    posicionar(c.j, 5, 3);
    const orc = c.orc(5, 4);
    c.passo([{ t: 'movimentoClasse' }]);
    expect({ x: c.j.x, y: c.j.y }).toEqual({ x: 2, y: 5 });
    expect(c.j.movimentoClasse?.ancora).toBeUndefined();
    const eco = obter(c.estado.entidades.find((e) => e.invocacao?.donoId === 'j' && e.invocacao.comportamento === 'isca'));
    expect({ x: eco.x, y: eco.y }).toEqual({ x: 5, y: 3 });
    expect(orc.efeitos.some((f) => f.tipo === 'desafiado' && f.origemId === eco.id)).toBe(true);
    expect(c.j.invisivelAteTick).toBeGreaterThan(c.estado.tick);
    expect(c.eventos.filter((e) => e.t === 'movimentoClasse' && e.fase === 'inicio').at(-1)).toMatchObject({ eco: true, ponta: 'fogo' });

    // Sem o marco, a volta não deixa eco; fora do círculo, recusa.
    const b = cena('mago', 1);
    b.ativar('ancora_runica');
    b.passo([{ t: 'movimentoClasse' }]);
    posicionar(b.j, 11, 5);
    b.passo([], 9000);
    b.passo([{ t: 'movimentoClasse' }]);
    expect(b.eventos.some((e) => e.t === 'movimentoClasse' && e.motivo === 'ancora_longe')).toBe(true);
    posicionar(b.j, 6, 5);
    b.passo([{ t: 'movimentoClasse' }]);
    expect(b.j.x).toBe(2);
    expect(b.estado.entidades.some((e) => e.invocacao?.comportamento === 'isca')).toBe(false);
  });

  it('o Guerreiro troca a postura sem deslocar o personagem', () => {
    const c = cena('guerreiro');
    c.ativar('posturas');
    c.j.olhando = 'E';
    const {x,y}=c.j;
    c.passo([{ t: 'movimentoClasse', botao: 0, postura: 2 }], 400);
    expect(c.j.guerreiro?.postura).toBe(2);
    expect({ x:c.j.x,y:c.j.y }).toEqual({x,y});
  });

  it('no nível 30, a queda do Salto de Guerra leva o Físico (dano bruto) e o Salto para Trás deixa a armadilha', () => {
    const g = cena('guerreiro', 30);
    const orc = g.orc(10, 4);
    const vida = orc.hp;
    g.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0 }], 4000);
    expect(modo(g.j)).toBeUndefined();
    expect(orc.hp).toBeLessThan(vida);

    const a = cena('arqueiro', 30);
    a.ativar('salto_atras');
    a.j.olhando = 'E';
    a.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0 }]);
    expect(a.estado.armadilhas.some((x) => x.donoId === 'j' && x.x === 2 && x.y === 5 && x.elemento === 'raio')).toBe(true);
  });

  // 23/12/2026 (D-238): as armadilhas do salto passavam do limite do modo e travavam até o tiro básico.
  describe('a armadilha do Salto para Trás e o limite do modo', () => {
    const limite = ctxMundo.modo.limites.armadilhasPorJogador;
    const PONTOS = [[2, 3], [9, 3], [2, 8], [9, 8]] as const;

    function arqueiro(nivel = 30) {
      const c = cena('arqueiro', nivel, ctxMundo);
      c.ativar('salto_atras');
      /** Salta a partir de (x, y), com a carga cheia; devolve se saltou. */
      const saltar = (x: number, y: number) => {
        posicionar(c.j, x, y);
        if (c.j.movimentoClasse) c.j.movimentoClasse.cargas = {};
        c.eventos.length = 0;
        c.passo([{ t: 'movimentoClasse' }]);
        const saltou = c.eventos.some((e) => e.t === 'deslocado' && e.id === 'j' && e.causa === 'recuo');
        c.passo([], 600);
        return saltou;
      };
      const deSkill = (x: number, y: number) => {
        aplicarEfeito(c.estado, ctxMundo, c.j, construirEfeito('armadilha', { valor: 6, duracaoMs: 60_000 }), { id: 'j', x: c.j.x, y: c.j.y }, { x, y }, c.eventos);
      };
      const lugares = () => c.estado.armadilhas.filter((a) => a.donoId === 'j').map((a) => [a.x, a.y]);
      return { ...c, saltar, deSkill, lugares };
    }

    it('quatro saltos em lugares diferentes: a mais antiga sai e o tiro básico segue saindo', () => {
      const c = arqueiro();
      for (const [x, y] of PONTOS) expect(c.saltar(x, y)).toBe(true);
      expect(limite).toBe(3);
      expect(c.lugares()).toEqual(PONTOS.slice(1));
      const alvo = c.orc(c.j.x, c.j.y > 5 ? c.j.y - 3 : c.j.y + 3);
      c.eventos.length = 0;
      expect(iniciarAcao(c.estado, ctxMundo, c.j, c.j.ataqueBasico, alvo.id, c.eventos)).toBe(true);
      expect(c.eventos.some((e) => e.t === 'acaoRecusada')).toBe(false);
    });

    it('com armadilhas de skill no chão, só a do salto dá lugar', () => {
      const c = arqueiro();
      c.deSkill(5, 5);
      c.deSkill(6, 5);
      expect(c.saltar(2, 3)).toBe(true);
      expect(c.saltar(9, 3)).toBe(true);
      expect(c.lugares()).toEqual([[5, 5], [6, 5], [9, 3]]);
    });

    it('com o limite tomado por armadilhas de skill, salta sem deixar outra', () => {
      const c = arqueiro();
      for (let i = 0; i < limite; i++) c.deSkill(4 + i, 5);
      const antes = c.lugares();
      expect(antes).toHaveLength(limite);
      expect(c.saltar(2, 3)).toBe(true);
      expect(c.lugares()).toEqual(antes);
    });

    it('não tira a armadilha do salto de outro Arqueiro', () => {
      const c = arqueiro();
      c.saltar(5, 6);
      obter(c.estado.armadilhas[0]).donoId = 'outro';
      for (const [x, y] of PONTOS) c.saltar(x, y);
      expect(c.estado.armadilhas.filter((a) => a.donoId === 'outro')).toHaveLength(1);
      expect(c.lugares()).toHaveLength(limite);
    });

    it('antes do nível 30 o salto não deixa armadilha', () => {
      const c = arqueiro(20);
      for (const [x, y] of PONTOS) expect(c.saltar(x, y)).toBe(true);
      expect(c.lugares()).toEqual([]);
    });
  });

  it('balançando na corda da Chegada, o Arqueiro atira sozinho no inimigo perto; no nível 30, com o elemento', () => {
    const c = cena('arqueiro', 30);
    expect(movimentoAtivo(ctx, c.j)?.id).toBe('chegada');
    c.orc(6, 7);
    c.passo([{ t: 'movimentoClasse', dx: 1000, dy: 0 }]);
    expect(modo(c.j)).toBe('tirolesa');
    expect(c.j.movimentoClasse?.modo?.ponta).toBe('raio');
    c.passo([], 200);
    expect(c.eventos.some((e) => e.t === 'acaoIniciada' && e.atorId === 'j')).toBe(true);
  });

  // Marco 61 (D-223): no nível 30, a Disparada do Druida leva a ponta do eneágono dele (a terra, a padrão).
  it('no nível 30, a Disparada do Druida leva a ponta dele', () => {
    const c = cena('aventureiro', 30);
    c.passo([{ t: 'movimentoClasse' }]);
    expect(modo(c.j)).toBe('marcha');
    expect(c.j.movimentoClasse?.modo?.ponta).toBeDefined();
  });
});
