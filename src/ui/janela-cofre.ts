// O baú e o banco do Mundo como dois inventários lado a lado (06/12/2026, D-216), na mesma linguagem da janela da
// troca (D-205): à esquerda o baú (do acampamento ou do banco), com as casas que ele tem, e à direita a mochila, com
// a capacidade dela. Um clique escolhe o item (a barra de baixo diz quantos vão e para onde); dois cliques levam a
// pilha inteira para o outro lado. No banco, o ouro fica embaixo de cada lado. Antes eram duas listas de texto.
// Texto sempre por `textContent`.

import type { ContextoSimulacao } from '../core/contexto';
import type { ItemNaMochila } from '../entities/entidade';
import { svgDoIcone } from '../data/icones';
import { t } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { iconeDoItem } from './icones';
import { botao, campoNumero, comChave, paragrafo, seletorDeQuantidade, subtitulo } from './mundo-dialogos';
import { nomeDaEntrada } from './nome-do-item';
import './troca.css';
import './cofre.css';

type AvisoBanco = Extract<AvisoDoMundo, { tipo: 'banco' }>;
type Lado = 'bau' | 'mochila';

export interface OpcoesDoCofre {
  ctx: ContextoSimulacao;
  enviar: (acao: AcaoDoMundo) => void;
  mochila: () => ItemNaMochila[];
  ouro: () => number;
}

/** O que fica entre os redesenhos: o item escolhido. */
export interface EstadoDoCofre {
  escolhido: { lado: Lado; invId: string } | null;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
};

export function novoEstadoDoCofre(): EstadoDoCofre {
  return { escolhido: null };
}

/** Desenha o baú (ou o banco) e a mochila lado a lado no corpo do painel. */
export function desenharCofre(corpo: HTMLElement, a: AvisoBanco, estado: EstadoDoCofre, o: OpcoesDoCofre, redesenhar: () => void): void {
  corpo.classList.add('corpo-cofre');
  if (a.caixa) corpo.classList.add('inventario-acampamento');
  const caixa = a.caixa ? { caixa: true as const } : {};
  const mochila = o.mochila();
  const capacidade = o.ctx.balance.inventario.capacidade;
  const itemDe = (id: string) => o.ctx.conteudo.itens.get(id);
  const nome = (i: ItemNaMochila) => nomeDaEntrada(o.ctx, i);
  const opDe = (lado: Lado) => (lado === 'bau' ? 'tirar' : 'guardar');
  const mover = (lado: Lado, i: ItemNaMochila, qtd: number) => {
    estado.escolhido = null;
    o.enviar({ a: 'banco', op: opDe(lado), invId: i.invId, qtd, ...caixa });
  };

  // O escolhido some se a pilha saiu (foi movida ou o outro membro da party a tirou).
  const listaDe = (lado: Lado) => (lado === 'bau' ? a.itens : mochila);
  const esc = estado.escolhido;
  const escolhido = esc ? listaDe(esc.lado).find((i) => i.invId === esc.invId) : undefined;
  if (!escolhido) estado.escolhido = null;

  // Marco 44 (D-178): a caixa do acampamento traz o título, a defesa e a manutenção por cima.
  if (a.titulo) corpo.append(subtitulo(a.titulo));
  if (a.defesa) corpo.append(paragrafo(a.defesa));
  if (a.opcoes?.length) {
    const acoes = el('div', 'acoes-cofre');
    for (const op of a.opcoes) acoes.append(botao(op.nome, () => { o.enviar({ a: 'manter', recurso: op.chave }); }, op.indisponivel, 'botao-cabecalho'));
    corpo.append(acoes);
  }
  corpo.append(paragrafo(t(a.caixa ? 'mundo.cofre.textoCaixa' : 'mundo.cofre.textoBanco'), 'texto-mundo'));

  const casa = (lado: Lado, i: ItemNaMochila): HTMLElement => {
    const item = itemDe(i.itemId);
    const marcado = estado.escolhido?.lado === lado && estado.escolhido.invId === i.invId;
    const b = comChave(botao('', () => {
      estado.escolhido = marcado ? null : { lado, invId: i.invId };
      redesenhar();
    }, false, marcado ? 'item-mochila-troca casa-cofre posto' : 'item-mochila-troca casa-cofre'), `${lado}-${i.invId}`);
    b.addEventListener('dblclick', () => { mover(lado, i, i.qtd); });
    b.append(iconeDoItem(item?.icone ?? i.itemId, item));
    if (i.qtd > 1) b.append(el('span', 'qtd-casa', `×${String(i.qtd)}`));
    b.title = t(lado === 'bau' ? 'mundo.cofre.dicaTirar' : 'mundo.cofre.dicaGuardar', { nome: nome(i) });
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(marcado));
    return b;
  };

  const coluna = (lado: Lado, titulo: string, pilhas: readonly ItemNaMochila[], slots: number): HTMLElement => {
    const col = el('section', `coluna-troca coluna-cofre ${lado === 'bau' ? 'dele' : 'minha'}`);
    const cab = el('header', 'cabeca-coluna');
    cab.append(el('h3', 'subtitulo-modal', titulo), el('span', 'selo-troca', t('mundo.cofre.espacos', { usados: pilhas.length, slots })));
    const g = el('div', 'grade-cofre');
    for (const i of pilhas) g.append(casa(lado, i));
    // As casas vazias mostram o tamanho; um baú que passou do limite (o depósito do mercado) não ganha casa vazia.
    for (let k = pilhas.length; k < slots; k++) g.append(el('div', 'casa-cofre vazia'));
    col.append(cab, g);
    return col;
  };

  const bau = coluna('bau', t(a.caixa ? 'mundo.cofre.caixa' : 'mundo.cofre.banco'), a.itens, a.slots);
  const sua = coluna('mochila', t('mundo.cofre.mochila'), mochila, capacidade);
  if (!a.caixa) {
    const valor = campoNumero(t('mundo.banco.valor'), Math.min(100, Math.max(1, o.ouro())), 1, 100_000_000);
    const ouroBanco = el('div', 'ouro-troca');
    ouroBanco.append(
      el('span', 'saldo-troca', t('mundo.cofre.ouroBanco', { ouro: a.ouro })),
      valor.el,
      comChave(botao(t('mundo.banco.tirarOuro'), () => { o.enviar({ a: 'bancoOuro', op: 'tirar', valor: valor.valor() }); }, a.ouro <= 0, 'botao-cabecalho botao-ouro'), 'tirar-ouro'),
      comChave(botao(t('mundo.banco.guardarOuro'), () => { o.enviar({ a: 'bancoOuro', op: 'guardar', valor: valor.valor() }); }, o.ouro() <= 0, 'botao-cabecalho botao-ouro'), 'guardar-ouro'),
    );
    bau.append(ouroBanco);
    const ouroMochila = el('div', 'ouro-troca');
    ouroMochila.append(el('span', 'saldo-troca', t('mundo.cofre.ouroMochila', { ouro: o.ouro() })));
    sua.append(ouroMochila);
  }

  const grade = el('div', 'grade-troca grade-cofre-lados');
  const seta = el('div', 'seta-troca', '');
  seta.innerHTML = svgDoIcone('troca', '#c39356', 28);
  grade.append(bau, seta, sua);
  corpo.append(grade, barraDoEscolhido(escolhido, estado.escolhido?.lado, nome, itemDe, mover));
}

/** A barra de baixo: o item escolhido, quantos vão e o botão de levar para o outro lado. */
function barraDoEscolhido(
  i: ItemNaMochila | undefined,
  lado: Lado | undefined,
  nome: (i: ItemNaMochila) => string,
  itemDe: (id: string) => ReturnType<ContextoSimulacao['conteudo']['itens']['get']>,
  mover: (lado: Lado, i: ItemNaMochila, qtd: number) => void,
): HTMLElement {
  const barra = el('div', 'barra-cofre');
  if (!i || !lado) {
    barra.append(paragrafo(t('mundo.cofre.escolha')));
    return barra;
  }
  const item = itemDe(i.itemId);
  barra.append(iconeDoItem(item?.icone ?? i.itemId, item), el('span', 'nome-cofre', nome(i)));
  const q = i.qtd > 1 ? seletorDeQuantidade(i.qtd, `qtd-${i.invId}`, nome(i)) : null;
  if (q) barra.append(q.el);
  const texto = t(lado === 'bau' ? 'mundo.cofre.tirar' : 'mundo.cofre.guardar');
  barra.append(comChave(botao(texto, () => { mover(lado, i, q?.valor() ?? i.qtd); }, false, 'botao-menu'), `mover-${i.invId}`));
  return barra;
}
