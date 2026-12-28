// 28/12/2026 (D-259): as duas interfaces de toque. A clássica é a de sempre; a em arco põe as skills em volta da
// ultimate, a vida embaixo no meio e os menus em medalhões. Os elementos são os mesmos nas duas (nada é remontado): a
// escolha é uma classe no corpo da página, lida só por hud-toque-arco.css, e por isso troca no meio da partida.

import { svgDoIcone } from '../data/icones';
import type { Preferencias } from '../plataforma/preferencias';

const CLASSE = 'toque-arco';
/** A área livre (sem os recortes da tela) em que o arco cabe no tamanho cheio, deitado e em pé. */
const DEITADO = { largura: 740, altura: 350 };
const EM_PE = { largura: 400, altura: 640 };
const ESCALA_MINIMA = 0.66;

/** O tamanho dos controles em arco: o que a pessoa escolheu, até onde a tela deixa sem um cobrir o outro. */
export function escalaDoArco(largura: number, altura: number, escolhida: number): number {
  const base = largura > altura ? DEITADO : EM_PE;
  const cabe = Math.min(largura / base.largura, altura / base.altura);
  return Math.max(ESCALA_MINIMA, Math.min(escolhida, cabe));
}

/** Liga a interface escolhida. Chamada ao montar a cena, ao mudar as Configurações e ao girar ou redimensionar a tela. */
export function aplicarInterfaceDeToque(toque: boolean, p: Pick<Preferencias, 'interfaceToque' | 'escalaInterface'>): void {
  const arco = toque && p.interfaceToque === 'arco';
  document.body.classList.toggle(CLASSE, arco);
  if (!arco) return;
  const raiz = document.documentElement;
  const css = getComputedStyle(raiz);
  const seguro = (lado: string) => parseFloat(css.getPropertyValue('--seguro-' + lado)) || 0;
  const escala = escalaDoArco(innerWidth - seguro('esq') - seguro('dir'), innerHeight - seguro('topo') - seguro('base'), p.escalaInterface);
  raiz.style.setProperty('--escala-arco', escala.toFixed(3));
}

/**
 * O medalhão do botão na interface em arco: o ícone e o nome embaixo. Ficam em atributos, que o CSS desenha: o texto do
 * botão continua de quem o escreve (o chat troca o dele a cada mensagem) e a clássica não muda.
 */
export function medalhaoNoArco<T extends HTMLElement>(botao: T, icone: string, nome: string): T {
  botao.dataset.medalhao = nome;
  botao.style.setProperty('--icone-medalhao', `url("data:image/svg+xml,${encodeURIComponent(svgDoIcone(icone, '#000'))}")`);
  return botao;
}
