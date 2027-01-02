// 06/12/2026: os movimentos da classe no grimório, como a carta da ultimate: o ícone, o nome, a tecla e o que cada um
// faz (o texto `movimento.<id>.texto`, o mesmo da dica dos botões do HUD). Só lê o estado.

import { movimentosDosBotoes, movimentosLiberados, type MovimentoDaClasse } from '../combat/movimento-classe';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { t, type ChaveTexto } from '../i18n';
import { gravura } from './gravuras/icone';
import { teclaDaAcao } from './nome-tecla';

const ACOES = ['movimento1', 'movimento2', 'movimento3'] as const;

export const nomeDoMovimento = (m: MovimentoDaClasse): string => t(`movimento.${m.id}` as ChaveTexto);
export const textoDoMovimento = (m: MovimentoDaClasse): string => t(`movimento.${m.id}.texto` as ChaveTexto);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function desenharMovimentos(corpo: HTMLElement, j: Entidade, ctx: ContextoSimulacao): void {
  const lista = movimentosLiberados(ctx, j);
  if (lista.length === 0) return;
  corpo.append(el('h3', 'subtitulo-modal', t('movimento.titulo')));
  // A tecla de quem está num botão agora.
  const botoes = movimentosDosBotoes(ctx, j).map((m) => m.id);
  const ul = el('ul', 'lista-itens');
  for (const m of lista) {
    const li = el('li', 'linha-item cartao-habilidade cartao-movimento');
    li.dataset.testid = `cartao-movimento-${m.id}`;
    const textos = el('div', 'textos-item');
    const titulo = el('strong', 'nome-item');
    titulo.append(gravura(m), ` ${nomeDoMovimento(m)}`);
    titulo.style.color = m.cor;
    const teclas = m.tipo === 'troca'
      ? [teclaDaAcao('movimento1'), teclaDaAcao('movimento2')]
      : [teclaDaAcao(ACOES[botoes.indexOf(m.id)] ?? null)];
    const tecla = m.tipo === 'jetpack'
      ? [teclas[0], teclaDaAcao('centralizar')].filter(Boolean).join(' / ')
      : teclas.every(Boolean) ? teclas.join(' e depois ') : '';
    if (tecla) titulo.append(el('span', 'grimorio-rank', tecla));
    textos.append(titulo, el('p', 'detalhe-item', textoDoMovimento(m)));
    li.append(textos);
    ul.append(li);
  }
  corpo.append(ul);
}
