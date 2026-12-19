import { indicadorDeEquipamento } from '../progression/equipar-auto';
// O loot do chão na tela do Mundo (06/12/2026, D-218):
// - a lista de loots próximos: os itens a até `coletaLoot.raioLista` células, com o ícone da mochila, o nome e a marca
//   do que está fora do filtro; tocar num deles pede à sala (`pegarLoot`), que confere a distância e a mochila;
// - passar o cursor sobre um loot mostra o que ele é (o nome, a quantidade e se o filtro o pega);
// - de tempos em tempos, a configuração de loot confere se a entidade tem o filtro (configurar-loot.ts).
// Só leitura do estado previsto; o que muda vai por comando.

import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { entraNoFiltro } from '../progression/filtro-loot';
import { COR_RARIDADE } from '../render/objetos';
import type { ConfiguracaoDeLoot } from './configurar-loot';
import { iconeDoItem } from './icones';

const PASSO_MS = 250;
const MAX_NA_LISTA = 8;

export interface OpcoesDoLootProximo {
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  idLocal: string;
  emitir: (c: Comando) => void;
  celulaDoCursor: () => Celula | null;
  raiz: HTMLElement;
  config: ConfiguracaoDeLoot;
}

const chebyshev = (a: Celula, b: Celula): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const corCss = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

export function criarLootProximo(o: OpcoesDoLootProximo): { destruir: () => void } {
  const { ctx } = o;
  const painel = document.createElement('div');
  painel.className = 'loot-proximo';
  painel.setAttribute('aria-label', t('loot.proximos'));
  painel.hidden = true;
  const dica = document.createElement('div');
  dica.className = 'dica-loot';
  dica.hidden = true;
  o.raiz.append(painel, dica);
  let mouse: { x: number; y: number } | null = null;
  const aoMover = (ev: PointerEvent) => { mouse = { x: ev.clientX, y: ev.clientY }; };
  window.addEventListener('pointermove', aoMover);
  let chaveDaLista = '';

  /** O jogador com o filtro da tela (o do servidor pode ainda não ter chegado). */
  const comFiltro = (j: Entidade): Entidade => ({ ...j, filtroLoot: o.config.filtro() });
  const nome = (obj: ObjetoNoMundo): string => {
    const item = obj.itemId ? ctx.conteudo.itens.get(obj.itemId) : undefined;
    return `${item?.nome ?? obj.itemId ?? ''}${obj.valor > 1 ? ` ×${String(obj.valor)}` : ''}`;
  };
  const pega = (j: Entidade, obj: ObjetoNoMundo): boolean => {
    const item = obj.itemId ? ctx.conteudo.itens.get(obj.itemId) : undefined;
    return !!item && entraNoFiltro(ctx, j, item, obj.ref);
  };

  const desenharLista = (j: Entidade, perto: readonly ObjetoNoMundo[]) => {
    const chave = (perto.length ? JSON.stringify(j.bolsa?.equipamento) : '') + perto.map((x) => `${x.objetoId}:${String(x.valor)}:${String(pega(j, x))}`).join('|');
    if (chave === chaveDaLista) return;
    chaveDaLista = chave;
    painel.hidden = perto.length === 0;
    const titulo = document.createElement('h3');
    titulo.textContent = t('loot.proximos');
    const linhas = perto.map((obj) => {
      const item = obj.itemId ? ctx.conteudo.itens.get(obj.itemId) : undefined;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'linha-loot';
      b.style.borderColor = corCss(COR_RARIDADE[item?.raridade ?? 'comum']);
      b.setAttribute('aria-label', t('loot.pegar', { nome: nome(obj) }));
      b.title = nome(obj); // 07/12/2026: o nome inteiro ao passar o mouse (a linha corta os longos).
      const texto = document.createElement('span');
      const comparacao = indicadorDeEquipamento(ctx, j, item).trim();
      texto.textContent = nome(obj);
      b.append(iconeDoItem(item?.icone ?? 'circulo', item), texto);
      if (comparacao) {
        const indicador = document.createElement('strong');
        indicador.textContent = comparacao;
        const detalhe = comparacao === '↑' ? 'Melhor que o equipado' : comparacao === '↓' ? 'Pior que o equipado' : 'Equivalente ao equipado';
        b.title += ' · ' + detalhe;
        b.setAttribute('aria-label', t('loot.pegar', { nome: b.title }));
        b.append(indicador);
      }
      if (!pega(j, obj)) {
        const fora = document.createElement('small');
        fora.textContent = t('loot.foraDoFiltro');
        b.append(fora);
      }
      b.addEventListener('click', () => { o.emitir({ t: 'pegarLoot', objetoId: obj.objetoId }); });
      return b;
    });
    painel.replaceChildren(titulo);
    if (perto.length > 1) {
      const todos = document.createElement('button');
      todos.type = 'button';
      todos.textContent = 'Pegar todos (' + String(perto.length) + ')';
      todos.onclick = () => { for (const obj of perto) o.emitir({ t: 'pegarLoot', objetoId: obj.objetoId }); };
      painel.append(todos);
    }
    painel.append(...linhas);
  };

  const desenharDica = (j: Entidade, estado: EstadoJogo) => {
    const c = o.celulaDoCursor();
    const obj = c && mouse ? estado.objetos.find((x) => x.x === c.x && x.y === c.y && (x.tipo === 'item' || x.tipo === 'ouro')) : undefined;
    if (!obj || !mouse) { dica.hidden = true; return; }
    dica.textContent = obj.tipo === 'ouro' ? t('mundo.quadro.ouro', { ouro: obj.valor }) : `${nome(obj)}${pega(j, obj) ? '' : ` · ${t('loot.foraDoFiltro')}`}`;
    dica.style.left = `${String(mouse.x + 14)}px`;
    dica.style.top = `${String(mouse.y + 14)}px`;
    dica.hidden = false;
  };

  const passo = () => {
    const estado = o.estado();
    const eu = estado.entidades.find((e) => e.id === o.idLocal);
    o.config.sincronizar(eu);
    if (!eu) { painel.hidden = true; dica.hidden = true; return; }
    const j = comFiltro(eu);
    const raio = ctx.balance.coletaLoot.raioLista;
    const perto = estado.objetos
      .filter((x) => x.tipo === 'item' && x.itemId && chebyshev(x, eu) <= raio)
      .sort((a, b) => chebyshev(a, eu) - chebyshev(b, eu) || a.objetoId.localeCompare(b.objetoId))
      .slice(0, MAX_NA_LISTA);
    desenharLista(j, perto);
    desenharDica(j, estado);
  };
  const relogio = setInterval(passo, PASSO_MS);
  return {
    destruir: () => {
      clearInterval(relogio);
      window.removeEventListener('pointermove', aoMover);
      painel.remove();
      dica.remove();
    },
  };
}
