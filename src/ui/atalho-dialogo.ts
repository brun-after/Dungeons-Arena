import { normalizarCodigo, type AcaoTeclado } from '../input/atalhos';
import { lerPreferencias } from '../plataforma/preferencias';

/** Só o diálogo com foco responde. Fechar pelo atalho tem o mesmo efeito do X. */
export function fecharComAtalho(el: HTMLDialogElement, acao: AcaoTeclado, fechar: () => void) {
  el.addEventListener('keydown', ev => {
    if (ev.defaultPrevented || ev.isComposing || !el.open) return;
    if (ev.target instanceof HTMLElement && ev.target.closest('input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable]')) return;
    const codigo = normalizarCodigo(ev.code);
    if (codigo !== lerPreferencias().atalhos[acao]) return;
    if ((ev.ctrlKey && codigo !== 'ControlLeft') || (ev.altKey && codigo !== 'AltLeft') || (ev.metaKey && codigo !== 'MetaLeft')) return;
    // Não deixar o jogo receber a mesma tecla e reabrir o painel.
    ev.stopPropagation();
    ev.preventDefault();
    if (!ev.repeat) fechar();
  });
}
