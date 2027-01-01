// A Forma de Névoa e a travessia do Posto usam a mesma fumaça sobre o palco 2D e a cena 3D.
// Cada dobra é uma cópia da textura da cena. Só se alteram a pose, a cor e a opacidade.
import { Container, Sprite, Texture } from 'pixi.js';
import { PONTAS_ELEMENTAIS, type PontaElemental } from '../../progression/vinculo';
import { texturaDaNevoa } from './textura-nevoa';
import { AlmasDoVazio } from './almas-do-vazio';
import { rampa } from './travessia-visual';

type Ponto = { x: number; y: number };

export interface NuvemNoQuadro {
  id: string;
  /** Pontos projetados, com o Necromante primeiro. */
  membros: Ponto[];
  cor: number;
  entrada?: number;
  vazio?: boolean;
}

export interface TrevasNoQuadro {
  servo: Ponto;
  aliado: Ponto;
  /** Da invocação ao aliado na saída do posto. Na chegada o percurso é inverso. */
  chegada: boolean;
  t: number;
}

interface Pedaco extends Ponto {
  r: number;
  ms: number;
  semente: number;
  cor: number;
}

const DESFAZ_MS = 1040;
const ALTURA = 22;
const LIMITE_PEDACOS = 32;
const LIMITE_SPRITES = 240;

/**
 * A cor da mistura das afinidades: a média das cores das pontas, cada uma pesando pela participação (o vínculo). Sem
 * nenhuma afinidade, null.
 */
export function corPelaParticipacao(pesos: Partial<Record<PontaElemental, number>>, corDe: (p: PontaElemental) => number): number | null {
  let total = 0, r = 0, g = 0, b = 0;
  for (const p of PONTAS_ELEMENTAIS) {
    const w = pesos[p] ?? 0;
    if (!(w > 0)) continue;
    const c = corDe(p);
    total += w;
    r += ((c >> 16) & 0xff) * w;
    g += ((c >> 8) & 0xff) * w;
    b += (c & 0xff) * w;
  }
  if (total <= 0) return null;
  return (Math.round(r / total) << 16) | (Math.round(g / total) << 8) | Math.round(b / total);
}

/** O tamanho da nuvem (raio horizontal, px): cresce com os mortos dentro dela e cobre o mais afastado. */
export function raioDaNuvem(membros: number, maisLonge: number): number {
  return Math.max(22 + 9 * Math.sqrt(Math.max(0, membros - 1)), maisLonge + 16);
}

export class NuvemDaNevoa {
  private readonly almas: AlmasDoVazio;
  private readonly fumaca = texturaDaNevoa();
  private readonly camada = new Container<Sprite>({ label: 'nevoa' });
  private usados = 0;
  private readonly pedacos: Pedaco[] = [];
  private readonly ultimo = new Map<string, { x: number; y: number; ms: number; visto: number }>();

  constructor(camadaAr: Container) {
    this.almas = new AlmasDoVazio(camadaAr, this.fumaca);
    camadaAr.addChild(this.camada);
  }

  private desenhar(x: number, y: number, largura: number, altura: number, angulo: number, cor: number, alfa: number, nitido = false): void {
    if (alfa <= .005 || this.usados >= LIMITE_SPRITES) return;
    const textura = nitido ? Texture.WHITE : this.fumaca;
    let s = this.camada.children[this.usados++];
    if (!s) {
      s = this.camada.addChild(new Sprite(textura));
      s.anchor.set(.5);
    } else if (s.texture !== textura) s.texture = textura;
    s.visible = true;
    s.position.set(x, y);
    s.scale.set(largura / textura.width, altura / textura.height);
    s.rotation = angulo;
    s.tint = cor;
    s.alpha = alfa;
  }

  quadro(nuvens: readonly NuvemNoQuadro[], agoraMs: number, reduzido: boolean, travessias: readonly TrevasNoQuadro[] = []): void {
    if (!nuvens.length && !travessias.length && !this.usados && !this.pedacos.length) return;
    const antes = this.usados;
    this.usados = 0;
    const t = reduzido ? 0 : agoraMs / 1000;
    const grupo = nuvens.length > 2;
    const simples = reduzido || nuvens.length > 6;
    if (simples) this.pedacos.length = 0;
    while (this.pedacos[0] && agoraMs - this.pedacos[0].ms >= DESFAZ_MS) this.pedacos.shift();
    // Desenha o rastro por baixo e reserva primeiro os sprites dos corpos.
    if (this.pedacos.length) {
      let livres = LIMITE_SPRITES - 11 * travessias.length;
      for (const n of nuvens) livres -= 14 + n.membros.length;
      for (const p of this.pedacos) {
        if (livres < 4) break;
        this.desfazer(p, (agoraMs - p.ms) / DESFAZ_MS);
        livres -= 4;
      }
    }
    for (const n of nuvens) this.nuvem(n, agoraMs, t, simples, grupo);
    this.almas.fimDoQuadro(agoraMs);
    for (const passagem of travessias) this.travessia(passagem, reduzido);
    for (const [id, u] of this.ultimo) if (u.visto !== agoraMs) this.ultimo.delete(id);
    for (let i = this.usados; i < antes; i++) this.camada.getChildAt(i).visible = false;
  }

  private nuvem(n: NuvemNoQuadro, agoraMs: number, t: number, simples: boolean, grupo: boolean): void {
    const dono = n.membros[0];
    if (!dono) return;
    // Quem ainda vem de longe leva a própria fumaça. Não desloca o centro para
    // fora do Necromante nem aumenta o custo de preencher a área entre os dois.
    let sx = dono.x, sy = dono.y, peso = 1;
    for (const m of n.membros) {
      if (Math.hypot(m.x - dono.x, m.y - dono.y) > 80) continue;
      sx += m.x;
      sy += m.y;
      peso++;
    }
    const x = sx / peso, y = sy / peso - ALTURA;
    const entrada = n.entrada ?? 1;
    const fase = (n.id.charCodeAt(n.id.length - 1) || 0) * 2.4;
    const f = t * .65 + fase;
    let longe = 0;
    for (const m of n.membros) {
      const dist = Math.hypot(m.x - x, (m.y - ALTURA - y) / .7);
      const separado = rampa(68, 110, dist);
      longe = Math.max(longe, dist * (1 - separado));
      const envolve = Math.max(separado, 1 - rampa(.7, 1, entrada));
      if (envolve > 0) this.desenhar(m.x, m.y - ALTURA, 63, 85, f, 0x76479c, entrada * envolve);
    }
    const r = Math.min(grupo ? 72 : 94, raioDaNuvem(n.membros.length, longe)) * (.72 + .28 * entrada);
    const pulso = Math.sin(f);
    if (!grupo) this.desenhar(x, y + ALTURA, 3 * r, .83 * r, 0, 0x09030c, .48 * entrada);
    this.desenhar(x, y, r * (3.75 + .17 * pulso), 2.45 * r, .12 * Math.cos(f), n.vazio ? 0x514060 : 0x9553d8, .81 * entrada);
    if (!simples) {
      // Volutas nos flancos, em ritmos diferentes: sobem e se misturam ao miolo.
      for (let i = 0; i < (grupo ? 3 : 6); i++) {
        const a = f * .65 + i * 2.4;
        const dx = Math.cos(a) * r * .7, dy = Math.sin(a * 1.7) * r * .38;
        this.desenhar(x + dx, y + dy, r * 1.56, r * 1.85, a, n.vazio ? 0x100c17 : i % 2 ? 0x9259cb : 0x442764, .76 * entrada);
      }
    }
    this.desenhar(x, y, r * 2.96, r * (1.96 + .12 * pulso), -.17 * pulso, n.vazio ? 0x040207 : 0x472768, .94 * entrada);
    const px = dono.x, py = dono.y - ALTURA - 4 + 2 * pulso;
    this.desenhar(px, py, 54, 49, -f, n.vazio ? 0x000000 : 0x291535, entrada);
    if (n.vazio) {
      this.almas.perseguir(n.id, { x, y }, r, agoraMs, entrada, simples);
      return;
    }
    const pisca = t && Math.sin(t * .86 + fase) > .993 ? .18 : 1;
    for (let lado = -1; lado <= 1; lado += 2) {
      const olho = px + lado * 4;
      if (!simples) this.desenhar(olho, py, 13, 7, lado * -.28, 0xb562ed, .91 * entrada);
      this.desenhar(olho, py, 4.1, 1.6 * pisca, lado * -.28, 0xece2fa, entrada, true);
    }
    if (simples) return;
    const u = this.ultimo.get(n.id);
    if (!u) this.ultimo.set(n.id, { x: px, y: py, ms: agoraMs, visto: agoraMs });
    else {
      u.visto = agoraMs;
      if (agoraMs - u.ms < (grupo ? 120 : 65) || Math.hypot(px - u.x, py - u.y) < 8) return;
      if (this.pedacos.length >= LIMITE_PEDACOS) this.pedacos.shift();
      this.pedacos.push({ x: u.x, y: u.y, r: Math.min(grupo ? 28 : 40, r * .72), ms: agoraMs, semente: f * 24, cor: n.cor });
      u.x = px;
      u.y = py;
      u.ms = agoraMs;
    }
  }

  /** O pedaço se desfaz em cinzas da cor das afinidades do Necromante. */
  private desfazer(p: Pedaco, u: number): void {
    const resta = 1 - u, r = p.r * (1 - u * .6);
    this.desenhar(p.x, p.y - u * 10, r * 2.7, r * 2, p.semente - u, 0x633882, .62 * resta * resta);
    const alfa = .88 * rampa(.12, .36, u) * Math.sqrt(resta);
    for (let k = 0; k < 3; k++) {
      const a = p.semente + k * 2.4;
      const d = p.r * (.5 + .28 * k + u * .48);
      this.desenhar(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * .74 - u * (23 + k * 7),
        (3.6 + k) * resta, 1.6 * resta, a + u * 3, p.cor, alfa, true);
    }
  }

  private travessia(p: TrevasNoQuadro, reduzido: boolean): void {
    // O mesmo manto flui do servo ao aliado, fecha dos pés à cabeça e,
    // no destino, se desenrola até formar outra vez a silhueta do servo.
    const u = p.chegada ? 1 - p.t : p.t;
    const a = rampa(0, .34, u);
    const giro = reduzido ? 0 : u * 4;
    const abre = rampa(.28, .96, u);
    this.desenhar(p.servo.x, p.servo.y - ALTURA, 64, 92, 0, 0x78449a, a * (1 - rampa(.38, .75, u)));
    const n = reduzido ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const f = i / n;
      const k = rampa(.08 + f * .29, .63 + f * .28, u);
      const ang = f * 9 + giro;
      const x = p.servo.x + (p.aliado.x - p.servo.x) * k;
      const y = p.servo.y + (p.aliado.y - p.servo.y) * k;
      const arco = reduzido ? 0 : 23 * Math.sin(k * Math.PI);
      this.desenhar(x + 14 * Math.cos(ang), y - 6 - f * 42 - arco, 44, 52, ang, i % 2 ? 0xa569dd : 0x552778, .85 * a);
    }
    this.desenhar(p.aliado.x, p.aliado.y - 28 * abre, 71, 40 + abre * 70, 0, 0x512575, abre);
  }

  limpar(): void {
    this.almas.fimDoQuadro();
    this.usados = 0;
    for (const s of this.camada.children) s.visible = false;
    this.pedacos.length = 0;
    this.ultimo.clear();
  }

  destruir(): void {
    this.almas.fimDoQuadro();
    this.camada.destroy({ children: true });
    this.fumaca.destroy(true);
  }
}
