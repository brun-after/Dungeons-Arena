import { icone } from './icones';
export { grauVisivel } from '../progression/insignia';

export function seloFerreiro(grau: number) {
  const selo = document.createElement('span');
  const texto = ['', 'I', 'II', 'III', 'IV', 'V'][grau] ?? '';
  selo.title = 'Ferreiro · Grau ' + texto;
  selo.setAttribute('aria-label', selo.title);
  selo.setAttribute('role', 'img');
  selo.className = 'insignia-ferreiro';
  selo.append(icone('martelo'), texto);
  return selo;
}
