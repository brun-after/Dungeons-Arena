import { desenhoDeAljava } from '../data/instrumentos';
// Montagem de um token fatiado (§2.16). Marco 13 (14/10/2026), D-058.
// Um container com o quadro inteiro (atalho de qualidade) e as 18 tiras, cada uma com as duas colunas das
// pernas; aplica a pose de render/caminhada.ts. A origem (0, 0) é a âncora da fonte: os pés na vista em pé,
// o centro na vista de cima.

import { Container, Sprite, type Texture } from 'pixi.js';
import { imagemDaReserva, imagemDoAcessorio, texturaDoAcessorio } from './secundaria-no-atlas';
import type { MaosDoQuadro } from './adornos';
import { TIRAS, type Pose } from './caminhada';
import type { FonteToken } from './texturas-criaturas';

export interface AplicarRig {
  pose: Pose;
  /** Altura do quadro na tela, em px de mundo. */
  alturaPx: number;
  /** 1 olha para a direita; −1 espelha. */
  sentido: number;
  /** Rotação extra (vista de cima: o ângulo do olhar). */
  rotacao: number;
  /** Direção do olhar na tela (unitária), para o empurrão do ataque. */
  direcao: { x: number; y: number };
  usarTiras: boolean;
  /** Marco 24 (D-098): de cima o giro do Redemoinho roda o corpo; em pé, o corpo vira de lado (escala) e volta. */
  vistaDeCima?: boolean;
  /** Marco 26 (25/10/2026, D-108): quanto as mãos andaram no quadro de membros (px da textura); a arma e a mão
   * secundária seguem. */
  maos?: MaosDoQuadro | null;
}

export class RigToken {
  readonly raiz = new Container({ label: 'token' });
  private readonly corpo = new Container();
  private readonly inteiro = new Sprite();
  /** D-067: o equipamento (capa atrás; armadura, elmo e armas na frente), no tamanho do quadro. */
  private readonly adornoAtras = new Sprite();
  private readonly adornoFrente = new Sprite();
  /** Marco 24 (25/10/2026, D-098): a arma principal, girando em torno da mão no golpe. */
  private readonly arma = new Sprite();
  /** Marco 25 (25/10/2026, D-103): a silhueta branca por cima da arma (o pulso do arco com a mira cheia). */
  private readonly brilhoArma = new Sprite();
  /** Marco 26 (D-108): a mão secundária (escudo ou segunda arma), seguindo a mão esquerda no quadro. */
  private readonly secundaria = new Sprite();
  private readonly objetoSecundario = new Sprite();
  private pivo = { x: 0, y: 0 };
  private readonly tiras: Sprite[] = [];
  private readonly colunas: [Sprite, Sprite][] = [];
  private fonte: FonteToken;

  constructor(fonte: FonteToken) {
    this.fonte = fonte;
    this.corpo.addChild(this.adornoAtras, this.inteiro);
    for (let i = 0; i < TIRAS; i++) {
      const s = new Sprite();
      const e = new Sprite();
      const d = new Sprite();
      this.tiras.push(s);
      this.colunas.push([e, d]);
      this.corpo.addChild(s, e, d);
    }
    this.corpo.addChild(this.adornoFrente, this.secundaria, this.arma, this.brilhoArma);
    this.adornoAtras.visible = this.adornoFrente.visible = this.arma.visible = this.brilhoArma.visible = this.secundaria.visible = false;
    this.objetoSecundario.visible = false;
    this.corpo.addChild(this.objetoSecundario);
    this.raiz.addChild(this.corpo);
    this.trocarFonte(fonte);
  }

  get fonteAtual(): FonteToken {
    return this.fonte;
  }

  trocarFonte(f: FonteToken): void {
    this.fonte = f;
    const ox = -f.ancoraX * f.largura;
    const oy = -f.ancoraY * f.altura;
    this.inteiro.texture = f.inteiro;
    this.inteiro.position.set(ox, oy);
    this.adornoAtras.position.set(ox, oy);
    this.adornoFrente.position.set(ox, oy);
    for (let i = 0; i < TIRAS; i++) {
      const y = oy + (f.bordas[i] ?? 0);
      const s = this.tiras[i];
      const par = this.colunas[i];
      const textura = f.tiras[i];
      const colunas = f.colunas[i];
      if (!s || !par || !textura || !colunas) continue;
      s.texture = textura;
      s.position.set(ox, y);
      par[0].texture = colunas[0];
      par[0].position.set(ox, y);
      par[1].texture = colunas[1];
      par[1].position.set(ox + f.meio, y);
    }
  }

  aplicar(o: AplicarRig): void {
    const f = this.fonte;
    const escala = o.alturaPx / f.altura;
    const p = o.pose;
    const empurrao = p.empurrao * f.largura * escala;
    this.corpo.position.set(o.direcao.x * empurrao, o.direcao.y * empurrao + p.dy * f.altura * escala);
    const giro = p.giro ?? 0;
    // Em pé, o giro vira o corpo de lado e de volta (a escala passa pelo cosseno, sem sumir no meio).
    const vira = giro !== 0 && !o.vistaDeCima ? Math.sign(Math.cos(giro) || 1) * Math.max(0.22, Math.abs(Math.cos(giro))) : 1;
    this.corpo.scale.set(escala * p.escalaX * o.sentido * vira, escala * p.escalaY);
    this.corpo.rotation = o.rotacao + p.rotacao * o.sentido + (o.vistaDeCima ? giro : 0);
    const ox0 = -f.ancoraX * f.largura;
    const oy0 = -f.ancoraY * f.altura;
    const a = p.arma;
    const maos = o.maos;
    this.arma.pivot.set(this.pivo.x, this.pivo.y);
    this.arma.position.set(ox0 + this.pivo.x + (a?.dx ?? 0) * f.largura + (maos?.d.x ?? 0), oy0 + this.pivo.y + (a?.dy ?? 0) * f.altura + (maos?.d.y ?? 0));
    this.secundaria.position.set(ox0 + (maos?.e.x ?? 0), oy0 + (maos?.e.y ?? 0));
    this.arma.rotation = a?.rotacao ?? 0;
    this.brilhoArma.pivot.copyFrom(this.arma.pivot);
    this.brilhoArma.position.copyFrom(this.arma.position);
    this.brilhoArma.rotation = this.arma.rotation;
    const tiras = o.usarTiras && p.tiras.length === TIRAS;
    this.inteiro.visible = !tiras;
    const ox = -f.ancoraX * f.largura;
    for (let i = 0; i < TIRAS; i++) {
      const s = this.tiras[i];
      const par = this.colunas[i];
      if (!s || !par) continue;
      const t = tiras ? p.tiras[i] : undefined;
      const colunas = t?.colunas ?? null;
      s.visible = !!t && !colunas;
      par[0].visible = par[1].visible = !!colunas;
      if (!t) continue;
      const y = -f.ancoraY * f.altura + (f.bordas[i] ?? 0);
      if (colunas) {
        par[0].position.set(ox + colunas.esquerda.dx * f.largura, y + colunas.esquerda.dy * f.altura);
        par[1].position.set(ox + f.meio + colunas.direita.dx * f.largura, y + colunas.direita.dy * f.altura);
      } else {
        s.position.set(ox + t.dx * f.largura, y + t.dy * f.altura);
      }
    }
  }

  /** D-067: as texturas do equipamento (null esconde a camada). Marco 24: a arma à parte, com o pivô na mão. */
  adornar(atras: Texture | null, frente: Texture | null, arma: Texture | null = null, pivo?: { x: number; y: number }, armaBranca: Texture | null = null, brilho = 0, secundaria: Texture | null = null): void {
    this.secundaria.visible = !!secundaria;
    if (secundaria && this.secundaria.texture !== secundaria) this.secundaria.texture = secundaria;
    this.arma.visible = !!arma;
    // Marco 25 (D-103): a silhueta branca da arma, com o alfa pedido (0 esconde).
    this.brilhoArma.visible = !!arma && !!armaBranca && brilho > 0;
    if (armaBranca && this.brilhoArma.texture !== armaBranca) this.brilhoArma.texture = armaBranca;
    this.brilhoArma.alpha = brilho;
    if (arma && this.arma.texture !== arma) this.arma.texture = arma;
    if (pivo) this.pivo = pivo;
    this.adornoAtras.visible = !!atras;
    if (atras && this.adornoAtras.texture !== atras) this.adornoAtras.texture = atras;
    this.adornoFrente.visible = !!frente;
    if (frente && this.adornoFrente.texture !== frente) this.adornoFrente.texture = frente;
  }

  posicionarSecundaria(desenho: string | undefined, modelo: string | null | undefined, uso: number, deCima: boolean, acabamento?: string): void {
    const s = this.objetoSecundario;
    const reserva = !!modelo && modelo !== 'escudo';
    const url = imagemDoAcessorio(desenho, modelo) ?? (reserva && desenho ? imagemDaReserva(desenho, acabamento) : undefined);
    const t = url ? texturaDoAcessorio(url) : null;
    s.visible = !!t;
    if (!t) return;
    this.secundaria.visible = false;
    s.texture = t;
    const f = this.fonte;
    const costas = reserva ? 1-uso : desenhoDeAljava(desenho) ? 1 : 0;
    const x = deCima ? 0.64 : 0.69, y = deCima ? 0.32 : 0.54;
    s.position.set((x+(0.49-x)*costas-f.ancoraX)*f.largura, (y+(0.40-y)*costas-f.ancoraY)*f.altura);
    // A posição da camada da mão já inclui o deslocamento do quadro de ataque.
    s.x += (1-costas) * (this.secundaria.x + f.ancoraX*f.largura);
    s.y += (1-costas) * (this.secundaria.y + f.ancoraY*f.altura) - Math.sin(Math.PI*costas)*f.altura*0.08;
    s.anchor.set(0.5);
    s.rotation = costas*(deCima ? 1.1 : -0.47) + (reserva ? uso*this.arma.rotation : 0);
    s.scale.set(f.altura*(reserva ? 0.43 : costas ? 0.31 : modelo === 'escudo' ? 0.34 : 0.17)/t.height);
    const indice = costas > 0.5 && !deCima ? 1 : this.corpo.children.length-1;
    if (this.corpo.getChildIndex(s) !== indice) this.corpo.setChildIndex(s,indice);
  }

  destruir(): void {
    this.raiz.destroy({ children: true });
  }
}
