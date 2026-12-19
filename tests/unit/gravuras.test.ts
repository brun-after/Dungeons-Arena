import { describe, expect, it } from 'vitest';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { ELEMENTOS_DO_GERADOR, FORMAS, type Forma } from '../../src/combat/elementos';
import { MATRIZES, MATERIAIS } from '../../src/ui/gravuras/matrizes';
import { planoDaSkill, type Fonte } from '../../src/ui/gravuras/plano';
import nucleos from '../../src/data/nucleos.json';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function plano(id: string) {
  const h = resolverHabilidade(ctx, id);
  if (!h) throw new Error(id);
  const p = planoDaSkill(h);
  if (!p) throw new Error('Sem gravura: ' + id);
  return p;
}

describe('gravuras das habilidades', () => {
  it('cobre o catálogo, os movimentos, as habilidades por semente e cada material', () => {
    const fontes: Fonte[] = [...CONTEUDO.definicoes.values()].map(d => d.base);
    for (const lista of CONTEUDO.movimentos.values()) fontes.push(...lista);
    expect(fontes.filter(h => !planoDaSkill(h)).map(h => h.id)).toEqual([]);
    expect(Object.keys(MATERIAIS).sort()).toEqual([...CONTEUDO.alquimia.materiais.keys()].sort());
    expect(Object.values(MATRIZES).sort((a,b) => a-b)).toEqual(Array.from({ length: 121 }, (_,i) => i));
    for (let i = 1; i < 50; i++) {
      const id = 'g_' + String(i) + '_3';
      expect(plano('f__' + id + '__mm_cristal_arcano')).toEqual({ ...plano(id), material: 'cristal_arcano' });
    }
  });
  it('usa o impacto real das geradas mesmo quando o sigilo sugere movimento ou terreno', () => {
    expect(plano('g_7899_3')).toMatchObject({ base: 'mao', gesto: 'toque', rastro: 'raio' });
    expect(plano('g_32_3')).toMatchObject({ base: 'raio', gesto: 'sigilo' });
    const combinacoes = new Set<string>();
    const imagens = new Set<string>();
    for (let i = 1; i <= 200; i++) {
      const h = resolverHabilidade(ctx, 'g_' + String(i) + '_3');
      if (!h?.elemento) throw new Error('Gerada ausente');
      const forma = h.politicaImpacto === 'area' ? h.tipoArea : h.politicaImpacto;
      const chave = forma + '_' + h.elemento;
      if (combinacoes.has(chave)) continue;
      combinacoes.add(chave);
      const p = plano(h.id);
      const gestos: Record<Forma, string> = {
        contato: 'toque', quadrado: 'sigilo', ao_redor: 'anel', linha: 'reacao', cone: 'leque',
        projetil: h.elemento === 'fogo' || h.elemento === 'gelo' ? 'simples' : 'dardo',
      };
      expect(p.gesto, chave).toBe(gestos[forma as Forma]);
      expect(['bota','perna','campo']).not.toContain(p.base);
      expect(planoDaSkill({ id: h.id, icone: h.icone })).toEqual(p);
      expect(plano('f__' + h.id + '__mm_seda_de_aranha')).toEqual({ ...p, material: 'seda_de_aranha' });
      imagens.add(JSON.stringify(p));
    }
    expect(combinacoes.size).toBe(ELEMENTOS_DO_GERADOR.length * FORMAS.length);
    expect(imagens.size).toBe(combinacoes.size);
  });
  it('preserva as ações atuais mesmo com ids históricos ou variantes do mesmo núcleo', () => {
    expect(plano('desafio').base).toBe('machado');
    expect(plano('sobrecarga_arcana')).toMatchObject({ base: 'raio', gesto: 'sigilo' });
    expect(plano('lanca_de_gelo').base).toBe('feixe');
    expect(plano('lance_trevas')).toMatchObject({ base: 'arpao', rastro: 'sangue' });
    expect(plano('lance_raio')).toMatchObject({ base: 'raio', gesto: 'sigilo' });
    expect(plano('telecinese_chuva')).toMatchObject({ base: 'rocha', gesto: 'queda' });
    expect(plano('invocar_terra')).toMatchObject({ gesto: 'sigilo', rastro: 'rocha' });
    expect(plano('forma_revoada').base).toBe('corvo');
    expect(plano('f__invocar_trevas__dreno_trevas').base).toBe('tumulo');
    expect(plano('f__dreno_trevas__invocar_trevas').base).toBe('foice');
  });
  it('dá uma composição própria a cada variante comum ativa', () => {
    const ids = nucleos.nucleos.flatMap(n => n.variantes.map(v => n.id + '_' + v.elemento))
      .filter(id => !Object.hasOwn(nucleos.retiradas, id));
    expect(new Set(ids.map(id => JSON.stringify(plano(id)))).size).toBe(ids.length);
  });
  it('distingue o gesto do par, o eco e a assinatura de um trio', () => {
    const par = 'f__projetil_fogo__chuva_gelo';
    expect(plano(par)).toMatchObject({ gesto: 'dardo', rastro: 'gelo', eco: null });
    expect(plano(par + '__prisao_terra')).toMatchObject({ base: 'arpao', eco: 'selo' });
    expect(plano('f__prisao_gelo__nova_gelo__explosao_raio')).toMatchObject({ base: 'inverno', eco: null });
    expect(plano('f__chuva_gelo__nova_fisico__dreno_trevas')).toMatchObject({ base: 'moinho', eco: 'espirito' });
    expect(plano('f__invocar_trevas__explosao_raio__escudo_sagrado')).toMatchObject({ base: 'espectro', eco: 'guarda' });
  });
  it('preserva a imagem principal com qualquer material e ignora o nome traduzido', () => {
    for (const id of ['projetil_fogo', 'dreno_trevas__prisao_terra', 'chuva_gelo__nova_fisico__dreno_trevas']) {
      const p = plano(id.includes('__') ? 'f__' + id : id);
      for (const material of CONTEUDO.alquimia.materiais.keys()) {
        expect(plano('f__' + id + '__mm_' + material)).toEqual({ ...p, material });
      }
    }
    const h = resolverHabilidade(ctx, 'f__prisao_terra__dreno_trevas');
    if (!h?.fenomeno) throw new Error('Fusão ausente');
    expect(planoDaSkill({ ...h, fenomeno: { ...h.fenomeno, nome: 'Vampiric root' } })?.base).toBe('vampira');
  });
});
