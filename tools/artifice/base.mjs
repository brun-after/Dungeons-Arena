// Marco 63 (23/12/2026, D-237): ajudantes do gerador dos dados da tecnomagia (src/data/artifice.json). Os golpes das
// peças, dos encaixes e das máquinas são definições internas de habilidade, executadas pelo motor de sempre
// (combat/acao.ts); o que elas têm a mais (a zona, o avanço, a série, o conserto) fica no `tec` de cada golpe, lido por
// combat/artifice/. Gere com `node tools/artifice/main.mjs .`.
import { aliados, cone, contato, E, emVolta, linha, naMira, si } from '../ultimates/base.mjs';

export { aliados, cone, contato, E, emVolta, linha, naMira, si };

export const golpes = [];
export const tecs = {};

/** O projétil: vai ao alvo na velocidade `vel` (células por segundo). */
export const tiro = (alcance, dano, efeitos = [], o = {}) => ({
  politicaAlvo: 'hostil', politicaImpacto: 'projetil', tipoArea: 'nenhuma', raioArea: 0, alcanceCelulas: alcance,
  velocidadeProjetil: o.vel ?? 13, formulaDano: dano, formulaCura: null, efeitos, ...(o.variacao && { variacao: o.variacao }),
});

/** A cor de cada runa da tecnomagia no golpe sem elemento trocado (o psíquico, puxado para o papel da peça). */
const CORES = {
  disparo: '#d7a1ff', guarda: '#9fc4ff', ruido: '#b38cff', sopro: '#8fe3c4', impacto: '#ffb27a', corte: '#e7d2ff', foco: '#f0b6ff',
};
const SOM = { disparo: 'projetil', guarda: 'golpe', ruido: 'magia', sopro: 'magia', impacto: 'golpe', corte: 'golpe', foco: 'magia' };
const IMPACTO = { disparo: 'farpas', guarda: 'pedra', ruido: 'runas', sopro: 'vento', impacto: 'pedra', corte: 'corte', foco: 'runas' };

/**
 * Um golpe da tecnomagia. `runa`: a runa que o desenha (a assinatura visual `tec_<runa>`). `ritmo`: a recarga (ms) e
 * `preparo`: a conjuração (ms). `tec`: o que só a tecnomagia faz (combat/artifice/dados.ts).
 */
export function golpe(id, nome, runa, forma, { ritmo = 1500, preparo = 400, tec, papel, cura, ...resto } = {}) {
  const hostil = forma.formulaDano !== null;
  golpes.push({
    grau: 'B', familiaEvolucao: 'arcana', custoRecurso: 0, velocidadeProjetil: 0, escalaCom: 'inteligencia', mobilidade: 'livre',
    interrupcao: 'interrompivel', tipoAtaque: 'magico', ...forma, ...(cura && { formulaCura: cura }),
    id, nome, icone: `hab_tec_${runa}`, recargaMs: ritmo, conjuracaoMs: hostil ? Math.max(200, preparo) : preparo, interna: true,
    tags: ['tecnomagia'], papel: papel ?? (hostil ? 'dano' : forma.formulaCura || cura ? 'cura' : 'controle'),
    visual: { cor: CORES[runa], impacto: IMPACTO[runa], som: SOM[runa], assinatura: `tec_${runa}` }, ...resto,
  });
  if (tec) tecs[id] = tec;
  return id;
}
