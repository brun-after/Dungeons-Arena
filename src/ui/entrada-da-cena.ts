import { lerPreferencias } from '../plataforma/preferencias';
import { RUNAS } from '../render/runas';
import { svgDaRuna } from './runa-dom';
import './entrada-da-cena.css';

export interface EntradaDaCena {
  preparar: (classe?: string) => void;
  aposDesenho: (classe: string | undefined, nome: string | undefined, chaoPronto: () => boolean) => boolean;
  remover: () => void;
}

/** A troca de runas roda no compositor mesmo enquanto a thread do jogo prepara o WebGL. */
export function criarEntradaDaCena(raiz: HTMLElement, mensagem = 'Preparando o mundo…'): EntradaDaCena {
  const movimento = lerPreferencias().movimentoReduzido;
  const reduzir = movimento === 'sempre' || (movimento === 'sistema' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const tela = document.createElement('div');
  tela.className = 'preparando-cena';
  tela.setAttribute('role', 'status');
  if (reduzir) tela.classList.add('sem-movimento');
  const selo = document.createElement('div');
  selo.className = 'selo-entrada';
  selo.setAttribute('aria-hidden', 'true');
  const aro = document.createElement('div');
  aro.className = 'aro-entrada';
  const centro = document.createElement('div');
  centro.className = 'runas-entrada';
  selo.append(aro, centro);
  const legenda = document.createElement('div');
  legenda.className = 'legenda-entrada';
  legenda.textContent = mensagem;
  tela.append(selo, legenda);
  raiz.append(tela);

  const classes = Object.keys(RUNAS);
  const mostrar = (id: string) => {
    const runa = svgDaRuna(id, 112);
    if (runa) centro.replaceChildren(runa);
  };
  if (reduzir) mostrar('guerreiro');
  else {
    const passo = 760;
    const n = classes.length;
    classes.forEach((id, i) => {
      const runa = svgDaRuna(id, 112);
      if (!runa) return;
      centro.append(runa);
      runa.style.opacity = '0';
      runa.animate([
        { opacity: 0, transform: 'scale(.87)' },
        { opacity: 1, transform: 'scale(1)', offset: 0.22 / n },
        { opacity: 1, transform: 'scale(1)', offset: 1 / n },
        { opacity: 0, transform: 'scale(1.08)', offset: 1.22 / n },
        { opacity: 0 },
      ], { duration: n * passo, iterations: Infinity, delay: (i - 0.22) * passo });
    });
  }

  const remover = () => { tela.remove(); };
  let limite: number | undefined;
  return {
    remover,
    preparar(classe) {
      legenda.textContent = 'Preparando o mundo…';
      if (reduzir && classe) mostrar(classe);
    },
    aposDesenho(classe, nome, chaoPronto) {
      // Começar a contar só após o primeiro desenho. Uma região atrasada não pode bloquear a entrada.
      limite ??= performance.now() + 15_000;
      if ((!classe || !chaoPronto()) && performance.now() < limite) return false;
      if (classe) mostrar(classe);
      tela.classList.add('pronta');
      legenda.textContent = nome ?? 'Mundo pronto';
      const saida = tela.animate([{ opacity: 1 }, { opacity: 1, offset: 0.52 }, { opacity: 0 }],
        { duration: reduzir ? 320 : 780, fill: 'forwards' });
      void saida.finished.then(remover, remover);
      return true;
    },
  };
}
