import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { iniciarAcao, processarAcoes, processarAutoAtaque, recargaRestante } from '../../src/combat/acao';
import { aplicarEfeito, dispararArmadilhaEm } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { pontoDaChuva } from '../../src/combat/mira-da-chuva';
import { moverProjeteis } from '../../src/combat/projeteis';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { msDe, ticksDe } from '../../src/core/tempo';
import { criarEntidade } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { comKit, CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const chuva = 'chuva_de_flechas';
function obter<T>(v: T | undefined | null): T {
  if (v == null) throw new Error('Dado ausente na cena da Chuva de flechas');
  return v;
}
function cena(cacador = false) {
  const ctx = contexto(faseDeTexto(Array<string>(65).fill('.'.repeat(65))));
  const estado = criarEstado({ semente: 42, faseId: ctx.fase.id });
  // 26/12/2026 (D-251): a Chuva saiu do kit inicial; aqui ela está aprendida e na barra.
  const ator = comKit(criarJogador(obter(CONTEUDO.classes.get('arqueiro')), 'arqueiro', 30, 30, ctx.balance), ['flecha_perfurante', chuva, 'armadilha_fisico']);
  const eventos: EventoSimulacao[] = [];
  if (cacador) {
    const bolsa = obter(ator.bolsa);
    bolsa.atributosBase.sabedoria += 55;
    ator.atributos = { ...bolsa.atributosBase };
  }
  estado.entidades.push(ator);
  ator.olhando = 'E';
  function inimigo(id: string, x: number, y: number) {
    const e = criarEntidade({ id, tipo: 'inimigo', x, y, hpMax: 1000 });
    estado.entidades.push(e);
    return e;
  }
  const pressionar = (pressao: 'iniciar' | 'soltar' | 'cancelar') => iniciarAcao(estado, ctx, ator, chuva, undefined, eventos, false, pressao);
  const mirar = () => { expect(pressionar('iniciar')).toBe(true); return obter(ator.miraChuva); };
  const ponto = () => pontoDaChuva(estado, ctx, ator, obter(ator.miraChuva));
  return { ctx, estado, ator, eventos, inimigo, pressionar, mirar, ponto };
}

describe('Chuva de flechas por pressão', () => {
  it('a Inteligência encurta a pressão até o alcance máximo', () => {
    const normal = cena(), rapida = cena();
    normal.ator.atributos.inteligencia = 10;
    rapida.ator.atributos.inteligencia = 100;
    expect(rapida.mirar().ticksAteMaximo).toBeLessThan(normal.mirar().ticksAteMaximo);
  });

  it('parte dos pés, para no alcance do básico carregado e dispara uma única salva ao soltar', () => {
    const c = cena(), basico = cena();
    basico.estado.tick = 1000;
    const alvo = basico.inimigo('alvo', 32, 30);
    expect(iniciarAcao(basico.estado, basico.ctx, basico.ator, basico.ator.ataqueBasico, alvo.id, basico.eventos)).toBe(true);
    basico.estado.tick = obter(basico.ator.acao).lancamentoTick;
    processarAcoes(basico.estado, basico.ctx, basico.eventos);
    expect(basico.eventos.some(e => e.t === 'tiroCarregado')).toBe(true);
    const alcanceReal = Math.floor(obter(basico.estado.projeteis[0]).restante);
    const mana = c.ator.mana, mira = c.mirar();
    expect(mira.alcance).toBe(alcanceReal);
    expect(c.ponto()).toEqual({ x: 30, y: 30 });
    c.estado.tick += Math.floor(mira.ticksAteMaximo / 2);
    const meio = c.ponto().x;
    expect(meio).toBeGreaterThan(30);
    expect(meio).toBeLessThan(30 + alcanceReal);
    c.estado.tick += mira.ticksAteMaximo * 3;
    expect(c.ponto()).toEqual({ x: 30 + alcanceReal, y: 30 });
    c.ator.autoAtaque = true;
    processarAutoAtaque(c.estado, c.ctx, c.eventos);
    processarAcoes(c.estado, c.ctx, c.eventos);
    expect(c.estado.projeteis).toHaveLength(0);
    expect(c.eventos).toHaveLength(0);
    expect(c.ator.mana).toBe(mana);
    expect(recargaRestante(c.estado, c.ator.id, chuva)).toBe(0);
    expect(c.pressionar('soltar')).toBe(true);
    expect(c.pressionar('soltar')).toBe(false);
    processarAcoes(c.estado, c.ctx, c.eventos);
    expect(c.estado.projeteis).toHaveLength(5);
    expect(c.estado.projeteis.every(p => p.rota?.dx === 30 + alcanceReal && p.rota.dy === 30)).toBe(true);
    expect(c.ator.mana).toBeLessThan(mana);
    expect(recargaRestante(c.estado, c.ator.id, chuva)).toBeGreaterThan(0);
  });

  it('um toque derruba a salva na hora, em volta de quem lança (D-247)', () => {
    const c = cena(), perto = c.inimigo('perto', 31, 30);
    c.ator.alvoSelecionado = perto.id;
    const { toqueMs, quedaNoToqueMs } = c.ctx.balance.ajustesClasses.arqueiro.chuva;
    c.mirar();
    c.estado.tick += ticksDe(toqueMs) - 1;
    expect(c.ponto()).toEqual({ x: 30, y: 30 });
    expect(c.pressionar('soltar')).toBe(true);
    processarAcoes(c.estado, c.ctx, c.eventos);
    expect(c.estado.projeteis.every(p => p.rota?.dx === 30 && p.rota.dy === 30)).toBe(true);
    expect(perto.hp).toBe(perto.hpMax);
    const queda = ticksDe(quedaNoToqueMs) + 2;
    for (let i = 0; i < queda; i++) {
      c.estado.tick++;
      moverProjeteis(c.estado, c.ctx, c.eventos, msDe(1));
    }
    expect(perto.hp).toBeLessThan(perto.hpMax);
  });

  it('prioriza o selecionado, acompanha o alvo e troca pelo inimigo válido mais próximo', () => {
    const c = cena(), perto = c.inimigo('perto', 30, 31), alvo = c.inimigo('alvo', 34, 28);
    c.ator.alvoSelecionado = alvo.id;
    const mira = c.mirar();
    c.estado.tick += mira.ticksAteMaximo;
    expect(c.ponto()).toEqual({ x: 34, y: 28 });
    alvo.x--;
    expect(c.ponto()).toEqual({ x: 33, y: 28 });
    alvo.x = 31 + mira.alcance;
    expect(c.ponto()).toEqual({ x: perto.x, y: perto.y });
    perto.hp = 0;
    c.ator.olhando = 'NO';
    expect(c.ponto()).toEqual({ x: 30 - mira.alcance, y: 30 - mira.alcance });
    c.ator.x = 2;
    expect(c.ponto()).toEqual({ x: 0, y: 28 });
  });

  it('cancelar descarta a mira e impede disparo e gasto ao soltar', () => {
    const c = cena();
    c.mirar();
    c.pressionar('cancelar');
    expect(c.pressionar('soltar')).toBe(false);
    expect(c.ator.miraChuva).toBeNull();
    expect(c.eventos).toHaveLength(0);
    expect(c.estado.recargas).toEqual({});
  });

  it('corrige a mira e o lançamento se um bônus de alcance do básico expirar enquanto segura', () => {
    const c = cena(), inicial = c.mirar();
    aplicarEfeito(c.estado, c.ctx, c.ator, construirEfeito('ab_alcance', { valor: 4, duracaoMs: 600 }), c.ator, null, c.eventos);
    processarAcoes(c.estado, c.ctx, c.eventos);
    expect(obter(c.ator.miraChuva).alcance).toBeGreaterThan(inicial.alcance);
    c.estado.tick += inicial.ticksAteMaximo * 2;
    expect(c.pressionar('soltar')).toBe(true);
    processarAcoes(c.estado, c.ctx, c.eventos);
    expect(obter(c.estado.projeteis[0]).rota?.dx).toBe(30 + inicial.alcance);
  });

  it('aplica a queda ao dano real das flechas e mantém o dano real da armadilha do Caçador', () => {
    function disparar(fracao: number) {
      const c = cena(true), mira = c.mirar();
      const distancia = Math.round(mira.alcance * fracao);
      const alvo = c.inimigo('alvo', c.ator.x + distancia, c.ator.y);
      c.estado.tick += mira.ticksAteMaximo;
      expect(c.pressionar('soltar')).toBe(true);
      processarAcoes(c.estado, c.ctx, c.eventos);
      const mult = obter(c.estado.projeteis[0]).multDano;
      for (let i = 0; i < 100 && c.estado.projeteis.length; i++) {
        c.estado.tick++;
        moverProjeteis(c.estado, c.ctx, c.eventos, msDe(1));
      }
      const flechas = alvo.hpMax - alvo.hp;
      expect(flechas).toBeGreaterThan(0);
      expect(c.estado.armadilhas).toHaveLength(1);
      const armadilha = obter(c.estado.armadilhas[0]);
      expect([armadilha.x, armadilha.y]).toEqual([alvo.x, alvo.y]);
      const vitima = c.inimigo('vitima', alvo.x, alvo.y);
      dispararArmadilhaEm(c.estado, c.ctx, armadilha, vitima, c.eventos);
      return { flechas, mult, fracao: distancia / mira.alcance, armadilha: vitima.hpMax - vitima.hp };
    }
    const perto = disparar(0), meio = disparar(.5), longe = disparar(1);
    expect(meio.mult).toBeCloseTo(perto.mult * (1 - .5 * meio.fracao));
    expect(longe.mult).toBeCloseTo(perto.mult / 2);
    expect(perto.flechas).toBeGreaterThan(meio.flechas);
    expect(meio.flechas).toBeGreaterThan(longe.flechas);
    expect(perto.armadilha).toBeGreaterThan(0);
    expect([meio.armadilha, longe.armadilha]).toEqual([perto.armadilha, perto.armadilha]);
  });

  it('na rede o servidor resolve a posição da pressão e recusa a que não existe', () => {
    const cmd = { t: 'usarHabilidade', id: chuva, pressao: 'soltar' };
    expect(lerComando({ ...cmd, alvo: { x: 99, y: 99 } })).toEqual(cmd);
    expect(lerComando({ ...cmd, pressao: 'qualquer' })).toBeNull();
  });
});
