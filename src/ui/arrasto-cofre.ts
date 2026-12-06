// Arrastar um item de um inventário ao outro na janela do baú e do banco (06/12/2026, D-217). Feito com eventos de
// ponteiro (e não com o arrastar do HTML), para valer no mouse e no toque: o item só começa a ir depois de alguns
// pixels (antes disso é um clique), um fantasma com o ícone segue o dedo e a coluna de destino acende. Soltar na
// outra coluna leva a pilha inteira; soltar em qualquer outro lugar desiste.

const LIMIAR_PX = 6;

export interface Arrastavel<L extends string> {
  /** O botão da casa e o lado de onde ele sai. */
  el: HTMLElement;
  lado: L;
  /** O que acontece ao soltar na coluna do outro lado. */
  soltar: () => void;
}

/** Liga o arrasto numa casa. `colunaDe` diz de que lado é a coluna sob o ponteiro (null fora delas). */
export function tornarArrastavel<L extends string>(a: Arrastavel<L>, colunaDe: (alvo: Element | null) => { lado: L; el: HTMLElement } | null): void {
  // O ícone é uma imagem: sem isto o navegador começa o arrasto dele e cancela o ponteiro.
  a.el.addEventListener('dragstart', (ev) => { ev.preventDefault(); });
  for (const img of a.el.querySelectorAll('img')) img.draggable = false;
  a.el.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const x0 = ev.clientX, y0 = ev.clientY;
    let fantasma: HTMLElement | null = null;
    let alvo: HTMLElement | null = null;
    const acender = (novo: HTMLElement | null) => {
      if (alvo === novo) return;
      alvo?.classList.remove('alvo-arrasto');
      alvo = novo;
      alvo?.classList.add('alvo-arrasto');
    };
    const mover = (e: PointerEvent) => {
      if (!fantasma) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < LIMIAR_PX) return;
        fantasma = a.el.cloneNode(true) as HTMLElement;
        fantasma.classList.add('fantasma-arrasto');
        fantasma.removeAttribute('data-chave');
        fantasma.style.width = `${String(a.el.offsetWidth)}px`;
        fantasma.style.height = `${String(a.el.offsetHeight)}px`;
        document.body.append(fantasma);
        a.el.classList.add('arrastando');
      }
      fantasma.style.left = `${String(e.clientX - a.el.offsetWidth / 2)}px`;
      fantasma.style.top = `${String(e.clientY - a.el.offsetHeight / 2)}px`;
      const col = colunaDe(document.elementFromPoint(e.clientX, e.clientY));
      acender(col && col.lado !== a.lado ? col.el : null);
    };
    const fim = (e: PointerEvent) => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      if (!fantasma) return;
      fantasma.remove();
      a.el.classList.remove('arrastando');
      const solto = e.type === 'pointerup' && alvo !== null;
      acender(null);
      // O clique que vem depois do arrasto não escolhe o item.
      const engolir = (c: Event) => { c.stopImmediatePropagation(); c.preventDefault(); };
      a.el.addEventListener('click', engolir, { once: true, capture: true });
      setTimeout(() => { a.el.removeEventListener('click', engolir, { capture: true }); }, 0);
      if (solto) a.soltar();
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  });
}
