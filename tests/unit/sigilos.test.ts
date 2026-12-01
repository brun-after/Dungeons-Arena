// D-175 (15/11/2026): cada skill comum e cada família de ultimate tem um sigilo só dela.
import { describe, expect, it } from 'vitest';
import { ehSigilo, IDS_SIGILO, idDoSigilo, idDoSigiloDaUltimate, mioloDoSigilo, svgDoSigilo } from '../../src/data/sigilos';
import { svgDoIcone } from '../../src/data/icones';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import movimentos from '../../src/data/movimentos.json';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

describe('os sigilos (D-175)', () => {
  it('as 109 skills comuns (marco 58, D-212) têm, cada uma, o sigilo do seu núcleo e do seu elemento', () => {
    const vistos = new Set<string>();
    const desenhos = new Set<string>();
    for (const def of CONTEUDO.definicoes.values()) {
      if (!def.nucleo || def.interna) continue;
      const icone = def.base.icone;
      expect(icone, def.base.id).toBe(idDoSigilo(def.nucleo, def.base.elemento));
      expect(ehSigilo(icone), def.base.id).toBe(true);
      vistos.add(icone);
      desenhos.add(mioloDoSigilo(icone));
    }
    expect(vistos.size).toBe(109);
    expect(desenhos.size).toBe(109);
  });

  it('as 21 famílias de ultimate têm, cada uma, o seu', () => {
    const desenhos = new Set<string>();
    for (const u of CONTEUDO.ultimates.values()) {
      const h = CONTEUDO.habilidades.get(u.id);
      expect(h?.icone, u.id).toBe(idDoSigiloDaUltimate(u.id));
      desenhos.add(mioloDoSigilo(h?.icone ?? ''));
    }
    expect(desenhos.size).toBe(21);
  });

  it('todo sigilo possível desenha algo, e o id inválido não é sigilo', () => {
    for (const id of IDS_SIGILO) expect(mioloDoSigilo(id).length, id).toBeGreaterThan(100);
    expect(new Set(IDS_SIGILO.map(mioloDoSigilo)).size).toBe(IDS_SIGILO.length);
    expect(ehSigilo('sig_nada_fogo')).toBe(false);
    expect(ehSigilo('coroa')).toBe(false);
    expect(mioloDoSigilo('sig_projetil_nada')).toBe('');
  });

  it('o SVG do ícone serve o sigilo com as cores dele', () => {
    expect(svgDoIcone('sig_projetil_fogo', '#000000', 32)).toBe(svgDoSigilo('sig_projetil_fogo', 32));
    expect(svgDoSigilo('sig_ult_legiao')).toContain('viewBox="0 0 48 48"');
  });
});

describe('ícones das habilidades', () => {
  it('cada skill do catálogo e movimento de classe tem um desenho exclusivo e válido', () => {
    const porId = new Map([...CONTEUDO.definicoes].map(([id, def]) => [id, def.base.icone]));
    for (const mov of Object.values(movimentos.classes).flat()) {
      if (porId.has(mov.id)) expect(mov.icone).toBe(porId.get(mov.id));
      porId.set(mov.id, mov.icone);
    }
    const desenhos = new Map<string, string>();
    for (const [id, icone] of porId) {
      const svg = svgDoIcone(icone);
      expect(svg, id).not.toBe(svgDoIcone('desconhecido'));
      expect(desenhos.get(svg), id).toBeUndefined();
      desenhos.set(svg, id);
    }
  });

  it('a receita e a semente distinguem a magia das partes e de outras variantes', () => {
    const ctx = contexto(faseDeTexto(SALA_ABERTA));
    const ids = [
      'explosao_sagrado', 'investida_fisico', 'f__explosao_sagrado__investida_fisico',
      'f__investida_fisico__explosao_sagrado', 'f__explosao_sagrado__investida_fisico__g1',
      'f__explosao_sagrado__investida_fisico__rr_fogo', 'f__explosao_sagrado__mm_nucleo_igneo',
      'g_a_1', 'g_b_1', 'g_a_2', 'f__g_a_1__investida_fisico',
    ];
    const imagens = ids.map((id) => {
      const h = resolverHabilidade(ctx, id);
      expect(h, id).toBeDefined();
      const svg = svgDoIcone(h!.icone);
      expect(svg, id).not.toBe(svgDoIcone('desconhecido'));
      return svg;
    });
    expect(new Set(imagens).size).toBe(ids.length);
  });
});
