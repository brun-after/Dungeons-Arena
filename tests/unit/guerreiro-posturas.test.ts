import { describe, expect, it } from 'vitest';
import { lerComando } from '../../src/arena/protocolo';
import { lancarProjetil } from '../../src/combat/projeteis';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { simular } from '../../src/core/simulacao';
import { DT_MS } from '../../src/core/loop';
import { fonteDaHabilidade, iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { marcarFrenesi, emFrenesi } from '../../src/combat/furia';
import { usarMovimento } from '../../src/combat/movimento-classe';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { interceptarMarcial, processarMarciais } from '../../src/combat/guerreiro/campos';
import { acertouMarcial } from '../../src/combat/guerreiro/habilidades';
import { arremesso, danoDePostura, danoExtra, interceptarAvanco } from '../../src/combat/guerreiro/impacto';
import {
  campo,
  custoIra,
  depoisDoPasso,
  impulso,
  marcial,
  NOMES,
  parcelaAbsorvida,
  passoDaMarcha,
  posturaAcesa,
  prepararMarcial,
  recargaDaPosturaMs,
  registrarComum,
  trilha,
  trocarPostura,
} from '../../src/combat/guerreiro/estado';
import { aplicarBagagem, recolherBagagem } from '../../src/mundo/bagagem';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { recalcularFicha } from '../../src/progression/derivados';
import { idItemBase } from '../../src/progression/gerar-item-base';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | null | undefined): T {
  if (v == null) throw Error('ausente');
  return v;
}
function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const s = criarEstado({ semente: 11, faseId: 'teste' });
  const e = criarJogador(obter(CONTEUDO.classes.get('guerreiro')), 'j', 3, 5, ctx.balance);
  const a = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'a', 4, 5, ctx.balance);
  const b = criarInimigo(obter(CONTEUDO.presets.get('boneco')), 'b', 3, 6, ctx.balance);
  const out: EventoSimulacao[] = [];
  s.entidades.push(e, a, b);
  e.nivel = 90;
  e.hpMax = 1000;
  e.hp = 655;
  e.mana = e.manaMax = 1000;
  a.hp = a.hpMax = b.hp = b.hpMax = 5000;
  const h = (id = e.ataqueBasico) => obter(habilidadeDoAtor(ctx, e, id, s.tick));
  return { e, a, b, s, ctx, out, h };
}

describe('Guerreiro — comandos, recursos e colisões', () => {
  it('reduz uma vez o dano bruto da postura no PvP e preserva o dano contra criaturas', () => {
    const u = cena();
    u.ctx = contexto(faseDeTexto(SALA_ABERTA), u.ctx.balance, 'mundo');
    const oponente = criarJogador(obter(CONTEUDO.classes.get('mago')), 'oponente', 4, 4, u.ctx.balance);
    u.e.equipe = 'equipe-a';
    oponente.equipe = 'equipe-b';
    u.s.entidades.push(oponente);
    const perda = (alvo: typeof u.e, viaPostura: boolean, valor: number) => {
      alvo.hp = alvo.hpMax = 1000;
      (viaPostura ? danoDePostura : danoExtra)(u, alvo, valor);
      return 1000 - alvo.hp;
    };
    const pvp = perda(oponente, true, 100);
    expect(pvp).toBeGreaterThan(0);
    expect(pvp).toBe(perda(oponente, false, 60));
    expect(perda(u.a, true, 100)).toBe(perda(u.a, false, 100));
  });
  it('a rede recusa combinações de botão e postura inexistentes', () => {
    const cmd = { t: 'movimentoClasse', botao: 0, postura: 1 };
    expect(lerComando(cmd)).toEqual(cmd);
    expect(lerComando({ ...cmd, botao: 2 })).toBeNull();
    for (const postura of [3, -1, 0.5, '1']) expect(lerComando({ ...cmd, postura })).toBeNull();
  });
  it('o giro defensivo devolve só um projétil hostil e termina ao expirar', () => {
    const { s, e, ctx, out, a, h } = cena();
    trocarPostura(ctx, e, 1, 0);
    marcarFrenesi(ctx, e, 0);
    const c = campo(e, e, 0, 'giro', 1000, 'fisico', 1);
    c.golpe = obter(prepararMarcial(ctx, e, h('redemoinho'), 0));
    const tiro = obter(resolverHabilidade(ctx, 'tiro'));
    const disparar = (ator: typeof e, alvo: typeof e) =>
      obter(lancarProjetil(s, ator, tiro, 3, fonteDaHabilidade(ator, ctx, s.tick, tiro), alvo, out)[0]);
    const hp = a.hp;
    expect(interceptarMarcial(s, ctx, out, disparar(e, a), e.x, e.y, [e])).toBeUndefined();
    expect(interceptarMarcial(s, ctx, out, disparar(a, e), e.x, e.y, [e])).toBe(e);
    expect(a.hp).toBeLessThan(hp);
    expect(e.guerreiro?.campos?.filter((f) => f.tipo === 'reflexo')).toHaveLength(1);
    s.tick = ticksDe(1000);
    expect(interceptarMarcial(s, ctx, out, disparar(a, e), e.x, e.y, [e])).toBeUndefined();
  });
  it('só a última ação preparada durante o salto paga na aterrissagem', () => {
    const { s, e, ctx, out, a } = cena();
    e.habilidades = [...e.habilidades, 'brado', 'redemoinho'];
    usarMovimento(s, ctx, e, out, 1, 0, undefined, 2);
    expect(e.movimentoClasse?.modo?.tipo).toBe('salto');
    marcarFrenesi(ctx, e, 0);
    expect(iniciarAcao(s, ctx, e, 'brado', a.id, out)).toBe(true);
    expect(iniciarAcao(s, ctx, e, 'redemoinho', a.id, out)).toBe(true);
    expect(e.guerreiro?.fila?.id).toBe('redemoinho');
    expect(e.hp).toBe(655);
    expect(emFrenesi(e, 0)).toBe(true);
    for (let i = 0; i < 180 && e.guerreiro?.fila; i++) simular(s, ctx, [], out, DT_MS);
    expect(e.guerreiro?.fila).toBeUndefined();
    const inicio = out.filter((f) => f.t === 'acaoIniciada' && f.atorId === e.id);
    expect(inicio).toMatchObject([{ habilidadeId: 'redemoinho' }]);
    const acao = obter(inicio[0]);
    if (acao.t !== 'acaoIniciada') throw new Error('ação não iniciada');
    // A regeneração no deslocamento pode alterar a vida entre o salto e a queda.
    expect(acao.custoVida).toBe(custoIra(e.hp + obter(acao.custoVida)));
    expect(emFrenesi(e, s.tick)).toBe(false);
  });
  it('fixa o elemento só na confirmação e mantém três recargas independentes', () => {
    const { ctx, e, h } = cena();
    const barra = obter(e.bolsa).barra;
    barra[2] = 'comum_teste';
    registrarComum(e, { ...h(), id: 'comum_teste', elemento: 'fogo' });
    expect(trocarPostura(ctx, e, 1, 0)).toBe(true);
    registrarComum(e, { ...h(), id: 'comum_teste', elemento: 'gelo' });
    expect(e.guerreiro).toMatchObject({ aura: 'fogo', proxima: 'gelo' });
    expect(trocarPostura(ctx, e, 2, 1)).toBe(true);
    expect(trocarPostura(ctx, e, 0, 2)).toBe(true);
    expect(trocarPostura(ctx, e, 1, 3)).toBe(false);
    // D-254: 60 s no começo e 30 s a partir do nível 90.
    expect([1, 29, 30, 60, 90, 100].map((n) => recargaDaPosturaMs(ctx, n))).toEqual([60000, 60000, 50000, 40000, 30000, 30000]);
    expect(trocarPostura(ctx, e, 1, ticksDe(30000) - 1)).toBe(false);
    expect(trocarPostura(ctx, e, 1, ticksDe(30000))).toBe(true);
    expect(e.guerreiro?.aura).toBe('gelo');
  });
  it('o efeito da postura dura 20 segundos e a versão das habilidades continua a dela', () => {
    const { e, a, s, ctx, out, h } = cena();
    const fim = ticksDe(ctx.balance.ajustesClasses.guerreiro.posturas.duracaoMs);
    const fisico = { ...h(), elemento: null, tipoAtaque: 'fisico' as const };
    expect(fim).toBe(ticksDe(20000));
    expect(posturaAcesa(e, 0)).toBeNull();
    // Defensiva: absorve só enquanto dura.
    trocarPostura(ctx, e, 1, 0);
    expect(parcelaAbsorvida(e, fisico, 100, fim - 1)).toBe(25);
    expect(parcelaAbsorvida(e, fisico, 100, fim)).toBe(0);
    s.tick = fim;
    expect(interceptarAvanco(s, ctx, out, criarInimigo(obter(CONTEUDO.presets.get('orc')), 'o', 5, 5, ctx.balance), e, 2)).toBe(false);
    // Técnica: cada passo deixa rastro no prazo e nenhum depois dele.
    trocarPostura(ctx, e, 2, 0);
    const passo = (tick: number) => {
      const antes = e.px;
      e.x += 1;
      e.px += 1;
      depoisDoPasso(e, tick, antes, e.py, false);
      return e.guerreiro?.campos?.length ?? 0;
    };
    expect(passo(fim - 1)).toBe(1);
    expect(passo(fim)).toBe(1);
    expect(obter(prepararMarcial(ctx, e, h('redemoinho'), fim)).postura).toBe(2);
    // Ofensiva: o sangramento dos básicos acaba com o efeito.
    trocarPostura(ctx, e, 0, 0);
    const basico = h();
    const g = { ...obter(prepararMarcial(ctx, e, basico, fim)), melee: true };
    acertouMarcial(s, ctx, e, a, basico, g, true, 50, 0, out);
    expect(a.efeitos.some((f) => f.tipo === 'sangrando')).toBe(false);
    s.tick = fim - 1;
    acertouMarcial(s, ctx, e, a, basico, g, true, 50, 0, out);
    expect(a.efeitos.some((f) => f.tipo === 'sangrando')).toBe(true);
  });
  it('a postura e o que falta do efeito seguem com o personagem na troca de sala', () => {
    const { e, s, ctx } = cena();
    trocarPostura(ctx, e, 2, 100);
    campo(e, e, 100, 'trilha', 4000, 'fisico');
    s.tick = 160;
    const viagem = recolherBagagem(s, e);
    const outra = cena();
    outra.s.tick = 5000;
    aplicarBagagem(outra.s, ctx, outra.e, viagem, 40);
    expect(outra.e.guerreiro).toEqual({ postura: 2, aura: 'fisico', proxima: 'fisico', efeitoDesde: 5000 - 100, efeitoAte: 5000 - 100 + ticksDe(20000) });
  });
  it('converte a parcela correta de ataques puros, mistos e de outro elemento', () => {
    const { ctx, e, h } = cena();
    trocarPostura(ctx, e, 1, 0);
    const fisico = { ...h(), elemento: null, tipoAtaque: 'fisico' as const };
    expect(parcelaAbsorvida(e, fisico, 100, 0)).toBe(25);
    marcial(e).aura = 'gelo';
    expect(parcelaAbsorvida(e, fisico, 100, 0)).toBe(0);
    expect(parcelaAbsorvida(e, { ...fisico, elemento: 'gelo' }, 100, 0)).toBe(75);
    expect(parcelaAbsorvida(e, { ...fisico, elemento: 'gelo', fracaoElemental: 0.4 }, 100, 0)).toBe(30);
  });
  it('andar e saltar não dão impulso. Marchar gera, inverter perde e parar esgota', () => {
    const { e, s, ctx, out } = cena();
    passoDaMarcha(e, 0, 5, 0);
    expect(impulso(e, 0)).toBe(0);
    usarMovimento(s, ctx, e, out, 1, 0, undefined, 1);
    passoDaMarcha(e, 1, 4, 0);
    expect(impulso(e, 1)).toBe(8);
    passoDaMarcha(e, 2, -1, 0);
    expect(impulso(e, 2)).toBe(2);
    s.tick = ticksDe(2000);
    expect(impulso(e, s.tick)).toBe(0);
    usarMovimento(s, ctx, e, out, 1, 0, undefined, 2);
    passoDaMarcha(e, s.tick, 4, 0);
    expect(impulso(e, s.tick)).toBe(0);
  });
  it('racha o piso sem duplicar células e limpa a trilha após 4 segundos', () => {
    const { e, a, s, ctx, out } = cena();
    trilha(e, a, 0, 'fisico');
    trilha(e, a, 0, 'fisico');
    processarMarciais(s, ctx, out, () => false);
    expect(e.guerreiro?.campos).toHaveLength(1);
    expect(a.efeitos.some((f) => f.tipo === 'atolado' && f.pct === 20)).toBe(true);
    s.tick = ticksDe(4000);
    processarMarciais(s, ctx, out, () => false);
    expect(e.guerreiro?.campos).toHaveLength(0);
  });
  it('um inamovível converte a força em dano e a guarda intercepta um avanço', () => {
    const u = cena();
    const { e, a, s, ctx, out, h } = u;
    const g = obter(prepararMarcial(ctx, e, h(), 0));
    arremesso(u, a, g, { x: 1, y: 0 }, 4, 100);
    expect(a.x).toBe(4);
    expect(a.hp).toBeLessThan(5000);
    trocarPostura(ctx, e, 1, 0);
    expect(interceptarAvanco(s, ctx, out, a, e, 2)).toBe(false);
    const orc = criarInimigo(obter(CONTEUDO.presets.get('orc')), 'o', 5, 5, ctx.balance);
    s.entidades = [e, orc];
    expect(interceptarAvanco(s, ctx, out, orc, e, 2)).toBe(true);
    expect(orc.x).toBe(4);
    expect(a.x).toBe(4);
  });
  it('a ação recusada conserva vida e Frenesi e o custo nunca mata', () => {
    const { e, a, s, ctx, out } = cena();
    marcarFrenesi(ctx, e, 0);
    e.acao = null;
    e.mana = 0;
    expect(iniciarAcao(s, ctx, e, 'brado', a.id, out)).toBe(false);
    expect(e.hp).toBe(655);
    expect(emFrenesi(e, 0)).toBe(true);
    expect(custoIra(1)).toBe(0);
  });
  for (const principal of ['machado', 'tomo', 'cajado', 'adaga', 'arco', 'serrilha'])
    for (const secundaria of ['machado', 'tomo']) {
      it('restringe o sangramento à mão melee em ' + principal + ' / ' + secundaria, () => {
        const { e, a, b, s, ctx, out, h } = cena();
        const eq = obter(e.bolsa).equipamento;
        const item = (base: string) => ({ invId: base, itemId: idItemBase(base, 'comum', null, 1, 7), qtd: 1, ref: null });
        eq.arma_principal = item(principal);
        eq.arma_secundaria = item(secundaria);
        recalcularFicha(e, ctx);
        trocarPostura(ctx, e, 0, 0);
        for (const [alvo, arma, id] of [
          [a, principal, e.ataqueBasico],
          [b, secundaria, e.armas?.secundario],
        ] as const) {
          const hab = h(id ?? e.ataqueBasico);
          const g = obter(prepararMarcial(ctx, e, hab, 0));
          acertouMarcial(s, ctx, e, alvo, hab, g, true, 50, 0, out);
          expect(alvo.efeitos.some((f) => f.tipo === 'sangrando')).toBe(arma === 'machado' || arma === 'serrilha');
        }
      });
    }
  for (const id of Object.keys(NOMES))
    for (const p of [0, 1, 2])
      for (const forte of [false, true]) {
        it(id + ' postura ' + String(p) + (forte ? ' com Frenesi' : ' normal'), () => {
          const { e, a, s, ctx, out } = cena();
          obter(e.bolsa).barra[0] = id;
          e.habilidades = [...e.habilidades, id];
          trocarPostura(ctx, e, p, 0);
          if (forte) marcarFrenesi(ctx, e, 0);
          const ok = iniciarAcao(s, ctx, e, id, a.id, out);
          expect(ok, JSON.stringify(out.slice(-1))).toBe(true);
          if (forte) expect(e.hp).toBe(524);
          expect(emFrenesi(e, 0)).toBe(false);
          const hp = e.hp;
          for (let i = 0; i < 180; i++) {
            processarAcoes(s, ctx, out);
            processarMarciais(s, ctx, out, () => false);
            if (e.guerreiro?.visual) break;
            s.tick++;
          }
          expect(e.guerreiro?.visual).toMatchObject({ id, postura: p, frenesi: forte });
          expect(e.hp).toBeGreaterThanOrEqual(hp);
          if (id === 'investida_de_escudo') expect(e.x).toBeGreaterThan(3);
          if (id === 'salto_esmagador') expect(e.guerreiro?.campos?.[0]?.tipo).toBe(['fenda', 'bastiao', 'abalo'][p]);
          if (id === 'brado') expect(e.guerreiro?.campos?.[0]?.tipo).toBe('onda');
        });
      }
});
