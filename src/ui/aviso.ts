// Aviso curto e não bloqueante (toast), anunciado a leitores de tela.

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
  const mapa = ui.querySelector('.minimapa');
  const jornada = ui.querySelector('.atalhos-jornada');
  if (jornada) esquerda?.append(jornada);
  if (mapa) esquerda?.append(mapa);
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
