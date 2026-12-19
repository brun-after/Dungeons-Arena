import { nomeCurtoDaTecla } from '../input/atalhos';
import { lerPreferencias } from '../plataforma/preferencias';
import { icone } from './icones';
import { acao, destinos, elemento, type Destino } from './menu-acessivel';

/** Os cinco destinos usam as mesmas ações na seta, na mochila e no teclado. */
export function atalhosJornada(ui: HTMLElement, abrir: (destino: Destino) => void) {
  const nav = elemento('nav', 'atalhos-jornada');
  nav.setAttribute('aria-label', 'Acesso rápido do personagem');
  const grupo = elemento('div','destinos-rapidos');
  const menus = {} as Record<Destino, () => void>;
  const seta = acao('', 'mostrar-menus', () => { expandir(!!grupo.hidden); });
  function expandir(aberto: boolean) {
    grupo.hidden = !aberto;
    seta.setAttribute('aria-expanded', String(aberto));
    seta.setAttribute('aria-label', aberto ? 'Recolher atalhos' : 'Expandir atalhos');
    seta.title = aberto ? 'Recolher atalhos' : 'Ficha, itens, habilidades, criação e diário';
    seta.replaceChildren(icone(aberto ? 'seta_esquerda' : 'seta_direita'));
    if (aberto) {
      const mapa = lerPreferencias().atalhos;
      for (const [id] of destinos) {
        const k = grupo.querySelector('kbd[data-atalho="' + id + '"]');
        const codigo = mapa[id];
        if (k) k.textContent = codigo ? nomeCurtoDaTecla(codigo) : '';
      }
    }
  }
  for (const [id, nome, ajuda, simbolo] of destinos) {
    menus[id] = () => { expandir(false); abrir(id); };
    const b = acao('', 'rapido-' + id, menus[id]);
    const tecla = elemento('kbd','tecla-menu');
    tecla.dataset.atalho = id;
    b.title = ajuda;
    b.setAttribute('aria-label', nome);
    b.append(icone(simbolo), elemento('span','', nome), tecla);
    grupo.append(b);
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
  filhos.observe(ui, { childList: true });
  tamanho.observe(ui);
  localizar();
  return { nav, menus, destruir() {
    filhos.disconnect();
    tamanho.disconnect();
    document.removeEventListener('pointerdown', fora, true);
    document.removeEventListener('focusin', fora);
    nav.remove();
  } };
}
