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
import './loot-acampamentos.css';

export interface OpcoesAcampamentosELoot {
  ctx: ContextoSimulacao;
  reino: Reino;
  enviar: (a: AcaoDoMundo) => void;
  emitir: (c: Comando) => void;
  euAgora: () => Entidade | undefined;
  lugarAgora: () => string;
  camada: HTMLElement;
  /** O diário das missões aceitas. */
  abrirMissoes: () => void;
  abrirAmigos?: () => void;
}

export interface AcampamentosELoot {
  party: ReturnType<typeof criarPainelParty>;
  /** O menu suspenso do cabeçalho (Missões, Acampamentos e Loot). */
  botoes: HTMLElement[];
  receber: (a: Extract<AvisoDoMundo, { tipo: 'acampamentos' }>) => void;
  ligar: (c: Cena, estado: () => EstadoJogo, idLocal: string) => void;
  destruir: () => void;
}

export function criarAcampamentosELoot(o: OpcoesAcampamentosELoot): AcampamentosELoot {
  const ui = () => o.camada.querySelector<HTMLElement>('.camada-ui') ?? o.camada;
  const party = criarPainelParty(o);
  const painel = criarPainelDeAcampamentos({
    enviar: o.enviar,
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
  const missoes = Object.assign(document.createElement('button'), { type: 'button', className: 'botao-cabecalho', textContent: t('diarioMissoes.botao'), title: t('diarioMissoes.dica'), onclick: o.abrirMissoes });
  let lista: { destruir: () => void } | null = null;
  return {
    party,
    botoes: [menuSuspenso(t('menuMundo.botao'), t('menuMundo.dica'), [missoes, party.botao, painel.botao, config.botao])],
    receber: painel.receber,
    ligar: (c, estado, idLocal) => {
      lista?.destruir();
      lista = criarLootProximo({ ctx: o.ctx, estado, idLocal, emitir: o.emitir, celulaDoCursor: c.celulaDoCursor, raiz: ui(), config });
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
function menuSuspenso(rotulo: string, dica: string, itens: readonly HTMLElement[]): HTMLElement {
  const menu = document.createElement('div');
  menu.className = 'menu-suspenso';
  const abrir = Object.assign(document.createElement('button'), { type: 'button', className: 'botao-cabecalho', textContent: rotulo, title: dica });
  abrir.setAttribute('aria-haspopup', 'true');
  abrir.setAttribute('aria-expanded', 'false');
  const lista = document.createElement('div');
  lista.className = 'lista-suspensa';
  lista.setAttribute('role', 'menu');
  const marcar = (aberto: boolean) => {
    menu.classList.toggle('aberto', aberto);
    abrir.setAttribute('aria-expanded', String(aberto));
  };
  for (const item of itens) {
    item.setAttribute('role', 'menuitem');
    item.addEventListener('click', () => {
      marcar(false);
      if (document.activeElement instanceof HTMLElement && menu.contains(document.activeElement)) document.activeElement.blur();
    });
  }
  abrir.addEventListener('click', () => { marcar(!menu.classList.contains('aberto')); });
  menu.addEventListener('mouseleave', () => { marcar(false); });
  menu.addEventListener('focusout', (ev) => { if (!(ev.relatedTarget instanceof Node && menu.contains(ev.relatedTarget))) marcar(false); });
  lista.append(...itens);
  menu.append(abrir, lista);
  return menu;
}
