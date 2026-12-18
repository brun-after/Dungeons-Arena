// Marco 57 (29/11/2026, D-211): cada dungeon é dominada por uma dimensão: só os monstros dela, em todos os andares, e o
// chefe também é dela.

import { describe, expect, it } from 'vitest';
import { modoPorId } from '../../src/core/conteudo';
import { comunsDaDimensaoNoNivel } from '../../src/entities/criaturas/dimensoes';
import { andaresDe } from '../../src/mundo/andares';
import { lerLugar, montarLugar } from '../../src/mundo/lugares';
import { reinoDoConteudo } from '../../src/mundo/reino';
import { dimensaoDoChefe, ehChefeDaFase } from '../../src/render/marca-de-chefe';
import { textoDoChefe } from '../../src/ui/chefe-da-fase';
import { idDoInimigo } from '../../src/world/populacao';
import { caminho } from '../../src/world/navegacao';
import { CONTEUDO } from '../apoio/fases';

const REINO = reinoDoConteudo(CONTEUDO);
const MODO = modoPorId(CONTEUDO, 'mundo');

describe('dungeons dominadas por uma dimensão', () => {
  it('toda masmorra e todo covil tem dimensão, e o chefe é dela', () => {
    for (const d of [...REINO.masmorras, ...REINO.covis]) {
      expect(d.dimensao, `${d.id}: sem dimensão`).toBeDefined();
      expect(CONTEUDO.dimensoes.has(d.dimensao ?? ''), `${d.id}: dimensão desconhecida`).toBe(true);
      expect(CONTEUDO.presets.get(d.boss)?.dimensao, `${d.id}: o chefe ${d.boss} é de outra dimensão`).toBe(d.dimensao);
    }
  });

  it('em todo andar, todos os monstros são da dimensão da dungeon', () => {
    const ids = [
      ...REINO.masmorras.flatMap((m) => Array.from({ length: andaresDe(m) }, (_, i) => (i === 0 ? `masmorra:${m.id}` : `masmorra:${m.id}:${String(i + 1)}`))),
      ...REINO.covis.map((c) => `covil:${c.id}`),
    ];
    for (const id of ids) {
      const lugar = lerLugar(REINO, id);
      if (!lugar || (lugar.tipo !== 'masmorra' && lugar.tipo !== 'covil')) throw new Error(`${id} não existe`);
      const d = lugar.tipo === 'masmorra' ? lugar.masmorra : lugar.covil;
      const { ctx, estado } = montarLugar(CONTEUDO, REINO, lugar, MODO);
      const f = ctx.fase;
      const final = lugar.tipo === 'covil' || (lugar.andar ?? 1) === andaresDe(lugar.masmorra);
      const chefes = estado.entidades.filter(e => ehChefeDaFase(ctx, e));
      expect(chefes.map(e => e.preset), id).toEqual(final ? [d.boss] : []);
      if (final) {
        const chefe = chefes[0], inicio = f.spawns[0];
        if (!chefe || !inicio) throw new Error(id);
        expect(f.portaSaida?.tranca, id).toBe('boss');
        expect(chefe.arquetipo, id).toBe('boss');
        const base = CONTEUDO.presets.get(d.boss);
        if (base?.general) {
          expect(chefe.nome, id).toContain(base.general.nome);
          expect(chefe.habilidades, id).toContain(base.general.habilidade);
        }
        expect(chefe.id, id).toBe(idDoInimigo(f.portaSaida?.bossIndice ?? -1));
        expect(caminho(f, inicio, chefe, f.largura * f.altura).status, id).toBe('alcancado');
      }
      expect(f.dimensaoDominante).toBe(d.dimensao);
      expect(f.inimigos.length, `${id}: sem monstros`).toBeGreaterThan(0);
      for (const i of f.inimigos) expect(CONTEUDO.presets.get(i.preset)?.dimensao, `${id}: ${i.preset} não é de ${d.dimensao ?? '?'}`).toBe(d.dimensao);
    }
  }, 240_000);

  it('a lista de monstros no nível: os que cabem, e nunca menos de três', () => {
    for (const dim of CONTEUDO.dimensoes.keys()) {
      for (const nivel of [1, 5, 15, 40, 100]) {
        const lista = comunsDaDimensaoNoNivel(CONTEUDO.presets, dim, nivel);
        expect(lista.length, `${dim} nível ${String(nivel)}`).toBeGreaterThanOrEqual(3);
        for (const id of lista) expect(CONTEUDO.presets.get(id)?.dimensao).toBe(dim);
      }
    }
  });

  it('o general do último andar é reconhecido com a dimensão e o texto da saída', () => {
    const lugar = lerLugar(REINO, 'masmorra:toca_dos_goblins:3');
    if (!lugar) throw new Error('andar ausente');
    const m = montarLugar(CONTEUDO, REINO, lugar, MODO);
    const porta = m.ctx.fase.portaSaida;
    expect(porta?.tranca).toBe('boss');
    const chefe = m.estado.entidades.find((e) => e.id === idDoInimigo(porta?.bossIndice ?? -1));
    if (!chefe) throw new Error('chefe ausente');
    expect(ehChefeDaFase(m.ctx, chefe)).toBe(true);
    expect(dimensaoDoChefe(m.ctx, chefe)?.id).toBe('ignarea');
    // Os outros monstros não são o chefe.
    expect(m.estado.entidades.filter((e) => e.arquetipo !== 'jogador' && ehChefeDaFase(m.ctx, e))).toHaveLength(1);
    const texto = textoDoChefe(m.estado, m.ctx, 'prompt');
    expect(texto).toContain(chefe.nome);
    expect(texto).toContain('Ignárea');
    // No primeiro andar não há chefe: o texto fica vazio (vale o aviso de sempre).
    const andar1 = montarLugar(CONTEUDO, REINO, lerLugar(REINO, 'masmorra:toca_dos_goblins') ?? lugar, MODO);
    expect(textoDoChefe(andar1.estado, andar1.ctx, 'log')).toBe('');
  });
});
