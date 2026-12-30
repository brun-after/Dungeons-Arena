// O baú e o banco do Mundo como dois inventários lado a lado (06/12/2026, D-217), na mesma linguagem da janela da
// troca (D-205): à esquerda o baú (do acampamento ou do banco), com as casas que ele tem, e à direita a mochila, com
// a capacidade dela. Um clique escolhe o item (a barra de baixo diz quantos vão e para onde); dois cliques levam a
// pilha inteira para o outro lado; arrastar até a outra coluna também (arrasto-cofre.ts). No banco, o ouro fica
// embaixo de cada lado. Antes eram duas listas de texto.
// No baú, com o Pergaminho do entregador na mochila, o modo de entrega marca as pilhas que o lobo leva ao banco.
// Texto sempre por `textContent`.

import { ocupacaoDaRemessa } from '../arena/protocolo';
import type { ContextoSimulacao } from '../core/contexto';
import type { ItemNaMochila } from '../entities/entidade';
import { svgDoIcone } from '../data/icones';
import { t } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { ITEM_ENTREGADOR, taxaDaRemessa } from '../mundo/entregador';
import { tornarArrastavel } from './arrasto-cofre';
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

/** O que fica entre os redesenhos: o item escolhido e, no modo de entrega, as pilhas marcadas para o banco. */
export interface EstadoDoCofre {
  escolhido: { lado: Lado; invId: string } | null;
  entrega: Set<string> | null;
  paga?: boolean;
  ouroBau?: string;
  ouroMochila?: string;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, texto?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
};

export function novoEstadoDoCofre(): EstadoDoCofre {
  return { escolhido: null, entrega: null };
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
  // D-217: o modo de entrega só vale no baú e com o pergaminho; as marcas de pilhas que saíram caem.
  const pergaminhos = mochila.reduce((n, i) => n + (i.itemId === ITEM_ENTREGADOR ? i.qtd : 0), 0);
  if (!a.caixa || (!estado.paga && pergaminhos === 0)) estado.entrega = null;
  const entrega = estado.entrega;
  const opcoes = [
    ...a.itens.map(i => ({ ...i, origem: 'bau' as const })),
    ...mochila.map(i => ({ ...i, origem: 'mochila' as const })),
  ];
  const chave = (lado: Lado, id: string) => estado.paga ? lado + '/' + id : id;
  if (entrega && estado.paga) for (const id of entrega) {
    if (!opcoes.some(i => chave(i.origem, i.invId) === id)) entrega.delete(id);
  }
  if (entrega && !estado.paga) for (const id of entrega) if (!a.itens.some((i) => i.invId === id)) entrega.delete(id);

  // Marco 44 (D-178): a caixa do acampamento traz o título, a defesa e a manutenção por cima.
  if (a.titulo) corpo.append(subtitulo(a.titulo));
  const painel = a.mesclaBaus;
  if (painel && !entrega) {
    const detalhes = document.createElement('details');
    const resumo = document.createElement('summary');
    resumo.textContent = 'Baús individuais da mescla';
    detalhes.append(resumo, paragrafo('Liberar meu baú permite retirar itens e ouro enquanto a mescla durar.'));
    const agir = (op: 'abrirBau' | 'liberarBau' | 'fecharBau', chave: string) => {
      estado.escolhido = null;
      o.enviar({ a:'acampamento', op, chave });
    };
    detalhes.append(botao('Abrir meu baú', () => { agir('abrirBau', painel.meu); }));
    for (const m of painel.membros) {
      const linha = el('div', 'acoes-slot');
      linha.append(botao((m.liberado ? 'Revogar acesso de ' : 'Liberar meu baú para ') + m.nome,
        () => { agir(m.liberado ? 'fecharBau' : 'liberarBau', m.chave); }));
      if (m.abrir) linha.append(botao('Abrir baú de ' + m.nome, () => { agir('abrirBau', m.chave); }));
      detalhes.append(linha);
    }
    corpo.append(detalhes);
  }
  if (a.defesa) corpo.append(paragrafo(a.defesa));
  if (a.opcoes?.length) {
    const acoes = el('div', 'acoes-cofre');
    for (const op of a.opcoes) acoes.append(botao(op.nome, () => { o.enviar({ a: 'manter', recurso: op.chave }); }, op.indisponivel, 'botao-cabecalho'));
    corpo.append(acoes);
  }
  corpo.append(paragrafo(t(a.caixa ? 'mundo.cofre.textoCaixa' : 'mundo.cofre.textoBanco'), 'texto-mundo'));

  const casa = (lado: Lado, i: ItemNaMochila): HTMLElement => {
    const item = itemDe(i.itemId);
    const naEntrega = !!entrega && (estado.paga || lado === 'bau');
    const marcado = naEntrega ? entrega.has(chave(lado, i.invId)) : estado.escolhido?.lado === lado && estado.escolhido.invId === i.invId;
    const b = comChave(botao('', () => {
      if (naEntrega) {
        if (marcado) entrega.delete(chave(lado, i.invId));
        else entrega.add(chave(lado, i.invId));
      } else estado.escolhido = marcado ? null : { lado, invId: i.invId };
      redesenhar();
    }, false, `item-mochila-troca casa-cofre${marcado ? (naEntrega ? ' posto entrega' : ' posto') : ''}`), `${lado}-${i.invId}`);
    if (!naEntrega) {
      b.addEventListener('dblclick', () => { mover(lado, i, i.qtd); });
    }
    b.append(iconeDoItem(item, i.itemId));
    if (i.qtd > 1) b.append(el('span', 'qtd-casa', `×${String(i.qtd)}`));
    if (!naEntrega) tornarArrastavel({ el: b, lado, soltar: () => { mover(lado, i, i.qtd); } }, colunaDe);
    b.title = naEntrega ? nome(i) : t(lado === 'bau' ? 'mundo.cofre.dicaTirar' : 'mundo.cofre.dicaGuardar', { nome: nome(i) });
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(marcado));
    return b;
  };

  const colunaDe = (alvo: Element | null) => {
    const col = alvo?.closest<HTMLElement>('.coluna-cofre');
    const lado = col?.dataset.lado;
    return col && (lado === 'bau' || lado === 'mochila') ? { lado: lado, el: col } : null;
  };
  const coluna = (lado: Lado, titulo: string, pilhas: readonly ItemNaMochila[], slots: number): HTMLElement => {
    const col = el('section', `coluna-troca coluna-cofre ${lado === 'bau' ? 'dele' : 'minha'}`);
    col.dataset.lado = lado;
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
  const remessa = entrega && estado.paga;
  if (!a.gestao && !remessa) {
    // O mesmo campo serve para depositar. O espaço restante na mochila só limita os saques.
    const espaco = Math.max(0, o.ctx.balance.economia.ouroMax - o.ouro());
    const saqueMax = Math.min(a.ouro, espaco);
    const valor = campoNumero(t('mundo.banco.valor'), Math.min(100, saqueMax || 100, Math.max(1, o.ouro())), 1, 100_000_000);
    const tirar = comChave(botao(t('mundo.banco.tirarOuro'), () => {
      o.enviar({ a: 'bancoOuro', op: 'tirar', valor: valor.valor(), ...caixa });
    }, false, 'botao-cabecalho botao-ouro'), 'tirar-ouro');
    const atualizarSaque = () => { tirar.disabled = valor.valor() > saqueMax; };
    valor.el.addEventListener('input', atualizarSaque);
    atualizarSaque();
    const ouroBanco = el('div', 'ouro-troca');
    ouroBanco.append(
      el('span', 'saldo-troca', a.caixa ? `Ouro no baú: ${String(a.ouro)}` : t('mundo.cofre.ouroBanco', { ouro: a.ouro })),
      valor.el,
      tirar,
      comChave(botao(t('mundo.banco.guardarOuro'), () => { o.enviar({ a: 'bancoOuro', op: 'guardar', valor: valor.valor(), ...caixa }); }, o.ouro() <= 0, 'botao-cabecalho botao-ouro'), 'guardar-ouro'),
    );
    if (espaco < a.ouro) ouroBanco.append(el('span', 'saldo-troca', espaco
      ? `Cabem mais ${espaco} de ouro na mochila.`
      : 'A mochila atingiu o limite de ouro. Deposite antes de sacar.'));
    bau.append(ouroBanco);
    const ouroMochila = el('div', 'ouro-troca');
    ouroMochila.append(el('span', 'saldo-troca', t('mundo.cofre.ouroMochila', { ouro: o.ouro() })));
    sua.append(ouroMochila);
  }

  const grade = el('div', 'grade-troca grade-cofre-lados');
  const seta = el('div', 'seta-troca', '');
  seta.innerHTML = svgDoIcone('troca', '#c39356', 28);
  grade.append(bau, seta, sua);
  if (entrega && estado.paga) {
    const itens = opcoes.filter(i => entrega.has(chave(i.origem, i.invId)));
    const qtd = itens.reduce((n, i) => n + i.qtd, 0);
    const taxa = taxaDaRemessa(qtd);
    const barra = el('div', 'barra-cofre barra-entrega');
    const fechar = () => { estado.entrega = null; estado.paga = false; redesenhar(); };
    const resumo = el('span', 'nome-cofre');
    const campoOuro = (col: HTMLElement, saldo: number, origem: 'ouroBau' | 'ouroMochila') => {
      const linha = el('div', 'ouro-troca');
      const label = el('label', 'campo-mundo', origem === 'ouroBau' ? 'Enviar do baú' : 'Enviar da mochila');
      const input = el('input', '');
      input.type = 'number';
      input.min = '0';
      input.max = String(Math.min(saldo, 100_000_000));
      input.placeholder = '0';
      input.value = estado[origem] ?? '';
      input.addEventListener('input', () => {
        estado[origem] = input.value;
        atualizar();
      });
      label.append(input);
      linha.append(el('span', 'saldo-troca', `Saldo: ${saldo} de ouro`), label);
      col.append(linha);
      return input;
    };
    const doBau = campoOuro(bau, a.ouro, 'ouroBau');
    const daMochila = campoOuro(sua, o.ouro(), 'ouroMochila');
    const pedido = () => ({ a: 'remessa' as const, itens, ouroBau: Number(doBau.value), ouroMochila: Number(daMochila.value) });
    resumo.setAttribute('role', 'status');
    const confirmar = botao('Confirmar envio', () => {
      atualizar();
      if (confirmar.disabled) return;
      o.enviar(pedido());
      fechar();
    });
    function atualizar() {
      const acao = pedido();
      const ouro = acao.ouroBau + acao.ouroMochila;
      const invalido = !doBau.validity.valid || !daMochila.validity.valid;
      const falta = acao.ouroMochila + taxa > o.ouro();
      const ocupacao = ocupacaoDaRemessa(acao);
      confirmar.disabled = ocupacao > 1 || invalido || falta || (!qtd && !ouro);
      resumo.textContent = ocupacao > 1 ? 'A remessa passou do limite de envio. Desmarque algumas pilhas para continuar.'
        : invalido ? 'Confira os valores de ouro e os saldos disponíveis.'
        : falta ? `Reserve ${taxa} de ouro na mochila para a taxa.`
        : `${qtd} item(ns) e ${ouro} de ouro · Taxa na mochila: ${taxa} (100 + 10 por item)`;
      if (itens.length) resumo.append(` · ${Math.ceil(ocupacao * 100)}% do limite de envio`);
    }
    atualizar();
    barra.append(resumo, confirmar, botao('Cancelar', fechar, false, 'botao-cabecalho'));
    corpo.append(grade, barra);
  } else if (entrega) corpo.append(grade, barraDaEntrega(entrega, a, o, redesenhar, () => { estado.entrega = null; }));
  else corpo.append(grade, barraDoEscolhido(escolhido, estado.escolhido?.lado, nome, itemDe, mover));
  if (a.caixa && !entrega) corpo.append(botao('Enviar ao banco', () => {
    estado.ouroBau = estado.ouroMochila = '';
    estado.paga = true;
    estado.entrega = new Set();
    estado.escolhido = null;
    redesenhar();
  }, false, 'botao-cabecalho botao-ouro'));
  if (a.caixa && pergaminhos > 0 && !entrega) corpo.append(chamadaDoEntregador(pergaminhos, o, () => { estado.paga = false; estado.entrega = new Set(); estado.escolhido = null; redesenhar(); }));
}

/** D-217: o botão que liga o modo de entrega (com a cidade fechada, só diz por que não dá). */
function chamadaDoEntregador(pergaminhos: number, o: OpcoesDoCofre, ligar: () => void): HTMLElement {
  const d = el('div', 'entregador-cofre');
  const fechada = o.ctx.modo.vilasAbertas?.length === 0; // D-229: o entregador vai a qualquer cidade aberta
  d.append(
    el('span', 'texto-entregador', t(fechada ? 'mundo.cofre.entregadorFechado' : 'mundo.cofre.entregadorTexto', { n: pergaminhos })),
    comChave(botao(t('mundo.cofre.entregadorLigar'), ligar, fechada, 'botao-cabecalho botao-ouro'), 'entregador-ligar'),
  );
  return d;
}

/** D-217: a barra do modo de entrega: quantas pilhas vão, chamar o lobo ou desistir. */
function barraDaEntrega(entrega: Set<string>, a: AvisoBanco, o: OpcoesDoCofre, redesenhar: () => void, desligar: () => void): HTMLElement {
  const barra = el('div', 'barra-cofre barra-entrega');
  barra.append(el('span', 'nome-cofre', entrega.size === 0 ? t('mundo.cofre.entregaVazia') : t('mundo.cofre.entregaMarcadas', { n: entrega.size })));
  const todos = a.itens.length > 0 && entrega.size === a.itens.length;
  barra.append(
    comChave(botao(t(todos ? 'mundo.cofre.entregaNenhum' : 'mundo.cofre.entregaTodos'), () => {
      if (todos) entrega.clear();
      else for (const i of a.itens) entrega.add(i.invId);
      redesenhar();
    }, a.itens.length === 0, 'botao-cabecalho'), 'entrega-todos'),
    comChave(botao(t('mundo.cofre.entregaChamar'), () => {
      o.enviar({ a: 'entregador', invIds: [...entrega] });
      desligar();
    }, entrega.size === 0, 'botao-menu'), 'entrega-chamar'),
    comChave(botao(t('mundo.cofre.entregaCancelar'), () => { desligar(); redesenhar(); }, false, 'botao-cabecalho'), 'entrega-cancelar'),
  );
  return barra;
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
  barra.append(iconeDoItem(item, i.itemId), el('span', 'nome-cofre', nome(i)));
  const q = i.qtd > 1 ? seletorDeQuantidade(i.qtd, `qtd-${i.invId}`, nome(i)) : null;
  if (q) barra.append(q.el);
  const texto = t(lado === 'bau' ? 'mundo.cofre.tirar' : 'mundo.cofre.guardar');
  barra.append(comChave(botao(texto, () => { mover(lado, i, q?.valor() ?? i.qtd); }, false, 'botao-menu'), `mover-${i.invId}`));
  return barra;
}
