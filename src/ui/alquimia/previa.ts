import { gravura } from '../gravuras/icone';
import { historiaDoFenomeno } from '../../combat/fusao/fenomenos';
// Marco 50 (21/11/2026, D-196): a prévia da magia nova, comparada com as partes de forma honesta (dano por mana,
// recarga e custo), com os pares de elementos, a assinatura, o orçamento e o que o material faz. Textos por
// textContent.

import { resolverHabilidade } from '../../combat/compilar-habilidade';
import { formatarChave, lerChave } from '../../combat/chave-habilidade';
import { chaveDoAtor, habilidadeDoAtor } from '../../combat/perfil';
import { faixaDaFormula } from '../../combat/dados';
import { ENTREGA_PADRAO, type Entrega } from '../../combat/entrega/tipos';
import type { Habilidade } from '../../combat/habilidades';
import type { ContextoSimulacao } from '../../core/contexto';
import type { MotivoHabilidade } from '../../core/eventos-simulacao';
import type { Entidade } from '../../entities/entidade';
import { t, type ChaveTexto } from '../../i18n';
import { ticksDeEstudo } from '../../progression/habilidades-personagem';
import { chancesDeRaridade, mesmaFormulaConhecida, tentativasDaFormula } from '../../progression/fusao-raridade';
import { raridadeDaFusao } from '../../combat/fusao/receita';
import { bonusDaRaridade } from '../../combat/fusao/regras';
import { candidataExtraordinaria, EXTRAORDINARIAS } from '../../combat/fusao/extraordinarias';
import { DT_MS } from '../../core/loop';
import { descreverHabilidade, nomeDoEfeito } from '../descrever';
import { blocoDeBonus } from '../bonus-habilidade';
import type { Provisoria } from './bancada-estado';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

const media = (f: string | null) => {
  if (f === null) return 0;
  const x = faixaDaFormula(f);
  return (x.min + x.max) / 2;
};
/** 22/12/2026. Uma linha por habilidade, com o rank e os modificadores do próprio personagem. */
function comparar(h: Habilidade, nome = h.nome) {
  const ficha = el('div', 'comparar-magia');
  const tempo = (h.recargaMs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  ficha.append(el('strong', '', t('alquimia.compararRank', { nome, rank: h.rank })),
    el('span', '', t('alquimia.compararCusto', { custo: h.custoRecurso, tempo })));
  const porMana = (valor: number) => (valor / h.custoRecurso).toFixed(2).replace('.', ',');
  if (h.custoRecurso > 0 && h.formulaDano) ficha.append(el('span', '', t('alquimia.compararDano', { valor: porMana(media(h.formulaDano) * h.multDano) })));
  if (h.custoRecurso > 0 && h.formulaCura) ficha.append(el('span', '', t('alquimia.compararCura', { valor: porMana(media(h.formulaCura) * h.multCura) })));
  return ficha;
}

/** A forma em palavras (só os eixos que fogem do padrão). */
export function formaEmPalavras(e: Entrega | undefined): string {
  if (!e) return t('alquimia.formaPadrao');
  const partes: string[] = [];
  for (const k of ['origem', 'trajetoria', 'cadencia', 'marca', 'permanencia', 'sentido', 'corpo'] as const) {
    if (e[k] !== ENTREGA_PADRAO[k]) partes.push(t(`entrega.${k}.${e[k]}` as ChaveTexto));
  }
  return partes.length ? partes.join(', ') : t('alquimia.formaPadrao');
}

export function desenharPrevia(ctx: ContextoSimulacao, j: Entidade, p: Provisoria | null, motivo: MotivoHabilidade | null): HTMLElement {
  const caixa = el('div', 'previa-alquimia');
  caixa.append(el('h4', 'subtitulo-modal', t('alquimia.previa')));
  if (motivo) caixa.append(el('p', 'detalhe-item motivo-fusao', t('alquimia.previaInvalida', { motivo: t(`habilidades.motivo.${motivo}` as ChaveTexto) })));
  if (!p) {
    caixa.append(el('p', 'detalhe-item', t('alquimia.previaVazia')));
    return caixa;
  }
  // Uma fusão que já existe entra com o próprio rank. Suas partes originais podem nem estar na mochila.
  const ja = j.bolsa ? (j.bolsa.conhecidas.some(c => c.id === p.id) ? p.id : mesmaFormulaConhecida(j.bolsa, p.id)) : null;
  const rankDe = (id: string) => j.bolsa?.conhecidas.find(c => c.id === id)?.rank ?? 1;
  const herdado = Math.floor(p.selecionadas.reduce((s, id) => s + rankDe(id), 0) / p.selecionadas.length);
  const rank = Math.max(herdado, ja ? rankDe(ja) : 1);
  const chave = lerChave(chaveDoAtor(ctx, j, p.id));
  const h = chave && resolverHabilidade(ctx, formatarChave({ ...chave, rank }));
  if (!h) return caixa;
  const m = p.mistura;
  const nome = el('strong', 'nome-item nome-fusao', h.nome);
  const cor = h.elemento ? ctx.conteudo.elementos.get(h.elemento)?.cor : undefined;
  if (cor) nome.style.color = cor;
  nome.prepend(gravura(h, true), ' ');
  caixa.append(nome);
  caixa.append(el('p', 'detalhe-item', t('alquimia.nascimento', { rank, grau: h.grau, min: Math.round((ticksDeEstudo(ctx, j, p.id) * DT_MS) / 60000) })));
  const bonus = blocoDeBonus(ctx, h);
  if (bonus) caixa.append(bonus);
  const candidata = !m.receita.runas.length && !(m.receita.partes.length === 3 && m.assinatura) && candidataExtraordinaria(m.receita);
  if (!m.receita.runas.length) caixa.append(el('p', 'detalhe-item', 'Encaixe uma runa elemental para ver a propriedade extraordinária antes de transmutar.'));
  if (candidata) {
    const regra = EXTRAORDINARIAS[candidata];
    const runa = ctx.conteudo.itens.get('runa_' + regra.runa);
    if (runa) caixa.append(el('p', 'detalhe-item bonus-titulo', 'Use ' + runa.nome + ' nesta fórmula para obter ' + regra.nome + ' em qualquer raridade.'));
  }
  const comparacao = el('section', 'comparacao-magias');
  comparacao.append(el('strong', '', t('alquimia.comparar')), el('span', '', t('alquimia.previaComum')), comparar(h, t('alquimia.resultado')));
  for (const id of p.selecionadas) {
    const parte = habilidadeDoAtor(ctx, j, id);
    if (parte) comparacao.append(comparar(parte));
  }
  comparacao.append(el('span', '', t('alquimia.compararBase')));
  caixa.append(comparacao);
  const ul = el('ul', 'descricao-habilidade');
  const linha = (texto: string, classe?: string) => { ul.append(el('li', classe, texto)); };
  const historia = h.fenomeno && historiaDoFenomeno(h.fenomeno);
  if (historia) linha(historia, 'linha-assinatura');
  if (m.assinatura && !h.fenomeno) linha(t('alquimia.assinatura', { nome: m.assinatura.nome, texto: m.assinatura.texto }), 'linha-assinatura');
  linha(t('alquimia.orcamento', { total: m.orcamentoPct, n: p.receita.partes.length, fatia: Math.round(m.fatiaPct) }));
  if (m.ressonante) linha(t('alquimia.ressonante', { pct: ctx.balance.alquimia.ressonanciaPct }), 'linha-ressonante');
  else if (m.instaveis > 0) linha(t('alquimia.instavel', { n: m.instaveis }), 'linha-instavel');
  else if (m.pares.length > 0) linha(t('alquimia.neutra'));
  for (const par of m.pares) {
    const info = ctx.conteudo.alquimia.pares.get(par.chave);
    if (info) linha(h.fenomeno ? info.nome : t('alquimia.par', { nome: info.nome, texto: info.texto }));
  }
  if (m.elementos.length > 0) linha(t('alquimia.elementos', { lista: m.elementos.map((x) => t(`elemento.${x}` as ChaveTexto)).join(', ') }));
  if (!h.fenomeno || h.entrega) linha(t('alquimia.forma', { texto: formaEmPalavras(h.entrega) }));
  if (h.efeitos.length > 0) linha(t('alquimia.efeitos', { lista: [...new Set(h.efeitos.map((e) => nomeDoEfeito(e.tipo)))].join(', ') }));
  // Marco 52 (21/11/2026, D-198): as chances de cada nível de raridade, pela Inteligência de quem transmuta.
  const tentativas = j.bolsa ? tentativasDaFormula(j.bolsa, p.id) : 0;
  const ch = chancesDeRaridade(ctx.balance.alquimia, j.atributos, tentativas);
  if (tentativas > 0) linha(t('alquimia.tentativas', { n: tentativas }), 'linha-ressonante');
  const r = ctx.balance.alquimia;
  linha(t('alquimia.raridades', { p3: Math.round(ch[3]), p2: Math.round(ch[2]), b2: bonusDaRaridade(r, 2), p1: Math.round(ch[1]), b1: bonusDaRaridade(r, 1) }), 'linha-raridade');
  if (ja) linha(t('alquimia.refazer', { n: raridadeDaFusao(ja) }), 'linha-instavel');
  caixa.append(ul);
  const desc = el('ul', 'descricao-habilidade descricao-fusao');
  for (const l of descreverHabilidade(h, {})) if (l !== historia) desc.append(el('li', undefined, l));
  caixa.append(desc);
  return caixa;
}
