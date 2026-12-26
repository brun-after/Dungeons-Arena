// D-253 (26/12/2026): a recarga da skill de classe do Arqueiro espera os básicos que ela modificou, e a flecha com ponta de
// skill não para no que há pelo campo.
import { describe, expect, it } from 'vitest';
import { recargaRestante } from '../../src/combat/acao';
import { largarPontas } from '../../src/combat/flechas';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { recolherBagagem } from '../../src/mundo/bagagem';
import { novoObjeto } from '../../src/world/objeto-novo';
import { comKit, CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

const ctx = contexto(faseDeTexto(Array<string>(41).fill('.'.repeat(41))));
const MARCA = 'marca_do_cacador', LEQUE = 'tiro_em_leque';
const PRAZO = ctx.balance.ajustesClasses.arqueiro.precisao.prazoEmRecargas;

function cena(x = 24) {
  const classe = CONTEUDO.classes.get('arqueiro'), boneco = CONTEUDO.presets.get('boneco');
  if (!classe || !boneco) throw Error('Faltam dados do arqueiro');
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const j = comKit(criarJogador(classe, 'j', 20, 20, ctx.balance), [MARCA, LEQUE, 'chuva_de_flechas']);
  j.manaMax = j.mana = 1000;
  j.autoAtaque = false;
  const a = criarInimigo(boneco, 'a', x, 20, ctx.balance);
  a.hp = a.hpMax = 100000;
  estado.entidades.push(j, a);
  const eventos: EventoSimulacao[] = [];
  const tick = (...cmds: Comando[]) => { simular(estado, ctx, cmds.map((cmd) => ({ tick: estado.tick, entidadeId: 'j', cmd })), eventos, DT_MS); };
  const correr = (ms: number) => { for (let i = 0; i < ticksDe(ms); i++) tick(); };
  const usar = (id: string) => { tick({ t: 'usarHabilidade', id, alvo: 'a' }); correr(700); };
  const basico = () => { tick({ t: 'ataqueBasico', alvo: 'a' }); correr(1800); };
  const falta = (id: string) => recargaRestante(estado, 'j', id);
  const recarga = (id: string) => ticksDe(habilidadeDoAtor(ctx, j, id)?.recargaMs ?? 0);
  const restam = (id: string) => j.flechasProntas?.find((f) => f.id === id)?.restantes ?? 0;
  return { estado, j, a, eventos, tick, correr, usar, basico, falta, recarga, restam };
}

describe('A recarga espera os básicos modificados', () => {
  it('fica presa enquanto houver ponta na corda e só começa quando a última sai', () => {
    const c = cena();
    c.usar(MARCA);
    expect(c.restam(MARCA)).toBe(3);
    for (let i = 3; i > 1; i--) {
      c.basico();
      expect(c.restam(MARCA)).toBe(i - 1);
      expect(c.falta(MARCA)).toBeGreaterThan(c.recarga(MARCA));
    }
    c.tick({ t: 'ataqueBasico', alvo: 'a' });
    while (c.restam(MARCA)) c.tick();
    expect(c.falta(MARCA)).toBeGreaterThan(c.recarga(MARCA) - 3);
    expect(c.falta(MARCA)).toBeLessThanOrEqual(c.recarga(MARCA));
    c.correr(9100);
    expect(c.falta(MARCA)).toBe(0);
  });

  it('usar de novo com a ponta na corda é recusado, com o motivo certo', () => {
    const c = cena();
    c.usar(MARCA);
    c.eventos.length = 0;
    c.tick({ t: 'usarHabilidade', id: MARCA, alvo: 'a' });
    expect(c.eventos).toContainEqual(expect.objectContaining({ t: 'acaoRecusada', habilidadeId: MARCA, motivo: 'na_corda' }));
  });

  it('sem usar os básicos, no dobro da recarga a ponta cai e a skill volta pronta', () => {
    const c = cena();
    c.usar(LEQUE);
    const pronta = c.j.flechasProntas?.[0];
    expect(PRAZO).toBe(2);
    expect(pronta?.recarga).toBe(c.recarga(LEQUE));
    while (c.estado.tick < (pronta?.ateTick ?? 0) - 1) c.tick();
    expect(c.restam(LEQUE)).toBe(1);
    expect(c.falta(LEQUE)).toBeGreaterThan(0);
    c.correr(50);
    expect(c.j.flechasProntas).toBeUndefined();
    expect(c.falta(LEQUE)).toBe(0);
    c.tick({ t: 'usarHabilidade', id: LEQUE, alvo: 'a' });
    expect(c.j.acao?.habilidadeId).toBe(LEQUE);
  });

  it('a ponta que outra skill absorve também conta como usada', () => {
    const c = cena();
    c.usar(LEQUE);
    expect(c.falta(LEQUE)).toBeGreaterThan(c.recarga(LEQUE));
    c.usar(MARCA);
    expect(c.restam(LEQUE)).toBe(0);
    expect(c.falta(LEQUE)).toBeLessThan(c.recarga(LEQUE));
    expect(c.falta(LEQUE)).toBeGreaterThan(0);
  });

  it('quem perde a ponta por morrer ou mudar de lugar fica só com a recarga normal', () => {
    const c = cena();
    c.usar(MARCA);
    expect(recolherBagagem(c.estado, c.j).recargas[MARCA]).toBe(c.recarga(MARCA));
    largarPontas(c.estado, c.j);
    expect(c.j.flechasProntas).toBeUndefined();
    expect(c.falta(MARCA)).toBe(c.recarga(MARCA));
  });

  it('a recarga zerada por um efeito não volta quando a última ponta sai', () => {
    const c = cena();
    c.usar(LEQUE);
    c.estado.recargas[`j_${LEQUE}`] = c.estado.tick;
    c.basico();
    expect(c.restam(LEQUE)).toBe(0);
    expect(c.falta(LEQUE)).toBe(0);
  });
});

describe('A flecha segue pelo que há no campo', () => {
  const objetos = (c: ReturnType<typeof cena>) => {
    c.estado.objetos.push(
      novoObjeto('barril', 'quebravel', 21, 20, { ref: 'barril', valor: 0 }),
      novoObjeto('erva', 'coleta', 22, 20, { itemId: 'erva_lunar', valor: 1 }),
      novoObjeto('ouro', 'ouro', 23, 20, { valor: 5 }),
    );
  };
  const feriu = (c: ReturnType<typeof cena>, id: string) => c.eventos.some((e) => (e.t === 'impacto' && e.alvoId === 'a' && e.habilidadeId === id) || (e.t === 'esquivou' && e.alvoId === 'a'));

  it('o tiro da mira quebra o que há no caminho e chega ao alvo', () => {
    const c = cena();
    objetos(c);
    c.usar(MARCA);
    expect(feriu(c, MARCA)).toBe(true);
    expect(c.estado.objetos.find((o) => o.objetoId === 'barril')?.abertoTick).toBeTruthy();
  });

  it('o básico modificado também segue; o comum continua parando no barril', () => {
    const c = cena();
    c.usar(MARCA);
    objetos(c);
    c.eventos.length = 0;
    c.basico();
    expect(feriu(c, c.j.ataqueBasico)).toBe(true);

    const comum = cena();
    objetos(comum);
    comum.basico();
    expect(feriu(comum, comum.j.ataqueBasico)).toBe(false);
  });

  it('a árvore quieta no caminho não segura o tiro, só a que foi mirada', () => {
    const com = (alvo: string) => {
      const c = cena();
      const tronco = criarInimigo(CONTEUDO.presets.get('boneco') ?? (() => { throw Error('sem boneco'); })(), 'tronco', 22, 20, ctx.balance);
      tronco.equipe = 'natureza';
      tronco.arvore = { tipo: 'pacifica', modo: 'dormindo', visual: { nome: 'arvore', escala: 1, x: 0, y: 0 }, expiraTick: 1e9, proximoTick: 1e9 } as unknown as NonNullable<typeof tronco.arvore>;
      c.estado.entidades.push(tronco);
      c.tick({ t: 'usarHabilidade', id: MARCA, alvo });
      c.correr(700);
      return new Set(c.eventos.flatMap((e) => (e.t === 'impacto' && e.habilidadeId === MARCA ? [e.alvoId] : [])));
    };
    expect(com('a')).toEqual(new Set(['a']));
    expect(com('tronco').has('tronco')).toBe(true);
  });
});
