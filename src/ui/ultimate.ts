// Botão da ultimate (marco 24, 24/10/2026, D-094): o anel mostra a carga do medidor e acende cheio; a tecla é `R`.
// Sem par nas teclas 1 e 2, fica apagado com o motivo na dica. Dispara no pointerdown, como os botões de ação (D-014).

import { t } from '../i18n';
import { icone } from './icones';
import { gravura } from './gravuras/icone';

export interface BotaoUltimate {
  elemento: HTMLButtonElement;
  /** `fracao` da carga em [0, 1]; `nome` da ultimate do par (null: sem par); `fonte`, a habilidade da dupla (D-175);
   *  `obra`, a máquina do Artífice em campo: o anel mostra o tempo dela e a dica, o que a tecla faz (D-239). */
  atualizar: (fracao: number, nome: string | null, fonte?: import('./gravuras/plano').Fonte, obra?: { fracao: number; rotulo: string; resta: string } | null) => void;
}

export function criarBotaoUltimate(aoUsar: () => void): BotaoUltimate {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'botao-ultimate';
  b.dataset.testid = 'ultimate';
  const anel = document.createElement('span');
  anel.className = 'anel-carga';
  anel.setAttribute('aria-hidden', 'true');
  const tecla = document.createElement('span');
  tecla.className = 'tecla';
  tecla.textContent = 'R';
  let simbolo: Element = icone('coroa');
  let iconeAtual = 'coroa';
  const resta = document.createElement('span');
  resta.className = 'resta-obra';
  resta.hidden = true;
  b.append(anel, simbolo, tecla, resta);
  b.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    aoUsar();
  });
  b.addEventListener('click', (ev) => {
    if (ev.detail === 0) aoUsar();
  });
  let ultimo = '';
  return {
    elemento: b,
    atualizar: (carga, nome, fonte, obra) => {
      const fracao = obra?.fracao ?? carga;
      const iconeId = fonte?.id ?? 'coroa';
      // A carga muda a cada quadro, mas a arte permanece até a próxima troca de dupla.
      if (iconeId !== iconeAtual) {
        iconeAtual = iconeId;
        const novo = fonte ? gravura(fonte) : icone('coroa');
        simbolo.replaceWith(novo);
        simbolo = novo;
      }
      const pct = Math.round(Math.max(0, Math.min(1, fracao)) * 100);
      const chave = `${pct}/${nome ?? ''}/${obra?.rotulo ?? ''}/${obra?.resta ?? ''}`;
      if (chave === ultimo) return;
      ultimo = chave;
      b.style.setProperty('--carga', String(pct / 100));
      b.classList.toggle('cheia', !obra && pct >= 100 && nome !== null);
      b.classList.toggle('em-campo', !!obra);
      resta.hidden = !obra;
      resta.textContent = obra?.resta ?? '';
      b.classList.toggle('sem-par', nome === null);
      b.dataset.carga = String(pct);
      const rotulo = obra ? obra.rotulo : nome === null ? t('ultimate.semPar') : pct >= 100 ? t('ultimate.pronta', { nome }) : t('ultimate.carregando', { nome, pct });
      b.setAttribute('aria-label', rotulo);
      b.title = rotulo;
    },
  };
}
