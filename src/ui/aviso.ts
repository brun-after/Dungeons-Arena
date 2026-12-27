// Aviso curto e não bloqueante (toast), anunciado a leitores de tela.
import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';
import { icone } from './icones';

/** Ajuste de 17/10/2026: avisos e alvo compartilham o fluxo para nunca se sobrepor. */
export function faixaSuperior(raiz: HTMLElement): HTMLElement {
  const ui = raiz.querySelector<HTMLElement>('.camada-ui') ?? raiz;
  const existente = ui.querySelector<HTMLElement>('.mensagens-topo');
  if (existente) return existente;
  const faixa = document.createElement('div');
  faixa.className = 'mensagens-topo';
  ui.append(faixa);
  return faixa;
}

/** No toque, as mensagens de jogo dividem a coluna entre a vida e os botões. */
export function faixaDeJogo(ui: HTMLElement): HTMLElement {
  return document.body.classList.contains('toque') ? faixaSuperior(ui) : ui;
}

/** O próprio mapa continua livre para abrir o atlas, arrastar e ampliar. */
function mapaRecolhivel(mapa: HTMLElement): HTMLElement {
  const chave = 'mapa:oculto-toque';
  const grupo = document.createElement('div');
  grupo.className = 'mapa-recolhivel';
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-cabecalho';
  const mostrar = (visivel: boolean) => {
    mapa.hidden = !visivel;
    botao.setAttribute('aria-expanded', String(visivel));
    botao.setAttribute('aria-label', visivel ? 'Ocultar minimapa' : 'Mostrar minimapa');
    if (visivel) botao.replaceChildren(icone('seta_cima'));
    else botao.replaceChildren(icone('mapa'), 'Mapa');
  };
  let oculto = false;
  try { oculto = lerOpcao(chave) === '1'; } catch { /* Armazenamento indisponível. */ }
  mostrar(!oculto);
  botao.onclick = () => {
    mostrar(mapa.hidden === true);
    try { salvarOpcao(chave, mapa.hidden ? '1' : '0'); } catch { /* Vale nesta cena. */ }
  };
  grupo.append(mapa, botao);
  return grupo;
}

/** Só captura gestos na área de avisos quando há mais conteúdo do que cabe na faixa. */
export function organizarTopoNoToque(ui: HTMLElement, cabecalho: HTMLElement, consumiveis: HTMLElement, dado: HTMLElement): () => void {
  const mensagens = faixaSuperior(ui);
  const janela = document.createElement('div');
  janela.className = 'janela-avisos';
  janela.append(mensagens);
  const centro = document.createElement('div');
  centro.className = 'centro-topo';
  centro.append(janela);
  const esquerda = cabecalho.querySelector('.titulo-cabecalho');
  const mapa = ui.querySelector<HTMLElement>('.minimapa');
  const jornada = ui.querySelector('.atalhos-jornada');
  if (jornada) esquerda?.append(jornada);
  if (mapa) esquerda?.append(mapaRecolhivel(mapa));
  const direita = document.createElement('div');
  direita.className = 'atalhos-topo';
  const acoes = cabecalho.querySelector('.acoes-cabecalho');
  if (acoes) direita.append(acoes);
  direita.append(dado, consumiveis);
  cabecalho.append(centro, direita);
  const tamanho = new ResizeObserver(() => {
    janela.classList.toggle('rolavel', mensagens.offsetHeight > janela.clientHeight);
  });
  tamanho.observe(mensagens);
  tamanho.observe(janela);
  return () => { tamanho.disconnect(); };
}

export function mostrarAviso(raiz: HTMLElement, texto: string, duracaoMs = 3000): void {
  const faixa = faixaSuperior(raiz);
  // Algumas ações também geram uma linha de destaque no registro do Mundo.
  if (document.body.classList.contains('toque') && faixa.querySelector<HTMLElement>('.destaques-hud li:last-child')?.dataset.texto === texto) return;
  // O aviso mais recente substitui o anterior, sem acumular mensagens sobre o mapa.
  faixa.querySelector('.aviso')?.remove();
  const aviso = document.createElement('div');
  aviso.className = 'aviso';
  aviso.setAttribute('role', 'status');
  aviso.setAttribute('aria-live', 'polite');
  aviso.textContent = texto;
  faixa.append(aviso);
  setTimeout(() => {
    aviso.remove();
  }, duracaoMs);
}
