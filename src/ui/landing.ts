// 21/12/2026: na web, a escadaria leva ao menu. O app instalado já abre nesse menu.
import capa from '../assets/dungeons-portal.webp';
import { t } from '../i18n';
import { ENDERECO_DO_MENU } from './menu';

export function mostrarLanding(raiz: HTMLElement): void {
  const tela = document.createElement('section');
  tela.className = 'portal-hero';
  tela.setAttribute('aria-labelledby', 'portal-titulo');

  const imagem = document.createElement('img');
  imagem.className = 'portal-capa';
  imagem.alt = '';
  imagem.fetchPriority = 'high';
  imagem.src = capa;

  const titulo = document.createElement('h1');
  titulo.id = 'portal-titulo';
  const segundaLinha = document.createElement('span');
  segundaLinha.textContent = t('landing.titulo2');
  titulo.append(t('landing.titulo1'), ' ', segundaLinha);

  const jogar = document.createElement('a');
  jogar.className = 'portal-jogar';
  jogar.href = ENDERECO_DO_MENU;
  jogar.textContent = t('landing.jogar');

  tela.append(imagem, titulo, jogar);
  raiz.replaceChildren(tela);
  document.title = t('app.titulo');
}
