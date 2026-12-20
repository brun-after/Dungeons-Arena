import { ehChama, pigmentado } from './grimorio/pigmentos';
import { espacoDo, type Espaco } from './grimorio/espaco';
// Pincel e animações de efeito (marco 26, 29/10/2026, D-124). As partículas são poeira solta; a silhueta que
// identifica uma skill (a corrente que estica, o relâmpago, a bola de fogo crescendo, a onda de choque, o pilar)
// precisa de sprites grandes que seguem um roteiro no tempo. O pincel desenha em modo imediato: a cada quadro, cada
// animação viva pede os sprites de que precisa e o resto do pool fica escondido. Nada é forma plana (D-066): todo
// sprite é uma textura do atlas, tingida e com brilho aditivo quando é luz.

import { Container, Sprite, type Texture } from 'pixi.js';
import type { TexturaParticula } from '../presets-particula';
import type { TexturaRica } from './texturas';

export type NomeTextura = TexturaParticula | TexturaRica;

export interface Traco {
  rot?: number;
  /** Encurtamento em y no mundo, aplicado após a rotação. */
  plano?: number;
  sx?: number;
  sy?: number;
  alpha?: number;
  cor?: number;
  aditivo?: boolean;
  /** Âncora (0 a 1); o feixe esticado usa (0, 0,5) para crescer a partir da origem. */
  ax?: number;
  ay?: number;
}

export class Pincel {
  private readonly normal = new Container<Sprite>({ label: 'vfx-normal' });
  private readonly aditiva = new Container<Sprite>({ label: 'vfx-aditiva' });
  private readonly livres: Sprite[] = [];
  private readonly tinta = { pai: this.normal, usados: 0, anteriores: 0 };
  private readonly luz = { pai: this.aditiva, usados: 0, anteriores: 0 };
  private readonly camadas = [this.tinta, this.luz];
  readonly espaco: Espaco;
  /** Teto de sprites por quadro (a silhueta de várias skills ao mesmo tempo). */
  limite = 400;

  constructor(
    pai: Container,
    private readonly textura: (nome: NomeTextura) => Texture | null,
  ) {
    this.espaco = espacoDo(pai.parent ?? pai);
    this.aditiva.blendMode = 'add';
    pai.addChild(this.normal, this.aditiva);
  }

  /** Reserva sem anexar centenas de sprites invisíveis à árvore a cada quadro. */
  reservar(n: number): void {
    const tex = this.textura('ponto');
    if (!tex) return;
    const faltam = Math.min(n, this.limite) - this.normal.children.length - this.aditiva.children.length;
    while (this.livres.length < faltam) this.livres.push(new Sprite(tex));
  }

  comecar(): void {
    this.espaco.limpar();
    for (const camada of this.camadas) {
      camada.anteriores = camada.usados;
      camada.usados = 0;
    }
  }

  desenhar(nome: NomeTextura, x: number, y: number, t: Traco = {}): void {
    if (this.emUso >= this.limite) return;
    const tex = this.textura(nome);
    if (!tex) return;
    const sobe = ehChama(nome) || nome === 'espectro';
    const pigmento = pigmentado(nome);
    // A ordem dos efeitos muda a cada quadro. Cada camada mantém seus próprios
    // sprites na ordem de desenho, sem remover e reinserir filhos entre elas.
    const camada = t.aditivo && !pigmento ? this.luz : this.tinta;
    const indice = camada.usados++;
    const s = camada.pai.children[indice] ?? camada.pai.addChild(this.livres.pop() ?? new Sprite(tex));
    if (s.texture !== tex) s.texture = tex;
    s.visible = true;
    s.anchor.set(t.ax ?? 0.5, t.ay ?? 0.5);
    s.position.set(x, y);
    // A chama e a fumaça sobem mesmo quando o emissor viaja para baixo ou gira.
    const ang = sobe ? Math.sin(t.rot ?? 0) * 0.12 : t.rot ?? 0;
    const k = sobe ? 1 : t.plano ?? 1;
    const sx = t.sx ?? 1, sy = sobe ? Math.abs(t.sy ?? sx) : t.sy ?? sx;
    if (k === 1) {
      s.skew.set(0, 0);
      s.rotation = ang;
      s.scale.set(sx, sy);
    } else {
      // Colunas da matriz diag(1, k) × rotação. Uma escala local faria
      // o eixo curto girar junto com a lâmina e o arco ficaria em pé.
      const cos = Math.cos(ang), sin = Math.sin(ang);
      s.rotation = 0;
      s.skew.set(-Math.atan2(sin, k * cos), Math.atan2(k * sin, cos));
      s.scale.set(sx * Math.hypot(cos, k * sin), sy * Math.hypot(sin, k * cos));
    }
    // A luz aditiva acumula rapidamente nos encontros e nas salvas.
    s.alpha = (t.alpha ?? 1) * (t.aditivo && !pigmento ? 0.72 : 1);
    s.tint = pigmento ? 0xffffff : t.cor ?? 0xffffff;
  }

  /** Um sprite esticado de `a` até `b` (o feixe, o elo do relâmpago): a textura cresce ao longo do segmento. */
  esticar(nome: NomeTextura, a: { x: number; y: number }, b: { x: number; y: number }, largura: number, t: Traco = {}): void {
    const comp = Math.hypot(b.x - a.x, b.y - a.y);
    if (comp < 0.5) return;
    // As texturas têm 32 px de lado no mundo: a escala em x cobre o comprimento; em y, a largura pedida.
    this.desenhar(nome, a.x, a.y, { ...t, rot: Math.atan2(b.y - a.y, b.x - a.x), sx: comp / 32, sy: largura / 32, ax: 0, ay: 0.5 });
  }

  terminar(): void {
    for (const camada of this.camadas) {
      for (let i = camada.usados; i < camada.anteriores; i++) camada.pai.getChildAt(i).visible = false;
    }
  }

  get emUso(): number {
    return this.tinta.usados + this.luz.usados;
  }

  destruir(): void {
    for (const s of this.livres) s.destroy();
    this.livres.length = 0;
    this.normal.destroy({ children: true });
    this.aditiva.destroy({ children: true });
  }
}

/** Uma animação: um roteiro de `ms` milissegundos que desenha a si mesmo pela fração do tempo. */
export interface Animacao {
  ms: number;
  /** Começa depois deste atraso (o impacto da bola de fogo espera ela cair). */
  atrasoMs?: number;
  /** `t` de 0 a 1; `ms` desde o começo. Devolve false para acabar antes. */
  desenhar: (t: number, ms: number, p: Pincel) => boolean | undefined;
  /** Quando termina (subemissões: a corrente que recolhe chama o tranco). */
  aoFim?: () => void;
  /** As silhuetas essenciais ficam mesmo acima do teto; os enfeites saem primeiro. */
  enfeite?: boolean;
}

interface Viva {
  a: Animacao;
  inicio: number;
}

export class Animacoes {
  private readonly vivas: Viva[] = [];
  /** Teto de animações simultâneas (D-124: acima dele, os enfeites mais antigos saem). */
  limite = 48;

  constructor(private readonly pincel: Pincel) {}

  tocar(a: Animacao, agoraMs: number): void {
    if (this.vivas.length >= this.limite) {
      // Marco 59 (06/12/2026): sai primeiro o que já começou (o agendado, como a etapa de uma ultimate, espera a vez).
      let i = this.vivas.findIndex((v) => v.a.enfeite && v.inicio <= agoraMs);
      if (i < 0) i = this.vivas.findIndex((v) => v.inicio <= agoraMs);
      this.vivas.splice(Math.max(0, i), 1);
    }
    this.vivas.push({ a, inicio: agoraMs + (a.atrasoMs ?? 0) });
  }

  quadro(agoraMs: number, antes?: () => void): void {
    this.pincel.comecar();
    // Os projéteis e canais ativos têm prioridade sobre as faíscas de impactos passados.
    antes?.();
    for (let i = 0; i < this.vivas.length; i++) {
      const v = this.vivas[i];
      if (!v) continue;
      const ms = agoraMs - v.inicio;
      if (ms < 0) continue;
      const t = Math.min(1, ms / v.a.ms);
      const segue = v.a.desenhar(t, ms, this.pincel) !== false && t < 1;
      if (!segue) {
        this.vivas.splice(i, 1);
        i--;
        v.a.aoFim?.();
      }
    }
    this.pincel.terminar();
  }

  get quantidade(): number {
    return this.vivas.length;
  }

  limpar(): void {
    this.vivas.length = 0;
    this.pincel.comecar();
    this.pincel.terminar();
  }
}

// --- Curvas pequenas, usadas pelas silhuetas.
export const suave = (t: number) => t * t * (3 - 2 * t);
export const sai = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
export const entra = (t: number) => t * t;
/** Sobe rápido até `pico` e desce devagar até o fim (o brilho de um impacto). */
export const pico = (t: number, p = 0.15) => (t < p ? t / p : 1 - (t - p) / (1 - p));
/** O pulo de quem passa do ponto e volta (o escudo que se forma, o elo que prende). */
export const elastica = (t: number) => (t >= 1 ? 1 : 1 - Math.cos(t * Math.PI * 4.5) * Math.exp(-t * 6));
