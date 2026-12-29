import type { Item } from '../progression/itens';
import { iconeDoItem } from './icones';

const selos: Record<number, [string, string, string]> = {
  19: ['#eac484', 'M25 3A6 6 0 1 0 25 15V34Q16 36 12 28L18 27 5 15 4 33 9 30Q12 43 27 44L43 27 34 29 30 35V14A6 6 0 0 0 25 3Z', 'M25 6A3 3 0 1 0 26 6Z'],
  48: ['#c086ff', 'M24 2L14 18 21 24 10 45 31 27 26 19 40 6 27 12ZM8 11L13 18 3 27ZM39 23L33 37 44 30Z', 'M31 13L19 23 24 23 17 36 28 26 24 19Z'],
  51: ['#91f4ff', 'M4 5Q15 14 35 12L45 20 29 19 37 23 26 26 31 30 21 31 26 39Q5 35 4 5Z', 'M9 13L28 16 12 18 24 23 13 22Z'],
  0: ['#ff8140', 'M7 5L18 11 15 3 28 12 39 8 35 17 45 26 37 33 30 27 22 28 29 33 17 42 4 41 12 35 4 33 13 26 5 23 14 19Z', 'M24 16L32 20 26 22ZM10 39L19 31 21 34ZM34 24L40 26 38 28Z'],
  1: ['#72dcff', 'M24 2L32 20 24 40 16 20ZM3 12L14 17 19 34 9 26ZM45 12L34 17 29 34 39 26ZM4 39L13 32 22 43ZM44 39L35 32 26 43Z', 'M24 6L24 21 18 20ZM24 21L30 20 24 34ZM6 16L12 19 14 25ZM42 16L36 19 34 25Z'],
  2: ['#dfa5ff', 'M24 3H37L27 18H37L14 45 20 26H11ZM9 6H18L11 17H4ZM37 26H46L34 39Z', 'M26 5H33L22 21H30L20 33 24 23H17Z'],
  3: ['#a2e34f', 'M8 22Q4 9 20 7Q38 5 39 21L34 31 29 32 27 39H17L15 32 10 31ZM5 3A3 3 0 1 0 6 3ZM43 6A3 3 0 1 0 44 6Z', 'M11 18L21 22Q18 30 12 24ZM34 18L24 22Q27 30 33 24ZM22 25L25 31H19Z'],
  9: ['#ff5873', 'M3 33Q6 3 36 6L45 17 34 15Q14 13 3 33ZM29 15L35 16 14 44 10 42ZM36 22Q47 36 36 37Q25 36 36 22Z', 'M7 23Q16 7 36 9L39 12Q19 8 7 23ZM36 27L34 33 32 31Z'],
};

export function iconeDePoder(familia: number, item: Item, botao: HTMLButtonElement) {
  const dados = selos[familia];
  if (!dados) return iconeDoItem(item);
  const [cor, forma, luz] = dados;
  botao.style.setProperty('--cor-elemento', cor);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of [forma, luz]) {
    const caminho = document.createElementNS(ns, 'path');
    caminho.setAttribute('fill', d === forma ? cor : familia === 3 || familia === 0 ? '#401931' : '#fff8ed');
    caminho.setAttribute('d', d);
    svg.append(caminho);
  }
  return svg;
}
