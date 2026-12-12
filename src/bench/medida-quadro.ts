// A medida do quadro para comparar a cena 2D (Pixi + palco vivo) com a cena 3D do protótipo (09/12/2026, D-220).
// O intervalo do rAF não separa as duas a 60 Hz (as duas cabem no quadro e o vsync iguala), então cada quadro anota
// também o tempo de desenhar a cena na CPU e, com `&finish=1`, o mesmo tempo até a GPU terminar (`gl.finish()`
// depois do desenho: CPU + GPU, a mesma régua nos dois motores). Na cena 2D, "a cena" é o cenário e o envio à GPU
// (as fases `cenario` e `gpu` do medidor do D-219), sem a interface e os efeitos, que a cena 3D não tem.

export interface Percentis {
  media: number;
  p50: number;
  p95: number;
  p99: number;
}

export interface MedidaDaCena {
  modo: '2d' | '3d';
  regiao: string;
  segundos: number;
  quadros: number;
  fps: number;
  /** O intervalo entre quadros (o que a pessoa vê). */
  intervaloMs: Percentis;
  /** Desenhar a cena (CPU). */
  cenaMs: Percentis;
  /** Desenhar a cena até a GPU terminar (só com `&finish=1`). */
  cenaComGpuMs: Percentis | null;
  zoom: number;
  sombra: boolean;
  passeio: boolean;
  tocha: boolean;
  hora: number;
  largura: number;
  altura: number;
  dpr: number;
  gpu: string;
  contagens: Record<string, number>;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function percentis(v: readonly number[]): Percentis {
  if (v.length === 0) return { media: 0, p50: 0, p95: 0, p99: 0 };
  const o = [...v].sort((a, b) => a - b);
  const em = (p: number) => o[Math.min(o.length - 1, Math.floor(o.length * p))] ?? 0;
  return { media: r2(o.reduce((s, x) => s + x, 0) / o.length), p50: r2(em(0.5)), p95: r2(em(0.95)), p99: r2(em(0.99)) };
}

/** O nome da GPU (WEBGL_debug_renderer_info), ou o renderer genérico. */
export function nomeDaGpu(gl: WebGLRenderingContext | WebGL2RenderingContext | null): string {
  if (!gl) return '';
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}

/** Junta as amostras do quadro depois do aquecimento e devolve a medida quando o tempo pedido acaba. */
export class MedidorDaCena {
  private readonly intervalos: number[] = [];
  private readonly cena: number[] = [];
  private readonly comGpu: number[] = [];
  private readonly inicio = performance.now();
  private ultimo = this.inicio;
  private feito = false;

  constructor(private readonly aquecimentoMs: number, private readonly segundos: number) {}

  /** Está medindo (passou o aquecimento e não acabou)? */
  get medindo(): boolean {
    return !this.feito && performance.now() - this.inicio > this.aquecimentoMs;
  }

  /** Um quadro: o intervalo desde o anterior, a cena na CPU e (com o finish) até a GPU. */
  quadro(cenaMs: number, comGpuMs: number | null): void {
    const agora = performance.now();
    if (this.medindo) {
      this.intervalos.push(agora - this.ultimo);
      this.cena.push(cenaMs);
      if (comGpuMs !== null) this.comGpu.push(comGpuMs);
    }
    this.ultimo = agora;
  }

  /** A medida, uma vez, quando o tempo acaba (null antes). */
  terminar(base: Omit<MedidaDaCena, 'quadros' | 'fps' | 'intervaloMs' | 'cenaMs' | 'cenaComGpuMs' | 'segundos'>): MedidaDaCena | null {
    if (this.feito || this.segundos <= 0 || performance.now() - this.inicio < this.aquecimentoMs + this.segundos * 1000) return null;
    this.feito = true;
    const intervaloMs = percentis(this.intervalos);
    return {
      ...base,
      segundos: this.segundos,
      quadros: this.intervalos.length,
      fps: r2(1000 / Math.max(1, intervaloMs.media)),
      intervaloMs,
      cenaMs: percentis(this.cena),
      cenaComGpuMs: this.comGpu.length > 0 ? percentis(this.comGpu) : null,
    };
  }
}
