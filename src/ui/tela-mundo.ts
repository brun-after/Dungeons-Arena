import { t } from '../i18n';

export function telaMundo(raiz: HTMLElement, voltarAoMenu: () => HTMLElement): HTMLElement {
  raiz.textContent = '';
  const el = document.createElement('section');
  el.className = 'tela-menu tela-mundo';
  const h = document.createElement('h1');
  h.textContent = t('mundo.titulo');
  const sub = document.createElement('p');
  sub.className = 'subtitulo-menu';
  sub.textContent = t('mundo.subtitulo');
  const voltar = voltarAoMenu();
  voltar.classList.add('voltar-selecao');
  el.append(voltar, h, sub);
  raiz.append(el);
  return el;
}
