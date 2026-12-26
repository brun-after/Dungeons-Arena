// Marco 40 (13/11/2026, D-161): toda leitura de estilo muda a skill de verdade — a forma do eixo age nela ou os efeitos
// extras da leitura entram. Assim o texto da carta nunca promete o que a mecânica não faz.
import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { iniciarAcao } from '../../src/combat/acao';
import { DT_MS } from '../../src/core/loop';
import { simular } from '../../src/core/simulacao';
import { ATRIBUTOS_NEUTROS } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import { formaDoEixo } from '../../src/combat/eixos';
import type { Habilidade } from '../../src/combat/habilidades';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));

/** O que a skill faz, sem os campos que só descrevem a chave. */
function mecanica(h: Habilidade): string {
  return JSON.stringify(Object.entries(h).filter(([k]) => k !== 'chave' && k !== 'formas'));
}

describe('leituras fiéis à mecânica (D-161)', () => {
  const casos: [string, string][] = [];
  for (const def of CONTEUDO.definicoes.values()) for (const estilo of Object.keys(def.leituras ?? {})) casos.push([def.base.id, estilo]);

  // D-251 (26/12/2026): o leque da Saraivada sai do primeiro atingido, em qualquer estilo de ficha.
  it.each([10, 90])('com Vontade %i, a Saraivada abre o leque a partir de quem levou o tiro', (vontade) => {
    const classe = CONTEUDO.classes.get('arqueiro'), boneco = CONTEUDO.presets.get('boneco');
    if (!classe || !boneco) throw Error('Faltam a arqueira ou o boneco.');
    const estado = criarEstado({ semente: 9, faseId: 't' });
    const arqueira = comKit(criarJogador(classe, 'arqueira', 3, 5, ctx.balance), ['tiro_em_leque']);
    if (!arqueira.bolsa) throw Error('Ficha de jogador ausente.');
    arqueira.nivel = 30;
    arqueira.bolsa.atributosBase = { ...ATRIBUTOS_NEUTROS, vontade };
    arqueira.atributos = { ...arqueira.bolsa.atributosBase };
    const lugares = [['alvo', 5, 5], ['atras', 7, 5], ['ao_lado', 7, 6], ['nas_costas', 2, 5]] as const;
    estado.entidades.push(arqueira, ...lugares.map(([id, x, y]) => criarInimigo(boneco, id, x, y, ctx.balance)));
    const eventos: EventoSimulacao[] = [];
    expect(iniciarAcao(estado, ctx, arqueira, 'tiro_em_leque', 'alvo', eventos)).toBe(true);
    for (let i = 0; i < 60; i++) simular(estado, ctx, [], eventos, DT_MS);
    const feridos = new Set(eventos.flatMap(e => (e.t === 'impacto' && e.habilidadeId === 'tiro_em_leque' ? [e.alvoId] : [])));
    expect([...feridos].sort()).toEqual(['alvo', 'ao_lado', 'atras']);
  });

  // Marco 60 (D-215): mais as 35 dos 7 círculos do Alquimista.
  // Marco 59 (D-214): e as 5 de cada uma das ultimates por par. Marco 61 (D-223): o Druida tem 7 formas no lugar das 8
  // skills do Aventureiro e uma ultimate só (a Forma Primordial) no lugar das 21 por par. D-251 (26/12/2026): mais a Flecha
  // herdeira do Arqueiro e as seis ultimates dos pares dela.
  it('preserva as leituras das seis antigas do Mago, além das 46 de classe e 109 ultimates', () => {
    expect(casos.filter(([id]) => !id.startsWith('ult_'))).toHaveLength((46 + 6) * 5);
    expect(casos.filter(([id]) => id.startsWith('ult_'))).toHaveLength(109 * 5);
  });

  it.each(casos)('%s / %s muda a skill', (id, estilo) => {
    const leitura = CONTEUDO.definicoes.get(id)?.leituras?.[estilo];
    if (!leitura) throw new Error('sem leitura');
    const base = resolverHabilidade(ctx, id);
    const lida = resolverHabilidade(ctx, `${id}^${formaDoEixo(leitura.eixo)}10&${estilo}10`);
    if (!base || !lida) throw new Error('não compilou');
    expect(mecanica(lida)).not.toBe(mecanica(base));
    expect(leitura.texto.length).toBeGreaterThan(0);
  });
});
