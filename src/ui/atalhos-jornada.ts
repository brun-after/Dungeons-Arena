import { nomeCurtoDaTecla } from '../input/atalhos';
import { lerPreferencias } from '../plataforma/preferencias';
import { icone } from './icones';
import { acao, destinos, elemento, type Destino } from './menu-acessivel';

const itensJornada = [
  ['missoes', 'pergaminho'],
  ['party', 'grupo'],
  ['acampamentos', 'mapa'],
  ['loot', 'ouro'],
] as const;
type ItemJornada = (typeof itensJornada)[number][0];
export type BotoesJornada = Record<ItemJornada, HTMLButtonElement>;

/** A barra e o teclado acionam os mesmos botões do menu Jornada. */
export function atalhosJornada(ui: HTMLElement, abrir: (destino: Destino) => void, jornada?: BotoesJornada) {
  const nav = elemento('nav', 'atalhos-jornada');
  nav.setAttribute('aria-label', 'Acesso rápido do personagem');
  const grupo = elemento('div','destinos-rapidos');
  const menus = {} as Record<Destino, () => void> & Partial<Record<ItemJornada, () => void>>;
  const seta = acao('', 'mostrar-menus', () => { expandir(!!grupo.hidden); });
  function expandir(aberto: boolean) {
    grupo.hidden = !aberto;
    seta.setAttribute('aria-expanded', String(aberto));
    seta.setAttribute('aria-label', aberto ? 'Recolher atalhos' : 'Expandir atalhos');
    seta.title = aberto ? 'Recolher atalhos' : 'Expandir atalhos';
    seta.replaceChildren(icone(aberto ? 'seta_esquerda' : 'seta_direita'));
    if (aberto) {
      const mapa = lerPreferencias().atalhos;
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
  // No Mundo o chat entra na cena depois da mochila. Meça só ao abri-lo, redimensionar ou girar.
  let chat: HTMLElement | null = null;
  const posicionar = () => {
    if (!chat) return;
    const base = ui.getBoundingClientRect();
    const topo = chat.getBoundingClientRect().bottom - base.top + 6;
    nav.style.setProperty('--altura-atalhos', String(Math.floor(base.height - topo - 4)) + 'px');
    nav.style.top = String(Math.round(topo)) + 'px';
    nav.classList.toggle('sem-espaco', topo + 42 > base.height);
  };
  const tamanho = new ResizeObserver(posicionar);
  const localizar = () => {
    const novo = ui.querySelector<HTMLElement>('.painel-social');
    if (novo === chat) return;
    if (chat) tamanho.unobserve(chat);
    chat = novo;
    if (chat) tamanho.observe(chat);
    else { nav.style.top = ''; nav.classList.remove('sem-espaco'); }
    posicionar();
  };
  const filhos = new MutationObserver(localizar);
  // No celular os dois ficam lado a lado no cabeçalho, no fluxo normal.
  if (!document.body.classList.contains('toque')) {
    filhos.observe(ui, { childList: true });
    tamanho.observe(ui);
    localizar();
  }
  return { nav, menus, destruir() {
    filhos.disconnect();
    tamanho.disconnect();
    document.removeEventListener('pointerdown', fora, true);
    document.removeEventListener('focusin', fora);
    nav.remove();
  } };
}
