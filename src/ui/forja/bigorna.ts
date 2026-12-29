import type { ContextoSimulacao } from '../../core/contexto';
import type { Comando } from '../../core/comandos';
import type { Bolsa } from '../../entities/entidade';
import { impedimento, obrasAtivas, plano, selosDeArma } from '../../progression/bigorna';
import { maestria } from '../../progression/profissoes';
import dados from '../../data/obras-forja.json';
import { acao, elemento as el } from '../menu-acessivel';
import { iconeDoItem } from '../icones';

export function bigorna(pai: HTMLElement, b: Bolsa, ctx: ContextoSimulacao, emitir: (cmd: Comando) => void) {
  const mesa = el('details', 'apoio-menu');
  const m = maestria(b, 'ferraria');
  mesa.append(el('summary', '', 'Bigorna · Ferraria nível ' + String(m.nivel)));
  const escolha = el('select', 'objetivo-obra');
  escolha.setAttribute('aria-label', 'Trabalho de ferraria');
  escolha.append(el('option', '', 'Fabricar peça exclusiva'));
  const itens = ctx.conteudo.itens;
  for (const i of b.mochila) {
    const p = itens.get(i.itemId);
    if (!p?.arma) continue;
    const opt = el('option', '', 'Encantar · ' + p.nome);
    opt.value = i.invId;
    escolha.append(opt);
  }
  const grade = el('div', 'oficios-filo');
  const mostrar = () => {
    grade.replaceChildren();
    const base = escolha.selectedIndex ? escolha.value : null;
    const projetos = base ? selosDeArma.map(n => 'selo_' + String(n)) : obrasAtivas;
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
        ac.disabled = true;
        emitir({ t: 'trabalharMetal', ...pedido });
      });
      const f = base ? dados.familias[Number(obra.slice(5))] : null;
      const descricao = f?.encantos[0]?.efeitos[p.grau - 1] ?? produto.descricao;
      ac.disabled = !!trava;
      if (trava) ac.textContent = trava === 'sem_ouro' ? 'Falta ouro' : trava === 'sem_material' ? 'Faltam materiais' : 'Requer grau ' + 'I'.repeat(p.grau);
      card.append(titulo, el('p', '', descricao), el('small', '', custo + ' · ' + String(p.ouro) + ' de ouro'), ac);
      grade.append(card);
    }
    if (!grade.childElementCount) grade.append(el('p', '', 'Esta arma atingiu o limite de gravações disponíveis.'));
  };
  escolha.addEventListener('change', mostrar);
  const filtros = el('div', 'filtros-obras');
  filtros.append(escolha);
  mesa.append(filtros, grade);
  mesa.addEventListener('toggle', () => { if (mesa.open) mostrar(); });
  pai.append(mesa);
}
