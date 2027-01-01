import { Assets, Rectangle, Sprite, Texture, Container } from 'pixi.js';
import url from '../../assets/animacoes/almas-vazio.webp?url';

type Ponto = { x: number; y: number };
interface Rastro {
  pontos: Ponto[];
  almas: { raiz: Container; corpo: Sprite; veu: Sprite }[];
  visto: number;
}

/** Distância em pixels ao longo do caminho, inclusive em curvas. Antes do primeiro passo as almas vêm da esquerda. */
export function atras(pontos: readonly Ponto[], distancia: number): Ponto {
  let a = pontos[0] ?? { x: 0, y: 0 };
  let dx = 1, dy = 0;
  for (let i = 1; i < pontos.length; i++) {
    const b = pontos[i];
    if (!b) break;
    const d = Math.hypot(a.x-b.x, a.y-b.y);
    if (!d) continue;
    dx = (a.x-b.x)/d;
    dy = (a.y-b.y)/d;
    if (distancia <= d) break;
    distancia -= d;
    a = b;
  }
  return { x: a.x - dx * distancia, y: a.y - dy * distancia };
}

// Cada quadro contém a cabeça e os dois braços da mesma pose tridimensional.
// A folha é compartilhada entre todos os rastros e só entra em memória com a skin.
const quadros: Texture[] = [];
let carregando = false;
export function prepararAlmas(): void {
  if (carregando || typeof document === 'undefined') return;
  carregando = true;
  void Assets.load<Texture>(url).then(folha => {
    const w = folha.width/8, h = folha.height/4;
    for (let i=0;i<32;i++) {
      const frame = new Rectangle(i%8*w, Math.floor(i/8)*h, w, h);
      quadros.push(new Texture({ source:folha.source, frame }));
    }
  }, () => { carregando = false; });
}

export class AlmasDoVazio {
  private readonly rastros = new Map<string, Rastro>();
  constructor(private readonly camada: Container, private readonly fumaca: Texture) {}

  private criarAlma() {
    const raiz = this.camada.addChild(new Container({ label: 'alma' }));
    const corpo = raiz.addChild(new Sprite());
    corpo.anchor.set(.5,36/64);
    const veu = raiz.addChild(new Sprite(this.fumaca));
    veu.anchor.set(.5);
    veu.tint = 0x100c17;
    return { raiz, corpo, veu };
  }

  perseguir(id: string, p: Ponto, raio: number, ms: number, entrada: number, reduzido: boolean): void {
    prepararAlmas();
    let r = this.rastros.get(id);
    if (!r) {
      r = { pontos: [p], almas: [], visto: ms };
      this.rastros.set(id, r);
    }
    const anterior = r.pontos[0] ?? p;
    const d = Math.hypot(p.x - anterior.x, p.y - anterior.y);
    if (d > 90 || ms - r.visto > 400) r.pontos = [p];
    else if (d >= .5) {
      r.pontos.unshift(p);
      if (r.pontos.length > 16) r.pontos.pop();
    }
    r.visto = ms;
    const n = reduzido ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const alma = r.almas[i] ??= this.criarAlma();
      const fase = (reduzido ? 0 : ms * .0044) + i * 2.1;
      const sobe = .5 + .5 * Math.sin(fase);
      const meio = !reduzido && i === 0;
      const lado = meio ? 0 : i === n-1 ? 1 : -1;
      // A raiz acompanha a curva dentro da nuvem. A cabeça continua para cima
      // mesmo nas viradas e quando a névoa se desloca para baixo.
      const atraso = atras(r.pontos, 2 + 1.5*i);
      const largura = Math.min(32, raio);
      const x = atraso.x + lado * largura * .57;
      const y = p.y + (atraso.y-p.y)*.4 - (meio ? 9 : 0);
      const escala = Math.min(1, raio/22);
      alma.raiz.position.set(x,y);
      alma.raiz.alpha = entrada;
      const g = alma.corpo;
      const quadro = Math.floor(fase*32/(2*Math.PI)) % 32;
      g.texture = quadros[quadro] ?? Texture.EMPTY;
      g.position.set(0,(1 - 9*sobe)*escala);
      g.rotation = lado*.25 + .09*Math.cos(fase);
      g.scale.set((lado < 0 ? -1 : 1)*escala*.20,escala*.20);
      g.alpha = .66 + .34*sobe;
      // A mesma voluta do X encobre o peito primeiro e depois o rosto.
      alma.veu.rotation = fase*.5;
      alma.veu.scale.set(38*escala/this.fumaca.width,24*escala/this.fumaca.height);
      alma.veu.alpha = .96 - .32*sobe;
    }
    while (r.almas.length > n) r.almas.pop()?.raiz.destroy({ children:true });
  }

  fimDoQuadro(ms?: number): void {
    for (const [id, r] of this.rastros) {
      if (ms === r.visto) continue;
      for (const g of r.almas) g.raiz.destroy({ children:true });
      this.rastros.delete(id);
    }
  }
}
