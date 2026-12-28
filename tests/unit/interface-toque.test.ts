// 28/12/2026 (D-259): a escolha entre as duas interfaces de toque e o tamanho da em arco.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalizarPreferencias, PREFERENCIAS_PADRAO } from '../../src/plataforma/preferencias';
import { escalaDoArco } from '../../src/ui/interface-toque';

describe('interface de toque', () => {
  it('quem nunca escolheu fica na clássica, e só valem as duas opções', () => {
    expect(PREFERENCIAS_PADRAO.interfaceToque).toBe('classica');
    expect(normalizarPreferencias({ controle: 'dpad' }).interfaceToque).toBe('classica');
    expect(normalizarPreferencias({ interfaceToque: 'arco' }).interfaceToque).toBe('arco');
    expect(normalizarPreferencias({ interfaceToque: 'outra' }).interfaceToque).toBe('classica');
  });

  it('o arco respeita o tamanho escolhido e só encolhe quando a tela não comporta', () => {
    expect(escalaDoArco(915, 412, 1)).toBe(1);
    expect(escalaDoArco(915, 412, 0.8)).toBe(0.8);
    expect(escalaDoArco(915, 412, 1.5)).toBeLessThan(1.25);
    expect(escalaDoArco(568, 320, 1)).toBeCloseTo(568 / 740);
    expect(escalaDoArco(412, 915, 1)).toBe(1);
    expect(escalaDoArco(200, 200, 1)).toBe(0.66);
  });

  it('nenhuma regra do arco alcança a interface clássica', () => {
    let css = readFileSync('src/ui/hud-toque-arco.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // As vírgulas de dentro dos parênteses não separam seletores.
    while (/\([^()]*\)/.test(css)) css = css.replace(/\([^()]*\)/g, '');
    const seletores = [...css.matchAll(/([^{}]+)\{/g)].flatMap(([, s = '']) => (s.trim().startsWith('@') ? [] : s.split(',')));
    expect(seletores.length).toBeGreaterThan(50);
    expect(seletores.filter((s) => !/^body\.(toque-arco|toque\.toque-arco)\b/.test(s.trim()))).toEqual([]);
  });
});
