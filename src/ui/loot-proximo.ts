import { comSobrevida } from '../progression/sobrevida';
import { temFamiliaridade } from '../progression/armas';
import { origemDoSaque } from '../combat/posse';
import { indicadorDeEquipamento } from './comparacao-equipamento';
import { faixaSuperior } from './aviso';
// O loot do chão na tela do Mundo (06/12/2026, D-218):
// - a lista de loots próximos: os itens a até `coletaLoot.raioLista` células, com o ícone do chão, o nome e a marca
//   do que está fora do filtro; tocar num deles pede à sala (`pegarLoot`), que confere a distância e a mochila;
// - passar o cursor sobre um loot mostra o que ele é (o nome, a quantidade e se o filtro o pega);
// - de tempos em tempos, a configuração de loot confere se a entidade tem o filtro (configurar-loot.ts).
// Só leitura do estado previsto; o que muda vai por comando.

import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { aliadoDoEscudo, noRaioDaFogueira } from '../mundo/selos';
import { ehDeAcampamento } from '../world/fogo-aceso';
import { entraNoFiltro } from '../progression/filtro-loot';
import { COR_RARIDADE } from '../render/objetos';
import type { ConfiguracaoDeLoot } from './configurar-loot';
import { icone, iconeDoItem } from './icones';

const PASSO_MS = 250;
const MAX_NA_LISTA = 8;

export interface OpcoesDoLootProximo {
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  idLocal: string;
  emitir: (c: Comando) => void;
  tocarObjeto: (id: string) => void;
  gerenciar?: (id: string) => void;
  celulaDoCursor: () => Celula | null;
  raiz: HTMLElement;
  config: ConfiguracaoDeLoot;
}

const chebyshev = (a: Celula, b: Celula): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const corCss = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** A referência do dono se repete entre regiões. Os IDs da caixa e do totem derivam do fogo local. */
function atalhosDoAcampamento({ tocarObjeto, gerenciar }: OpcoesDoLootProximo) {
  const el = document.createElement('div');
  el.className = 'atalhos-acampamento';
  el.hidden = true;
  const atalhos = (['caixa', 'gestao'] as const).map(tipo => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'botao-cabecalho';
    b.append(icone(tipo === 'caixa' ? 'bau' : 'runa'), tipo === 'caixa' ? 'Baú' : 'Gerenciar acampamento');
    b.onclick = () => { if (b.dataset.objeto) (tipo === 'gestao' && gerenciar ? gerenciar : tocarObjeto)(b.dataset.objeto); };
    el.append(b);
    return { b, tipo };
  });
  function atualizar(estado: EstadoJogo, eu?: Entidade) {
    const fogo = eu && !eu.morto && estado.objetos.find(x =>
      noRaioDaFogueira(x, eu) && ehDeAcampamento(x) && aliadoDoEscudo(estado, x, eu));
    if (el.hidden !== !fogo) el.hidden = !fogo;
    if (!fogo) return;
    for (const { b, tipo } of atalhos) {
      const id = tipo === 'gestao' ? fogo.objetoId : fogo.objetoId + '_caixa';
      if (b.dataset.objeto !== id) b.dataset.objeto = id;
      const ausente = tipo === 'caixa' && !estado.objetos.some(x => x.objetoId === id && x.tipo === tipo + '_acampamento');
      if (b.disabled !== ausente) b.disabled = ausente;
    }
  }
  return { el, atualizar };
}

export function criarLootProximo(o: OpcoesDoLootProximo): { destruir: () => void } {
  const { ctx } = o;
  const painel = document.createElement('div');
  painel.className = 'loot-proximo';
  painel.setAttribute('aria-label', t('loot.proximos'));
  painel.hidden = true;
  const dica = document.createElement('div');
  dica.className = 'dica-loot';
  dica.hidden = true;
  const centro = o.raiz.querySelector<HTMLElement>('.centro-topo');
  const atalhos = atalhosDoAcampamento(o);
  const acoes = document.createElement('div');
  const alternar = document.createElement('button');
  let expandido = false;
  let quantidade = 0;
  function atualizarResumo(total: number, abrir: boolean) {
    if (total === quantidade && abrir === expandido) return;
    quantidade = total;
    expandido = abrir;
    alternar.hidden = !total;
    alternar.setAttribute('aria-expanded', String(abrir));
    alternar.textContent = (abrir ? 'Fechar' : 'Ver loot') + ' (' + String(total) + ')';
    painel.hidden = !abrir;
  }
  if (centro) {
    acoes.className = 'acoes-proximas';
    alternar.className = 'botao-cabecalho alternar-loot';
    alternar.type = 'button';
    alternar.hidden = true;
    alternar.onclick = () => {
      atualizarResumo(quantidade, !expandido);
      if (expandido) {
        passo();
        painel.scrollTop = 0;
      }
    };
    acoes.append(atalhos.el, alternar);
    centro.prepend(acoes, painel);
  } else {
    faixaSuperior(o.raiz).append(atalhos.el);
    o.raiz.append(painel);
  }
  o.raiz.append(dica);
  let mouse: { x: number; y: number } | null = null;
  const aoMover = (ev: PointerEvent) => { mouse = ev.pointerType === 'touch' ? null : { x: ev.clientX, y: ev.clientY }; };
  window.addEventListener('pointermove', aoMover);
  let chaveDaLista = '';
  let avisos = new Map<string,string>();

  /** O jogador com o filtro da tela (o do servidor pode ainda não ter chegado). */
  const comFiltro = (j: Entidade): Entidade => ({ ...j, filtroLoot: o.config.filtro() });
  const nome = (obj: ObjetoNoMundo): string => {
    const item = obj.itemId ? ctx.conteudo.itens.get(obj.itemId) : undefined;
    return `${item?.nome ?? obj.itemId ?? ''}${comSobrevida(item, obj.ref) ? ' · Sobrevida' : ''}${obj.valor > 1 ? ` ×${String(obj.valor)}` : ''}`;
  };
  const pega = (j: Entidade, obj: ObjetoNoMundo): boolean => {
    const item = obj.itemId ? ctx.conteudo.itens.get(obj.itemId) : undefined;
    return !!item && entraNoFiltro(ctx, j, item, obj.ref);
  };

  const desenharLista = (j: Entidade, perto: ObjetoNoMundo[]) => {
    // Uma só avaliação do filtro por item, inclusive quando há muitos drops no mesmo ponto.
    const foraDoFiltro = new Set(perto.filter(obj => !pega(j, obj)));
    if (centro) perto.sort((a, b) => Number(foraDoFiltro.has(b)) - Number(foraDoFiltro.has(a)));
    const chave = (perto.length ? JSON.stringify([[...avisos],j.bolsa?.equipamento, j.bolsa?.atributosBase, j.nivel]) : '') + perto.map((x) => `${x.objetoId}:${String(x.valor)}:${String(foraDoFiltro.has(x))}`).join('|');
    if (painel.hidden !== (perto.length === 0)) painel.hidden = perto.length === 0;
    if (chave === chaveDaLista) return;
    chaveDaLista = chave;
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
      const indicador = indicadorDeEquipamento(ctx, j, item);
      texto.textContent = (avisos.get(obj.objetoId) ?? '')+nome(obj);
      b.append(iconeDoItem(item), texto);
      if (indicador) {
        b.title += ' · ' + indicador.title;
        b.setAttribute('aria-label', t('loot.pegar', { nome: b.title }));
        b.append(indicador);
      }
      if (foraDoFiltro.has(obj)) {
        const fora = document.createElement('small');
        fora.textContent = t('loot.foraDoFiltro');
        b.append(fora);
      }
      b.addEventListener('click', () => { o.emitir({ t: 'pegarLoot', objetoId: obj.objetoId }); });
      return b;
    });
    painel.replaceChildren(titulo, ...linhas);
    if (perto.length > 1) {
      const todos = document.createElement('button');
      todos.type = 'button';
      todos.textContent = 'Pegar todos (' + String(perto.length) + ')';
      todos.onclick = () => { for (const obj of perto) o.emitir({ t: 'pegarLoot', objetoId: obj.objetoId }); };
      if (centro) painel.append(todos);
      else titulo.after(todos);
    }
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
    atalhos.atualizar(estado, eu);
    if (!eu || eu.morto) {
      if (centro) atualizarResumo(0, false);
      painel.hidden = true;
      dica.hidden = true;
      return;
    }
    const origem = origemDoSaque(estado, eu);
    const raio = ctx.balance.coletaLoot.raioLista;
    const perto = estado.objetos.filter((x) => x.tipo === 'item' && x.itemId && chebyshev(x, origem) <= raio);
    avisos=new Map();
    if (perto.length && eu.bolsa) {
      const natural=temFamiliaridade(ctx,eu) ? null : ctx.conteudo.armas.naturalDaClasse.get(eu.bolsa.classeId);
      const destaque=o.config.destaque?.();
      if(natural || destaque) for (const x of perto) {
        const arma=x.itemId && ctx.conteudo.itens.get(x.itemId)?.arma;
        const familia=arma && ctx.conteudo.armas.familias.get(arma);
        if(familia && familia===natural) avisos.set(x.objetoId,'Afinidade · ');
        else if(familia && familia===destaque) avisos.set(x.objetoId,'Destaque · ');
      }
    }
    if (centro) {
      alternar.dataset.destaque=avisos.size?'sim':'nao';
      alternar.style.outline=avisos.size?'2px solid #eac078':'';
      atualizarResumo(perto.length, expandido && perto.length > 0);
      // No combate basta a contagem. Comparações e miniaturas só entram ao abrir a lista.
      if (!expandido) return;
    }
    const j = comFiltro(eu);
    perto.sort((a, b) => Number(avisos.has(b.objetoId))-Number(avisos.has(a.objetoId)) || chebyshev(a, origem) - chebyshev(b, origem) || a.objetoId.localeCompare(b.objetoId));
    desenharLista(j, centro ? perto : perto.slice(0, MAX_NA_LISTA));
    desenharDica(j, estado);
  };
  const relogio = setInterval(passo, PASSO_MS);
  return {
    destruir: () => {
      clearInterval(relogio);
      window.removeEventListener('pointermove', aoMover);
      painel.remove();
      acoes.remove();
      atalhos.el.remove();
      dica.remove();
    },
  };
}
