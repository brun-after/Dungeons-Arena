// O que a tela do Mundo ganhou em 06/12/2026 (D-218), num lugar só para o mundo-tela.ts não passar do limite: os
// botões « Acampamentos » (no lugar de « Acampar ») e « Loot » (com a engrenagem) do cabeçalho, o resumo dos acampamentos que a sala
// manda e, com a cena montada, a lista de loots próximos e o nome do loot sob o cursor.
// 07/12/2026: Missões, Acampamentos e Loot ficam num menu só do cabeçalho, que abre a lista ao passar o mouse.

import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo } from '../mundo/avisos';
import { fragmentosNaMochila } from '../mundo/painel-acampamentos';
import type { Reino } from '../mundo/reino';
import type { Cena } from './cena';
import { criarConfiguracaoDeLoot } from './configurar-loot';
import { criarLootProximo } from './loot-proximo';
import { criarPainelDeAcampamentos } from './painel-acampamentos';
import { criarPainelParty } from './painel-party';
import { medalhaoNoArco } from './interface-toque';
import './loot-acampamentos.css';

export interface OpcoesAcampamentosELoot {
  marcar: (r: import('../mundo/painel-acampamentos').ResumoDeAcampamento) => void;
  ctx: ContextoSimulacao;
  reino: Reino;
  enviar: (a: AcaoDoMundo) => void;
  emitir: (c: Comando) => void;
  euAgora: () => Entidade | undefined;
  lugarAgora: () => string;
  camada: HTMLElement;
  /** O diário das missões aceitas. */
  abrirMissoes: () => void;
  abrirCampanha: () => void;
  abrirAmigos?: () => void;
}

export interface AcampamentosELoot {
  detalhe: (destino: string) => void;
  party: ReturnType<typeof criarPainelParty>;
  /** O menu suspenso do cabeçalho (Missões, Acampamentos e Loot). */
  jornada: import('./atalhos-jornada').BotoesJornada;
  botoes: HTMLElement[];
  receber: (a: Extract<AvisoDoMundo, { tipo: 'acampamentos' }>) => void;
  ligar: (c: Cena, estado: () => EstadoJogo, idLocal: string) => void;
  destruir: () => void;
}

export function criarAcampamentosELoot(o: OpcoesAcampamentosELoot): AcampamentosELoot {
  const ui = () => o.camada.querySelector<HTMLElement>('.camada-ui') ?? o.camada;
  const party = criarPainelParty(o);
  const painel = criarPainelDeAcampamentos({
    marcar: o.marcar, enviar: o.enviar,
    nomeDaRegiao: (id) => o.reino.regioes.find((r) => r.id === id)?.nome ?? id,
    fragmentos: () => { const e = o.euAgora(); return e ? fragmentosNaMochila(e) : 0; },
    custo: o.ctx.balance.mundo.portalTemporario.fragmentosAcampamento,
    regiaoAqui: () => { const l = o.lugarAgora(); return l.startsWith('regiao:') ? l.slice('regiao:'.length) : null; },
    podeAcampar: () => !!o.ctx.fase.exterior && o.lugarAgora().startsWith('regiao:'),
  });
  const config = criarConfiguracaoDeLoot({
    personagem: () => o.euAgora()?.bolsa?.personagemId || 'local',
    nivel: () => o.euAgora()?.nivel ?? 1, // D-228: a faixa de níveis dita em níveis
    regras: o.ctx.balance.coletaLoot,
    emitir: o.emitir,
    raiz: ui,
  });
  const campanha=Object.assign(document.createElement('button'),{type:'button',className:'botao-cabecalho',textContent:'Missão do Reino',title:'O Último Sino',onclick:o.abrirCampanha});
  const missoes = Object.assign(document.createElement('button'), { type: 'button', className: 'botao-cabecalho', textContent: t('diarioMissoes.botao'), title: t('diarioMissoes.dica'), onclick: o.abrirMissoes });
  let lista: { destruir: () => void } | null = null;
  return {
    party,
    detalhe: painel.detalhe,
    jornada: { missoes, party: party.botao, acampamentos: painel.botao, loot: config.botao },
    botoes: [menuSuspenso(t('menuMundo.botao'), t('menuMundo.dica'), [
      [missoes, 'Acompanhar objetivos e entregas'],
      [campanha, 'O Último Sino · acompanhar a campanha'],
      [party.botao, 'Formar um grupo e lançar desafios'],
      [painel.botao, 'Montar, mover ou visitar o acampamento'],
      [config.botao, 'Escolher o que coletar automaticamente'],
    ])],
    receber: painel.receber,
    ligar: (c, estado, idLocal) => {
      lista?.destruir();
      lista = criarLootProximo({ ctx: o.ctx, estado, idLocal, emitir: o.emitir, tocarObjeto: c.tocarObjeto, gerenciar: objetoId => { o.enviar({ a: 'gerenciar', objetoId }); }, celulaDoCursor: c.celulaDoCursor, raiz: ui(), config });
    },
    destruir: () => {
      party.destruir();
      lista?.destruir();
      lista = null;
    },
  };
}

/**
 * 07/12/2026: um botão do cabeçalho com uma lista suspensa: abre ao passar o mouse (ou com o foco) e, no toque, a
 * cada clique; escolher um item fecha a lista.
 */
function menuSuspenso(rotulo: string, dica: string, opcoes: readonly [HTMLElement, string][]): HTMLElement {
  const menu = document.createElement('div');
  menu.className = 'menu-suspenso';
  const abrir = Object.assign(document.createElement('button'), { type: 'button', className: 'botao-cabecalho', textContent: rotulo, title: dica });
  medalhaoNoArco(abrir, 'mapa', rotulo);
  abrir.setAttribute('aria-haspopup', 'true');
  abrir.setAttribute('aria-expanded', 'false');
  const lista = document.createElement('div');
  lista.className = 'lista-suspensa';
  lista.setAttribute('role', 'menu');
  let fixado = false;
  const marcar = (aberto: boolean) => {
    if (!aberto) fixado = false;
    menu.classList.toggle('aberto', aberto);
    abrir.setAttribute('aria-expanded', String(aberto));
  };
  const itens = opcoes.map(([item]) => item);
  for (const [item, ajuda] of opcoes) {
    item.setAttribute('aria-label', item.getAttribute('aria-label') ?? item.textContent.trim());
    item.append(Object.assign(document.createElement('small'), { textContent: ajuda }));
    item.setAttribute('role', 'menuitem');
    item.addEventListener('click', () => {
      marcar(false);
      if (document.activeElement instanceof HTMLElement && menu.contains(document.activeElement)) document.activeElement.blur();
    });
  }
  abrir.addEventListener('click', () => { fixado = !fixado; marcar(fixado); });
  // Em telas de toque o navegador pode sintetizar uma entrada de mouse ao fechar um diálogo.
  menu.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse' && matchMedia('(hover: hover)').matches) marcar(true);
  });
  menu.addEventListener('pointerleave', e => {
    // Depois do clique, cruzar outro botão na diagonal não deve fechar a lista.
    if (e.pointerType === 'mouse' && !fixado && !lista.contains(document.activeElement)) marcar(false);
  });
  menu.addEventListener('keydown', e => {
    if (!['ArrowDown', 'ArrowUp', 'Escape', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') { fixado = false; marcar(false); abrir.focus(); return; }
    marcar(true);
    const i = itens.findIndex(item => item === document.activeElement);
    const indice = e.key === 'Home' ? 0 : e.key === 'End' ? itens.length - 1
      : e.key === 'ArrowUp' ? (i <= 0 ? itens.length - 1 : i - 1) : (i + 1) % itens.length;
    itens[indice]?.focus();
  });
  menu.addEventListener('focusout', (ev) => { if (!(ev.relatedTarget instanceof Node && menu.contains(ev.relatedTarget))) marcar(false); });
  lista.append(...itens);
  menu.append(abrir, lista);
  return menu;
}
