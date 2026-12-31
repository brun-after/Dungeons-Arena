import { describe, expect, it } from 'vitest';
import { beber, processarCorpo } from '../../src/combat/alquimista/corpo';
import { aplicarEfeito } from '../../src/combat/efeitos';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarJogador } from '../../src/entities/fabrica';
import { descricaoCuraAoBeber } from '../../src/ui/formulas-alquimicas';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

function preparar(nivel = 1, hpMax = 1000) {
  const classe = CONTEUDO.classes.get('alquimista');
  if (!classe) throw Error('Alquimista ausente');
  const s = criarEstado({ semente: 1, faseId: 'teste' });
  const j = criarJogador(classe, 'j', 2, 5, ctx.balance);
  const bolsa = j.bolsa;
  if (!bolsa) throw Error('Ficha ausente');
  // Sem pontos nos estilos, para isolar a curva por nível.
  bolsa.atributosBase = { vontade:10, destreza:10, constituicao:10, inteligencia:10, sabedoria:10, carisma:10 };
  j.atributos = { ...bolsa.atributosBase };
  j.nivel = nivel;
  j.hpMax = hpMax;
  j.hp = 10;
  s.entidades.push(j);
  s.tick = 17;
  const out: EventoSimulacao[] = [];
  const tomar = () => { beber(s, ctx, j, 'resina', undefined, out); };
  const passar = (ms: number) => {
    const fim = s.tick + ticksDe(ms);
    while (s.tick < fim) {
      s.tick++;
      processarCorpo(s, ctx, out);
    }
  };
  return { s, j, bolsa, tomar, passar, out };
}

describe('Regeneração ao beber', () => {
  it('uma bebida misturada conserva uma dose e regenera 20% mais', () => {
    const { s, j, out, passar } = preparar(70);
    beber(s, ctx, j, 'resina', 'oleo', out);
    expect(j.retorta?.curas).toHaveLength(1);
    passar(6000);
    expect(j.hp).toBe(10 + 288);
  });

  it('começa após um segundo, continua parado e encerra com a mutação', () => {
    const { j, tomar, passar } = preparar();
    tomar();
    passar(950);
    expect(j.hp).toBe(10);
    passar(50);
    expect(j.hp).toBe(20);
    passar(5000);
    expect(j.hp).toBe(70);
    expect(j.retorta?.mutacoes).toHaveLength(0);
    passar(2000);
    expect(j.hp).toBe(70);
  });

  it.each([[1, 68, 4], [1, 500, 30], [4, 1000, 60], [5, 1000, 70], [10, 1000, 80],
    [15, 1000, 90], [20, 1000, 100], [25, 1000, 110], [30, 1000, 120], [34, 1000, 120],
    [35, 1000, 130], [40, 1000, 140], [45, 1000, 150], [50, 1000, 160], [55, 1000, 180],
    [60, 1000, 200], [65, 1000, 220], [69, 1000, 220], [70, 1000, 240], [100, 1000, 240]])(
    'nível %i e %i de vida máxima recuperam %i em 6 s, sem arredondar cada parcela isoladamente',
    (nivel, max, cura) => {
      const { j, tomar, passar } = preparar(nivel, max);
      tomar();
      passar(6000);
      expect(j.hp - 10).toBe(cura);
    });

  it('soma os degraus de classe e aplica recuperação e suporte dos estilos', () => {
    function total(atributo: 'vontade' | 'constituicao' | 'carisma', pontos: number) {
      const { j, bolsa, tomar, passar } = preparar();
      j.atributos[atributo] = bolsa.atributosBase[atributo] = pontos;
      tomar();
      passar(6000);
      return j.hp - 10;
    }
    // Compara com o Destilador no mesmo número de degraus (7 e 13, respectivamente).
    expect(total('vontade', 62)).toBeGreaterThan(60);
    expect(total('constituicao', 100)).toBeGreaterThan(total('vontade', 62));
    expect(total('carisma', 100)).toBeGreaterThan(total('vontade', 100));
  });

  it('Fermentação inclui a fração final dos 8,4 s', () => {
    const { bolsa, j, tomar, passar } = preparar();
    expect(descricaoCuraAoBeber(ctx, j, 'resina')).toContain('6% da vida máxima em 6 s (1% por segundo)');
    bolsa.equipamento.arma_secundaria = { invId:'r', itemId:'retorta_fermentacao', qtd:1, ref:null };
    expect(descricaoCuraAoBeber(ctx, j, 'resina')).toContain('8,4% da vida máxima em 8,4 s');
    tomar();
    passar(8000);
    expect(j.hp).toBe(90);
    passar(400);
    expect(j.hp).toBe(94);
    passar(1000);
    expect(j.hp).toBe(94);
  });

  it('duas doses no nível 70 curam 48% ao todo e terminam em momentos distintos', () => {
    const { j, tomar, passar } = preparar(70);
    expect(descricaoCuraAoBeber(ctx, j, 'resina')).toContain('24% da vida máxima em 6 s (4% por segundo)');
    tomar();
    passar(1500);
    tomar();
    passar(500);
    expect(j.hp).toBe(90);
    passar(500);
    expect(j.hp).toBe(130);
    passar(3500);
    expect(j.hp).toBe(410);
    expect(j.retorta?.curas).toHaveLength(1);
    passar(1500);
    expect(j.hp).toBe(490);
    expect(j.retorta?.curas).toBeUndefined();
  });

  it('a terceira bebida substitui só a cura mais antiga', () => {
    const { j, tomar, passar } = preparar(70);
    tomar();
    passar(1000);
    tomar();
    passar(1000);
    tomar();
    expect(j.retorta?.curas).toHaveLength(2);
    passar(6000);
    expect(j.hp - 10).toBe(80 + 240 + 240);
  });

  it('a dose que termina no mesmo passo da terceira ainda entrega a última parcela', () => {
    const { s, j, tomar, passar, out } = preparar(70);
    tomar();
    passar(1000);
    tomar();
    passar(4950);
    s.tick += ticksDe(50);
    tomar();
    processarCorpo(s, ctx, out);
    expect(j.hp - 10).toBe(240 + 200);
    expect(j.retorta?.curas).toHaveLength(2);
  });

  it('respeita veneno, vida máxima e morte, sem guardar a cura excedente', () => {
    const { s, j, tomar, passar, out } = preparar();
    aplicarEfeito(s, ctx, j, construirEfeito('envenenado', { pct:50, duracaoMs:1500 }), j, null, out);
    tomar();
    passar(1000);
    expect(j.hp).toBe(15);
    j.hp = 999;
    passar(2000);
    expect(j.hp).toBe(1000);
    j.hp = 500;
    passar(1000);
    expect(j.hp).toBe(510);
    j.hp = 0;
    passar(1000);
    expect(j.hp).toBe(0);
    expect(j.retorta).toBeUndefined();
  });
});
