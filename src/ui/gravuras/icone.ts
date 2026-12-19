import pequena from '../../assets/gravuras/matrizes-64.webp?url';
import grande from '../../assets/gravuras/matrizes-160.webp?url';
import { icone } from '../icones';
import { planoDaSkill, type Fonte, type Plano } from './plano';
import { pintarGravura } from './pintura';

type Pedido = { fonte: Fonte; detalhe: boolean };
const pedidos = new WeakMap<HTMLElement, Pedido>();
const fila = new Set<HTMLElement>();
const atlas = new Map<string, Promise<HTMLImageElement>>();
const miniaturas = new Map<string, HTMLCanvasElement>();
const detalhes = new Map<string, HTMLCanvasElement>();
let quadro = 0;
let observador: IntersectionObserver | undefined;

function folha(url: string) {
  let carga = atlas.get(url);
  if (!carga) {
    const img = new Image();
    img.src = url;
    carga = img.decode().then(() => img).catch((erro: unknown) => {
      atlas.delete(url);
      throw erro;
    });
    atlas.set(url, carga);
  }
  return carga;
}

function imprimir(plano: Plano, detalhe: boolean, img: HTMLImageElement, circular: boolean) {
  const cache = detalhe ? detalhes : miniaturas;
  const chave = JSON.stringify(plano) + (circular ? '/toque' : '');
  let desenho = cache.get(chave);
  if (desenho) cache.delete(chave);
  else desenho = pintarGravura(img, plano, circular);
  cache.set(chave, desenho);
  if (cache.size > (detalhe ? 16 : 256)) {
    const antiga = cache.keys().next().value;
    if (antiga !== undefined) cache.delete(antiga);
  }
  return desenho;
}

function enfileirar(el: HTMLElement, img: HTMLImageElement) {
  if (!el.isConnected || !pedidos.has(el)) return;
  folhas.set(el, img);
  fila.add(el);
  if (!quadro) quadro = requestAnimationFrame(imprimirLote);
}

const folhas = new WeakMap<HTMLElement, HTMLImageElement>();
function imprimirLote() {
  quadro = 0;
  const inicio = performance.now();
  for (const el of fila) {
    fila.delete(el);
    const pedido = pedidos.get(el);
    const img = folhas.get(el);
    if (!pedido || !img || !el.isConnected) continue;
    const plano = planoDaSkill(pedido.fonte);
    if (!plano) reserva(el);
    else {
      try {
        const circular = !!plano.material && !!el.closest('body.toque .botao-habilidade');
        const origem = imprimir(plano, pedido.detalhe, img, circular);
        const copia = document.createElement('canvas');
        copia.width = copia.height = origem.width;
        const ctx = copia.getContext('2d');
        if (!ctx) throw new Error('Canvas indisponível');
        ctx.drawImage(origem, 0, 0);
        el.replaceChildren(copia);
        el.classList.add('gravura-pronta');
        pedidos.delete(el);
      } catch {
        reserva(el);
      }
    }
    if (performance.now() - inicio >= 2) break;
  }
  if (fila.size) quadro = requestAnimationFrame(imprimirLote);
}

function reserva(el: HTMLElement) {
  const pedido = pedidos.get(el);
  if (!pedido) return;
  el.replaceChildren(icone(pedido.fonte.icone));
  pedidos.delete(el);
}

function preparar(el: HTMLElement) {
  const pedido = pedidos.get(el);
  if (!pedido) return;
  void folha(pedido.detalhe ? grande : pequena)
    .then(img => { enfileirar(el, img); })
    .catch(() => { reserva(el); });
}

// O elemento deixa de observar a carta assim que o Grimório a remove, mesmo se ela nunca apareceu.
function registrar() {
  if (customElements.get('gravura-skill')) return;
  observador = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(entradas => {
    for (const e of entradas) {
      if (!e.isIntersecting || !(e.target instanceof HTMLElement)) continue;
      observador?.unobserve(e.target);
      preparar(e.target);
    }
  });
  customElements.define('gravura-skill', class extends HTMLElement {
    connectedCallback() {
      if (!pedidos.has(this)) return;
      if (!observador || this.closest('.botao-habilidade, .botao-ultimate, .movimentos-classe')) preparar(this);
      else observador.observe(this);
    }
    disconnectedCallback() {
      observador?.unobserve(this);
      fila.delete(this);
    }
  });
}

export function gravura(fonte: Fonte, detalhe = false): HTMLElement {
  registrar();
  const el = document.createElement('gravura-skill');
  el.className = 'icone gravura' + (detalhe ? ' gravura-detalhe' : '');
  el.setAttribute('aria-hidden', 'true');
  pedidos.set(el, { fonte, detalhe });
  return el;
}
