import { resolverHabilidade } from '../../combat/compilar-habilidade';
import { formulaDaFusao, lerIdDaFusao, materiaisDaReceita } from '../../combat/fusao/receita';
import type { Comando } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Bolsa } from '../../entities/entidade';
import { orcamento } from '../../progression/escrita';
import { acao, elemento as el } from '../menu-acessivel';
import type { EstadoBancada } from './bancada-estado';

export function caderno(pai: HTMLElement, b: Bolsa, ctx: ContextoSimulacao, mesa: EstadoBancada, emitir: (c: Comando) => void, atualizar: () => void) {
  if (!b.caderno) return;
  const lista = el('details', 'apoio-menu');
  lista.append(el('summary', '', 'Caderno de transmutação'));
  const nome = (id: string) => resolverHabilidade(ctx, id)?.nome ?? id;
  const item = (id: string) => ctx.conteudo.itens.get(id)?.nome ?? id;
  for (const [f, reg] of Object.entries(b.caderno)) {
    const r = lerIdDaFusao(f);
    if (!r) continue;
    const id = b.conhecidas.find(h => formulaDaFusao(h.id) === f)?.id;
    if (!id && !reg.registrada) continue;
    const ficha = el('article', 'oficio-filo');
    const materiais = materiaisDaReceita(r);
    const runas = r.runas.map(e => 'runa_' + e);
    ficha.append(el('strong', '', nome(id ?? f)), el('small', '', [...r.partes.map(nome), ...materiais.map(item), ...runas.map(item)].join(' + ')));
    const faltam = r.partes.filter(p => !b.conhecidas.some(h => h.id === p));
    if (faltam.length) ficha.append(el('p', 'detalhe-item', 'Falta aprender ' + faltam.map(nome).join(', ')));
    else {
      const estoque = b.mochila.map(i => ({ ...i }));
      const buscar = (ids: readonly string[]) => ids.flatMap(m => {
        const i = estoque.find(a => a.itemId === m && a.qtd > 0);
        if (!i) return [];
        i.qtd--;
        return [i.invId];
      });
      const insumos = buscar(materiais), pedras = buscar(runas);
      const preencher = acao('Preencher bancada', 'botao-cabecalho', () => {
        mesa.vertices = [...r.partes, null, null].slice(0, 3);
        mesa.materiais = insumos;
        mesa.runas = pedras;
        atualizar();
      });
      if (insumos.length < materiais.length || pedras.length < runas.length) {
        preencher.disabled = true;
        preencher.textContent = 'Faltam ingredientes';
      }
      ficha.append(preencher);
    }
    if (id && ctx.modo.id === 'mundo') {
      for (const edicao of ['receita', 'livro'] as const) {
        const o = orcamento(b, id, edicao);
        if (!o) continue;
        const rotulo = edicao === 'livro' ? 'livro ' + 'I'.repeat(reg.propria ?? 3) : 'receita';
        const custo = [...o.materiais].map(([m, n]) => String(n) + '× ' + item(m)).join(' + ');
        const publicar = acao('Escrever ' + rotulo, 'botao-cabecalho', () => {
          publicar.disabled = true;
          emitir({ t: 'publicar', id, edicao });
        });
        publicar.disabled = !!o.impedimento;
        ficha.append(el('small', '', String(o.ouro) + ' ouro · ' + custo + (o.impedimento ? ' · ' + o.impedimento : '')), publicar);
      }
    }
    lista.append(ficha);
  }
  if (lista.childElementCount > 1) pai.append(lista);
}
