import { describe, expect, it } from 'vitest';
import { ajustarGolpe } from '../../src/combat/equilibrio-vias';
import { ativar } from '../../src/combat/subclasses';
import { usarTecnica } from '../../src/combat/tecnicas';
import { ticksDe } from '../../src/core/tempo';
import { AJUSTES_DUPLAS, AJUSTES_VIAS } from '../../src/progression/ajustes-vias';
import { HIBRIDOS, TECNICAS } from '../../src/progression/tecnicas';
import { contextoDoCenario, inimigo, jogadorTipico, mundo } from '../../tools/balanceamento/cenarios';

describe('calibração individual', () => {
  it('não deixa técnicas sem parâmetros nem duplas com nomes repetidos', () => {
    expect(Object.keys(AJUSTES_VIAS).sort()).toEqual(Object.keys(TECNICAS).sort());
    expect(Object.keys(AJUSTES_DUPLAS).sort()).toEqual(Object.values(HIBRIDOS).map(h => h.nome).sort());
    expect(Object.keys(AJUSTES_VIAS)).toHaveLength(35);
    expect(Object.keys(AJUSTES_DUPLAS)).toHaveLength(70);
    for (const via of Object.values(AJUSTES_VIAS)) {
      expect(via.recargaMs).toBeGreaterThanOrEqual(1000);
      expect(via.protecao).toBeLessThan(20);
      expect(via.dano).toBeLessThanOrEqual(25);
    }
    for (const dupla of Object.values(AJUSTES_DUPLAS)) {
      expect(dupla.intervaloMs).toBeGreaterThanOrEqual(1500);
      expect(dupla.protecao).toBeLessThan(20);
      expect(dupla.dano).toBeLessThanOrEqual(25);
    }
  });

  it('aplica a inspiração de 10% do Porta-selo sem reduzir a das outras duplas', () => {
    for (const [chave, pct] of [['comandante+runico', 10], ['carniceiro+comandante', 15]] as const) {
      const ctx = contextoDoCenario();
      const e = jogadorTipico(ctx, 'guerreiro', 80);
      const aliado = jogadorTipico(ctx, 'mago', 80, 'aliado', 8);
      const longe = jogadorTipico(ctx, 'mago', 80, 'longe', 9);
      const { estado } = mundo(ctx, 5, [e, aliado, longe]);
      const poder = HIBRIDOS[chave]?.poderes[0];
      if (!poder) throw Error(chave);
      ativar({ estado, ctx, e, acaoId: 1, saida: [] }, poder, []);
      for (const alvo of [e, aliado]) {
        expect(alvo.efeitos.find(f => f.tipo === 'bonus_dano')?.pct).toBe(pct);
      }
      expect(longe.efeitos.some(f => f.tipo === 'bonus_dano')).toBe(false);
    }
  });

  it('usa valores do perfil certo, respeita o fim da janela e não acumula as duas posturas', () => {
    const ctx = contextoDoCenario();
    const j = jogadorTipico(ctx, 'mago', 80);
    const a = inimigo(ctx, 'goblin', 80);
    const m = mundo(ctx, 5, [j, a]);
    if (!j.bolsa) throw Error('Ficha sem bolsa');
    j.atributos = { inteligencia: 100, sabedoria: 45, constituicao: 10, vontade: 10, destreza: 10, carisma: 10 };
    j.bolsa.atributosBase = { ...j.atributos };
    usarTecnica(m.estado, ctx, j, [], 'principal');
    expect(j.tecnica?.id).toBe('artilheiro');
    expect(j.tecnica?.pronta).toBe(ticksDe(4500));
    expect(ajustarGolpe(ctx, j, a, 0, 100)).toBe(103);
    expect(ajustarGolpe(ctx, a, j, 0, 100)).toBe(84);
    usarTecnica(m.estado, ctx, j, [], 'hibrido');
    expect(j.tecnica?.par).toBe('Arauto do Caos');
    expect(ajustarGolpe(ctx, j, a, 0, 100)).toBe(104);
    expect(ajustarGolpe(ctx, a, j, 0, 100)).toBe(93);
    expect(ajustarGolpe(ctx, j, a, ticksDe(8000), 100)).toBe(100);
  });

  it('suaviza picos com a mesma curva nos dois sentidos e preserva golpes pequenos', () => {
    const ctx = contextoDoCenario('mundo');
    const j = jogadorTipico(ctx, 'mago', 80);
    const a = jogadorTipico(ctx, 'guerreiro', 80, 'rival');
    const boss = inimigo(ctx, 'boss', 80);
    const comum = inimigo(ctx, 'goblin', 80, 'comum');
    const m = mundo(ctx, 123, [j, a]);
    if (!a.bolsa) throw Error('Ficha sem bolsa');
    a.bolsa.atributosBase = { inteligencia: 35, sabedoria: 35, constituicao: 35, vontade: 35, destreza: 35, carisma: 35 };
    a.atributos = { ...a.bolsa.atributosBase };
    a.hpMax = j.hpMax = 1000;
    usarTecnica(m.estado, ctx, j, [], 'principal');
    expect(j.tecnica?.posturaAte).toBeGreaterThan(0);
    // Isola a curva dos modificadores próprios da postura.
    if (!j.tecnica) throw Error('Técnica ausente');
    j.tecnica.posturaAte = 0;
    const outro = jogadorTipico(ctx, 'mago', 80, 'outro');
    outro.hpMax = 1000;
    for (const valor of [50, 160, 161, 500, 1500, 5000]) {
      const direto = ajustarGolpe(ctx, j, outro, 0, valor);
      expect(direto).toBe(ajustarGolpe(ctx, outro, j, 0, valor));
      expect(direto).toBeLessThanOrEqual(390);
      if (valor <= 160) expect(direto).toBe(valor);
    }
    expect(ajustarGolpe(ctx, j, a, 0, 1000)).toBe(1000);
    expect(ajustarGolpe(ctx, j, boss, 0, 5000)).toBeLessThan(boss.hpMax * 0.26);
    expect(ajustarGolpe(ctx, j, comum, 0, 5000)).toBe(5000);
  });
});
