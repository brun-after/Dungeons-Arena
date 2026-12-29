import { t } from '../i18n';
import { lerOpcao, salvarOpcao } from '../plataforma/perfil-da-conta';

const CHAVE = 'mundo:ordem-slots';

// O slot é parte da identidade no servidor. Só a posição na grade pode mudar.
export function ordemDosSlots(limite: number): number[] {
  const padrao = Array.from({ length: limite }, (_, i) => i + 1);
  try {
    const ordem: unknown = JSON.parse(lerOpcao(CHAVE) ?? 'null');
    if (Array.isArray(ordem) && ordem.length === limite && padrao.every(slot => ordem.includes(slot))) return ordem as number[];
  } catch { /* Preferência ausente ou inválida. */ }
  return padrao;
}

export interface EspacoMundo {
  slot: number;
  ocupado: boolean;
  seletor: HTMLButtonElement;
  posicionar: (posicao: number) => void;
}

export function organizarSlots(grade: HTMLElement, espacos: EspacoMundo[]): void {
  const dica = document.createElement('p');
  dica.className = 'mundo-dica-ordem';
  dica.setAttribute('role', 'status');
  dica.textContent = t('mundo.selecao.arrastar');
  grade.before(dica);

  function trocar(origem: EspacoMundo, destino: EspacoMundo) {
    const a = espacos.indexOf(origem), b = espacos.indexOf(destino);
    espacos[a] = destino;
    espacos[b] = origem;
    destino.posicionar(a + 1);
    origem.posicionar(b + 1);
    grade.replaceChildren(...espacos.map(e => e.seletor));
    origem.seletor.focus({ preventScroll: true });
    try {
      salvarOpcao(CHAVE, JSON.stringify(espacos.map(e => e.slot)));
      dica.textContent = t('mundo.selecao.movido', { n: b + 1 });
    } catch {
      dica.textContent = t('mundo.selecao.ordemTemporaria');
    }
  }

  for (const origem of espacos) {
    if (!origem.ocupado) continue;
    const botao = origem.seletor;
    botao.classList.add('movel');
    botao.title = t('mundo.selecao.atalho');
    botao.addEventListener('keydown', ev => {
      if (!ev.altKey || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) return;
      ev.preventDefault();
      const destino = espacos[espacos.indexOf(origem) + (ev.key === 'ArrowLeft' ? -1 : 1)];
      if (destino) trocar(origem, destino);
    });

    let inicio: PointerEvent | undefined;
    let alvo: EspacoMundo | undefined;
    let arrastou = false;
    botao.addEventListener('pointerdown', ev => {
      if (!ev.isPrimary || ev.button !== 0) return;
      inicio = ev;
      arrastou = false;
      botao.setPointerCapture(ev.pointerId);
    });
    function mover(ev: PointerEvent) {
      if (!inicio || inicio.pointerId !== ev.pointerId) return;
      const dx = ev.clientX - inicio.clientX, dy = ev.clientY - inicio.clientY;
      if (!arrastou && Math.hypot(dx, dy) < 7) return;
      arrastou = true;
      botao.classList.add('arrastando');
      botao.style.translate = `${dx}px ${dy}px`;
      const sobPonteiro = document.elementFromPoint(ev.clientX, ev.clientY);
      alvo?.seletor.classList.remove('destino-slot');
      alvo = espacos.find(e => e !== origem && e.seletor.contains(sobPonteiro));
      alvo?.seletor.classList.add('destino-slot');
    }
    function limpar() {
      inicio = undefined;
      botao.classList.remove('arrastando');
      botao.style.translate = '';
      alvo?.seletor.classList.remove('destino-slot');
      alvo = undefined;
    }
    botao.addEventListener('pointermove', mover);
    botao.addEventListener('pointerup', ev => {
      if (inicio?.pointerId !== ev.pointerId) return;
      mover(ev);
      const destino = alvo;
      limpar();
      if (destino) trocar(origem, destino);
    });
    botao.addEventListener('lostpointercapture', limpar);
    botao.addEventListener('pointercancel', limpar);
    // Um arraste não deve abrir outro personagem nem substituir o formulário em edição.
    botao.addEventListener('click', ev => {
      if (arrastou && ev.detail > 0) ev.stopImmediatePropagation();
    }, true);
  }
}
