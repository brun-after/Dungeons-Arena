// Seletor rápido da barra de habilidades (ajuste de 16/10/2026, D-067): o clique direito (PC) ou o toque longo
// (celular) num botão da barra, ou o botão "+" de uma tecla livre, abre esta lista com as habilidades ativas
// conhecidas. Escolher uma põe na tecla (o núcleo troca de lugar se ela já estava em outra); "Tirar" esvazia a tecla.

import type { Habilidade } from '../combat/habilidades';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { blocoDeBonus } from './bonus-habilidade';
import { icone } from './icones';
import { gravura } from './gravuras/icone';
import { conteudoDaLeitura } from './leitura-habilidade';
import { elemento } from './menu-acessivel';
import { classeDaHabilidade, comRuna } from './runa-dom';

export interface SeletorBarra {
  abrir: (slot: number, jogador: Entidade, opcoes: readonly Habilidade[], ancora: HTMLElement) => void;
  fechar: () => void;
  aberto: () => boolean;
}

export function criarSeletorBarra(raiz: HTMLElement, ctx: ContextoSimulacao, aoEscolher: (slot: number, id: string | null) => void): SeletorBarra {
  const caixa = elemento('div', 'seletor-barra');
  caixa.hidden = true;
  raiz.append(caixa);

  const fechar = () => {
    caixa.hidden = true;
    caixa.textContent = '';
    document.removeEventListener('pointerdown', foraDaCaixa, true);
    document.removeEventListener('keydown', aoTecla, true);
  };
  const foraDaCaixa = (ev: PointerEvent) => {
    if (!caixa.contains(ev.target as Node)) fechar();
  };
  const aoTecla = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      fechar();
    }
  };

  const abrir: SeletorBarra['abrir'] = (slot, jogador, opcoes, ancora) => {
    fechar();
    const atual = jogador.bolsa?.barra[slot];
    const titulo = t('habilidades.escolherNaBarra', { n: slot + 1 });
    const lista = elemento('div', 'opcoes-seletor');
    lista.setAttribute('role', 'menu');
    lista.setAttribute('aria-label', titulo);
    const descricao = elemento('div', 'descricao-seletor');
    descricao.setAttribute('aria-live', 'polite');
    caixa.append(elemento('p', 'titulo-seletor', titulo), lista, descricao);

    // 22/12/2026: só a opção em foco ou sob o ponteiro monta a leitura intermediária do grimório.
    let exibida: Habilidade | undefined;
    const descrever = (h: Habilidade) => {
      if (h === exibida) return;
      exibida = h;
      descricao.replaceChildren(elemento('h3', 'titulo-descricao', h.nome));
      const bonus = blocoDeBonus(ctx, h, jogador.bolsa);
      if (bonus) descricao.append(bonus);
      conteudoDaLeitura(descricao, h, jogador, ctx, 1);
      descricao.scrollTop = 0;
    };
    const adicionar = (h: Habilidade | null) => {
      const b = elemento('button', 'opcao-seletor');
      b.type = 'button';
      b.setAttribute('role', 'menuitemradio');
      b.setAttribute('aria-checked', String(!!h && h.id === atual));
      b.dataset.chave = `barra-${h?.id ?? 'tirar'}`;
      if (h) {
        b.append(gravura(h), comRuna(elemento('span', '', h.nome), classeDaHabilidade(ctx.conteudo, h.id), 12));
        const mostrar = () => { descrever(h); };
        b.addEventListener('pointerenter', mostrar);
        b.addEventListener('focus', mostrar);
      } else {
        b.append(icone('fechar'), elemento('span', '', t('habilidades.tirarDaTecla', { n: slot + 1 })));
      }
      b.addEventListener('click', () => {
        aoEscolher(slot, h?.id ?? null);
        fechar();
      });
      lista.append(b);
    };
    for (const h of opcoes) adicionar(h);
    if (atual) adicionar(null);
    caixa.hidden = false;

    // A posição do botão está em pixels da tela, a do seletor segue a escala da interface.
    const r = ancora.getBoundingClientRect();
    const base = raiz.getBoundingClientRect();
    const escala = Number(getComputedStyle(caixa).zoom) || 1;
    const centro = (r.left + r.width / 2 - base.left) / escala;
    caixa.style.setProperty('--centro-tecla', `${centro}px`);
    caixa.style.setProperty('--base-seletor', `${Math.max(0, base.bottom - r.top) / escala + 8}px`);
    (lista.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? lista.querySelector('button'))?.focus();
    document.addEventListener('pointerdown', foraDaCaixa, true);
    document.addEventListener('keydown', aoTecla, true);
  };

  return { abrir, fechar, aberto: () => !caixa.hidden };
}
