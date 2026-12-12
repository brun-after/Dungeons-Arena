// 12/12/2026: o golpe de perto mais claro (o tempo, a volta do autor, a investida, o arco e a reação de quem apanha).
import { describe, expect, it } from 'vitest';
import { faseDoArco } from '../../src/render/arco-do-golpe';
import { fracaoDaCarga, fracaoDaVolta, GOLPE_MIN_MS, PAUSA_DO_IMPACTO_MS, PERFIS_DE_GOLPE, progressoDoGolpe, semAVolta, voltaDoGolpe } from '../../src/render/quadros-personagem';
import { investidaDoGolpe, recuoDoGolpeado } from '../../src/render/reacao-ao-golpe';

const A = PERFIS_DE_GOLPE.Sword_Regular_A;

describe('o tempo do golpe', () => {
  it('o golpe fica com pelo menos GOLPE_MIN_MS da conjuração, entre 35% e 70% de carga', () => {
    expect(fracaoDaCarga(504)).toBeCloseTo(1 - GOLPE_MIN_MS / 504);
    expect(fracaoDaCarga(2000)).toBe(0.7);
    expect(fracaoDaCarga(150)).toBe(0.35);
  });

  it('chega ao impacto no fim da conjuração e anda sempre para a frente', () => {
    if (!A) throw new Error('sem perfil');
    let antes = -1;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const x = progressoDoGolpe(A, t, null, true, 504);
      expect(x).toBeGreaterThanOrEqual(antes - 1e-9);
      antes = x;
    }
    expect(progressoDoGolpe(A, 1, null, true, 504)).toBeCloseTo(A.impacto);
    // O impacto segura na pausa do acerto.
    expect(progressoDoGolpe(A, null, PAUSA_DO_IMPACTO_MS - 1, true, 504)).toBeCloseTo(A.impacto);
  });

  it('depois do seguimento entra a volta do autor, até o fim', () => {
    if (!A?.volta) throw new Error('sem volta');
    expect(fracaoDaVolta(A, 10)).toBeNull();
    const seguimento = (1 - A.impacto) * A.dur * 1000;
    expect(fracaoDaVolta(A, PAUSA_DO_IMPACTO_MS + seguimento + 1)).toBeGreaterThan(0);
    expect(fracaoDaVolta(A, PAUSA_DO_IMPACTO_MS + voltaDoGolpe(A) + 50)).toBeLessThan(1);
    // O atlas, sem a volta do autor, fica com a volta curta de antes.
    expect(voltaDoGolpe(semAVolta(A))).toBeLessThan(voltaDoGolpe(A));
    expect(fracaoDaVolta(semAVolta(A), 2000)).toBeNull();
  });
});

describe('a investida, o arco e a reação', () => {
  it('quem golpeia de perto avança até o impacto e volta', () => {
    expect(investidaDoGolpe('corte', 0.2, null, 504)).toBe(0);
    expect(investidaDoGolpe('corte', 1, null, 504)).toBeCloseTo(0.12);
    expect(investidaDoGolpe('corte', null, PAUSA_DO_IMPACTO_MS - 5, 504)).toBeCloseTo(0.12);
    expect(investidaDoGolpe('corte', null, 2000, 504)).toBe(0);
    expect(investidaDoGolpe('disparo', 1, null, 504)).toBe(0);
  });

  it('o arco aparece no golpe e some depois do acerto', () => {
    expect(faseDoArco(0.1, null, 504)).toBeNull();
    const no = faseDoArco(1, null, 504);
    expect(no?.riscado).toBeCloseTo(0.85);
    expect(faseDoArco(null, 100, 504)?.some).toBeGreaterThan(0);
    expect(faseDoArco(null, 2000, 504)).toBeNull();
  });

  it('quem apanha recua para longe de quem bateu e o piscar some', () => {
    const g = { desdeMs: 0, dx: 1, dy: 0, forte: false, variacao: 0 };
    const cedo = recuoDoGolpeado(g, 60);
    expect(cedo.x).toBeGreaterThan(0);
    expect(cedo.brilho).toBeGreaterThan(0);
    const tarde = recuoDoGolpeado(g, 600);
    expect(tarde.x).toBe(0);
    expect(tarde.brilho).toBe(0);
    expect(recuoDoGolpeado({ ...g, forte: true }, 60).x).toBeGreaterThan(cedo.x);
  });
});
