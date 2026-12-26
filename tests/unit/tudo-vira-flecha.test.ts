// 26/12/2026 (D-251): "tudo vira flecha na mão do Arqueiro". Qualquer arma dele ataca de longe, com o dano, os efeitos e
// a variação que o golpe dela já tinha nas outras classes.
import { describe, expect, it } from 'vitest';
import type { Comando } from '../../src/core/comandos';
import { buscarEntidade, criarEstado } from '../../src/core/estado';
import { DT_MS } from '../../src/core/loop';
import { simular, type EventoSimulacao } from '../../src/core/simulacao';
import { ticksDe } from '../../src/core/tempo';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { recalcularFicha } from '../../src/progression/derivados';
import { idItemBase } from '../../src/progression/gerar-item-base';
import { armaPorBasico } from '../../src/data/basicos-do-arsenal';
import { CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function obter<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw Error('ausente');
  return v;
}

function cena(classe: string, arma: string, bonecos: [number, number][], secundaria: string | null = null) {
  const estado = criarEstado({ semente: 4, faseId: 'teste' });
  const j = criarJogador(obter(CONTEUDO.classes.get(classe)), 'j', 2, 5, ctx.balance);
  const bolsa = obter(j.bolsa);
  bolsa.equipamento.arma_principal = { invId: 'a1', itemId: idItemBase(arma, 'comum', null, 1, 7), qtd: 1, ref: null };
  if (secundaria) bolsa.equipamento.arma_secundaria = { invId: 'a2', itemId: idItemBase(secundaria, 'comum', null, 1, 7), qtd: 1, ref: null };
  recalcularFicha(j, ctx);
  j.autoAtaque = false;
  estado.entidades.push(j);
  bonecos.forEach(([x, y], i) => {
    const b = criarInimigo(obter(CONTEUDO.presets.get('boneco')), `b${String(i)}`, x, y, ctx.balance);
    b.hp = b.hpMax = 9999;
    estado.entidades.push(b);
  });
  const eventos: EventoSimulacao[] = [];
  const tick = (cmds: [string, Comando][] = []) => {
    simular(estado, ctx, cmds.map(([entidadeId, cmd]) => ({ tick: estado.tick, entidadeId, cmd })), eventos, DT_MS);
  };
  const basico = (vezes = 1) => {
    for (let n = 0; n < vezes; n++) {
      tick([['j', { t: 'ataqueBasico', alvo: 'b0' }]]);
      for (let i = 0; i < ticksDe(3500); i++) tick();
    }
  };
  const de = <T extends EventoSimulacao['t']>(t: T) => eventos.filter((e): e is Extract<EventoSimulacao, { t: T }> => e.t === t);
  const feridos = () => [...new Set(de('impacto').filter((e) => e.dano > 0).map((e) => e.alvoId))].sort();
  const atingidos = () => [...new Set(de('impacto').map((e) => e.alvoId))].sort();
  return { estado, eventos, tick, basico, de, j, feridos, atingidos, ent: (id: string) => obter(buscarEntidade(estado, id)) };
}

const ARMAS = [...CONTEUDO.armas.armas].filter(([, a]) => CONTEUDO.armas.arremesso.porGolpe.has(a.basico));
/** As armas que se sorteiam no jogo (as de aprendiz são itens fixos). */
const SORTEADAS = ARMAS.map(([d]) => d).filter((d) => !['espada_curta', 'tomo_aprendiz', 'cajado_aprendiz', 'arco_simples'].includes(d));

describe('tudo vira flecha na mão do Arqueiro', () => {
  it('nenhuma arma dele bate de perto: todo básico alcança ao menos 5 células, e o que ele muda sai como projétil', () => {
    for (const desenho of CONTEUDO.armas.armas.keys()) {
      if (['espada_curta', 'tomo_aprendiz', 'cajado_aprendiz', 'arco_simples', 'bumerangue'].includes(desenho)) continue;
      const { j } = cena('arqueiro', desenho, []);
      const h = obter(CONTEUDO.definicoes.get(j.ataqueBasico)).base;
      if (h.arremesso) expect([desenho, h.politicaImpacto]).toEqual([desenho, 'projetil']);
      expect(h.alcanceCelulas, desenho).toBeGreaterThanOrEqual(5);
    }
  });

  it('o que já atacava de longe, fora o tomo e o cajado, segue com o golpe normal', () => {
    for (const [desenho, a] of CONTEUDO.armas.armas) {
      const muda = CONTEUDO.armas.arremesso.porGolpe.has(a.basico);
      expect([desenho, muda]).toEqual([desenho, ['lamina', 'garras', 'cajado', 'tomo'].includes(a.familia)]);
    }
    for (const desenho of ['chakram', 'shuriken', 'machadinha', 'alforje', 'giroscopio']) {
      expect(cena('arqueiro', desenho, []).j.ataqueBasico, desenho).toBe(CONTEUDO.armas.armas.get(desenho)?.basico);
    }
  });

  it('o golpe guarda o dano, o atributo e o elemento da arma; as outras classes seguem com o golpe de sempre', () => {
    for (const [desenho, a] of ARMAS) {
      const antes = obter(CONTEUDO.definicoes.get(a.basico)).base;
      const agora = obter(CONTEUDO.definicoes.get(obter(CONTEUDO.armas.arremesso.porGolpe.get(a.basico)))).base;
      expect([desenho, agora.formulaDano, agora.tipoAtaque, agora.elemento, agora.recargaMs]).toEqual([desenho, antes.formulaDano, antes.tipoAtaque, antes.elemento, antes.recargaMs]);
      expect(agora.efeitos, desenho).toEqual(antes.efeitos);
      expect(agora.variacao, desenho).toEqual(antes.variacao);
      expect(armaPorBasico.get(agora.id)?.id && armaPorBasico.get(agora.id)?.voo, desenho).toBeTruthy();
    }
    expect(cena('guerreiro', 'lanca', []).j.ataqueBasico).toBe('basico_lanca');
    expect(cena('arqueiro', 'lanca', []).j.ataqueBasico).toBe('arremesso_basico_lanca');
  });

  it.each(SORTEADAS)('%s fere de longe', (desenho) => {
    const c = cena('arqueiro', desenho, [[5, 5]]);
    c.basico();
    expect(c.de('projetilLancado').length).toBeGreaterThan(0);
    expect(c.feridos()).toContain('b0');
  });

  it('a lança atravessa a fila, e o machado fere quem está em volta de quem acertou (uma vez cada)', () => {
    const fila = cena('arqueiro', 'lanca', [[4, 5], [5, 5], [6, 5]]);
    fila.basico();
    expect(fila.atingidos()).toEqual(['b0', 'b1', 'b2']);
    const roda = cena('arqueiro', 'machado', [[5, 5], [6, 6], [6, 4], [8, 5]]);
    roda.basico();
    expect(roda.de('impacto').map((e) => e.alvoId).sort()).toEqual(['b0', 'b1', 'b2']);
  });

  it('o Montante gira em volta do alvo a cada terceiro arremesso', () => {
    const c = cena('arqueiro', 'montante', [[5, 5], [6, 6]]);
    c.basico(2);
    expect(c.feridos()).toEqual(['b0']);
    c.basico();
    expect(c.feridos()).toEqual(['b0', 'b1']);
    expect(c.de('impacto').filter((e) => e.alvoId === 'b0')).toHaveLength(3);
  });

  it('o cajado se crava no alvo e abre ali o solo dele', () => {
    const c = cena('arqueiro', 'cajado', [[5, 5]]);
    c.basico();
    const solo = obter(c.de('soloCriado')[0]);
    expect([solo.x, solo.y]).toEqual([5, 5]);
    expect(solo.tick).toBeGreaterThan(obter(c.de('projetilLancado')[0]).tick);
    expect(c.de('soloPulsou').length).toBeGreaterThan(1);
  });

  it('na outra mão também: o terceiro golpe do arco e lança é a lança arremessada', () => {
    const c = cena('arqueiro', 'arco', [[5, 5]], 'lanca');
    c.basico(3);
    expect(c.de('impacto').map((e) => e.habilidadeId)).toContain('arremesso_basico_lanca');
  });
});
