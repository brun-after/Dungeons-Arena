import { Container, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { formatarChave } from '../../src/combat/chave-habilidade';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { levaRuna } from '../../src/combat/encaixe-runa';
import { PONTAS_ELEMENTAIS } from '../../src/progression/vinculo';
import { Pincel, type NomeTextura } from '../../src/render/vfx/pincel';
import { acabamento } from '../../src/render/vfx/grimorio/acabamento';
import { voo } from '../../src/render/vfx/grimorio/continuos';
import { figura } from '../../src/render/vfx/grimorio/figuras';
import { formaDe, type Forma } from '../../src/render/vfx/grimorio/formas';
import { pintar } from '../../src/render/vfx/grimorio/pintar';
import { tons, type Tela } from '../../src/render/vfx/grimorio/tracos';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

function amostra(f: Forma, minimo = false) {
  const pecas: NomeTextura[] = [];
  const planos: number[] = [];
  const comandos: unknown[] = [];
  const p: Tela = {
    desenhar(nome, x, y, traco) {
      pecas.push(nome);
      if (nome === 'arco_luz') planos.push(traco?.plano ?? 1);
      comandos.push([nome, x, y, traco]);
    },
    esticar(nome, ...args) { pecas.push(nome); comandos.push([nome, ...args]); },
  };
  const de = { x: 0, y: 40 }, em = { x: 80, y: 40 }, piso = { x: 80, y: 62 };
  const t = 0.36;
  pintar(p, f, { de, em, piso, t, iso: true, reduzido: false, minimo, cor: 0xffffff, fase: 'resolucao' });
  if (!f.giro) {
    figura(p, f, de, em, piso, t, [], minimo, true, false);
    acabamento(p, f, de, em, piso, t, 0xffffff, [], minimo, true);
  }
  return { pecas, planos, comandos };
}

describe('Identidade elemental no Grimório', () => {
  it('a runa compilada governa a matéria de toda skill com encaixe, inclusive etapas', () => {
    for (const h of CONTEUDO.habilidades.values()) {
      if (!levaRuna(ctx, h.id) || h.passiva) continue;
      for (const runa of PONTAS_ELEMENTAIS) {
        const chave = formatarChave({ id: h.id, rank: 1, caminhos: [], mods: [], runa: { runa, faixa: 5 } });
        const usada = resolverHabilidade(ctx, chave);
        if (!usada || usada.runa !== runa) throw new Error(chave);
        const f = formaDe(usada);
        expect(f.visual?.tinta, chave).toBe(runa);
        if (runa !== 'gelo') expect(amostra(f).pecas, chave).not.toContain('faceta');
      }
    }
  });

  it.each([true, false])('Redemoinho horizontal em todos os encaixes, mínimo %s', minimo => {
    const h = CONTEUDO.habilidades.get('redemoinho');
    if (!h) throw new Error('Redemoinho ausente');
    const materiais = {
      fisico: 'lamina', fogo: 'labareda', gelo: 'faceta', raio: 'voltaico', terra: 'basalto',
      veneno: 'bolha', sagrado: 'sol', trevas: 'espectro', psiquico: 'dobra',
    };
    for (const runa of PONTAS_ELEMENTAIS) {
      const { planos, pecas } = amostra(formaDe({ ...h, runa }), minimo);
      expect(planos).toEqual(Array(minimo ? 2 : 4).fill(0.4));
      expect(pecas).toContain(materiais[runa]);
      expect(pecas.length).toBeLessThanOrEqual(12);
    }
  });

  it('mantém a elipse horizontal ao girar e limpa a projeção ao reutilizar o sprite', () => {
    const pai = new Container();
    const p = new Pincel(pai, () => Texture.WHITE);
    for (const rot of [0.6, 1.9, 3.4, 5.2, 0]) {
      p.comecar();
      p.desenhar('arco_luz', 0, 0, rot ? { rot, plano: 0.4 } : {});
      const s = pai.children[0]?.children[0];
      if (!s) throw new Error('Sprite ausente');
      s.updateLocalTransform();
      const { a, b, c, d } = s.localTransform;
      expect(Math.hypot(a, c)).toBeCloseTo(1);
      expect(Math.hypot(b, d)).toBeCloseTo(rot ? 0.4 : 1);
      expect(a * b + c * d).toBeCloseTo(0);
    }
  });

  it('reserva a coroa ao Túmulo de gelo e ramifica toda descarga em amarelo', () => {
    const coroas: string[] = [];
    for (const h of CONTEUDO.habilidades.values()) {
      const f = formaDe(h);
      const { pecas } = amostra(f);
      if (pecas.includes('coroa')) coroas.push(h.id);
      if (h.elemento === 'raio' || f.visual?.tinta === 'raio') {
        expect(tons(f, 0)[0], h.id).toBe(0xefd16a);
        expect(pecas, h.id).toContain('voltaico');
        expect(amostra(f, true).pecas, h.id).toContain('voltaico');
      }
    }
    expect(coroas).toEqual(['prisao_gelo']);
  });

  it.each([true, false])('diferencia as silhuetas elétricas antes do impacto, mínimo %s', minimo => {
    const disparar = (id: string) => {
      const h = CONTEUDO.habilidades.get(id);
      if (!h) throw new Error(id);
      const pecas: NomeTextura[] = [];
      const p: Tela = {
        desenhar(nome) { pecas.push(nome); },
        esticar(nome) { pecas.push(nome); },
      };
      voo(p, formaDe(h), [{ x: 0, y: 40 }, { x: 50, y: 40 }], 0.4, minimo);
      expect(pecas).toContain('voltaico');
      return pecas;
    };
    const raio = disparar('raio');
    expect(raio).not.toContain('dardo');
    expect(raio).not.toContain('orbital');
    expect(disparar('projetil_raio')).toContain('dardo');
    expect(disparar('raio_em_cadeia')).toContain('orbital');
  });

  it('distingue os desfechos de controles, cortes e ataques do mesmo elemento', () => {
    for (const grupo of [
      ['prisao_gelo', 'prisao_terra', 'prisao_trevas', 'prisao_psiquico', 'armar_teia', 'golpe_atordoante'],
      ['corte_dilacerante', 'presa_dupla', 'basico_mangual', 'basico_rapieira', 'fio_cortante', 'garra_de_harpia'],
      ['cadeia_raio', 'nova_raio', 'chuva_raio', 'feixe_raio', 'explosao_raio'],
      ['explosao', 'bola_de_fogo', 'campo_fogo'],
    ]) {
      const desenhos = grupo.map(id => {
        const h = CONTEUDO.habilidades.get(id);
        if (!h) throw new Error(id);
        return JSON.stringify(amostra(formaDe(h)).comandos);
      });
      expect(new Set(desenhos).size, grupo.join(',')).toBe(grupo.length);
    }
  });
});
