import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Bolsa } from '../entities/entidade';
import { chanceProfissional, maestria } from '../progression/profissoes';
import { conheceReceita, reconhecerMistura, receitasPocoes } from '../progression/receitas-pocao';
import { acao, elemento as el } from './menu-acessivel';

const materiais = new Set([...receitasPocoes.values()].flatMap(r => r.ingredientes.map(i => i.id)));

export function mesaDePocoes() {
  const escolhas = Array.from({ length: 4 }, () => ({ id: '', qtd: 1 }));
  let aberto = false;
  return (pai: HTMLElement, b: Bolsa, ctx: ContextoSimulacao, estoque: Map<string, number>, emitir: (c: Comando) => void) => {
    const mesa = el('details', 'apoio-menu');
    mesa.open = aberto;
    mesa.ontoggle = () => { if (mesa.isConnected) aberto = mesa.open; };
    mesa.append(el('summary', '', 'Mistura manual · Investigar uma receita'));
    const corpo = el('div', 'oficio-filo');
    const pista = el('p', '');
    pista.setAttribute('aria-live', 'polite');
    const combinar = () => escolhas.flatMap(x => x.id ? Array<string>(x.qtd).fill(x.id) : []);
    const produzir = acao('Experimentar', 'misturar', () => {
      emitir({ t: 'prepararPocao', itemId: 'experimento', mistura: combinar() });
    });
    const mostrar = () => {
      const mistura = combinar();
      const r = reconhecerMistura(mistura);
      const conhecida = r && conheceReceita(b, r.itemId);
      const ajuste = r && r.itemId === b.ajustePocao;
      const chance = !r || r.inicial || ajuste ? 100 : chanceProfissional(b, 'pocoes', r.ingredientes.length + 1);
      const falta = mistura.some(id => mistura.filter(x => x === id).length > (estoque.get(id) ?? 0));
      produzir.disabled = falta || !mistura.length || (!!r && !chance && !conhecida);
      produzir.textContent = ajuste ? 'Agitar e corrigir' : 'Experimentar';
      if (!mistura.length) pista.textContent = 'Escolha ingredientes e quantidades. Uma mistura inédita entra no caderno ao ser preparada.';
      else if (falta) pista.textContent = 'Faltam ingredientes na mochila.';
      else if (produzir.disabled) pista.textContent = 'Mistura avançada. Aumente sua maestria ou aprenda a receita.';
      else if (r) pista.textContent = (conhecida ? ctx.conteudo.itens.get(r.itemId)?.nome ?? '' : 'Reação inédita') + ' · ' + String(chance || 100) + '% de acerto inicial. Uma correção preserva todos os ingredientes.';
      else pista.textContent = maestria(b, 'pocoes').grau > 1 ? 'Sem reação. Varie os materiais ou as proporções.' : 'Teste a mistura. Se não houver reação, você conserva os ingredientes.';
    };
    for (const [i, x] of escolhas.entries()) {
      const linha = el('div', 'filtros-obras');
      const seletor = el('select', '');
      const qtd = el('select', '');
      seletor.setAttribute('aria-label', 'Ingrediente ' + String(i + 1));
      qtd.setAttribute('aria-label', 'Quantidade do ingrediente ' + String(i + 1));
      seletor.add(new Option('Ingrediente ' + String(i + 1), ''));
      for (const id of materiais) {
        const n = estoque.get(id) ?? 0;
        if (n || x.id === id) seletor.add(new Option((ctx.conteudo.itens.get(id)?.nome ?? id) + ' (' + String(n) + ')', id));
      }
      for (let n = 1; n <= 4; n++) qtd.add(new Option('× ' + String(n), String(n)));
      seletor.value = x.id;
      qtd.value = String(x.qtd);
      seletor.onchange = () => { x.id = seletor.value; mostrar(); };
      qtd.onchange = () => { x.qtd = Number(qtd.value); mostrar(); };
      linha.append(seletor, qtd);
      corpo.append(linha);
    }
    mostrar();
    corpo.append(pista, produzir);
    mesa.append(corpo);
    pai.append(mesa);
  };
}
