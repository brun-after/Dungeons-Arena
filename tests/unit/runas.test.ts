// Marco 26 (28/10/2026, D-116): as runas das classes, as cores por jogador, o retrato e a preferência.
import { describe, expect, it } from 'vitest';
import { FONTES_OFICIAIS, lerConteudo } from '../../src/core/conteudo';
import type { Entidade } from '../../src/entities/entidade';
import { normalizarPreferencias, PREFERENCIAS_PADRAO } from '../../src/plataforma/preferencias';
import { ARMA_DE_CLASSE, ehClasseJogavel } from '../../src/render/classes-jogaveis';
import { coresDasRunas, girarMatiz, RUNAS, runaDe } from '../../src/render/runas';
import { RUNAS_DIMENSOES } from '../../src/render/runas-dimensoes';
import { classeDaHabilidade, classeDoItem } from '../../src/ui/runa-dom';
import { caractereDaRuna, DIMENSOES_DA_FONTE } from '../../src/ui/runa-texto';

const { conteudo } = lerConteudo(FONTES_OFICIAIS);

const jogador = (id: string, classeId: string, extra: Partial<Entidade> = {}): Entidade =>
  ({ id, classeId, controlador: 'humano', ...extra }) as Entidade;

describe('runas das classes', () => {
  it('há uma runa com traços para cada classe jogável', () => {
    for (const c of conteudo.classes.values()) {
      const r = runaDe(c.id);
      expect(r, c.id).not.toBeNull();
      expect(r?.tracos.length).toBeGreaterThan(2);
    }
    expect(Object.keys(RUNAS).sort()).toEqual([...conteudo.classes.keys()].sort());
    expect(runaDe('goblin')).toBeNull();
  });

  it('jogadores da mesma classe têm cores diferentes, iguais em qualquer ordem', () => {
    const lista = [jogador('b', 'mago'), jogador('a', 'mago'), jogador('c', 'guerreiro'), jogador('d', 'mago')];
    const cores = coresDasRunas(lista);
    expect(cores.get('a')).toBe(RUNAS.mago?.cor);
    expect(cores.get('c')).toBe(RUNAS.guerreiro?.cor);
    expect(new Set([cores.get('a'), cores.get('b'), cores.get('d')]).size).toBe(3);
    expect(coresDasRunas([...lista].reverse())).toEqual(cores);
  });

  it('inimigos e invocações não ganham runa', () => {
    const cores = coresDasRunas([
      jogador('ia', 'mago', { controlador: 'ia' }),
      jogador('servo', 'necromante', { invocacao: {} as Entidade['invocacao'] }),
    ]);
    expect(cores.size).toBe(0);
  });

  it('girar a matiz preserva a cor em 0° e a muda em 180°', () => {
    expect(girarMatiz(0x4a7fd6, 0)).toBe(0x4a7fd6);
    expect(girarMatiz(0x4a7fd6, 180)).not.toBe(0x4a7fd6);
    expect(girarMatiz(girarMatiz(0xc0392b, 180), 180)).toBeCloseTo(0xc0392b, -4);
  });

  it('a skill exclusiva e o livro que a ensina apontam a classe', () => {
    const guerreiro = conteudo.classes.get('guerreiro');
    const skill = guerreiro?.exclusivas[0] ?? '';
    expect(classeDaHabilidade(conteudo, skill)).toBe('guerreiro');
    expect(classeDaHabilidade(conteudo, 'barreira')).toBeNull();
    const livro = [...conteudo.itens.values()].find((i) => i.tipo === 'livro' && i.ensina === skill);
    if (livro) expect(classeDoItem(conteudo, livro.id)).toBe('guerreiro');
    expect(classeDoItem(conteudo, 'pocao_vida')).toBeNull();
  });
});

// D-232 (23/12/2026): a dimensão tem a própria runa, e não mais a do elemento do sotaque.
describe('runas das dimensões', () => {
  it('há uma runa e um caractere próprio para cada dimensão do conteúdo', () => {
    const ids = [...conteudo.dimensoes.keys()];
    expect(Object.keys(RUNAS_DIMENSOES).sort()).toEqual([...ids].sort());
    expect([...DIMENSOES_DA_FONTE].sort()).toEqual([...ids].sort());
    expect(new Set(ids.map(caractereDaRuna)).size).toBe(ids.length);
    for (const d of conteudo.dimensoes.values()) expect(caractereDaRuna(d.id), d.id).not.toBe(caractereDaRuna(d.sotaque));
  });

  it('as formas das runas são polígonos finitos dentro do quadro de 100 × 100', () => {
    const todas = [...Object.entries(RUNAS).map(([id, r]) => [id, r.tracos] as const), ...Object.entries(RUNAS_DIMENSOES)];
    for (const [id, tracos] of todas) {
      for (const tr of tracos) {
        if (tr.t !== 'forma') continue;
        expect(tr.p.length % 2, id).toBe(0);
        expect(tr.p.length, id).toBeGreaterThanOrEqual(6);
        for (const v of tr.p) expect(v >= -2 && v <= 102, `${id}: ${String(v)}`).toBe(true);
      }
    }
  });
});

describe('seleção de classe', () => {
  it('cada classe é jogável e tem a arma da mão vazia', () => {
    for (const c of conteudo.classes.values()) {
      expect(ehClasseJogavel(c.modelo), c.id).toBe(true);
      if (ehClasseJogavel(c.modelo)) expect(ARMA_DE_CLASSE[c.modelo].arma, c.id).toBeTruthy();
    }
    expect(ehClasseJogavel('nada')).toBe(false);
  });

});

describe('preferência da runa', () => {
  it('liga por padrão e tolera o save antigo', () => {
    expect(PREFERENCIAS_PADRAO.runaDaClasse).toBe(true);
    expect(PREFERENCIAS_PADRAO.seguirAlvo).toBe(true);
    expect(normalizarPreferencias({}).runaDaClasse).toBe(true);
    expect(normalizarPreferencias({ runaDaClasse: false, seguirAlvo: false })).toMatchObject({ runaDaClasse: false, seguirAlvo: false });
  });
});
