// 16/11/2026 (D-181): a nuvem da Forma de névoa cresce com os mortos e as cinzas misturam as afinidades.
import { describe, expect, it } from 'vitest';
import { Container, Sprite } from 'pixi.js';
import { corPelaParticipacao, NuvemDaNevoa, raioDaNuvem } from '../../src/render/movimento/nuvem-nevoa';
import type { PontaElemental } from '../../src/progression/vinculo';

const CORES: Partial<Record<PontaElemental, number>> = { fogo: 0xff0000, gelo: 0x0000ff, trevas: 0x00ff00 };
const corDe = (p: PontaElemental) => CORES[p] ?? 0xffffff;

describe('nuvem da névoa (D-181)', () => {
  it('as cinzas pesam cada afinidade pelo quanto participa', () => {
    expect(corPelaParticipacao({ fogo: 0.6 }, corDe)).toBe(0xff0000);
    expect(corPelaParticipacao({ fogo: 0.3, gelo: 0.1 }, corDe)).toBe((0xbf << 16) | 0x40);
    expect(corPelaParticipacao({ fogo: 0.5, gelo: 0.5, trevas: 0 }, corDe)).toBe((0x80 << 16) | 0x80);
  });

  it('sem afinidade nenhuma, não há cor', () => {
    expect(corPelaParticipacao({}, corDe)).toBeNull();
    expect(corPelaParticipacao({ fogo: 0, gelo: 0 }, corDe)).toBeNull();
  });

  it('cresce com os mortos dentro e cobre o mais afastado', () => {
    const tamanhos = [1, 2, 5, 10].map((n) => raioDaNuvem(n, 0));
    for (let i = 1; i < tamanhos.length; i++) expect(tamanhos[i]).toBeGreaterThan(tamanhos[i - 1] ?? 0);
    expect(raioDaNuvem(2, 80)).toBeGreaterThanOrEqual(96);
  });

  it('mantém a textura e o custo limitados mesmo com servos a milhares de pixels', () => {
    const palco = new Container();
    const efeito = new NuvemDaNevoa(palco);
    const camada = palco.getChildAt(0);
    const nuvens = Array.from({ length: 5 }, (_, i) => ({
      id: String(i), cor: 0xff44bb,
      membros: Array.from({ length: 25 }, (_, j) => ({ x: j * 2500, y: i * 30 })),
    }));
    const andar = (ms: number) => {
      for (const n of nuvens) for (const membro of n.membros) membro.x += 20;
      efeito.quadro(nuvens, ms, false);
    };
    for (let i = 0; i < 26; i++) andar(i * 80);
    const primeiro = camada.getChildAt(0);
    expect(primeiro).toBeInstanceOf(Sprite);
    expect(camada.filters).toBeFalsy();
    expect(camada.children.length).toBeLessThanOrEqual(240);
    expect(camada.children.every(s => s.width < 400)).toBe(true);
    andar(2200);
    expect(camada.getChildAt(0)).toBe(primeiro);
    efeito.quadro([], 4000, false);
    expect(camada.children.every(s => !s.visible)).toBe(true);
    efeito.destruir();
    expect(palco.children).toHaveLength(0);
  });

  it('com movimento reduzido preserva o corpo sem deixar rastros de cinzas', () => {
    const palco = new Container();
    const efeito = new NuvemDaNevoa(palco);
    const camada = palco.getChildAt(0);
    for (let i = 0; i < 4; i++) {
      efeito.quadro([{ id: 'n', membros: [{ x: i * 40, y: 0 }], cor: 0xc0ffee }], i * 80, true);
      expect(camada.children.some(s => s.visible)).toBe(true);
    }
    efeito.quadro([], 300, true);
    expect(camada.children.every(s => !s.visible)).toBe(true);
    efeito.destruir();
  });
});
