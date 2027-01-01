import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { criarRng } from '../../src/core/rng';
import { chanceDeVinte, multiplicadorD20, rolarD20 } from '../../src/combat/critico';
import { faixaDaFormula, formulaValida, interpretarFormula, rolar } from '../../src/combat/dados';
import { danoAposDefesa, resolverGolpe, type FonteDeDano } from '../../src/combat/dano';
import { bonusDeAtributo, hpMaximo, manaMaxima } from '../../src/progression/ficha';
import { ATRIBUTOS_NEUTROS } from '../../src/entities/entidade';

const TABELA = BALANCE_PADRAO.combate.critico;
const REGRAS = BALANCE_PADRAO.combate;
const fonte = (bonus = 0, carisma = 10): FonteDeDano => ({ id: 'a', equipe: 'x', bonusAtributo: bonus, carisma, multRolagem: 1, potencia: 1, multDano: 1, multCura: 1 });

describe('fórmulas de dados (§2.7)', () => {
  it('interpreta multigrupo, constante e dados negativos', () => {
    expect(interpretarFormula('2d6+1d8+3')).toEqual([
      { sinal: 1, quantidade: 2, faces: 6 },
      { sinal: 1, quantidade: 1, faces: 8 },
      { sinal: 1, quantidade: 3, faces: 0 },
    ]);
    expect(interpretarFormula('1d8 - 1d4')).toEqual([
      { sinal: 1, quantidade: 1, faces: 8 },
      { sinal: -1, quantidade: 1, faces: 4 },
    ]);
    expect(interpretarFormula('-1d4')).toEqual([{ sinal: -1, quantidade: 1, faces: 4 }]);
  });

  it('recusa textos que não são fórmula', () => {
    for (const t of ['', 'd6', '2d', '2x6', '1d6+', '0d6', '1d6++2']) expect(formulaValida(t)).toBe(false);
  });

  it('a rolagem fica sempre dentro da faixa e cobre os extremos', () => {
    const rng = criarRng(5);
    const { min, max } = faixaDaFormula('2d6+1d8-1d4+3');
    expect([min, max]).toEqual([2 + 1 - 4 + 3, 12 + 8 - 1 + 3]);
    const vistos = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const v = rolar(rng, '2d6+1d8-1d4+3').total;
      expect(v).toBeGreaterThanOrEqual(min);
      expect(v).toBeLessThanOrEqual(max);
      vistos.add(v);
    }
    expect(vistos.has(min) && vistos.has(max)).toBe(true);
  });
});

describe('crítico pelo d20 (§2.7)', () => {
  it('segue a tabela', () => {
    const casos: [number, number][] = [
      [1, 0], [3, 0], [4, 1], [12, 1], [13, 1.2], [15, 1.2], [16, 1.5], [19, 1.5], [20, 2],
    ];
    for (const [d20, mult] of casos) expect(multiplicadorD20(d20, TABELA)).toBe(mult);
  });

  it('Carisma eleva a chance total de 5% a 25% em linha reta entre 10 e 100 pontos', () => {
    expect(chanceDeVinte(0, REGRAS)).toBe(0.05);
    expect(chanceDeVinte(10, REGRAS)).toBe(0.05);
    expect(chanceDeVinte(28, REGRAS)).toBeCloseTo(0.09, 10);
    expect(chanceDeVinte(55, REGRAS)).toBeCloseTo(0.15, 10);
    expect(chanceDeVinte(99, REGRAS)).toBeLessThan(0.25);
    expect(chanceDeVinte(100, REGRAS)).toBe(0.25);
    expect(chanceDeVinte(150, REGRAS)).toBe(0.25);
  });

  it.each([[10, 0.05], [55, 0.15], [100, 0.25], [150, 0.25]])('inclui o 20 natural na frequência com Carisma %i', (carisma, esperado) => {
    const rng = criarRng(9);
    let vintes = 0;
    const n = 100_000;
    for (let i = 0; i < n; i++) if (rolarD20(rng, carisma, REGRAS) === 20) vintes++;
    expect(Math.abs(vintes / n - esperado)).toBeLessThan(0.005);
  });
});

describe('pipeline de dano (§2.7)', () => {
  it('falha crítica dá zero, nunca 1, e é marcada como falha', () => {
    const rng = criarRng(1);
    let falhas = 0;
    for (let i = 0; i < 2000; i++) {
      const r = resolverGolpe(rng, '1d10', fonte(5), { defesa: 50, imune: false }, REGRAS);
      if (r.d20 <= 3) {
        falhas++;
        expect(r).toMatchObject({ dano: 0, falha: true, mult: 0 });
      } else {
        expect(r.dano).toBe(1); // defesa enorme: dano acertado nunca fica abaixo de 1
      }
    }
    expect(falhas).toBeGreaterThan(0);
  });

  it('imunidade zera sem virar dano 1', () => {
    const rng = criarRng(2);
    for (let i = 0; i < 200; i++) {
      const r = resolverGolpe(rng, '1d10', fonte(5), { defesa: 0, imune: true }, REGRAS);
      expect(r.dano).toBe(0);
    }
  });

  it('soma o bônus e aplica o crítico antes das duas reduções, com um arredondamento', () => {
    const rng = criarRng(3);
    for (let i = 0; i < 2000; i++) {
      const r = resolverGolpe(rng, '2d6', fonte(5), { defesa: 2, imune: false }, REGRAS);
      if (r.falha) continue;
      expect(r.dano).toBe(Math.max(1, Math.round(((r.rolagem + 5) * r.mult - 2) * 100 / 102)));
    }
  });
});

describe('Defesa por impacto (D-260)', () => {
  it.each([
    [500, 0, 500], [500, 20, 400], [1000, 100, 450], [20, 20, 0], [10, 100, 0],
    [101, 0.5, 100],
  ])('impacto %d, Defesa %d, saldo %d antes do piso de acerto', (dano, defesa, esperado) => {
    expect(danoAposDefesa(dano, defesa, REGRAS)).toBeCloseTo(esperado);
  });

  it('desconta a parte fixa a cada golpe sem consumir a Defesa', () => {
    const alvo = { defesa: 20, imune: false };
    const regras = { ...REGRAS, critico: [{ ate: 20, mult: 1 }] };
    const rng = criarRng(48);
    const bater = (n: number) => resolverGolpe(rng, String(n), fonte(), alvo, regras).dano;
    expect(bater(1000)).toBe(817);
    expect(Array.from({ length: 10 }, () => bater(100)).reduce((s,n) => s+n)).toBe(670);
    expect(alvo.defesa).toBe(20);
  });

  it('usa K do contexto, mantém as frações até depois dos multiplicadores e respeita o crítico', () => {
    const alvo = { defesa: 10, imune: false, multRecebido: 0.5 };
    const regras = { ...REGRAS, defesaParaMetade: 10 };
    const f = { ...fonte(3), d20Minimo: 20 };
    // (23 + 3) × 2 = 52. Restam 42 × 0,5 × 1,5 × 0,5 = 15,75.
    expect(resolverGolpe(criarRng(1), '23', f, alvo, regras, 1.5).dano).toBe(16);
    // Sem arredondamento intermediário, a amplificação de um saldo pequeno também funciona.
    expect(resolverGolpe(criarRng(1), '3', f, { ...alvo, defesa: 11 }, regras, 10).dano).toBe(2);
  });

  it('a parcela proporcional tem retorno decrescente para golpes grandes', () => {
    const reducao = (d: number) => 1 - danoAposDefesa(1000+d,d,REGRAS) / 1000;
    expect(reducao(100)).toBeCloseTo(0.5);
    expect(reducao(200)).toBeGreaterThan(reducao(100));
    expect(reducao(200) - reducao(100)).toBeLessThan(reducao(100) - reducao(0));
  });
});

describe('ficha (§2.5, §2.12)', () => {
  it('HP máximo e mana pelas fórmulas', () => {
    expect(hpMaximo(40, 10, 4, 1)).toBe(80);
    expect(hpMaximo(140, 10, 4, 1.5)).toBe(270);
    expect(hpMaximo(0, 0, 4, 1)).toBe(1);
    expect(manaMaxima(10)).toBe(100);
    expect(manaMaxima(15)).toBe(150);
    expect(manaMaxima(0)).toBe(10);
  });

  it('bônus de atributo: o atributo da habilidade (marco 18)', () => {
    const a = { ...ATRIBUTOS_NEUTROS, vontade: 14, inteligencia: 9 };
    expect(bonusDeAtributo(a, 'vontade', 0.5)).toBe(7);
    expect(bonusDeAtributo(a, 'inteligencia', 0.5)).toBe(4);
  });
});
