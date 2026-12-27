import { describe, expect, it } from 'vitest';
import dados from '../../src/data/combos-papel.json';
import { CONTEUDO } from '../apoio/fases';
import { Barramento } from '../../src/core/events';
import type { EventosDaSimulacao } from '../../src/core/eventos-simulacao';
import type { Animacao, Pincel } from '../../src/render/vfx/pincel';
import type { DiretorVfx } from '../../src/render/vfx/diretor';
import type { P } from '../../src/render/vfx/cena';
import { ligarFormas } from '../../src/render/vfx/grimorio/cena';
import { EIXOS, formaDe, type Forma } from '../../src/render/vfx/grimorio/formas';
import { COMBOS, RECEITAS } from '../../src/render/vfx/grimorio/receitas';
import { pintar } from '../../src/render/vfx/grimorio/pintar';
import { TEXTURAS_RICAS } from '../../src/render/vfx/texturas';

const ponto = { x: 44, y: 14 };
const quadro = { fase: 'resolucao', de: { x: 0, y: 14 }, em: ponto, piso: ponto, cor: 0xfdcebe, iso: true, reduzido: false } as const;

function amostra(f: Forma, t: number) {
  const valores: number[] = [];
  let pecas = 0;
  const pincel = {
    desenhar(_nome, x, y, traco) {
      pecas++;
      valores.push(x, y, traco?.alpha ?? 1, traco?.rot ?? 0, traco?.sx ?? 1);
    },
    esticar(_nome, a, b, largura) {
      pecas++;
      valores.push(a.x, a.y, b.x, b.y, largura);
    },
  } satisfies Pick<Pincel, 'desenhar' | 'esticar'>;
  pintar(pincel, f, { ...quadro, t });
  return { pecas, valores };
}

describe('Grimório da Alquimia', () => {
  it.each(['basico_cova', 'garras_do_ossuario'])('%s mantém os dedos verticais do início ao fim do gesto', id => {
    const h = CONTEUDO.habilidades.get(id);
    if (!h) throw new Error(id);
    const f = formaDe(h);
    for (const reduzido of [false, true]) {
      for (const t of [0.15, 0.5, 0.9]) {
        const lados: number[] = [];
        pintar({
          desenhar(nome, x, y, traco) {
            if (!nome.startsWith('mao_ossea')) return;
            if (reduzido) expect(nome).toBe('mao_ossea');
            lados.push(Math.sign(x - ponto.x));
            expect(y).toBeGreaterThanOrEqual(ponto.y);
            expect(traco?.ay).toBeGreaterThan(0.9);
            expect(Math.abs(traco?.rot ?? 0)).toBeLessThan(0.2);
            expect(Math.abs(traco?.sx ?? 0)).toBeCloseTo(traco?.sy ?? 0);
          },
          esticar() { throw new Error('Uma mão não é um feixe'); },
        }, f, { ...quadro, t, reduzido });
        expect(lados).toEqual([-1, 1]);
      }
    }
  });

  it('mantém sete eixos e uma só opção radial', () => {
    expect(Object.values(EIXOS).map(a => a.length)).toEqual([7, 10, 4, 3, 5, 4, 3]);
    const f = RECEITAS.circulo_inversao;
    if (!f) throw new Error('círculo ausente');
    expect(f.trajetoria).toBe('radial');
    expect(amostra(f, 0.2)).not.toEqual(amostra({ ...f, contrair: true }, 0.2));
  });

  it('cobre as fichas oficiais e respeita cada entrega sem editar a simulação', () => {
    const combinacoes = new Set<string>();
    for (const h of CONTEUDO.habilidades.values()) {
      expect(Object.hasOwn(RECEITAS, h.arremesso?.de ?? h.id), h.id).toBe(true);
      const antes = JSON.stringify(h);
      const f = formaDe(h);
      if (h.entrega) {
        expect(f.cadencia).toBe(h.entrega.cadencia);
        expect(f.marca).toBe(h.entrega.marca);
        expect(f.sentido).toBe(h.entrega.sentido);
        if (h.entrega.trajetoria !== 'reta') expect(f.trajetoria).toBe(h.entrega.trajetoria);
      }
      expect(JSON.stringify(h)).toBe(antes);
      combinacoes.add(Object.keys(EIXOS).map(k => f[k as keyof typeof EIXOS]).join('/'));
    }
    expect(combinacoes.size).toBeGreaterThan(100);
  });

  it('usa só o atlas e respeita o orçamento de sprites, inclusive nos combos', () => {
    expect(Object.keys(COMBOS).sort()).toEqual([...dados.assinados, ...dados.combos].map(c => c.id).sort());
    for (const f of [...Object.values(RECEITAS), ...Object.values(COMBOS)]) {
      if (!f) throw new Error('receita ausente');
      expect(TEXTURAS_RICAS).toContain(f.textura);
      if (f.contrair) expect(f.trajetoria).toBe('radial');
      for (const t of [0.1, 0.5, 0.9]) {
        const { pecas, valores } = amostra(f, t);
        expect(valores.every(Number.isFinite)).toBe(true);
        expect(pecas).toBeLessThanOrEqual(12);
      }
    }
  });

  it('interrompe o desenho ao cancelar ou perder a posição visível', () => {
    const bus = new Barramento<EventosDaSimulacao>();
    const fila: Animacao[] = [];
    let visivel = true;
    const pos = (id: string) => visivel || id === 'eu' ? ponto : null;
    const cena = { ondeEsta: pos, tela: (p: P) => p, chao: (p: P) => p, tocar: (a: Animacao) => fila.push(a) };
    const diretor = { ativo: true, cena: () => cena, no3d: () => false } as unknown as DiretorVfx;
    ligarFormas(bus, diretor, pos, id => CONTEUDO.habilidades.get(id));
    const ev: EventosDaSimulacao['acaoIniciada'] = {
      t: 'acaoIniciada', tick: 1, inicioTick: 1, atorId: 'eu', alvoId: 'alvo', alvoX: 4, alvoY: 1,
      acaoId: 42, chave: 'projetil_gelo', habilidadeId: 'projetil_gelo', lancamentoTick: 12, impactoPrevistoTick: 15,
    };
    bus.emitir('acaoIniciada', ev);
    bus.emitir('acaoCancelada', { t: 'acaoCancelada', tick: 2, acaoId: 42, atorId: 'eu', motivo: 'interrompido' });
    expect(fila[0]?.desenhar(0.35, 30, {} as Pincel)).toBe(false);
    bus.emitir('acaoIniciada', { ...ev, acaoId: 43 });
    visivel = false;
    expect(fila[1]?.desenhar(0.35, 30, {} as Pincel)).toBe(false);
  });
});
