// Marco 24 (25/10/2026, D-098): o golpe de cada arma — a natureza pela arma, as poses distintas, o giro e os rastros.
import { describe, expect, it } from 'vitest';
import { criarEntidade } from '../../src/core/estado';
import { GOLPES_DE_ARMA } from '../../src/progression/armas';
import { golpeDaAcao, golpeDaArmaNaMao } from '../../src/render/golpe-visual';
import { RECEITAS } from '../../src/render/impacto';
import { PRESETS_ARMAS } from '../../src/render/presets-armas';
import { PRESETS_PARTICULA, TEXTURAS_PARTICULA } from '../../src/render/presets-particula';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

const comArma = (arma: string | null) => {
  const e = criarEntidade({ id: 'j', tipo: 'jogador', x: 3, y: 3 });
  e.aparencia = { arma, secundaria: null, cabeca: null, corpo: null, capa: null, formaArma: null, elementoArma: null, formaMaxima: null };
  return e;
};

describe('a natureza do golpe pela arma (marco 24)', () => {
  it('cada base de arma tem um golpe conhecido; espada corta, machado corta pesado, clava esmaga, lança estoca', () => {
    const golpes = ctx.conteudo.armas.golpes;
    for (const g of golpes.values()) expect(GOLPES_DE_ARMA).toContain(g);
    expect(golpes.get('espada')).toBe('corte');
    expect(golpes.get('machado')).toBe('corte_pesado');
    expect(golpes.get('clava')).toBe('contundente');
    expect(golpes.get('lanca')).toBe('estocada');
    expect(golpes.get('adaga')).toBe('arremesso');
  });

  it('sem arma na mão, vale a arma da classe do modelo; criatura sem arma de classe não tem golpe', () => {
    const vazio = criarEntidade({ id: 'j', tipo: 'jogador', x: 3, y: 3 });
    expect(golpeDaArmaNaMao(ctx, vazio, 'guerreiro')).toBe('corte_pesado');
    expect(golpeDaArmaNaMao(ctx, vazio, 'goblin')).toBeNull();
    expect(golpeDaArmaNaMao(ctx, comArma('espada'), 'guerreiro')).toBe('corte');
  });

  it('o básico de perto anima o golpe da arma; o Redemoinho gira; magia não é golpe de arma', () => {
    expect(golpeDaAcao(ctx, comArma('clava'), 'ataque_basico', 'guerreiro')).toBe('contundente');
    expect(golpeDaAcao(ctx, comArma('espada'), 'redemoinho', 'guerreiro')).toBe('giro');
    expect(golpeDaAcao(ctx, comArma('cajado'), 'dardo_arcano', 'mago')).toBeNull();
    expect(golpeDaAcao(ctx, comArma('espada'), 'nao_existe', 'guerreiro')).toBeNull();
  });

  it('a guarda do contra-ataque e a mandíbula no piso dispensam o corte da arma equipada', () => {
    expect(golpeDaAcao(ctx, comArma('espada'), 'contragolpe', 'guerreiro')).toBeNull();
    expect(golpeDaAcao(ctx, comArma('machado'), 'ult_ciclone_de_aco', 'guerreiro')).toBeNull();
  });
});

describe('os rastros das armas (marco 24)', () => {
  it('os presets das armas estão no catálogo e usam texturas do atlas', () => {
    const atlas = new Set<string>(TEXTURAS_PARTICULA);
    for (const nome of Object.keys(PRESETS_ARMAS) as (keyof typeof PRESETS_ARMAS)[]) {
      expect(PRESETS_PARTICULA[nome].length, nome).toBeGreaterThan(0);
      for (const e of PRESETS_PARTICULA[nome]) expect(atlas.has(e.textura), nome).toBe(true);
    }
  });

  it('o corte sai orientado (a lâmina aponta para o alvo), e o giro solta vento em espiral', () => {
    expect(PRESETS_ARMAS.golpe_corte.some((e) => e.textura === 'corte' && e.direcao === 'orientada')).toBe(true);
    expect(PRESETS_ARMAS.vento_giro.every((e) => e.forma === 'espiral')).toBe(true);
  });

  it('o básico do Guerreiro tem uma pausa leve, mais curta que a do golpe pesado', () => {
    expect(RECEITAS.golpe_leve.congelaMs).toBeGreaterThan(0);
    expect(RECEITAS.golpe_leve.congelaMs).toBeLessThan(RECEITAS.golpe.congelaMs);
  });
});
