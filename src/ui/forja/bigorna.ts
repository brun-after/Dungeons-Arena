import { linhaDaPeca } from '../../progression/obras-forja';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Comando } from '../../core/comandos';
import type { Bolsa } from '../../entities/entidade';
import { impedimento, obrasAtivas, plano, familiasDaPeca } from '../../progression/bigorna';
import { chanceProfissional, maestria } from '../../progression/profissoes';
import dados from '../../data/obras-forja.json';
import { acao, elemento as el } from '../menu-acessivel';
import { iconeDoItem } from '../icones';

export function bigorna(pai: HTMLElement, b: Bolsa, ctx: ContextoSimulacao, emitir: (cmd: Comando) => void, selecao: { aberta: boolean; base: string }) {
  const mesa = el('details', 'apoio-menu');
  const m = maestria(b, 'ferraria');
  mesa.append(el('summary', '', 'Bigorna · Ferraria nível ' + String(m.nivel)));
  const escolha = el('select', 'objetivo-obra');
  escolha.setAttribute('aria-label', 'Trabalho de ferraria');
  escolha.append(el('option', '', 'Fabricar peça exclusiva'));
  const itens = ctx.conteudo.itens;
  for (const i of b.mochila) {
    const p = itens.get(i.itemId);
    if (!p || p.tipo !== 'equipamento') continue;
    const opt = el('option', '', 'Encantar · ' + p.nome);
    opt.value = i.invId;
    escolha.append(opt);
  }
  mesa.open = selecao.aberta;
  if (selecao.base && b.mochila.some(i => i.invId === selecao.base)) escolha.value = selecao.base;
  const grade = el('div', 'oficios-filo');
  const mostrar = () => {
    grade.replaceChildren();
    const base = escolha.selectedIndex ? escolha.value : null;
    const entrada = b.mochila.find(i => i.invId === base);
    const peca = entrada && itens.get(entrada.itemId);
    const linha = peca ? linhaDaPeca(peca) : -1;
    const projetos = base ? familiasDaPeca(linha).map(n => 'selo_' + String(n)) : obrasAtivas;
    for (const obra of projetos) {
      const pedido = { obra, base };
      const p = plano(b, ctx, pedido);
      if (!p) continue;
      const produto = itens.get(p.item);
      if (!produto) continue;
      const card = el('article', 'oficio-filo');
      const titulo = el('h4', '', produto.nome);
      titulo.prepend(iconeDoItem(produto));
      const trava = impedimento(b, p);
      const custo = [...p.materiais].map(([id, q]) => String(q) + '× ' + (itens.get(id)?.nome ?? id)).join(' + ');
      const ac = acao(base ? 'Gravar' : 'Forjar', 'bigorna-' + obra, () => {
        emitir({ t: 'trabalharMetal', ...pedido });
      });
      const f = base ? dados.familias[Number(obra.slice(5))] : null;
      const descricao = f?.encantos[linha]?.efeitos[p.grau - 1] ?? produto.descricao;
      ac.disabled = !!trava;
      if (trava) ac.textContent = trava === 'sem_ouro' ? 'Falta ouro' : trava === 'sem_material' ? 'Faltam materiais' : 'Requer grau ' + (['I', 'II', 'III', 'IV', 'V'][p.grau - 1] ?? '');
      card.append(titulo, el('p', '', descricao), el('small', '', custo + ' · ' + String(p.ouro) + ' de ouro'), ac);
      if (!trava) {
        const ajuste = b.ajusteMetal === p.item + ':' + (base ?? '');
        const chance = chanceProfissional(b, 'ferraria', p.grau);
        const texto = ajuste ? 'Corrigir a têmpera · 100%' : 'Têmpera manual · ' + String(chance) + '%';
        const manual = acao(texto, 'temperar-' + obra, () => { emitir({ t: 'trabalharMetal', ...pedido, manual: true }); });
        card.append(manual, el('small', '', 'O modo automático corrige sozinho. Se a têmpera manual falhar, você conserva o ouro e os materiais.'));
      }
      grade.append(card);
    }
    if (!grade.childElementCount) grade.append(el('p', '', 'Esta peça atingiu o limite de gravações disponíveis.'));
  };
  escolha.addEventListener('change', () => { selecao.base = escolha.selectedIndex ? escolha.value : ''; mostrar(); });
  const filtros = el('div', 'filtros-obras');
  filtros.append(escolha);
  mesa.append(filtros, grade);
  mesa.addEventListener('toggle', () => { if (mesa.isConnected) selecao.aberta = mesa.open; if (mesa.open) mostrar(); });
  pai.append(mesa);
}
