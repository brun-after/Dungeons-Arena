// Marco 40 (13/11/2026, D-161): toda leitura de estilo muda a skill de verdade — a forma do eixo age nela ou os efeitos
// extras da leitura entram. Assim o texto da carta nunca promete o que a mecânica não faz.
import { describe, expect, it } from 'vitest';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { iniciarAcao, processarAcoes } from '../../src/combat/acao';
import { habilidadeDoAtor } from '../../src/combat/perfil';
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

  it.each([['cone', 10, 3], ['linha', 90, 1]] as const)('dispara em %s pela ficha da arqueira e publica as células para a animação', (forma, vontade, atingidos) => {
    const classe = CONTEUDO.classes.get('arqueiro'), boneco = CONTEUDO.presets.get('boneco');
    if (!classe || !boneco) throw Error('Faltam a arqueira ou o boneco.');
    const estado = criarEstado({ semente: 9, faseId: 't' });
    const arqueira = comKit(criarJogador(classe, 'arqueira', 3, 5, ctx.balance), ['tiro_em_leque']);
    if (!arqueira.bolsa) throw Error('Ficha de jogador ausente.');
    arqueira.nivel = 30;
    arqueira.bolsa.atributosBase = { ...ATRIBUTOS_NEUTROS, vontade };
    arqueira.atributos = { ...arqueira.bolsa.atributosBase };
    const alvos = [4,5,6].map(y => criarInimigo(boneco, String(y), 5, y, ctx.balance));
    estado.entidades.push(arqueira, ...alvos);
    expect(habilidadeDoAtor(ctx, arqueira, 'tiro_em_leque')?.tipoArea).toBe(forma);
    const eventos: EventoSimulacao[] = [];
    expect(iniciarAcao(estado, ctx, arqueira, 'tiro_em_leque', '5', eventos)).toBe(true);
    expect(arqueira.acao).toBeNull();
    expect(iniciarAcao(estado, ctx, arqueira, arqueira.ataqueBasico, '5', eventos)).toBe(true);
    if (!arqueira.acao) throw Error('Disparo ausente.');
    estado.tick = arqueira.acao.lancamentoTick;
    processarAcoes(estado, ctx, eventos);
    const fase = eventos.find(e => e.t === 'faseLancada');
    expect(fase?.celulas).toContainEqual({x:5, y:5});
    expect(fase?.celulas.some(p => p.x === 5 && p.y === 6)).toBe(forma === 'cone');
    expect(estado.projeteis).toHaveLength(1);
    expect(eventos.filter(e => e.t === 'impacto')).toHaveLength(atingidos);
  });

  // Marco 60 (D-215): mais as 35 dos 7 círculos do Alquimista.
  // Marco 59 (D-214): e as 5 de cada uma das ultimates por par. Marco 61 (D-223): o Druida tem 7 formas no lugar das 8
  // skills do Aventureiro e uma ultimate só (a Forma Primordial) no lugar das 21 por par.
  it('preserva as leituras das seis antigas do Mago, além das 45 de classe e 103 ultimates', () => {
    expect(casos.filter(([id]) => !id.startsWith('ult_'))).toHaveLength((45 + 6) * 5);
    expect(casos.filter(([id]) => id.startsWith('ult_'))).toHaveLength(103 * 5);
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
