// 23/12/2026 (D-235): o XP do nível 1 ao 100 numa linha só, o bônus do inimigo acima, o Mundo contínuo e a conversão do
// XP guardado.
import { describe, expect, it } from 'vitest';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { fichaNova, lerFichaDoMundo } from '../../src/mundo/ficha-mundo';
import { abatesParaProximo, crescimentoDoXp, xpParaProximo } from '../../src/progression/curva-xp';
import { xpDeCriatura } from '../../src/progression/xp-antifarm';
import { MIGRACOES } from '../../src/save/esquema';
import { converterXp, xpParaProximoAntigo } from '../../src/save/migracao-xp';

const xp = BALANCE_PADRAO.xp;
const NIVEIS = Array.from({ length: xp.nivelMax - 1 }, (_, i) => i + 1);
function obter<T>(v: T | undefined | null): T { if (v == null) throw new Error('ausente'); return v; }
const goblin = obter(CONTEUDO.presets.get('goblin'));
const guerreiro = obter(CONTEUDO.classes.get('guerreiro'));
const REINO = obter(CONTEUDO.reinos.get('reino_central'));

/** Quanto `jogador` (nível) ganha de um goblin `morto` (nível), no modo dado; a fase tem monstros do nível 1 ao 70. */
function ganho(modo: 'campanha' | 'mundo', jogador: number, morto: number, base = 10): number {
  const fase = { ...faseDeTexto(SALA_ABERTA, 'fase-02'), inimigos: [
    { preset: 'goblin', nivel: 1, x: 0.5, y: 0.5 }, { preset: 'goblin', nivel: 70, x: 0.8, y: 0.8 },
  ] };
  const ctx = contexto(fase, BALANCE_PADRAO, modo);
  const j = criarJogador(guerreiro, 'j', 3, 3, BALANCE_PADRAO);
  j.nivel = jogador;
  const i = criarInimigo(goblin, 'i', 4, 3, BALANCE_PADRAO, { nivel: morto });
  const estado = criarEstado({ semente: 1, faseId: 'fase-02' });
  estado.entidades.push(j, i);
  return xpDeCriatura(estado, ctx, j, i, base * crescimentoDoXp(morto, xp));
}

describe('a curva de XP (D-235)', () => {
  it('cada nível custa o mesmo tanto de abates a mais que o anterior, do 1 ao 99', () => {
    for (const n of NIVEIS) {
      const abates = xpParaProximo(n, xp) / (xp.curva.xpDoComum * crescimentoDoXp(n, xp));
      expect(Math.abs(abates - (xp.curva.abatesIniciais + xp.curva.abatesPorNivel * (n - 1)))).toBeLessThan(0.05);
    }
  });
  it('não há degrau: do 19 para o 20 custa como do 18 para o 19', () => {
    for (const n of NIVEIS.slice(1)) expect(abatesParaProximo(n, xp) - abatesParaProximo(n - 1, xp)).toBe(xp.curva.abatesPorNivel);
  });
  it('o 100 continua longe: o 50 ao 100 custa mais que o dobro do 1 ao 50', () => {
    const soma = (a: number, b: number) => NIVEIS.filter((n) => n >= a && n < b).reduce((s, n) => s + abatesParaProximo(n, xp), 0);
    expect(soma(50, 100)).toBeGreaterThan(2 * soma(1, 50));
  });
});

describe('a diferença de nível (D-235)', () => {
  it('o inimigo acima rende mais a cada nível, até o teto do bônus', () => {
    const base = (n: number) => 10 * crescimentoDoXp(n, xp);
    expect(ganho('mundo', 40, 41)).toBeCloseTo(base(41) * 1.08);
    expect(ganho('mundo', 40, 45)).toBeCloseTo(base(45) * 1.4);
    expect(ganho('mundo', 40, 50)).toBeCloseTo(base(50) * 1.8);
    expect(ganho('mundo', 40, 60)).toBeCloseTo(base(60) * 1.8);
    expect(ganho('campanha', 40, 45)).toBeCloseTo(base(45) * 1.4);
  });
  // O caso relatado: nível 20 contra um monstro 32 rendia 3 de XP, porque o Mundo contínuo é uma fase com monstros do 1.
  it('no Mundo conta o nível do monstro que caiu, não o menor do mapa', () => {
    expect(ganho('mundo', 20, 32)).toBeCloseTo(87.5 * 1.8);
    expect(ganho('mundo', 20, 20)).toBeCloseTo(57.5);
    expect(ganho('mundo', 20, 10)).toBeCloseTo(32.5 / 2);
    // Na campanha, a fase inteira segue medida pelo monstro mais fraco dela.
    expect(ganho('campanha', 20, 20)).toBeLessThan(57.5);
  });
  it('passar do nível do monstro mais forte do Mundo não tira XP dele', () => {
    const teto = contexto(faseDeTexto(SALA_ABERTA, 'fase-02'), BALANCE_PADRAO, 'mundo').modo.tetoDeNivelXp;
    expect(teto).toBe(Math.max(...[...CONTEUDO.reinos.values()].flatMap((x) => x.regioes.flatMap((r) => [...r.nivel]))));
    expect(ganho('mundo', 100, 70)).toBeCloseTo(ganho('mundo', 70, 70));
    expect(ganho('mundo', 100, 60)).toBeCloseTo(ganho('mundo', 70, 60));
  });
  it('um abate rende no máximo um nível de quem o recebe', () => {
    expect(ganho('mundo', 5, 60, 900)).toBe(xpParaProximo(5, xp));
    expect(ganho('mundo', 60, 60, 900)).toBeCloseTo(900 * crescimentoDoXp(60, xp));
  });
});

describe('a conversão do XP guardado (D-235)', () => {
  const parte = (n: number, x: number) => x / xpParaProximo(n, xp);
  it('mantém a parte da barra em todos os níveis e nunca completa o nível', () => {
    for (const n of NIVEIS) {
      const antigo = xpParaProximoAntigo(n);
      expect(Math.abs(parte(n, converterXp(n, antigo * 0.6)) - 0.6)).toBeLessThan(0.04);
      expect(converterXp(n, antigo - 1)).toBeLessThan(xpParaProximo(n, xp));
      expect(converterXp(n, 0)).toBe(0);
    }
  });
  it('o save da campanha converte o jogador, inclusive nas fases visitadas, e não mexe em quem não tem ficha', () => {
    const j = { ...criarJogador(guerreiro, 'j', 3, 3, BALANCE_PADRAO), nivel: 20, xp: 1000 };
    const i = { ...criarInimigo(goblin, 'i', 4, 3, BALANCE_PADRAO), nivel: 20, xp: 7 };
    const estado = { entidades: [j, i] };
    const r = MIGRACOES[36]?.({ versaoSchema: 36, estado, fasesVisitadas: { a: estado } });
    for (const e of [r?.estado, (r?.fasesVisitadas as Record<string, unknown>).a] as (typeof estado)[]) {
      expect(e.entidades[0]?.xp).toBe(Math.floor(xpParaProximo(20, xp) / 2));
      expect(e.entidades[1]?.xp).toBe(7);
    }
    expect(j.xp).toBe(1000);
  });
  it('a ficha do Mundo converte uma única vez', () => {
    const nova = obter(fichaNova({ conteudo: CONTEUDO, balance: BALANCE_PADRAO }, REINO, 'guerreiro', 'Teste', 'p'));
    const antiga = { ...nova, versao: 3, personagem: { ...nova.personagem, nivel: 20, xp: 500 } };
    const lida = lerFichaDoMundo(antiga, REINO);
    expect(lida?.personagem.xp).toBe(Math.floor(xpParaProximo(20, xp) / 4));
    expect(lerFichaDoMundo(lida, REINO)?.personagem.xp).toBe(lida?.personagem.xp);
  });
});
