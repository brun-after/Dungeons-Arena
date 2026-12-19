import { Container, Graphics, GraphicsContext } from 'pixi.js';
import type { SistemaParticulas } from './particulas';
import { Pincel } from './vfx/pincel';

/** As formas persistentes compartilham geometria. O pincel reutiliza o atlas das skills para os rastros. */
export class LoteDestrocos {
  private readonly raiz = new Container();
  private readonly modelos = new Map<string, GraphicsContext>();
  private readonly pool: Graphics[] = [];
  private usados = 0;
  private anteriores = 0;
  readonly pincel?: Pincel;

  constructor(pai: Container, particulas?: Pick<SistemaParticulas, 'texturaDoPincel'>) {
    // Crie o pincel antes de anexar a raiz para não limpar as frentes 3D das outras habilidades.
    if (particulas) this.pincel = new Pincel(this.raiz, nome => particulas.texturaDoPincel(nome));
    pai.addChild(this.raiz);
  }

  comecar(): void {
    this.anteriores = this.usados;
    this.usados = 0;
    this.pincel?.comecar();
  }

  /** A chave descreve uma forma local. Posição, rotação e escala não geram novas entradas. */
  usar(chave: string, x: number, y: number, pintar: (g: Graphics) => void, rot = 0, sx = 1, sy = sx): void {
    let contexto = this.modelos.get(chave);
    const nova = !contexto;
    if (!contexto) {
      contexto = new GraphicsContext();
      this.modelos.set(chave, contexto);
    }
    let g = this.pool[this.usados];
    if (!g) {
      g = this.raiz.addChild(new Graphics(contexto));
      this.pool.push(g);
    } else if (g.context !== contexto) g.context = contexto;
    if (nova) pintar(g);
    g.position.set(x, y);
    g.rotation = rot;
    g.scale.set(sx, sy);
    g.visible = true;
    this.usados++;
  }

  terminar(): void {
    this.pincel?.terminar();
    for (let i = this.usados; i < this.anteriores; i++) {
      const g = this.pool[i];
      if (g) g.visible = false;
    }
  }

  destruir(): void {
    this.pincel?.destruir();
    this.raiz.destroy({ children: true });
    for (const modelo of this.modelos.values()) modelo.destroy();
    this.modelos.clear();
    this.pool.length = 0;
  }
}
