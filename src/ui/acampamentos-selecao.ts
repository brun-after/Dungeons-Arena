import { dialogo } from './mundo-dialogos';
// Os acampamentos na tela de escolha dos personagens do Mundo (14/12/2026): quantos o personagem tem e o estado de
// cada um (onde, a fogueira, a saúde real e o escudo, os selos e o baú). O resumo vem do servidor
// (`mundo/resumo-acampamentos.ts`); aqui só se desenha. Textos por textContent.

import { t, type ChaveTexto } from '../i18n';
import type { ResumoDoAcampamento } from '../mundo/resumo-acampamentos';
import { SELOS } from '../mundo/selos';
import { duracaoLegivel } from './tempo';
import { BALANCE_PADRAO } from '../core/contexto';
import { calendarioDasVilas } from '../mundo/calendario-vilas';
import type { Reino } from '../mundo/reino';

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

function prazoDoAcampamento(a: ResumoDoAcampamento): string {
  return a.venceEmMs > 0
    ? t('mundo.acampamentos.vence', { tempo: duracaoLegivel(a.venceEmMs) })
    : t('mundo.acampamentos.mantido');
}

function linhaDoAcampamento(a: ResumoDoAcampamento, nomeDaRegiao: (id: string) => string): HTMLElement {
  const li = el('li', `acampamento-selecao ${a.estado}`);
  li.dataset.regiao = a.regiao;
  const topo = el('div', 'topo-acampamento');
  const estado = t(a.fogoAceso ? 'mundo.acampamentos.aceso' : 'mundo.acampamentos.apagado');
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
  detalhes.push(prazoDoAcampamento(a));
  if (a.cor) li.style.borderLeft = '4px solid ' + a.cor;
  if (a.criador || a.dono) li.append(el('strong', 'dono-party', [a.nomeParty, a.criador ?? a.dono?.personagem].filter(Boolean).join(' · ')));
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

/** O servidor valida novamente a escolha na entrada. */
export function escolhaDeNascimento(
  p: { nome: string; vilaSalva: string; diferencaRelogioMs?: number; acampamentos?: readonly ResumoDoAcampamento[] },
  reino: Reino,
  nomeDaVila: (id: string) => string,
  escolher: (destino: string) => void,
  agora = Date.now() + (p.diferencaRelogioMs ?? 0),
): void {
  const d = dialogo('Onde ' + p.nome + ' vai nascer?');
  d.el.classList.add('escolha-nascimento');
  const lista = el('div', 'destinos-nascimento');
  const { fechadas } = calendarioDasVilas(agora, reino, BALANCE_PADRAO.mundo.ciclo, BALANCE_PADRAO.mundo.calendarioVilas);
  function destino(valor: string, tipo: string, titulo: string, nome: string, estado: string, detalhe: string, alerta = false) {
    const card = el('button', 'destino-nascimento ' + tipo);
    card.type = 'button';
    card.dataset.destino = valor;
    const paisagem = el('span', 'paisagem-destino');
    paisagem.setAttribute('aria-hidden', 'true');
    card.append(paisagem, el('small', undefined, titulo), el('strong', undefined, nome),
      el('span', alerta ? 'destino-alerta' : 'destino-estado', estado),
      el('span', 'destino-detalhe', detalhe));
    card.addEventListener('click', () => {
      if (!d.el.open) return;
      d.fechar();
      escolher(valor);
    });
    lista.append(card);
    return card;
  }
  function cidade(id: string, central: boolean) {
    const fechada = fechadas.includes(id);
    destino(central ? 'centro' : 'vila', central ? 'centro' : 'vila',
      central ? 'Cidade central' + (p.vilaSalva === id ? ' · Último save' : '') : 'Última vila salva',
      nomeDaVila(id), fechada ? 'Portões fechados hoje' : 'Portões abertos',
      fechada ? 'Você chega do lado de fora, junto ao portão sul.' : 'Você chega perto da pedra de salvamento, dentro da cidade.', fechada);
  }
  cidade(reino.inicio, true);
  if (p.vilaSalva !== reino.inicio) cidade(p.vilaSalva, false);
  for (const a of p.acampamentos ?? []) {
    const card = destino(a.destino ?? (a.dono ? 'party' : 'acampamento:' + a.regiao), 'camp',
      a.nomeParty ?? (a.dono ? 'Acampamento da party' : 'Seu acampamento'), reino.regioes.find(r => r.id === a.regiao)?.nome ?? a.regiao,
      t(a.fogoAceso ? 'mundo.acampamentos.aceso' : 'mundo.acampamentos.apagado'),
      [a.criador ?? a.dono?.personagem, a.protegidoMs ? 'Selos por ' + duracaoLegivel(a.protegidoMs) : 'Sem selos', prazoDoAcampamento(a)].filter(Boolean).join(' · '), !a.fogoAceso);
    if (a.cor) card.style.borderLeft = '4px solid ' + a.cor;
    const { atual, max, escudo } = a.saude;
    card.append(el('span', 'destino-vida', t('mundo.acampamentos.saude', { atual: numero(atual), max: numero(max) })),
      barra(atual, max, 'saude'),
      el('span', 'destino-vida', escudo.camada === 'nenhuma' ? t('mundo.acampamentos.semEscudo') :
        'Escudo ' + numero(escudo.vida) + ' / ' + numero(escudo.max)));
    if (escudo.camada !== 'nenhuma') card.append(barra(escudo.vida, escudo.max, 'escudo'));
  }
  for (const card of lista.children) card.append(el('span', 'destino-entrar', 'Nascer aqui'));
  d.corpo.append(lista);
  if (lista.children.length === 1) d.el.classList.add('destino-unico');
  lista.querySelector('button')?.focus();
}
