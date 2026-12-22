import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade, processarAcoes } from '../../src/combat/acao';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { aplicarEfeito, lentidaoPct } from '../../src/combat/efeitos';
import type { Elemento } from '../../src/combat/elementos';
import { iniciarFenomeno } from '../../src/combat/fusao/pulsar';
import { atualizarRaizesRituais, descricaoDaRaiz } from '../../src/combat/fusao/raiz-ritual';
import { aplicarImpacto } from '../../src/combat/golpe';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const obter = <T>(v: T | undefined | null): T => {
  if (v === undefined || v === null) throw new Error('Ausente');
  return v;
};

function cena(runa: Elemento, preset = 'goblin') {
  const st = criarEstado({ semente: 3, faseId: ctx.fase.id });
  const saida: EventoSimulacao[] = [];
  const aliado = (id: string, x: number, y: number) => {
    const e = criarJogador(obter(ctx.conteudo.classes.get('mago')), id, x, y, ctx.balance);
    e.hp = 1;
    e.hpMax = 10_000;
    st.entidades.push(e);
    return e;
  };
  const inimigo = (id: string, x: number, y: number) => {
    const e = criarInimigo(obter(ctx.conteudo.presets.get(preset)), id, x, y, ctx.balance);
    e.hpMax = e.hp = 100_000;
    st.entidades.push(e);
    return e;
  };
  const ator = aliado('ator', 3, 5);
  const presa = inimigo('presa', 6, 5);
  const hab = obter(resolverHabilidade(ctx, 'f__prisao_terra__dreno_trevas__rr_' + runa));
  function lancar() {
    const fonte = { ...fonteDaHabilidade(ator, ctx, st.tick, hab), d20Minimo: 20, multDano: 12 };
    iniciarFenomeno(st, ctx, ator, hab, { acaoId: 1, fonte, hab, mira: presa }, presa, presa, 3, saida);
  }
  function pulso(contextoAtual = ctx) {
    st.tick = obter(st.fases?.[0]).tick;
    processarAcoes(st, contextoAtual, saida);
  }
  function avancar(ms: number) {
    st.tick += ticksDe(ms);
    atualizarRaizesRituais(st, ctx, saida);
  }
  function completar() {
    lancar();
    pulso();
    pulso();
  }
  const sinais = () => saida.filter(e => e.t === 'extraordinaria' && e.ritual?.raiz && e.ritual.runa === runa);
  return { ator, presa, aliado, inimigo, st, saida, hab, lancar, pulso, avancar, completar, sinais };
}

describe('Raiz Vampira com runa', () => {
  it.each(['terra', 'fogo', 'gelo', 'raio', 'veneno', 'sagrado', 'psiquico', 'vento'] as const)('mantém o dreno e os três pulsos com %s', runa => {
    const c = cena(runa);
    expect(c.hab.ritual).toMatchObject({ runa, raiz: true });
    expect(descricaoDaRaiz(ctx, runa)).toBeTruthy();
    c.completar();
    expect(c.saida.filter(e => e.t === 'pulsoAlquimico')).toHaveLength(3);
    expect(c.st.fases).toBeUndefined();
    expect(c.presa.efeitos.some(e => e.tipo === 'enraizado')).toBe(true);
    expect(c.ator.hp).toBeGreaterThan(1);
  });

  it.each([['ia', 400], ['remoto', 200]] as const)('Sepultamento só prolonga a prisão na terceira batida contra %s', (controlador, extraMs) => {
    const c = cena('terra');
    c.presa.controlador = controlador;
    const fimDaPrisao = () => obter(c.presa.efeitos.find(f => f.tipo === 'enraizado')).ateTick;
    c.lancar();
    const antes = fimDaPrisao();
    c.pulso();
    expect(fimDaPrisao()).toBe(antes);
    c.pulso();
    expect(fimDaPrisao()).toBe(antes + ticksDe(extraMs));
    expect(c.sinais()).toMatchObject([{ fase: 'impacto', duracaoMs: extraMs }]);
  });

  it('Sepultamento não prende uma criatura voadora imune', () => {
    const c = cena('terra', 'pluminha');
    c.completar();
    expect(c.presa.efeitos.some(f => f.tipo === 'enraizado')).toBe(false);
    expect(c.sinais()).toHaveLength(0);
  });

  it('Sepultamento não estende a prisão de outra ação do mesmo conjurador', () => {
    const c = cena('terra');
    aplicarEfeito(c.st, ctx, c.presa, construirEfeito('enraizado', { duracaoMs: 5000 }), c.ator, null, c.saida);
    c.st.tick++;
    c.completar();
    expect(c.presa.efeitos.find(f => f.tipo === 'enraizado')?.ateTick).toBe(ticksDe(5000));
    expect(c.sinais()).toHaveLength(0);
  });

  it('Lenha de Sangue avisa por um segundo, fica no chão e limita a explosão a três inimigos', () => {
    const c = cena('fogo');
    c.completar();
    const dano = c.presa.hpMax - c.presa.hp;
    const hp = c.presa.hp;
    posicionar(c.presa, 9, 8);
    const alvos = [c.inimigo('a', 6, 5), c.inimigo('b', 5, 5), c.inimigo('c', 7, 5)];
    const outro = c.inimigo('d', 5, 6);
    c.avancar(500);
    expect(alvos.every(e => e.hp === e.hpMax)).toBe(true);
    c.avancar(500);
    for (const e of alvos) expect(e.hpMax - e.hp).toBe(Math.round(dano * 0.2));
    expect(c.presa.hp).toBe(hp);
    expect(outro.hp).toBe(outro.hpMax);
    expect(c.st.raizesRituais).toBeUndefined();
    expect(c.sinais()).toMatchObject([{ fase: 'inicio', duracaoMs: 1000, raio: 1 }, { fase: 'impacto', x: 6, y: 5 }]);
  });

  it('Seiva de Vidro racha uma vez por inimigo na faixa fixa, com cópia independente', () => {
    const c = cena('gelo');
    c.completar();
    const copia = clonarEstado(c.st);
    posicionar(c.ator, 2, 2);
    const primeiro = c.inimigo('a', 4, 5);
    const segundo = c.inimigo('b', 4, 6);
    c.avancar(0);
    expect(lentidaoPct(primeiro, c.st.tick)).toBe(15);
    expect(lentidaoPct(segundo, c.st.tick)).toBe(0);
    expect(copia.raizesRituais?.[0]?.atingidos).toHaveLength(0);
    posicionar(segundo, 5, 5);
    c.avancar(1000);
    expect(lentidaoPct(primeiro, c.st.tick)).toBe(0);
    expect(lentidaoPct(segundo, c.st.tick)).toBe(15);
    c.avancar(1000);
    expect(c.st.raizesRituais).toBeUndefined();
  });

  it('Sinapse ignora campos e limita o primeiro golpe direto ao dano já drenado', () => {
    const c = cena('raio');
    const vizinho = c.inimigo('outro', 7, 5);
    c.lancar();
    const raiz = c.presa.hpMax - c.presa.hp;
    const hab = obter(resolverHabilidade(ctx, 'projetil_fisico'));
    const fonte = { ...fonteDaHabilidade(c.ator, ctx, c.st.tick, hab), d20Minimo: 20, multDano: 50 };
    const golpe = (acaoId: number, deCampo = false) =>
      aplicarImpacto(c.st, ctx, c.presa, { fonte, hab, acaoId, indice: 0, deCampo }, c.saida);
    golpe(2, true);
    // O campo descarrega o estado eletrizado comum. O nó de cobre ainda espera um golpe direto.
    expect(vizinho.hp).toBeLessThan(vizinho.hpMax);
    expect(c.sinais()).toMatchObject([{ fase: 'inicio' }]);
    const antesDoArco = vizinho.hp;
    const hp = c.presa.hp;
    golpe(3);
    const arco = Math.round(Math.min((hp - c.presa.hp) * 0.25, raiz * 0.2));
    expect(arco).toBeGreaterThan(0);
    expect(antesDoArco - vizinho.hp).toBe(arco);
    golpe(4);
    expect(antesDoArco - vizinho.hp).toBe(arco);
    expect(c.sinais()).toMatchObject([{ fase: 'inicio' }, { fase: 'impacto', destinoId: 'outro' }]);
  });

  it('Parasita distribui 15% do dano projetado em três segundos se a vítima escapa', () => {
    const c = cena('veneno');
    c.lancar();
    const previsto = (c.presa.hpMax - c.presa.hp) * 3;
    // Mede o dano base sem o bônus temporário da marca de Trevas, verificado separadamente.
    c.presa.efeitos = c.presa.efeitos.filter(e => e.tipo !== 'marcado');
    posicionar(c.presa, 8, 5);
    c.pulso();
    const hp = c.presa.hp;
    expect(c.st.fases).toBeUndefined();
    c.avancar(1000);
    expect(c.presa.hp).toBeLessThan(hp);
    c.avancar(1000);
    c.avancar(1000);
    expect(hp - c.presa.hp).toBe(Math.round(previsto * 0.15));
    expect(c.st.raizesRituais).toBeUndefined();
  });

  it('Parasita considera a marca de Trevas apenas nas parcelas em que ela ainda está ativa', () => {
    const c = cena('veneno');
    c.lancar();
    const marca = obter(c.presa.efeitos.find(e => e.tipo === 'marcado'));
    const total = Math.round((c.presa.hpMax - c.presa.hp) * 3 * 0.15);
    posicionar(c.presa, 8, 5);
    c.pulso();
    for (let i = 1; i <= 3; i++) {
      const hp = c.presa.hp;
      c.avancar(1000);
      const base = Math.round(total * i / 3) - Math.round(total * (i - 1) / 3);
      const fator = marca.ateTick > c.st.tick ? 1 + marca.pct / 100 : 1;
      expect(hp - c.presa.hp).toBe(Math.round(base * fator));
    }
  });

  it.each(['purificar', 'retirada', 'renascer', 'terminar'])('Parasita não explode ao %s', causa => {
    const c = cena('veneno');
    c.lancar();
    if (causa === 'purificar') {
      c.presa.efeitos = c.presa.efeitos.filter(e => e.tipo === 'envenenado');
      aplicarEfeito(c.st, ctx, c.presa, construirEfeito('purificar'), c.presa, null, c.saida);
      expect(c.presa.efeitos.some(e => e.tipo === 'envenenado')).toBe(false);
    }
    if (causa === 'retirada') posicionar(c.ator, 1, 5);
    else if (causa === 'terminar') c.pulso();
    else posicionar(c.presa, 8, 5);
    if (causa === 'renascer') c.presa.geracao++;
    c.pulso();
    expect(c.st.raizesRituais).toBeUndefined();
    expect(c.st.fases).toBeUndefined();
  });

  it('reaplicar o veneno no segundo pulso não replanta uma vagem purificada', () => {
    const c = cena('veneno');
    c.lancar();
    c.presa.efeitos = c.presa.efeitos.filter(e => e.tipo !== 'envenenado');
    c.pulso();
    expect(c.presa.efeitos.some(e => e.tipo === 'envenenado')).toBe(true);
    posicionar(c.presa, 9, 5);
    c.pulso();
    expect(c.st.raizesRituais).toBeUndefined();
    expect(c.sinais()).toMatchObject([{ fase: 'inicio' }, { fase: 'fim' }]);
  });

  it('Árvore da Vida escolhe o aliado ferido mais próximo e respeita o teto de vida', () => {
    const c = cena('sagrado');
    const perto = c.aliado('perto', 3, 4);
    perto.hpMax = 60;
    const outro = c.aliado('outro', 3, 7);
    c.completar();
    expect(perto.hp).toBe(4);
    expect(outro.hp).toBe(1);
    expect(c.sinais()).toMatchObject([{ fase: 'impacto', destinoId: 'perto' }]);
    const cheio = cena('sagrado');
    cheio.ator.hp = cheio.ator.hpMax;
    const ferido = cheio.aliado('ferido', 3, 4);
    cheio.completar();
    expect(ferido.hp).toBe(1);
  });

  it('Olho Subterrâneo só registra a célula no segundo pulso e não acompanha a fuga', () => {
    const c = cena('psiquico');
    c.lancar();
    expect(c.sinais()).toHaveLength(0);
    c.pulso();
    posicionar(c.presa, 9, 5);
    c.pulso();
    expect(c.sinais()).toMatchObject([{ fase: 'inicio', x: 6, y: 5, destinoX: 6, destinoY: 5, duracaoMs: 2000 }]);
    expect(c.sinais()[0]).not.toHaveProperty('destinoId');
    expect(c.sinais()[0]).not.toHaveProperty('origemId');
  });

  it('Raiz Peregrina ganha exatamente duas casas depois de prender, sem atravessar paredes', () => {
    const c = cena('vento');
    c.lancar();
    const hp = c.presa.hp;
    posicionar(c.ator, 1, 5);
    c.pulso();
    expect(c.presa.hp).toBeLessThan(hp);
    const antes = c.presa.hp;
    const mapa = SALA_ABERTA.map((linha, y) => y === 5 ? '#...#......#' : linha);
    c.pulso(contexto(faseDeTexto(mapa)));
    expect(c.presa.hp).toBe(antes);
    const inicial = cena('vento');
    posicionar(inicial.ator, 1, 5);
    inicial.lancar();
    expect(inicial.presa.hp).toBe(inicial.presa.hpMax);
    const distante = cena('vento');
    distante.lancar();
    posicionar(distante.presa, 9, 5);
    distante.pulso();
    expect(distante.st.fases).toBeUndefined();
  });

  it.each(['fogo', 'terra', 'sagrado', 'gelo'] as const)('sem bônus final de %s ao romper o vínculo', runa => {
    const c = cena(runa);
    c.aliado('ferido', 3, 4);
    c.lancar();
    posicionar(c.presa, 9, 5);
    c.pulso();
    expect(c.sinais()).toHaveLength(0);
    expect(c.st.raizesRituais).toBeUndefined();
  });
});
