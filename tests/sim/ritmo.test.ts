// Marco 15 (15/10/2026, D-061): o ritmo do jogo, versão curta do simulador (tools/balanceamento). Protege as metas
// de `balance.metas` contra regressões: o comum do mesmo nível, quanto se aguenta, o chefe, o PvP do Livre, o aviso
// de toda habilidade inimiga e o degrau das dificuldades. O relatório completo sai de `npm run balancear`.

import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { familiaEquipada, temFamiliaridade } from '../../src/progression/armas';
import { cabeNoSlot } from '../../src/progression/itens';
import { contextoDoCenario, jogadorTipico } from '../../tools/balanceamento/cenarios';
import { CLASSES, aguenta, avisos, chefe, equipar, fatiaDaInvocacao, mediana, pvpLivre, sequencia } from '../../tools/balanceamento/simulador';

const metas = BALANCE_PADRAO.metas;
const SEMENTES = [1000, 8919, 16838];
/**
 * 25/12/2026 (D-246): o comum do mesmo nível usa as 8 sementes do relatório. Com 3, a mediana do Druida no nível 10 ia de
 * 6,6 a 8,9 s por 1 ponto de bônus, enquanto a média das 8 melhorava.
 */
const SEMENTES_COMUM = Array.from({ length: 8 }, (_, i) => 1000 + i * 7919);
/**
 * 05/11/2026 (D-132): o PvP espelhado depende de quem abre o duelo; com 3 lutas, a mediana era o resultado de uma só
 * (a arrancada mudava o tick em que os bots chegavam ao alcance e a abertura). 9 lutas, no padrão do simulador.
 */
const SEMENTES_PVP = Array.from({ length: 9 }, (_, i) => 1000 + i * 7919);

describe('ritmo médio (balance.metas)', () => {
  it.each([
    ['aventureiro', 'garras', 'garras_basico_serrilhadas'],
    ['alquimista', 'ombreira', 'frasco_essencia'],
  ] as const)('%s mantém a arma da classe e usa itens do nível em mãos válidas', (classe, familia, basico) => {
    const ctx = contextoDoCenario();
    for (const raridade of ['incomum', 'raro'] as const) {
      const j = jogadorTipico(ctx, classe, 60);
      equipar(raridade)(j, ctx);
      expect(familiaEquipada(ctx, j)).toBe(familia);
      expect(temFamiliaridade(ctx, j)).toBe(true);
      expect(j.ataqueBasico).toBe(basico);
      for (const slot of ['arma_principal', 'arma_secundaria'] as const) {
        const item = ctx.conteudo.itens.get(j.bolsa?.equipamento[slot]?.itemId ?? '');
        expect(item?.nivelMinimo).toBe(j.nivel);
        expect(item && cabeNoSlot(item, slot)).toBe(true);
        if (slot === 'arma_secundaria') expect(item?.raridade).toBe(raridade);
      }
    }
  });

  it('a invocação do lobo contribui para o dano sem dominar o duelo do Druida', () => {
    const fatia = mediana(Array.from({ length: 8 }, (_, i) => fatiaDaInvocacao(5, 1000 + i * 7919)));
    expect(fatia).toBeGreaterThanOrEqual(metas.invocacao.fatiaMinPct);
    expect(fatia).toBeLessThanOrEqual(metas.invocacao.fatiaMaxPct);
  });

  for (const classe of CLASSES) {
    it(`${classe}: o comum do mesmo nível cai em ${metas.comum.golpesMin}–${metas.comum.golpesMax} golpes, nos níveis 1, 5 e 10`, () => {
      for (const nivel of [1, 5, 10]) {
        const lutas = SEMENTES_COMUM.flatMap((s) => sequencia(classe, nivel, metas.comuns, s));
        expect(lutas.every((l) => l.venceu), `${classe} ${nivel}`).toBe(true);
        const golpes = mediana(lutas.map((l) => l.golpes));
        const tempo = mediana(lutas.map((l) => l.tempoS));
        // Uma folga de 1 golpe e 1 s na versão curta (menos sementes que o relatório).
        expect(golpes, `${classe} ${nivel} golpes`).toBeGreaterThanOrEqual(metas.comum.golpesMin);
        expect(golpes, `${classe} ${nivel} golpes`).toBeLessThanOrEqual(metas.comum.golpesMax + 1);
        expect(tempo, `${classe} ${nivel} tempo`).toBeGreaterThanOrEqual(metas.comum.tempoMinS - 1);
        expect(tempo, `${classe} ${nivel} tempo`).toBeLessThanOrEqual(metas.comum.tempoMaxS + 1);
      }
    }, 120_000);
  }

  it('o jogador aguenta de 6 a 8 golpes de um comum do mesmo nível', () => {
    for (const classe of CLASSES) {
      const golpes = mediana(metas.comuns.flatMap((p) => SEMENTES.slice(0, 2).map((s) => aguenta(classe, 5, p, s).golpes)));
      expect(golpes, classe).toBeGreaterThanOrEqual(metas.aguenta.golpesMin);
      expect(golpes, classe).toBeLessThanOrEqual(metas.aguenta.golpesMax);
    }
  });

  it('o chefe da fase 1, sozinho, dura o que a meta da classe pede; em grupo de 4, menos, mas não menos de 40% do solo', () => {
    // Mesmas oito sementes do relatório. Com dois sucessos a mediana era a luta mais longa.
    const solo = SEMENTES_COMUM.map((s) => chefe('arqueiro', metas.chefe.nivelJogador, s, 1, 'normal', metas.chefe.nivelChefe)).filter((r) => r.venceu);
    expect(solo.length).toBeGreaterThanOrEqual(Math.ceil(SEMENTES_COMUM.length * 2 / 3));
    const tSolo = mediana(solo.map((r) => r.tempoS));
    expect(tSolo).toBeGreaterThanOrEqual(metas.chefe.tempoMinSPorClasse?.arqueiro ?? metas.chefe.tempoMinS);
    expect(tSolo).toBeLessThanOrEqual(metas.chefe.tempoMaxS);
    const tGrupo = mediana(SEMENTES_COMUM.map((s) => chefe('arqueiro', metas.chefe.nivelJogador, s, 4, 'normal', metas.chefe.nivelChefe).tempoS));
    expect(tGrupo).toBeLessThan(tSolo);
    expect(tGrupo).toBeGreaterThanOrEqual((tSolo * metas.grupo.tempoMinPctDoSolo) / 100);
  });

  it('PvP no Livre: de 6 a 10 s para cair', () => {
    for (const classe of CLASSES) {
      const t = mediana(SEMENTES_PVP.map((s) => pvpLivre(classe, s, metas.pvpLivre.nivel).tempoS));
      // Marco 48 (20/11/2026): o piso por classe, como no relatório (`tempoMinSPorClasse`, o Aventureiro da D-188).
      expect(t, classe).toBeGreaterThanOrEqual((metas.pvpLivre.tempoMinSPorClasse?.[classe] ?? metas.pvpLivre.tempoMinS) - 0.5);
      expect(t, classe).toBeLessThanOrEqual(metas.pvpLivre.tempoMaxS);
    }
  });

  it(`toda habilidade inimiga deixa ao menos ${metas.avisoUtilMinMs} ms de aviso útil no perfil suportado`, () => {
    for (const a of avisos()) expect(a.suportadoMs, a.habilidade).toBeGreaterThanOrEqual(metas.avisoUtilMinMs);
  });

  it('o degrau das dificuldades: mais difícil, a luta demora mais e se aguenta menos', () => {
    // Marco 25 (25/10/2026): mediana das três sementes; o voo do falcão deixa uma semente só ruidosa demais.
    const tempo = (d: 'facil' | 'normal' | 'pesadelo') => mediana(SEMENTES.flatMap((s) => sequencia('aventureiro', 5, metas.comuns, s, d)).map((l) => l.tempoS));
    const golpes = (d: 'facil' | 'normal' | 'pesadelo') => mediana(metas.comuns.map((p) => aguenta('aventureiro', 5, p, 1000, d).golpes));
    expect(tempo('facil')).toBeLessThan(tempo('normal'));
    expect(tempo('normal')).toBeLessThan(tempo('pesadelo'));
    expect(golpes('facil')).toBeGreaterThan(golpes('normal'));
    expect(golpes('normal')).toBeGreaterThan(golpes('pesadelo'));
  });
});
