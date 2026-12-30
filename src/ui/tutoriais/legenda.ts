import { elemento } from '../menu-acessivel';

// Fora das áreas roláveis do inventário. A legenda acompanha o controle e nunca intercepta o toque.
export function criarLegenda() {
  const balao = elemento('span','guia-legenda');
  balao.setAttribute('aria-hidden','true');
  let alvo: HTMLElement | null = null;
  let coluna: Element | null = null;
  function remover() {
    alvo?.classList.remove('guia-alvo');
    alvo = null;
    coluna = null;
    balao.remove();
  }
  function mostrar(botao: HTMLElement | null, texto: string, painel: HTMLElement, recentrar = false) {
    if (!botao || painel.classList.contains('recolhido') || !painel.getClientRects().length) {
      remover();
      return;
    }
    // O redesenho da mochila pode reaproveitar a mesma peça em outra área de rolagem.
    const conteudo = botao.closest('.conteudo-modal');
    const mudou = alvo !== botao || coluna !== conteudo;
    if (mudou) {
      remover();
      alvo = botao;
      coluna = conteudo;
      botao.classList.add('guia-alvo');
    }
    const mochila = botao.closest('dialog.mochila');
    if (mochila && (mudou || recentrar)) botao.scrollIntoView({ block:'center', inline:'nearest' });
    if (!texto) { balao.remove(); return; }
    if (balao.textContent !== texto) balao.textContent = texto;
    const pai = mochila ?? document.body;
    if (balao.parentElement !== pai) pai.append(balao);
    const r = botao.getBoundingClientRect();
    const p = painel.getBoundingClientRect();
    const area = conteudo?.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (area && (y < area.top || y > area.bottom)) { balao.hidden = true; return; }
    balao.hidden = false;
    const w = balao.offsetWidth, h = balao.offsetHeight;
    const limitar = (v: number, max: number) => Math.max(6,Math.min(v,max-6));
    const centro = limitar(x-w/2,innerWidth-w);
    const meio = limitar(y-h/2,innerHeight-h);
    const opcoes = [
      { lado:'acima', left:centro, top:r.top-h-11 },
      { lado:'abaixo', left:centro, top:r.bottom+11 },
      { lado:'direita', left:r.right+11, top:meio },
      { lado:'esquerda', left:r.left-w-11, top:meio },
    ];
    if (botao.matches('.ver-golpe,.peca-alquimia,.orbe-skill,.botao-dica')) opcoes.unshift(...opcoes.splice(2));
    const lugar = opcoes.find(o => o.top >= 4 && o.top+h <= innerHeight-4 && o.left >= 4 && o.left+w <= innerWidth-4 &&
      (o.top+h < p.top || o.top > p.bottom || o.left+w < p.left || o.left > p.right));
    if (!lugar) { balao.hidden = true; return; }
    balao.dataset.lado = lugar.lado;
    balao.style.left = String(lugar.left) + 'px';
    balao.style.top = String(lugar.top) + 'px';
    balao.style.setProperty('--seta',String(Math.max(10,Math.min(w-10,x-lugar.left))) + 'px');
  }
  return { remover, mostrar };
}
