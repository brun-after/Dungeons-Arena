// Marco 42 (15/11/2026, D-176): o dia e a noite do Mundo.
import { describe, expect, it } from 'vitest';
import { escuroDoLugar, horaDoMundo, luzDaHora, type RegrasDoCiclo } from '../../src/mundo/ciclo';
import { BALANCE_PADRAO } from '../../src/core/contexto';

const R: RegrasDoCiclo = BALANCE_PADRAO.mundo.ciclo;
const MIN = 60_000;
const CICLO = (R.minutos.amanhecer + R.minutos.dia + R.minutos.entardecer + R.minutos.noite) * MIN;

describe('ciclo do dia', () => {
  it('passa pelas quatro fases na ordem e repete', () => {
    const base = CICLO * 1000;
    expect(horaDoMundo(base, R).fase).toBe('amanhecer');
    expect(horaDoMundo(base + (R.minutos.amanhecer + 1) * MIN, R).fase).toBe('dia');
    const noite = base + (R.minutos.amanhecer + R.minutos.dia + R.minutos.entardecer + 1) * MIN;
    expect(horaDoMundo(noite, R).fase).toBe('noite');
    expect(horaDoMundo(noite + CICLO, R).fase).toBe('noite');
  });

  it('a noite sobe no entardecer e desce no amanhecer', () => {
    const base = CICLO * 7;
    const meioEntardecer = base + (R.minutos.amanhecer + R.minutos.dia + R.minutos.entardecer / 2) * MIN;
    expect(horaDoMundo(meioEntardecer, R).noite).toBeCloseTo(0.5, 2);
    expect(horaDoMundo(base + (R.minutos.amanhecer / 2) * MIN, R).noite).toBeCloseTo(0.5, 2);
  });

  it('o fim da fase é o começo da seguinte', () => {
    const h = horaDoMundo(CICLO * 3 + 5 * MIN, R);
    expect(horaDoMundo(h.fim, R).fase).not.toBe(h.fase);
  });

  it('o escuro do lugar é o maior entre a noite, a região e o interior', () => {
    const dia = horaDoMundo(CICLO * 2 + (R.minutos.amanhecer + 5) * MIN, R);
    expect(escuroDoLugar(dia, 0, false)).toBe(0);
    expect(escuroDoLugar(dia, 1, false)).toBe(1);
    expect(escuroDoLugar(dia, 0, true)).toBe(1);
  });

  it('o escuro da tela passa pelo quadro do entardecer e do amanhecer no meio deles', () => {
    const base = CICLO * 2;
    const entardecer = horaDoMundo(base + (R.minutos.amanhecer + R.minutos.dia + R.minutos.entardecer / 2) * MIN, R);
    expect(luzDaHora(entardecer, R)).toEqual({ ambiente: parseInt(R.quadros.entardecer.ambiente.slice(1), 16), nivel: expect.closeTo(R.quadros.entardecer.nivel, 9) as number });
    expect(luzDaHora(horaDoMundo(base + (R.minutos.amanhecer / 2) * MIN, R), R).nivel).toBeCloseTo(R.quadros.amanhecer.nivel, 9);
  });

  it('o dia inteiro muda sem salto nem quina: a noite e o escuro andam devagar e aceleram devagar', () => {
    const passo = 1000;
    for (const de of [(h: ReturnType<typeof horaDoMundo>) => h.noite, (h: ReturnType<typeof horaDoMundo>) => luzDaHora(h, R).nivel]) {
      const v: number[] = [];
      for (let t = 0; t <= CICLO; t += passo) v.push(de(horaDoMundo(CICLO * 2 + t, R)));
      const vel = v.slice(1).map((x, i) => x - (v[i] ?? 0));
      const ace = vel.slice(1).map((x, i) => x - (vel[i] ?? 0));
      // Em um segundo, menos de 1% do caminho; a velocidade não muda de repente em lugar nenhum.
      expect(Math.max(...vel.map(Math.abs))).toBeLessThan(0.01);
      expect(Math.max(...ace.map(Math.abs))).toBeLessThan(0.0003);
    }
  });

  it('o escuro só cresce no entardecer e só cai no amanhecer', () => {
    const nivel = (min: number) => luzDaHora(horaDoMundo(CICLO * 2 + min * MIN, R), R).nivel;
    const tarde = R.minutos.amanhecer + R.minutos.dia;
    for (let k = 0; k < 40; k++) {
      expect(nivel(tarde + (R.minutos.entardecer * (k + 1)) / 41)).toBeGreaterThan(nivel(tarde + (R.minutos.entardecer * k) / 41));
      expect(nivel((R.minutos.amanhecer * (k + 1)) / 41)).toBeLessThan(nivel((R.minutos.amanhecer * k) / 41));
    }
  });

  it('de dia a tela quase não escurece; na mata, escurece como à noite', () => {
    const dia = horaDoMundo(CICLO * 2 + (R.minutos.amanhecer + R.minutos.dia / 2) * MIN, R);
    expect(luzDaHora(dia, R).nivel).toBeLessThan(0.15);
    expect(luzDaHora(dia, R, 1).nivel).toBeCloseTo(R.quadros.noite.nivel, 5);
  });
});
