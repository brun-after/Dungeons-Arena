import { poderDoEquipamento, poderesEquipamento } from '../progression/poderes-equipamento';
import { golpeNasMaosDe } from '../combat/arremesso';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { textoDaPeca } from './texto-da-peca';
import type { ContextoSimulacao } from '../core/contexto';
import { t, type ChaveTexto } from '../i18n';
import { multiplicadoresDoItem } from '../progression/derivados';
import { NOMES_ATRIBUTOS, type Item } from '../progression/itens';
import { nomeDoAtributo } from './dica-atributo';

/**
 * Marco 18 (D-069): a moldura do ícone segue a forma (gema na Épica, brilho na Lendária, coroa na Última) e a cor do
 * elemento, se houver.
 */
export function molduraDoItem(item: Item | undefined): string {
  if (!item) return 'icone-item';
  // Marco 53 (D-203): a aura do ícone na cor da raridade.
  const classes = ['icone-item', `aura-${item.raridade}`];
  if (item.tipo === 'equipamento') classes.push('equipamento-ilustrado');
  if (item.forma) classes.push(`forma-${item.forma}`);
  if (item.elemento) classes.push(`elemento-${item.elemento}`);
  return classes.join(' ');
}

/** "FOR +2 · CON +10% · DEF +1" */
/** Marco 27 (D-126): a arma diz a família e o básico dela (o nome da variação). D-251: nas mãos da classe de quem lê. */
export function armaDoItem(ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, item: Item, classeId?: string): { familia: string; basico: string } | undefined {
  const arma = item.arma ? ctx.conteudo.armas.armas.get(item.arma) : undefined;
  const basico = arma ? resolverHabilidade(ctx, golpeNasMaosDe(ctx.conteudo.armas.arremesso, classeId, arma.basico))?.nome : undefined;
  return arma && basico ? { familia: t(`familiaArma.${arma.familia}` as ChaveTexto), basico } : undefined;
}

export function resumoDoItem(item: Item, arma?: { familia: string; basico: string }, classeDoLeitor?: string, balance?: ContextoSimulacao['balance']): string {
  const partes: string[] = [];
  if (arma) partes.push(t('mochila.basicoDaArma', { familia: arma.familia, basico: arma.basico }));
  for (const nome of NOMES_ATRIBUTOS) {
    const b = item.bonusAtributos[nome];
    if (!b) continue;
    const sinal = b.valor >= 0 ? '+' : '';
    partes.push(`${nomeDoAtributo(nome, classeDoLeitor, true)} ${sinal}${b.valor}${b.modo === 'pct' ? '%' : ''}`);
  }
  if (item.bonusDefesa !== 0) partes.push(`${t('atributoCurto.defesa')} ${item.bonusDefesa > 0 ? '+' : ''}${item.bonusDefesa}`);
  // Marco 28 (D-127): o multiplicador do item (cresce com o nível e a raridade).
  const m = balance ? multiplicadoresDoItem(item, balance) : null;
  if (m && m.danoPct > 0) partes.push(t('item.danoPct', { v: m.danoPct }));
  if (m && m.defesaPct > 0) partes.push(t('item.defesaPct', { v: m.defesaPct }));
  if (item.tipo !== 'equipamento') partes.push(item.descricao);
  // Marco 18 (D-069): a forma e o que a Lendária/Última faz.
  if (item.forma) partes.unshift(t(`forma.${item.forma}` as ChaveTexto));
  if (item.forma && item.descricao) partes.push(item.descricao);
  // Marco 46 (D-189): o propósito, o estilo e os efeitos da peça de armadura.
  if (item.peca) partes.push(textoDaPeca(item.peca));
  const poder = poderDoEquipamento(item);
  if (poder) partes.push(poderesEquipamento[poder].texto);
  return partes.join(' · ');
}
