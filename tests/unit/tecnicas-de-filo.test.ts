import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { lancarProjetil, moverProjeteis } from '../../src/combat/projeteis';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { teiaNaLuz } from '../../src/combat/visibilidade-teia';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { processarTracos, protecaoDaEstase } from '../../src/entities/criaturas/tracos';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { intervaloComAura } from '../../src/entities/ia-cadencia';
import { iluminado } from '../../src/entities/ia-mundo';
import { textosFilo } from '../../src/i18n/pt-BR-filo';
import { CONTEUDO, contexto, faseDeTexto } from '../apoio/fases';

function obter<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('Dado ausente no cenário');
  return v;
}

function cena(id: string) {
  const mapa = ['#'.repeat(22), ...Array.from({ length: 20 }, () => '#' + '.'.repeat(20) + '#'), '#'.repeat(22)];
  const ctx = contexto(faseDeTexto(mapa), undefined, 'mundo');
  const estado = criarEstado({ semente: 7, faseId: 'teste' });
  const eventos: EventoSimulacao[] = [];
  const j = criarJogador(obter(CONTEUDO.classes.get('guerreiro')), 'j', 10, 10, ctx.balance);
  j.hp = j.hpMax = 50000;
  j.autoAtaque = false;
  estado.entidades.push(j);
  const inimigo = (preset: string, x: number, y: number) => {
    const e = criarInimigo(obter(CONTEUDO.presets.get(preset)), 'm' + String(estado.entidades.length), x, y, ctx.balance, { nivel: 20 });
    estado.entidades.push(e);
    return e;
  };
  const e = inimigo(id, 6, 10);
  const simularAte = (pronto: () => boolean, limite = 600) => {
    for (let i = 0; i < limite && !pronto(); i++) simular(estado, ctx, [], eventos, DT_MS);
    expect(pronto()).toBe(true);
  };
  const disparar = (skill: string) => {
    const h = obter(CONTEUDO.habilidades.get(skill));
    lancarProjetil(estado, e, h, 1, fonteDaHabilidade(e, ctx, estado.tick, h), j, eventos);
    moverProjeteis(estado, ctx, eventos, 1000);
  };
  const tracos = () => { processarTracos(estado, ctx, () => true, eventos); };
  return { ctx, estado, j, e, eventos, inimigo, simularAte, disparar, tracos };
}

describe('as cinco técnicas de Filo', () => {
  it('a faísca atravessa dois aliados, mas só o primeiro fica aceso e leva o bônus para fora da aura', () => {
    const { estado, inimigo, simularAte } = cena('ticaozinho');
    const a = inimigo('obelisco_vigia', 8, 10), b = inimigo('obelisco_vigia', 9, 10);
    simularAte(() => !!a.criatura?.brasaAteTick);
    simularAte(() => !estado.projeteis.some(p => p.habilidadeId === 'faisca_de_vela'));
    expect(b.criatura?.brasaAteTick).toBeUndefined();
    posicionar(a, 14, 10);
    expect(intervaloComAura(a, estado.tick, 1300)).toBeCloseTo(1000);
    expect(intervaloComAura(a, obter(a.criatura?.brasaAteTick), 1300)).toBe(1300);
  });

  it('a torre repete o tiro mais forte na linha inicial, mesmo se o jogador já saiu', () => {
    const { estado, e, j, eventos, simularAte } = cena('bobinadora');
    simularAte(() => !!e.criatura?.repeticao);
    const primeiro = obter(estado.projeteis.find(p => p.donoId === e.id));
    const r = obter(e.criatura?.repeticao);
    const inicio = obter(eventos.find(ev => ev.t === 'projetilLancado' && ev.projetilId === primeiro.id)).tick;
    expect(r.tick - inicio).toBe(ticksDe(1250));
    posicionar(j, 10, 13);
    simularAte(() => estado.tick > r.tick);
    const segundo = obter(estado.projeteis.find(p => p.donoId === e.id));
    expect(eventos.find(ev => ev.t === 'projetilLancado' && ev.projetilId === segundo.id)?.tick).toBe(r.tick);
    expect(segundo.id).not.toBe(primeiro.id);
    expect(segundo.dirY).toBe(0);
    expect(segundo.multDano).toBeCloseTo(primeiro.multDano * 1.5);
    expect(e.criatura?.repeticao).toBeUndefined();
  });

  it.each(['empurrão', 'atordoamento'])('um %s interrompe a repetição da torre', como => {
    const { estado, ctx, e, j, eventos, simularAte } = cena('bobinadora');
    simularAte(() => !!e.criatura?.repeticao);
    const r = obter(e.criatura?.repeticao);
    if (como === 'empurrão') posicionar(e, 5, 10);
    else aplicarEfeito(estado, ctx, e, construirEfeito('atordoar', { duracaoMs: 500 }), j, null, eventos);
    simularAte(() => estado.tick >= r.tick);
    expect(e.criatura?.repeticao).toBeUndefined();
    expect(eventos.filter(ev => ev.t === 'projetilLancado' && ev.habilidadeId === 'raio_em_cadeia')).toHaveLength(1);
  });

  it.each(['jogador', 'breuzinho', 'tempo'])('o fragmento decide o roubo da tocha quando vence o %s', vencedor => {
    const { ctx, estado, e, j, eventos, simularAte, tracos } = cena('breuzinho');
    aplicarEfeito(estado, ctx, j, construirEfeito('tocha', { duracaoMs: 90000 }), j, null, eventos);
    const tocha = obter(j.efeitos.find(f => f.tipo === 'tocha'));
    const prazo = tocha.ateTick;
    simularAte(() => !!e.criatura?.fragmento);
    const f = obter(e.criatura?.fragmento);
    expect(tocha.ateTick).toBe(prazo);
    if (vencedor === 'jogador') posicionar(j, f.x, f.y);
    if (vencedor === 'tempo') { estado.tick = f.ateTick; tracos(); }
    simularAte(() => !e.criatura?.fragmento);
    expect(tocha.ateTick).toBe(prazo - (vencedor === 'breuzinho' ? ticksDe(30000) : 0));
  });

  it('a passagem da pedra retira a lentidão e a proteção só no caminho percorrido', () => {
    const { ctx, estado, j, inimigo, disparar, tracos } = cena('obelisco_vigia');
    const dentro = inimigo('goblin', 8, 10), fora = inimigo('goblin', 8, 11);
    tracos();
    expect(j.efeitos.some(f => f.tipo === 'atolado')).toBe(true);
    disparar('pedra_arremessada');
    tracos();
    expect(j.efeitos.some(f => f.tipo === 'atolado')).toBe(false);
    expect(protecaoDaEstase(estado, ctx, dentro)).toBe(0);
    expect(protecaoDaEstase(estado, ctx, fora)).toBe(25);
    estado.tick += ticksDe(3000);
    tracos();
    expect(protecaoDaEstase(estado, ctx, dentro)).toBe(25);
  });

  it('a luz revela teias e jogadores apenas no trajeto da lança e expira após quatro segundos', () => {
    const { ctx, estado, j, e, disparar, tracos } = cena('candelinha');
    const ponto = { x: 8, y: 10 };
    expect(teiaNaLuz(estado, ctx, ponto)).toBe(false);
    disparar('lanca_radiante');
    expect(iluminado(estado, ctx, j)).toBe(true);
    expect(teiaNaLuz(estado, ctx, ponto)).toBe(true);
    expect(teiaNaLuz(estado, ctx, { x: 8, y: 11 })).toBe(false);
    const copia = clonarEstado(estado);
    expect(copia.entidades[1]?.criatura?.trilha?.[0]).not.toBe(e.criatura?.trilha?.[0]);
    estado.tick += ticksDe(4000);
    tracos();
    expect(teiaNaLuz(estado, ctx, ponto)).toBe(false);
    expect(iluminado(estado, ctx, j)).toBe(false);
  });

  it('o Monstruário explica as cinco técnicas e como reagir a cada uma', () => {
    const textos: Record<string, string> = textosFilo;
    for (const id of ['ticaozinho', 'bobinadora', 'breuzinho', 'obelisco_vigia', 'candelinha']) {
      const p = obter(CONTEUDO.presets.get(id));
      const skill = obter(CONTEUDO.habilidades.get(obter(p.habilidades[0])));
      expect(textos[`monstro.${id}.tecnica`]).toContain(skill.nome);
      expect(textos[`monstro.${id}.dica`]).toBeTruthy();
    }
  });
});
