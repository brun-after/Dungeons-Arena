import { arteDaObra } from './arte-oficios';
// Ícones na interface (ajuste de 16/10/2026, D-067): monta o SVG de um ícone do conjunto (data/icones.ts). A cor vem
// do texto (`currentColor`), o tamanho do CSS (1em por padrão). Os desenhos são constantes do código, não entrada do
// jogador; mesmo assim o id é conferido e um id desconhecido vira o ícone genérico.

import { desenhoEquipado, estiloDoEquipamento } from '../data/desenho-equipado';
import { hashTexto } from '../core/rng';
import type { Item } from '../progression/itens';
import { grauDe } from '../progression/graus';
import { modeloDaArma3d, TOMOS, tomoFechado } from '../render/equipamento-3d';
import elementos from '../data/elementos.json';
import { svgDoItem } from '../data/arte-item';
import { ehIcone, ICONES, mioloDaMagia } from '../data/icones';
import { ehSigilo, mioloDoSigilo } from '../data/sigilos';
import { miniaturaDoLoot } from './miniatura-loot';

export { svgDoIcone } from '../data/icones';

const SVG = 'http://www.w3.org/2000/svg';

/** O miolo SVG de um ícone; desconhecido usa `circulo`. */
export function desenhoDoIcone(id: string): string {
  return ehIcone(id) ? ICONES[id] : ICONES.circulo;
}

/** Um `<svg>` pronto para a interface (decorativo: quem usa dá o rótulo ao botão). */
export function icone(id: string, classe = 'icone'): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  // D-175 (15/11/2026): o sigilo (skill comum e ultimate) é colorido e tem a caixa dele.
  const magia = mioloDaMagia(id);
  if (magia || ehSigilo(id)) {
    svg.setAttribute('viewBox', '0 0 48 48');
    svg.setAttribute('class', `${classe} sigilo`);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    // Constante do código (data/sigilos.ts), não texto de usuário.
    svg.innerHTML = magia ?? mioloDoSigilo(id);
    return svg;
  }
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', classe);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  // Constante do código (data/icones.ts), não texto de usuário.
  svg.innerHTML = desenhoDoIcone(id).replace(/class="F"/g, 'fill="currentColor"');
  return svg;
}

/** Um botão só com ícone (o rótulo vai em `aria-label` e `title`). */
export function comIcone(el: HTMLElement, id: string, texto?: string): HTMLElement {
  el.textContent = '';
  el.append(icone(id));
  if (texto) {
    const s = document.createElement('span');
    s.className = 'rotulo-icone';
    s.textContent = texto;
    el.append(s);
  }
  return el;
}

const miniaturas = import.meta.glob<string>('../assets/personagens/armas/*.webp', { eager: true, import: 'default', query: '?url' });
const miniatura = (modelo: string) => miniaturas[`../assets/personagens/armas/${modelo}.webp`];
const ilustracoes = import.meta.glob<string>('../assets/inventario/*.webp', { eager: true, import: 'default', query: '?url' });
const ilustracao = (nome: string) => ilustracoes[`../assets/inventario/${nome}.webp`];
const formas = import.meta.glob<string>('../assets/inventario/formas/*.webp', { eager:true, import:'default', query:'?url' });
function ilustracaoEquipada(item: Item) {
  if (item.obra) return arteDaObra(item.obra);
  const chave=desenhoEquipado(item);
  const [base]=chave.split('~');
  const estilo=estiloDoEquipamento(item);
  const versao=item.base && item.forma==='comum' ? chave+'~comum' : chave;
  const nome=chave.startsWith('arma-')?versao+'~'+estilo:versao;
  return formas[`../assets/inventario/formas/${nome}.webp`] ?? ilustracao(base ?? chave);
}

/** Vários itens têm o mesmo símbolo. A arte do chão e dos menus é escolhida pelo ID do item. */
export function iconeDoItem(item: Item | undefined, reserva = 'circulo'): HTMLElement {
  const miniatura = item && miniaturaDoLoot(item.id);
  if (!miniatura) return imagemAvulsaDoItem(item, reserva);
  if (item.tipo === 'equipamento') miniatura.classList.add('arte-equipamento');
  return miniatura;
}

/** Equipamentos gerados e itens sem recorte ainda precisam de uma imagem decodificável pelo chão. */
export function imagemAvulsaDoItem(item: Item | undefined, reserva = 'circulo'): HTMLImageElement {
  const id = item?.icone ?? reserva;
  const img = document.createElement('img');
  img.className = 'icone';
  img.alt = '';
  const equipamento = item?.tipo === 'equipamento' ? item : undefined;
  const arte = equipamento && ilustracaoEquipada(equipamento);
  if (arte) {
    img.src = arte;
    img.classList.add('arte-equipamento');
    return img;
  }
  const grau = grauDe(equipamento?.raridade, equipamento?.forma);
  const cor = elementos.elementos.find(e => e.id === equipamento?.elemento)?.cor;
  const arma = equipamento?.arma ?? (equipamento?.icone === 'escudo' ? 'escudo' : undefined);
  if (arma && typeof CSS !== 'undefined' && CSS.supports('object-view-box', 'inset(0 50% 0 0)')) {
    const modelo = modeloDaArma3d(arma, nome => !!miniatura(nome));
    const url = miniatura(TOMOS.has(modelo) ? tomoFechado(modelo) : modelo);
    if (url) {
      img.src = url;
      img.style.setProperty('object-view-box', `inset(0 ${(5 - grau) * 100 / 6}% 0 ${grau * 100 / 6}%)`);
      img.style.objectFit = 'contain';
      if (cor) img.style.filter = `drop-shadow(0 0 1px ${cor})`;
      return img;
    }
  }
  const familia = equipamento?.peca?.estilo ?? equipamento?.estilo;
  const estilo = familia ?? (equipamento ? ['colorida','medieval','arcana'][hashTexto(equipamento.id) % 3] : undefined);
  const corte = estilo === 'simples' || estilo === 'meme' ? undefined : estilo;
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDoItem(id === 'manto' && equipamento?.slotPadrao === 'capa' ? 'capa' : id, 64, equipamento ? grau : undefined, cor, corte))}`;
  return img;
}
