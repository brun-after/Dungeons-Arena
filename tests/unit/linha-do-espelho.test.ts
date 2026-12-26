// D-251 (26/12/2026): a Linha do Espelho, o X do Arqueiro: onde a faixa nasce, o que ela dobra e com que força.
import { describe, expect, it } from 'vitest';
import { cruzaEspelho } from '../../src/combat/linha-do-espelho';
import type { Comando } from '../../src/core/comandos';
import { clonarEstado, criarEstado, type Projetil } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { comKit, CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const obter = <T,>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('ausente');
  return v;
};
const ctx = contexto(faseDeTexto(Array<string>(41).fill('.'.repeat(41))));
const regras = ctx.balance.movimentoClasse.espelho;

function cena(alvo: [number, number] | null = null) {
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const j = comKit(criarJogador(obter(CONTEUDO.classes.get('arqueiro')), 'j', 20, 20, ctx.balance), ['flecha_perfurante', 'tiro_em_leque', 'explosao_gelo']);
  j.manaMax = j.mana = 1000;
  j.autoAtaque = false;
  estado.entidades.push(j);
  const por = (id: string, x: number, y: number): Entidade => {
    const e = criarInimigo(obter(CONTEUDO.presets.get('boneco')), id, x, y, ctx.balance);
    estado.entidades.push(e);
    return e;
  };
  if (alvo) { por('a', ...alvo); j.alvoSelecionado = 'a'; }
  const eventos: EventoSimulacao[] = [];
  const tick = (...cmds: Comando[]) => { simular(estado, ctx, cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS); };
  const correr = (ms: number) => { for (let i = 0; i < ticksDe(ms); i++) tick(); };
  const espelhar = (dx?: number, dy?: number) => { tick({ t: 'movimentoClasse', botao: 2, ...(dx !== undefined && { dx }), ...(dy !== undefined && { dy }) }); };
  /** Um golpe agora há pouco: os dois estão em combate. */
  const lutar = (quem: Entidade = obter(estado.entidades[1])) => { quem.participacao = [{ id: 'j', dano: 1, cura: 0, tick: estado.tick }] as unknown as Entidade['participacao']; };
  /** Uma flecha de mentira, só com o que o voo precisa. */
  const tiro = (de: Entidade, x: number, y: number, dirX: number, dirY: number): Projetil => {
    const p: Projetil = {
      id: estado.proximoId++, acaoId: 1, donoId: de.id, equipeDono: de.equipe, habilidadeId: 'flecha', chave: 'flecha', x, y, dirX, dirY,
      restante: 12, velocidade: 12, bonusAtributo: 0, carisma: 0, multRolagem: 1, potencia: 1, multDano: 1, multCura: 1, atravessa: false, atingidos: [],
    };
    estado.projeteis.push(p);
    return p;
  };
  const dobras = () => eventos.filter((e) => e.t === 'projetilDobrado').length;
  return { estado, j, por, lutar, eventos, tick, correr, espelhar, tiro, dobras };
}

describe('Linha do Espelho', () => {
  it('fora de combate, nasce bem perto, atravessada, para onde o mouse aponta', () => {
    const c = cena();
    c.espelhar(1000, 0);
    const l = obter(c.j.movimentoClasse?.linha);
    expect([l.x, l.y, l.celulas]).toEqual([20 + regras.distancia, 20, 4]);
    expect(regras.distancia).toBeLessThan(2);
    // Ela corre na perpendicular do rumo: de y 18 a 22.
    const cruza = (y: number) => cruzaEspelho(l, regras.fundo / 2, 20, y, 24, y);
    expect([17.5, 18.5, 20, 21.5, 22.5].map(cruza)).toEqual([false, true, true, true, false]);
    // Quem corre rente a ela, por fora, não passa por dentro.
    expect(cruzaEspelho(l, regras.fundo / 2, l.x + 1, 15, l.x + 1, 25)).toBe(false);
  });

  it('fora de combate, o mouse ganha do alvo escolhido; sem mouse, ela vai para o alvo', () => {
    const comMouse = cena([23, 24]), semMouse = cena([23, 24]);
    comMouse.espelhar(-1000, 0);
    expect(comMouse.j.movimentoClasse?.linha).toMatchObject({ x: 20 - regras.distancia, y: 20, dirX: -1, dirY: 0 });
    semMouse.espelhar();
    const l = obter(semMouse.j.movimentoClasse?.linha);
    expect([l.dirX, l.dirY]).toEqual([expect.closeTo(0.6), expect.closeTo(0.8)]);
  });

  it('em combate, nasce entre ele e o alvo, em qualquer ângulo, aponte o mouse para onde for', () => {
    const c = cena([23, 24]);
    c.lutar();
    c.espelhar(-1000, 0);
    const l = obter(c.j.movimentoClasse?.linha);
    expect(l.x).toBeCloseTo(20 + regras.distancia * 0.6);
    expect(l.y).toBeCloseTo(20 + regras.distancia * 0.8);
  });

  it('com o alvo colado, encurta e continua entre os dois', () => {
    const c = cena([21, 20]);
    c.lutar();
    c.espelhar(0, 1000);
    const l = obter(c.j.movimentoClasse?.linha);
    expect([l.x, l.y]).toEqual([20.5, 20]);
    // A flecha de verdade ainda passa por ela antes de chegar em quem está encostado.
    c.tick({ t: 'ataqueBasico', alvo: 'a' });
    c.correr(1200);
    expect(c.dobras()).toBeGreaterThanOrEqual(1);
  });

  it('perseguido e sem alvo escolhido, ela barra quem vem', () => {
    const c = cena();
    const o = c.por('p', 20, 16);
    o.ia = { ...(o.ia ?? {}), alvoId: 'j' } as NonNullable<Entidade['ia']>;
    c.lutar(o);
    c.espelhar(1000, 0);
    const l = obter(c.j.movimentoClasse?.linha);
    expect([l.dirX, l.dirY]).toEqual([expect.closeTo(0), expect.closeTo(-1)]);
  });

  it('o projétil do Arqueiro vira dois, lado a lado, no mesmo rumo e com 60% da força cada um', () => {
    const c = cena();
    c.espelhar(1000, 0);
    c.tiro(c.j, 20, 20, 1, 0);
    c.correr(500);
    expect(c.dobras()).toBe(1);
    const [a, b] = c.estado.projeteis;
    if (!a || !b) throw new Error('faltou o par');
    expect(c.estado.projeteis).toHaveLength(2);
    expect([a.multDano, b.multDano]).toEqual([0.6, 0.6]);
    expect([a.dirX, a.dirY, b.dirX, b.dirY]).toEqual([1, 0, 1, 0]);
    expect([a.chave, a.habilidadeId, a.velocidade]).toEqual([b.chave, b.habilidadeId, b.velocidade]);
    expect(a.x).toBeCloseTo(b.x);
    expect(Math.abs(a.y - b.y)).toBeCloseTo(2 * regras.afastar);
    // Só uma vez, mesmo voltando para dentro dela.
    a.x = 20; b.x = 20;
    c.correr(300);
    expect(c.estado.projeteis).toHaveLength(2);
  });

  it('serve ao aliado e não ao inimigo; quem passa por fora ou depois do prazo segue sozinho', () => {
    const c = cena();
    const amigo = c.por('m', 20, 21);
    amigo.equipe = c.j.equipe;
    const rival = c.por('r', 20, 35);
    c.espelhar(1000, 0);
    c.tiro(rival, 20, 20, 1, 0);
    c.tiro(c.j, 20, 26, 1, 0);
    c.correr(400);
    expect(c.dobras()).toBe(0);
    c.tiro(amigo, 20, 19, 1, 0);
    c.correr(400);
    expect(c.dobras()).toBe(1);
    c.correr(8000);
    expect(c.j.movimentoClasse?.linha).toBeUndefined();
    c.tiro(c.j, 20, 20, 1, 0);
    c.correr(400);
    expect(c.dobras()).toBe(1);
  });

  it('o tiro de uma skill de classe se dobra com a mistura inteira, cada um com a sua', () => {
    const c = cena([26, 20]);
    c.j.movimentoClasse = { ativo: 'linha_do_espelho', cargas: {}, linha: { x: 24, y: 20, dirX: 1, dirY: 0, celulas: 4, desdeTick: 0, ateTick: 9999 } };
    c.tick({ t: 'usarHabilidade', id: 'flecha_perfurante' });
    for (let i = 0; i < ticksDe(900) && c.dobras() === 0; i++) c.tick();
    expect(c.dobras()).toBe(1);
    const par = c.estado.projeteis.filter((p) => p.espelhado !== undefined);
    const [a, b] = par;
    if (!a?.pontaArqueiro?.tiro || !b?.pontaArqueiro?.tiro) throw new Error('faltou a ponta');
    expect(a.pontaArqueiro).not.toBe(b.pontaArqueiro);
    expect(a.pontaArqueiro.tiro.fonte.multDano).toBeCloseTo(b.pontaArqueiro.tiro.fonte.multDano);
    // A prova é da dobra, não da sorte: os dois acertam.
    for (const p of [a, b]) p.d20Minimo = obter(obter(p.pontaArqueiro).tiro).fonte.d20Minimo = 15;
    c.correr(1500);
    // O Tiro carregado arremessa o alvo: o segundo segue até onde ele caiu.
    expect(c.eventos.filter((e) => e.t === 'impacto' && e.habilidadeId === 'flecha_perfurante' && e.alvoId === 'a').length).toBeGreaterThanOrEqual(2);
  });

  it('o estado copiado não divide a faixa', () => {
    const c = cena();
    c.espelhar(0, 1000);
    const copia = clonarEstado(c.estado);
    const l = obter(copia.entidades[0]?.movimentoClasse?.linha);
    expect(l).toEqual(c.j.movimentoClasse?.linha);
    l.x = 0;
    expect(c.j.movimentoClasse?.linha?.x).toBe(20);
    posicionar(c.j, 5, 5);
    expect(c.j.movimentoClasse?.linha?.y).toBe(20 + regras.distancia);
  });
});
