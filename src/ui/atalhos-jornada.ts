import { atalhosDaClasse, nomeCurtoDaTecla, normalizarCodigo } from '../input/atalhos';
import { lerPreferencias } from '../plataforma/preferencias';
import { icone } from './icones';
import { t } from '../i18n';
import { medalhaoNoArco } from './interface-toque';
import { acao, destinos, elemento, type Aba, type Destino } from './menu-acessivel';
import type { Modal } from './modal';

const itensJornada = [
  ['missoes', 'pergaminho'],
  ['party', 'grupo'],
  ['acampamentos', 'mapa'],
  ['loot', 'ouro'],
] as const;
type ItemJornada = (typeof itensJornada)[number][0];
export type BotoesJornada = Record<ItemJornada, HTMLButtonElement>;

interface AtalhosMochila {
  classe: () => string | undefined;
  modal: Modal;
  alternarPocoes: () => void;
}

/** A barra e o teclado acionam os mesmos botões do menu Jornada. */
export function atalhosJornada(ui: HTMLElement, abrir: (destino: Aba) => void, o: AtalhosMochila, jornada?: BotoesJornada) {
  const teclas = () => atalhosDaClasse(lerPreferencias().atalhos, o.classe());
  const nav = elemento('nav', 'atalhos-jornada');
  nav.setAttribute('aria-label', 'Acesso rápido do personagem');
  const grupo = elemento('div','destinos-rapidos');
  const menus = {} as Record<Destino, () => void> & Partial<Record<ItemJornada, () => void>>;
  const seta = acao('', 'mostrar-menus', () => { expandir(!!grupo.hidden); });
  medalhaoNoArco(seta, 'estrela', t('medalhao.atalhos'));
  function expandir(aberto: boolean) {
    grupo.hidden = !aberto;
    seta.setAttribute('aria-expanded', String(aberto));
    seta.setAttribute('aria-label', aberto ? 'Recolher atalhos' : 'Expandir atalhos');
    seta.title = aberto ? 'Recolher atalhos' : 'Expandir atalhos';
    seta.replaceChildren(icone(aberto ? 'seta_esquerda' : 'seta_direita'));
    if (aberto) {
      const mapa = teclas();
      for (const [id] of [...destinos, ...itensJornada]) {
        const k = grupo.querySelector('kbd[data-atalho="' + id + '"]');
        const codigo = mapa[id];
        if (k) k.textContent = codigo ? nomeCurtoDaTecla(codigo) : '';
      }
    }
  }
  function adicionar(id: Destino | ItemJornada, nome: string, ajuda: string, simbolo: string, executar: () => void) {
    const atalho = () => { expandir(false); executar(); };
    menus[id] = atalho;
    const b = acao('', 'rapido-' + id, atalho);
    const tecla = elemento('kbd','tecla-menu');
    tecla.dataset.atalho = id;
    b.title = ajuda;
    b.setAttribute('aria-label', nome);
    b.append(icone(simbolo), elemento('span','', nome), tecla);
    grupo.append(b);
  }
  for (const [id, nome, ajuda, simbolo] of destinos) {
    adicionar(id, nome, ajuda, simbolo, () => { abrir(id); });
  }
  if (jornada) {
    grupo.classList.add('com-jornada');
    for (const [id, simbolo] of itensJornada) {
      const botao = jornada[id];
      const nome = botao.getAttribute('aria-label') ?? botao.textContent;
      adicionar(id, nome, botao.querySelector('small')?.textContent ?? nome, simbolo, () => { botao.click(); });
    }
  }
  expandir(false);
  nav.append(seta, grupo);
  ui.append(nav);
  const fora = (e: Event) => {
    if (!grupo.hidden && e.target instanceof Node && !nav.contains(e.target)) expandir(false);
  };
  document.addEventListener('pointerdown', fora, true);
  document.addEventListener('focusin', fora);
  nav.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || grupo.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    expandir(false);
    seta.focus();
  });
  function teclaNaMochila(ev: KeyboardEvent) {
    if (!o.modal.aberto() || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('dialog[open]:not(.mochila)')) return;
    if (ev.target instanceof HTMLElement && ev.target.closest('input, textarea, select, [contenteditable]')) return;
    const mapa = teclas();
    const codigo = normalizarCodigo(ev.code);
    const destino = destinos.find(([id]) => mapa[id] === codigo);
    const acionar = destino ? menus[destino[0]]
      : codigo === mapa.dispensar && o.classe() === 'necromante' ? () => { abrir('horda'); }
      : codigo === mapa.pocoes ? o.alternarPocoes
      : codigo === mapa.mochila ? o.modal.fechar : null;
    if (!acionar) return;
    // A tecla que fecha a mochila não pode chegar ao jogo e abri-la de novo.
    ev.stopPropagation();
    ev.preventDefault();
    acionar();
  }
  return { nav, menus, teclaNaMochila, destruir() {
    document.removeEventListener('pointerdown', fora, true);
    document.removeEventListener('focusin', fora);
    nav.remove();
  } };
}
