import type { EstadoJogo, ObjetoNoMundo } from '../../core/estado';
import type { Comando } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Entidade } from '../../entities/entidade';
import type { Item } from '../../progression/itens';
import { motivoParaNaoForjar, receitaDaLoja, receitaPortatil } from '../../progression/forja';
import { fundivel } from '../../progression/fusao-elemental';
import { elemento as el, acao } from '../menu-acessivel';
import { iconeDoItem } from '../icones';
import { t } from '../../i18n';

type Linha = (item: Item | undefined, nome: string, qtd: number, botao: { texto: string; chave: string; desligado: boolean; fazer: () => void } | null, nota: string) => HTMLElement;

const linhaPortatil: Linha = (item, nome, _, botao, nota) => {
  const li = el('li', 'linha-item');
  if (item) li.append(iconeDoItem(item));
  const dados = el('div', 'textos-item');
  dados.append(el('strong', 'nome-item', nome), el('span', 'detalhe-item', nota));
  li.append(dados);
  if (botao) {
    const b = acao(botao.texto, botao.chave, botao.fazer);
    b.disabled = botao.desligado;
    b.setAttribute('aria-label', botao.texto + ' · ' + nome);
    li.append(b);
  }
  return li;
};

export function receitasDaForja(listas: HTMLElement, estado: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, emitir: (c: Comando) => void, loja?: ObjetoNoMundo, linha: Linha = linhaPortatil) {
  const bolsa = j.bolsa, itens = ctx.conteudo.itens;
  const receitas = [...ctx.conteudo.forja.values()].filter((r) => loja ? receitaDaLoja(r, loja) : receitaPortatil(r, ctx)).sort((a, b) => a.grau - b.grau);
  if (!bolsa || receitas.length === 0) return;
  listas.append(el('h3', 'subtitulo-modal', t('loja.forja')));
  const ul = el('ul', 'lista-itens forja-loja');
  for (const r of receitas) {
    const materiais = [t('loja.grau', { grau: ['I', 'II', 'III', 'IV', 'V'][r.grau - 1] ?? r.grau }), ...r.entrada.map((x) => `${itens.get(x.item)?.nome ?? x.item} ×${x.qtd}`)].concat(r.ouro > 0 ? [t('loja.forjaOuro', { ouro: r.ouro })] : []).join(' · ');
    if (r.saida.tipo === 'fundir') {
      // A fusão lista as peças da mochila que a aceitam, uma linha para cada.
      const pecas = bolsa.mochila.filter((i) => fundivel(itens.get(i.itemId)));
      if (pecas.length === 0) ul.append(linha(undefined, r.nome, 1, null, `${r.texto} (${materiais}) · ${t('loja.fundirSemPeca')}`));
      for (const entrada of pecas) {
        const item = itens.get(entrada.itemId);
        const motivo = motivoParaNaoForjar(estado, ctx, j, r, entrada.invId);
        ul.append(linha(item, `${r.nome}: ${item?.nome ?? entrada.itemId}`, 1, { texto: t('loja.forjar'), chave: `forjar-${r.id}-${entrada.invId}`, desligado: motivo !== null, fazer: () => { emitir({ t: 'forjar', receita: r.id, invId: entrada.invId }); } }, `${r.texto} (${materiais})`));
      }
      continue;
    }
    if (r.saida.tipo === 'item') {
      const item = itens.get(r.saida.item);
      const motivo = motivoParaNaoForjar(estado, ctx, j, r, null);
      ul.append(linha(item, r.nome, 1, { texto: t('loja.forjar'), chave: `forjar-${r.id}`, desligado: motivo !== null, fazer: () => { emitir({ t: 'forjar', receita: r.id }); } }, `${r.texto} (${materiais})`));
      continue;
    }
    const lendarias = bolsa.mochila.filter((i) => itens.get(i.itemId)?.forma === 'lendaria');
    if (lendarias.length === 0) {
      ul.append(linha(undefined, r.nome, 1, null, `${r.texto} (${materiais}) · ${t('loja.forjaSemLendaria')}`));
      continue;
    }
    for (const entrada of lendarias) {
      const item = itens.get(entrada.itemId);
      const motivo = motivoParaNaoForjar(estado, ctx, j, r, entrada.invId);
      ul.append(
        linha(item, `${r.nome}: ${item?.nome ?? entrada.itemId}`, 1, {
          texto: t('loja.forjar'),
          chave: `forjar-${r.id}-${entrada.invId}`,
          desligado: motivo !== null,
          fazer: () => { emitir({ t: 'forjar', receita: r.id, invId: entrada.invId }); },
        }, `${r.texto} (${materiais})`),
      );
    }
  }
  listas.append(ul);
}
