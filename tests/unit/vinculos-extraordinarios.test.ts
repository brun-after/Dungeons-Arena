import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito, lentidaoPct, processarEfeitos } from '../../src/combat/efeitos';
import { iniciarFenomeno } from '../../src/combat/fusao/pulsar';
import { alimentarPacto, atualizarVinculosExtraordinarios } from '../../src/combat/fusao/vinculos-extraordinarios';
import { aplicarImpacto } from '../../src/combat/golpe';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar, type Entidade } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const obter = <T>(valor: T | undefined | null): T => {
  if (valor === undefined || valor === null) throw new Error('Ausente');
  return valor;
};
const ids = {
  floresta: 'f__prisao_terra__dreno_trevas__rr_trevas',
  pacto: 'f__projetil_fisico__cura_sagrado__rr_trevas',
  coroa: 'f__chuva_gelo__nova_fisico__rr_gelo',
};

function cena(tipo: keyof typeof ids) {
  const st = criarEstado({ semente: 3, faseId: ctx.fase.id });
  const classe = obter(ctx.conteudo.classes.get('mago'));
  const ator = criarJogador(classe, 'ator', 2, 5, ctx.balance);
  const aliado = criarJogador(classe, 'aliado', 6, 5, ctx.balance);
  const inimigo = (id: string, x: number, y: number) => {
    const e = criarInimigo(obter(ctx.conteudo.presets.get('goblin')), id, x, y, ctx.balance);
    e.hp = e.hpMax = 100_000;
    st.entidades.push(e);
    return e;
  };
  const vitima = inimigo('vitima', 4, 5);
  aliado.hpMax = ator.hpMax = 10_000;
  aliado.hp = ator.hp = 1;
  st.entidades.push(ator, aliado);
  const saida: EventoSimulacao[] = [];
  const h = obter(resolverHabilidade(ctx, ids[tipo]));
  const fonte = { ...fonteDaHabilidade(ator, ctx, st.tick, h), d20Minimo: 20, multDano: 12 };
  function lancar() {
    const mira = tipo === 'pacto' ? { x: 7, y: 5 } : tipo === 'coroa' ? ator : vitima;
    iniciarFenomeno(st, ctx, ator, h, { acaoId: 1, fonte, hab: h, mira }, tipo === 'floresta' ? vitima : null, mira, 6, saida);
  }
  function pulso() {
    st.tick = obter(st.fases?.[0]).tick;
    processarAcoes(st, ctx, saida);
  }
  return { st, ator, aliado, vitima, inimigo, saida, lancar, pulso };
}

describe('Floresta Faminta', () => {
  it('preserva o pulso inteiro e a cura central, sem imobilizar ou drenar os dois alvos extras', () => {
    const c = cena('floresta');
    const controle = cena('floresta');
    const a = c.inimigo('a', 4, 4);
    const b = c.inimigo('b', 4, 6);
    const outro = c.inimigo('c', 5, 5);
    const longe = c.inimigo('d', 8, 5);
    let hp = c.vitima.hp;
    for (let i = 0; i < 3; i++) {
      const antes = a.hp;
      if (i === 0) {
        c.lancar();
        controle.lancar();
      } else {
        c.pulso();
        controle.pulso();
      }
      const dano = hp - c.vitima.hp;
      expect(dano).toBeGreaterThan(0);
      expect(antes - a.hp).toBe(Math.round(dano * 0.2));
      expect(a.hp).toBe(b.hp);
      expect(c.vitima.hp).toBe(controle.vitima.hp);
      expect(c.ator.hp).toBe(controle.ator.hp);
      hp = c.vitima.hp;
    }
    expect(c.vitima.efeitos.some(e => e.tipo === 'enraizado')).toBe(true);
    expect(a.efeitos).toHaveLength(0);
    expect(b.efeitos).toHaveLength(0);
    expect(outro.hp).toBe(outro.hpMax);
    expect(longe.hp).toBe(longe.hpMax);
    expect(c.aliado.hp).toBe(1);
    expect(c.saida.filter(e => e.t === 'extraordinaria' && e.fase === 'impacto')).toHaveLength(6);
    expect(c.st.fases).toBeUndefined();
  });

  it('recalcula os ramos e encerra o vínculo quando a presa sai do alcance', () => {
    const c = cena('floresta');
    const proximo = c.inimigo('perto', 4, 7);
    const longe = c.inimigo('longe', 4, 8);
    c.lancar();
    const hp = proximo.hp;
    expect(hp).toBeLessThan(proximo.hpMax);
    expect(longe.hp).toBe(longe.hpMax);
    // A Floresta ergue duas pedras laterais. Uma parede de outra conjuração ainda barra os ramos.
    const externo = c.inimigo('externo', 4, 3);
    const parede = obter(c.st.camposTaticos?.find(p => p.tipo === 'muralha' && p.x === 4 && p.y === 4));
    parede.acaoId = 2;
    posicionar(proximo, 4, 9);
    posicionar(longe, 4, 7);
    c.pulso();
    expect(proximo.hp).toBe(hp);
    expect(externo.hp).toBe(externo.hpMax);
    expect(longe.hp).toBeLessThan(longe.hpMax);
    const antes = c.vitima.hp;
    posicionar(c.ator, 1, 1);
    posicionar(c.vitima, 9, 9);
    c.pulso();
    expect(c.vitima.hp).toBe(antes);
    expect(c.st.fases).toBeUndefined();
    expect(c.saida.at(-1)).toMatchObject({ t: 'extraordinaria', fase: 'fim', tipo: 'floresta' });
  });
});

describe('Pacto de Sangue', () => {
  it('só cria o fio quando a Lâmina Votiva cura e limita a cura extra aos 8% do aliado', () => {
    const semCura = cena('pacto');
    semCura.aliado.hp = semCura.aliado.hpMax;
    semCura.lancar();
    expect(semCura.st.pactosDeSangue).toBeUndefined();
    const c = cena('pacto');
    c.lancar();
    expect(c.aliado.hp).toBeGreaterThan(1);
    expect(c.saida).toContainEqual(expect.objectContaining({ t: 'extraordinaria', tipo: 'pacto', fase: 'inicio', origemId: 'vitima', destinoId: 'aliado' }));
    const antes = c.aliado.hp;
    const copia = clonarEstado(c.st);
    alimentarPacto(c.st, ctx, c.ator, c.vitima, 5, c.saida);
    alimentarPacto(c.st, ctx, c.ator, c.vitima, 35, c.saida);
    expect(c.aliado.hp).toBe(antes + 4);
    alimentarPacto(c.st, ctx, c.ator, c.vitima, 10_000, c.saida);
    expect(c.aliado.hp).toBe(antes + 800);
    expect(c.st.pactosDeSangue).toBeUndefined();
    expect(copia.pactosDeSangue?.[0]?.restante).toBe(800);
  });

  it('conta só dano direto do autor na vítima, excluindo aliados, invocações e pulsos de estado', () => {
    const c = cena('pacto');
    c.lancar();
    const antes = c.aliado.hp;
    const golpear = (quem: Entidade, alvo: Entidade) => {
      const hab = obter(resolverHabilidade(ctx, 'projetil_fisico'));
      const fonte = { ...fonteDaHabilidade(quem, ctx, c.st.tick, hab), d20Minimo: 20, multDano: 12 };
      aplicarImpacto(c.st, ctx, alvo, { fonte, hab, acaoId: 2, indice: 0 }, c.saida);
    };
    const servo = c.inimigo('servo', 5, 4);
    servo.equipe = c.ator.equipe;
    servo.invocacao = { donoId: c.ator.id, expiraTick: 100, dominado: false, comportamento: 'agressivo', avatar: false, golpesRestantes: 0, abates: 0, criadoTick: 0, nivelDominacao: 0 };
    // O próprio beneficiário poderia recuperar vida por Aço Sagrado e Quebra-alma.
    const outroAliado = criarJogador(obter(ctx.conteudo.classes.get('mago')), 'outroAliado', 5, 6, ctx.balance);
    c.st.entidades.push(outroAliado);
    golpear(outroAliado, c.vitima);
    golpear(servo, c.vitima);
    golpear(c.ator, c.inimigo('outro', 6, 6));
    expect(c.st.pactosDeSangue?.[0]?.restante).toBe(800);
    aplicarEfeito(c.st, ctx, c.vitima, construirEfeito('sangrando', { duracaoMs: 3000, valor: 100 }), c.ator, null, c.saida);
    c.st.tick += ticksDe(ctx.balance.efeitos.intervaloPeriodicoMs);
    const antesDoPulso = c.vitima.hp;
    processarEfeitos(c.st, ctx, c.saida);
    expect(c.vitima.hp).toBeLessThan(antesDoPulso);
    expect(c.aliado.hp).toBe(antes);
    const hp = c.vitima.hp;
    golpear(c.ator, c.vitima);
    expect(c.aliado.hp).toBeGreaterThan(antes);
    expect(c.aliado.hp - antes).toBe(Math.floor((hp - c.vitima.hp) / 10));
  });

  it('respeita o veneno, a vida máxima e o teto de cura efetiva sem acumular excedente', () => {
    const c = cena('pacto');
    c.lancar();
    const antes = c.aliado.hp;
    aplicarEfeito(c.st, ctx, c.aliado, construirEfeito('envenenado', { pct: 50, valor: 1, duracaoMs: 3000 }), c.vitima, null, c.saida);
    alimentarPacto(c.st, ctx, c.ator, c.vitima, 100, c.saida);
    expect(c.aliado.hp).toBe(antes + 5);
    c.aliado.hp = c.aliado.hpMax - 2;
    alimentarPacto(c.st, ctx, c.ator, c.vitima, 100, c.saida);
    expect(c.aliado.hp).toBe(c.aliado.hpMax);
    expect(c.st.pactosDeSangue?.[0]?.restante).toBe(793);
    c.aliado.hp -= 20;
    atualizarVinculosExtraordinarios(c.st, ctx, c.saida);
    expect(c.aliado.hp).toBe(c.aliado.hpMax - 20);
  });

  it.each(['campo', 'feixe', 'horda', 'encanto'])('o impacto de %s não alimenta o Pacto', origem => {
    const c = cena('pacto');
    c.lancar();
    const hp = c.vitima.hp;
    const antes = c.aliado.hp;
    const hab = { ...obter(resolverHabilidade(ctx, origem === 'feixe' ? 'feixe_gelo' : 'projetil_fisico')) };
    if (origem === 'horda') hab.daHorda = true;
    const fonte = { ...fonteDaHabilidade(c.ator, ctx, c.st.tick, hab), d20Minimo: 20, multDano: 12 };
    aplicarImpacto(c.st, ctx, c.vitima, {
      fonte, hab, acaoId: 3, indice: 0, deCampo: origem === 'campo', deEncanto: origem === 'encanto',
    }, c.saida);
    expect(c.vitima.hp).toBeLessThan(hp);
    expect(c.aliado.hp).toBe(antes);
    expect(c.st.pactosDeSangue?.[0]?.restante).toBe(800);
  });

  it.each(['tempo', 'distancia', 'parede', 'renascimento'])('rompe o fio por %s, inclusive entre ataques', motivo => {
    const c = cena('pacto');
    c.lancar();
    expect(c.st.pactosDeSangue).toHaveLength(1);
    const antes = c.aliado.hp;
    if (motivo === 'tempo') c.st.tick += ticksDe(4000);
    if (motivo === 'distancia') posicionar(c.aliado, 10, 5);
    if (motivo === 'renascimento') c.vitima.geracao++;
    const mapa = SALA_ABERTA.map((linha, y) => y === 5 ? '#....#.....#' : linha);
    atualizarVinculosExtraordinarios(c.st, motivo === 'parede' ? contexto(faseDeTexto(mapa)) : ctx, c.saida);
    expect(c.st.pactosDeSangue).toBeUndefined();
    alimentarPacto(c.st, ctx, c.ator, c.vitima, 100, c.saida);
    expect(c.aliado.hp).toBe(antes);
  });
});

describe('Coroa do Inverno', () => {
  it('fixa o terceiro aro, deixa o centro livre e só resfria uma vez sem dano adicional', () => {
    const c = cena('coroa');
    posicionar(c.ator, 5, 5);
    posicionar(c.vitima, 9, 5);
    c.lancar();
    c.pulso();
    expect(c.st.coroasDoInverno).toBeUndefined();
    c.pulso();
    expect(c.st.coroasDoInverno?.[0]).toMatchObject({ x: 5, y: 5, raio: 3, ateTick: c.st.tick + ticksDe(2500) });
    const copia = clonarEstado(c.st);
    posicionar(c.ator, 2, 2);
    const centro = c.inimigo('centro', 5, 5);
    posicionar(c.vitima, 8, 8);
    atualizarVinculosExtraordinarios(c.st, ctx, c.saida);
    expect(lentidaoPct(centro, c.st.tick)).toBe(0);
    expect(lentidaoPct(c.vitima, c.st.tick)).toBe(20);
    expect(c.vitima.efeitos.find(e => e.tipo === 'resfriado')?.ateTick).toBe(c.st.tick + ticksDe(1200));
    expect(copia.coroasDoInverno?.[0]?.atingidos).toHaveLength(0);
    c.st.tick += ticksDe(1300);
    posicionar(c.vitima, 8, 5);
    atualizarVinculosExtraordinarios(c.st, ctx, c.saida);
    expect(lentidaoPct(c.vitima, c.st.tick)).toBe(0);
    expect(c.vitima.hp).toBe(c.vitima.hpMax);
    c.st.tick += ticksDe(1200);
    atualizarVinculosExtraordinarios(c.st, ctx, c.saida);
    expect(c.st.coroasDoInverno).toBeUndefined();
  });

  it('o primeiro cruzamento não renova lentidão superior nem a substitui quando acabar', () => {
    const c = cena('coroa');
    posicionar(c.vitima, 9, 5);
    c.lancar();
    c.pulso();
    c.pulso();
    posicionar(c.vitima, 5, 5);
    aplicarEfeito(c.st, ctx, c.vitima, construirEfeito('resfriado', { duracaoMs: 500, pct: 40 }), c.ator, null, c.saida);
    atualizarVinculosExtraordinarios(c.st, ctx, c.saida);
    expect(lentidaoPct(c.vitima, c.st.tick)).toBe(40);
    c.st.tick += ticksDe(600);
    atualizarVinculosExtraordinarios(c.st, ctx, c.saida);
    expect(lentidaoPct(c.vitima, c.st.tick)).toBe(0);
  });
});
