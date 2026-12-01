import { icone } from './icones';

const ultimoAngulo = new Map<string, number>();
export const anguloDoRetrato = (classe: string) => ultimoAngulo.get(classe) ?? -0.42;

export function controlesDeGiro(classe: string, canvas: HTMLCanvasElement, mostrar: (angulo: number) => Promise<boolean>): HTMLElement {
  const controle = document.createElement('div');
  controle.className = 'giro-retrato';
  const rotulo = document.createElement('span');
  rotulo.textContent = 'Girar';
  let angulo = anguloDoRetrato(classe), ocupado = false, falhou = false;
  const desenhar = async () => {
    if (ocupado || falhou || !canvas.isConnected) return;
    ocupado = true;
    try {
      let pedido: number;
      do {
        pedido = angulo;
        if (!await mostrar(pedido)) throw new Error();
        canvas.dataset.angulo = String(pedido);
      } while (pedido !== angulo && document.contains(canvas));
    } catch {
      falhou = true;
      controle.textContent = 'Prévia 3D indisponível';
    } finally { ocupado = false; }
  };
  const girar = (passo: number) => {
    angulo = (angulo + passo) % (Math.PI*2);
    ultimoAngulo.set(classe, angulo);
    if (!ocupado) requestAnimationFrame(() => void desenhar());
  };
  for (const sinal of [-1,1]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.append(icone(sinal < 0 ? 'seta_esquerda' : 'seta_direita'));
    b.setAttribute('aria-label','Girar personagem para a '+(sinal < 0 ? 'esquerda' : 'direita'));
    b.addEventListener('click', e => { e.stopPropagation(); girar(sinal*Math.PI/8); });
    controle.append(b);
    if (sinal < 0) controle.append(rotulo);
  }
  canvas.tabIndex = 0;
  canvas.title = 'Arraste para girar ou use as setas esquerda e direita';
  canvas.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopPropagation();
    girar((e.key === 'ArrowLeft' ? -1 : 1)*Math.PI/8);
  });
  let toque: number | null = null, x = 0;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || toque !== null) return;
    toque = e.pointerId; x = e.clientX;
    canvas.setPointerCapture(toque);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== toque) return;
    girar((e.clientX-x)*Math.PI*2/Math.max(120,canvas.clientWidth));
    x = e.clientX;
  });
  canvas.addEventListener('lostpointercapture', () => { toque=null; });
  return controle;
}
