import { Assets, Rectangle, Sprite, Texture, type Container } from 'pixi.js';
import url from '../../assets/animacoes/almas-vazio.webp?url';

type Ponto = { x: number; y: number };
interface Rastro {
  pontos: Ponto[];
  almas: Sprite[];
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

// A dupla de braços, a cabeça e a mortalha vêm da mesma pose tridimensional.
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
  constructor(private readonly camada: Container) {}

  perseguir(id: string, p: Ponto, ms: number, entrada: number, reduzido: boolean): void {
    prepararAlmas();
    let r = this.rastros.get(id);
    if (!r) {
      r = { pontos: [p], almas: [], visto: ms };
      this.rastros.set(id, r);
    }
    const anterior = r.pontos[0] ?? p;
    const d = Math.hypot(p.x - anterior.x, p.y - anterior.y);
    if (d > 90 || ms - r.visto > 400) r.pontos = [p];
    else if (d >= 4) {
      r.pontos.unshift(p);
      if (r.pontos.length > 34) r.pontos.pop();
    }
    r.visto = ms;
    const n = reduzido ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const g = r.almas[i] ??= this.camada.addChild(new Sprite({ label: 'alma' }));
      const fase = (reduzido ? 0 : ms * .006) + i * 2.1;
      const estica = .5 + .5 * Math.sin(fase);
      const de = atras(r.pontos, 85 + 21*i - estica*14);
      const para = atras(r.pontos, 12 + 8*i);
      const angulo = Math.atan2(para.y-de.y, para.x-de.x);
      const lado = (i === 0 ? -1 : i === 1 ? 1 : 0) * (41 + 4 * Math.sin(fase*.8));
      const x = de.x - lado * Math.sin(angulo), y = de.y + lado * Math.cos(angulo);
      g.position.set(x, y - 24);
      g.rotation = Math.atan2(para.y-y, para.x-x);
      const quadro = Math.floor(fase*32/(2*Math.PI)) % 32;
      g.texture = quadros[quadro] ?? Texture.EMPTY;
      g.anchor.set(42/120, .5);
      const escala = (.96-i*.06)*120/320;
      g.scale.set(escala, Math.cos(g.rotation)<0 ? -escala : escala);
      g.alpha = entrada * (.98-i*.07);
    }
    while (r.almas.length > n) r.almas.pop()?.destroy();
  }

  fimDoQuadro(ms?: number): void {
    for (const [id, r] of this.rastros) {
      if (ms === r.visto) continue;
      for (const g of r.almas) g.destroy();
      this.rastros.delete(id);
    }
  }
}
