// Os acampamentos na tela de escolha dos personagens do Mundo (14/12/2026): quantos o personagem tem e o estado de
// cada um (onde, a fogueira, a saúde real e o escudo, os selos e o baú). O resumo vem do servidor
// (`mundo/resumo-acampamentos.ts`); aqui só se desenha. Textos por textContent.

import { t, type ChaveTexto } from '../i18n';
import type { ResumoDoAcampamento } from '../mundo/resumo-acampamentos';
import { SELOS } from '../mundo/selos';
import { duracaoLegivel } from './tempo';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

const numero = (v: number): string => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** O complemento curto do botão do personagem: " · 2 acampamentos" (vazio sem acampamento ou sem resposta). */
export function acampamentosCurto(lista: readonly ResumoDoAcampamento[] | undefined): string {
  if (!lista?.length) return '';
  return ` · ${t(lista.length === 1 ? 'mundo.acampamentos.um' : 'mundo.acampamentos.n', { n: lista.length })}`;
}

function barra(atual: number, max: number, classe: string): HTMLElement {
  const b = el('span', `barra-acampamento ${classe}`);
  b.style.setProperty('--fracao', String(max > 0 ? Math.max(0, Math.min(1, atual / max)) : 0));
  return b;
}

function linhaDoAcampamento(a: ResumoDoAcampamento, nomeDaRegiao: (id: string) => string): HTMLElement {
  const li = el('li', `acampamento-selecao ${a.estado}`);
  li.dataset.regiao = a.regiao;
  const topo = el('div', 'topo-acampamento');
  const estado = a.estado === 'ativo'
    ? t(a.fogoAceso ? 'mundo.acampamentos.aceso' : 'mundo.acampamentos.apagado')
    : t('mundo.acampamentos.soBau');
  topo.append(el('strong', undefined, nomeDaRegiao(a.regiao)), el('span', 'estado-acampamento', estado));
  const e = a.saude.escudo;
  const camada = e.camada === 'selo' && e.tipo ? SELOS[e.tipo].nome.split(' · ')[0] ?? e.tipo : t(`totem.camada.${e.camada}` as ChaveTexto);
  const saude = el('div', 'saude-acampamento');
  saude.append(
    el('span', undefined, t('mundo.acampamentos.saude', { atual: numero(a.saude.atual), max: numero(a.saude.max) })),
    barra(a.saude.atual, a.saude.max, 'saude'),
    el('span', undefined, e.camada === 'nenhuma'
      ? t('mundo.acampamentos.semEscudo')
      : t('mundo.acampamentos.escudo', { camada, atual: numero(e.vida), max: numero(e.max) })),
    barra(e.vida, e.max, 'escudo'),
  );
  const detalhes: string[] = [];
  detalhes.push(a.selos ? t('mundo.acampamentos.selos', { n: a.selos, tempo: duracaoLegivel(a.protegidoMs) }) : t('mundo.acampamentos.semSelos'));
  if (a.itensNoBau) detalhes.push(t('mundo.acampamentos.bau', { n: a.itensNoBau }));
  if (a.estado === 'ativo') detalhes.push(t('mundo.acampamentos.vence', { tempo: duracaoLegivel(a.venceEmMs) }));
  li.append(topo, saude, el('p', 'detalhe-acampamento', detalhes.join(' · ')));
  return li;
}

/** O bloco do cartão do personagem: o título com a contagem e uma linha por acampamento. */
export function blocoDeAcampamentos(lista: readonly ResumoDoAcampamento[] | undefined, nomeDaRegiao: (id: string) => string): HTMLElement {
  const bloco = el('section', 'mundo-acampamentos');
  const n = lista?.length ?? 0;
  bloco.append(el('h3', undefined, n ? t('mundo.acampamentos.titulo', { n }) : t('mundo.acampamentos.nenhum')));
  if (!lista?.length) return bloco;
  const ul = el('ul', 'lista-acampamentos');
  for (const a of lista) ul.append(linhaDoAcampamento(a, nomeDaRegiao));
  bloco.append(ul);
  return bloco;
}
