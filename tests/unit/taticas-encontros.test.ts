import { describe, expect, it } from 'vitest';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { ajustarGolpe } from '../../src/combat/equilibrio-vias';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { ticksDe } from '../../src/core/tempo';
import { aoCairNaArena, processarChefes, protecaoDoChefe } from '../../src/entities/criaturas/chefes';
import { formaDeChefe } from '../../src/entities/criaturas/generais';
import { abrirGuarda, defesaDoComum, defesaTreinadaPct, fatorPostura, protegerLinha, registrarPressao, revisarGuarda, veterano } from '../../src/entities/criaturas/postura';
import { comecarPerseguicao, criarEstadoIa } from '../../src/entities/ia';
import { avaliarFormacao, controleOcupado, fecharLinha, reagirABaixa, reconheceu } from '../../src/entities/ia-veterana';
import { notasTaticas } from '../../src/ui/taticas-monstruario';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

function encontro(id = 'orc', nivel = 50) {
  const ctx = contextoDoCenario('mundo');
  const j = jogadorTipico(ctx, 'guerreiro', 30);
  const e = inimigo(ctx, id, nivel);
  const m = mundo(ctx, 7, [j, e]);
  const { estado, eventos } = m;
  const ia = e.ia = criarEstadoIa(estado, e, ctx.balance.ia);
  comecarPerseguicao(estado, ctx, e, ia, j.id, eventos);
  const chefes = () => { processarChefes(estado, ctx, () => true, eventos); };
  const parar = () => {
    aplicarEfeito(estado, ctx, e, construirEfeito('atordoar', { duracaoMs: 2000 }),
      { id: j.id, x: j.x, y: j.y }, null, eventos);
  };
  return { ctx, j, e, ia, m, estado, chefes, parar };
}

describe('Inimigos veteranos', () => {
  it('mantém a introdução, exclui jogadores, treino e objetos da arena', () => {
    const { ctx, e, j } = encontro('orc', 20);
    expect(veterano(ctx, e)).toBe(false);
    expect(veterano(ctx, j)).toBe(false);
    e.nivel = 21;
    expect(veterano(ctx, e)).toBe(true);
    expect(veterano(contextoDoCenario('campanha'), e)).toBe(true);
    e.criatura = { donoId: 'chefe' };
    expect(veterano(ctx, e)).toBe(false);
    e.criatura = {};
    e.bonecoAte = 99;
    expect(veterano(ctx, e)).toBe(false);
  });

  it('oferece saídas para a defesa treinada e não soma cobertura', () => {
    const { ctx, e, j, parar } = encontro();
    expect([1, 20, 21, 30, 50, 80, 100].map(defesaTreinadaPct)).toEqual([0, 0, 0.2, 2, 6, 12, 12]);
    expect(defesaDoComum(ctx, e, j, 0, false)).toBeCloseTo(0.94);
    expect(defesaDoComum(ctx, e, j, 0, true)).toBe(1);
    e.criatura = { coberturaAte: 2 };
    expect(defesaDoComum(ctx, e, j, 0, false)).toBe(1);
    e.criatura = {};
    parar();
    expect(defesaDoComum(ctx, e, j, 0, false)).toBe(1);
  });

  it('trava o rumo da guarda, abre uma brecha compartilhada e depois a fecha', () => {
    const { e, j } = encontro();
    abrirGuarda(e, j, 0);
    expect(fatorPostura(e, j, 0)).toBe(0.55);
    j.px = e.px + 1;
    expect(fatorPostura(e, j, 1)).toBe(1.25);
    registrarPressao(e, j, 1, 2);
    j.px = e.px - 1;
    expect(fatorPostura(e, j, 2)).toBe(1.25);
    expect(fatorPostura(e, j, 1 + ticksDe(1200))).toBe(1);
  });

  it('quebra a guarda por controle, perda de vida ou prazo', () => {
    for (const motivo of ['controle', 'dano', 'fim']) {
      const { e, j, parar } = encontro();
      abrirGuarda(e, j, 0);
      if (motivo === 'controle') parar();
      if (motivo === 'dano') e.hp -= Math.ceil(e.hpMax / 5);
      const tick = motivo === 'fim' ? ticksDe(1350) : 1;
      revisarGuarda(e, tick);
      expect(fatorPostura(e, j, tick)).toBe(1.25);
    }
  });

  it('amortece excessos mesmo 20 níveis acima, contabilizando só a vida perdida na janela', () => {
    const { ctx, e, j } = encontro('rei_goblin');
    const pico = e.hpMax;
    expect(ajustarGolpe(ctx, j, e, 0, pico)).toBeLessThan(pico / 2);
    const leve = Math.round(pico * 0.09);
    expect(ajustarGolpe(ctx, j, e, 0, leve)).toBe(leve);
    registrarPressao(e, j, 0, 0);
    expect(ajustarGolpe(ctx, j, e, 0, leve)).toBe(leve);
    registrarPressao(e, j, 0, Math.ceil(pico * 0.28));
    expect(ajustarGolpe(ctx, j, e, 1, leve)).toBeLessThan(leve);
    expect(ajustarGolpe(ctx, j, e, ticksDe(1000), leve)).toBe(leve);
    e.hp = Math.floor(pico / 4);
    expect(ajustarGolpe(ctx, j, e, 1, leve)).toBe(leve);
    e.criatura = { brechaAte: 30 };
    expect(ajustarGolpe(ctx, j, e, 1, leve)).toBe(Math.round(leve * 1.25));
    expect(ajustarGolpe(ctx, j, e, 1, pico)).toBeGreaterThan(pico * 0.3);
    expect(ajustarGolpe(ctx, j, e, 1, pico * 10)).toBeLessThan(pico * 0.48);
  });

  it('considera servos na pressão, sem dar a eles as defesas dos inimigos', () => {
    const { ctx, estado, e, ia, j } = encontro('rei_goblin');
    const servo = inimigo(ctx, 'esqueleto', 30, 'servo', 5);
    servo.invocacao = { donoId: j.id, expiraTick: 999, dominado: false, comportamento: 'agressivo',
      avatar: false, golpesRestantes: 0, abates: 0, criadoTick: 0, nivelDominacao: 0 };
    servo.equipe = j.equipe;
    estado.entidades.push(servo);
    expect(veterano(ctx, servo)).toBe(false);
    expect(ajustarGolpe(ctx, servo, e, 0, e.hpMax)).toBe(ajustarGolpe(ctx, j, e, 0, e.hpMax));
    registrarPressao(e, servo, 0, e.hpMax * 0.3);
    const dano = Math.round(e.hpMax * 0.06);
    expect(ajustarGolpe(ctx, j, e, 1, dano)).toBeLessThan(dano);
    ia.alvoId = servo.id;
    expect(avaliarFormacao(estado, ctx, e, ia, servo)).toBe(j);
  });

  it('não sobrepõe a guarda a objetivos de arena e preserva a recompensa por derrubar a última torre', () => {
    const { ctx, e, chefes, estado } = encontro('dragao_raio');
    chefes();
    expect(e.criatura?.guardaAte).toBeUndefined();
    const torres = estado.entidades.filter(a => a.criatura?.vinculo === 'torre');
    expect(torres.length).toBeGreaterThan(1);
    for (const torre of torres) {
      expect(protecaoDoChefe(estado, ctx, e)).toBe(0);
      torre.hp = 0;
      aoCairNaArena(estado, ctx, torre, []);
    }
    expect(protecaoDoChefe(estado, ctx, e)).toBe(1.25);
  });

  it('reserva o controle e reage a duas baixas rápidas', () => {
    const { ctx, e, j, ia, estado } = encontro();
    const a = inimigo(ctx, 'goblin', 50, 'a', 5);
    const b = inimigo(ctx, 'goblin', 50, 'b', 7);
    estado.entidades.push(a, b);
    ia.reservouControle = j.id;
    ia.controleAte = 10;
    expect(controleOcupado(estado, ctx, a, j)).toBe(true);
    estado.tick = 10;
    expect(controleOcupado(estado, ctx, a, j)).toBe(false);
    reagirABaixa(estado, ctx, a);
    expect(e.criatura?.moralAte).toBeUndefined();
    reagirABaixa(estado, ctx, b);
    expect(e.criatura?.moralAte).toBeGreaterThan(estado.tick);
    expect(fatorPostura(e, j, 10)).toBe(1.18);
  });

  it('só reage à repetição observada e esquece o padrão', () => {
    const { ctx, e, j, ia, estado } = encontro('cultista', 51);
    for (const tick of [1, ticksDe(600)]) {
      estado.tick = tick;
      j.ultimaHabilidade = { id: 'golpe_pesado', chave: 'a', tick, alvoId: e.id };
      avaliarFormacao(estado, ctx, e, ia, j);
      expect(reconheceu(ia, tick)).toBe(tick !== 1);
    }
    expect(reconheceu(ia, ticksDe(5700))).toBe(false);
  });

  it('protege a formação uma vez e permite furar a linha por foco, flanco e baixa de apoio', () => {
    const { ctx, estado, j, e, m } = encontro();
    const a = inimigo(ctx,'fiandeira_de_neve',50,'cura',8,8);
    const b = inimigo(ctx,'cultista',50,'mago',8,10);
    for (const o of [a,b]) {
      estado.entidades.push(o);
      o.ia = criarEstadoIa(estado,o,ctx.balance.ia);
      comecarPerseguicao(estado,ctx,o,o.ia,j.id,m.eventos);
    }
    expect(fecharLinha(estado,ctx,e,j)).toBe(true);
    expect(fecharLinha(estado,ctx,e,j)).toBe(false);
    const pico = b.hpMax * 3;
    expect(protegerLinha(ctx,b,j,1,pico)).toBeLessThan(b.hpMax / 2);
    expect(protegerLinha(ctx,b,j,ticksDe(2200),pico)).toBe(pico);
    expect(protegerLinha(ctx,b,{...j,alvoSelecionado:b.id},1,pico)).toBe(pico);
    expect(protegerLinha(ctx,b,{...j,px:b.px + 2},1,pico)).toBe(pico);
    a.hp = 0;
    reagirABaixa(estado,ctx,a);
    expect(b.criatura?.moralAte).toBeGreaterThan(0);
    expect(b.ia?.linha).toBeUndefined();
    expect(protegerLinha(ctx,b,j,1,pico)).toBe(pico);
  });

  it('impede que uma rajada apague o chefe e preserva uma brecha mais eficaz', () => {
    const { ctx, e, j } = encontro('rei_goblin',60);
    const pico = e.hpMax;
    for (let i = 0; i < 12; i++) {
      const recebido = ajustarGolpe(ctx,j,e,i,pico);
      expect(recebido).toBeGreaterThan(0);
      e.hp -= recebido;
      registrarPressao(e,j,i,recebido);
    }
    expect(e.hp).toBeGreaterThan(pico / 2);
    const fechado = ajustarGolpe(ctx,j,e,13,pico);
    e.criatura = { brechaAte: 60 };
    expect(ajustarGolpe(ctx,j,e,13,pico)).toBeGreaterThan(fechado);
    e.criatura = { expostoAteTick: 60 };
    expect(ajustarGolpe(ctx,j,e,13,pico)).toBeGreaterThan(0.3 * pico);
  });

  it('o Rei das Fagulhas chama o bando na abertura', () => {
    const { m, estado } = encontro('rei_goblin', 60);
    m.rodar(ticksDe(2100));
    expect(estado.entidades.some(o => o.preset === 'goblin')).toBe(true);
  });

  it('antecipa o aviso do Dragão e mantém tempo para sair antes do silêncio', () => {
    const { e, j, estado, chefes } = encontro('dragao_gelo', 60);
    chefes();
    estado.tick = ticksDe(1900);
    chefes();
    expect(e.criatura?.zonas?.[0]?.tipo).toBe('avisoSilencio');
    expect(j.efeitos.some(f => f.tipo === 'silenciar')).toBe(false);
    estado.tick += ticksDe(1100);
    chefes();
    expect(e.criatura?.zonas?.[0]?.tipo).toBe('silencio');
    expect(j.efeitos.some(f => f.tipo === 'silenciar')).toBe(true);
    const antigo = encontro('dragao_gelo', 20);
    antigo.chefes();
    expect(antigo.e.criatura?.proximoCicloTick).toBe(ticksDe(9000));
    expect(antigo.e.criatura?.guardaAte).toBeUndefined();
  });

  it('permite cancelar a repulsão antes do impacto', () => {
    const { e, j, estado, chefes, parar } = encontro('rei_goblin');
    registrarPressao(e, j, 0, e.hpMax * 0.21);
    chefes();
    expect(e.criatura?.zonas?.[0]?.tipo).toBe('repulsao');
    estado.tick++;
    parar();
    chefes();
    expect(e.criatura?.zonas).toEqual([]);
  });

  it('o Monstruário usa o nível da forma avistada e só revela respostas após a vitória', () => {
    const p = contextoDoCenario('mundo').conteudo.presets.get('goblin');
    if (!p) throw Error('goblin ausente');
    expect(notasTaticas(p, 20, true).sinais).toEqual([]);
    expect(notasTaticas(p, 50, false).respostas).toEqual([]);
    expect(notasTaticas(p, 50, true).sinais.join()).toContain('6%');
    expect(notasTaticas(p, 50, true).respostas.join()).toContain('costas');
    const general = notasTaticas(formaDeChefe(p), 60, true);
    expect(general.sinais.join()).toContain('rajadas');
    expect(general.sinais.join()).not.toContain('Defesa treinada');
  });
});
