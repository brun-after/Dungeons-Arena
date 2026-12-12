import { desenhoDeAljava, tomoDeApoio } from '../data/instrumentos';
// A figura pré-renderizada de uma entidade (marco 32, 31/10/2026, D-131): o quadro do corpo, as camadas de armadura
// por cima dele (já recortadas pelo corpo) e as armas presas nas mãos medidas em cada quadro. A arma vai na frente ou
// atrás do corpo conforme a mão (nunca some atrás da perna), gira com o pulso e encurta quando aponta para a câmera.
// O brilho da arma (somado por cima dela): o elemento, o branco da mira cheia do Arqueiro (D-103) ou, do lendário em
// diante, a cor da raridade. Na conjuração (e no golpe) com tomo, a runa do elemento acende na página.

import { ilustracaoEquipada } from './ilustracao-equipada';
import { guardarNoAtlas, imagemDoAcessorio, texturaDoAcessorio } from './secundaria-no-atlas';
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Equipamento3d } from './adornos';
import { ehOmbreira, SEM_GIRO, TOMOS, tomoFechado } from './equipamento-3d';
import { maoNoQuadro, type AtlasDePersonagens } from './personagens-3d';
import type { EstadoPersonagem } from './quadros-personagem';
import type { Runa } from './runas';
import { desenharRunaDoElemento } from './runas-elementos';

/** Os estados em que a runa do tomo acende. */
const LENDO: ReadonlySet<EstadoPersonagem> = new Set(['golpe', 'conjurar', 'andarGolpe', 'andarConjurar']);
/** O lado da runa na página (px do atlas). */
const TAMANHO_RUNA = 18;
const MS_ABRIR_TOMO = 140;

/** A cor de destaque dos graus altos (lendário e última: objetos.ts COR_RARIDADE). */
const BRILHO_DO_GRAU: Readonly<Record<number, number>> = { 4: 0xf39c12, 5: 0xff4d6d };

const TINTAS_DA_ARMADURA = [0xe6d3bf, 0xf1d5ae, 0xbad8ff, 0xe1c1ff, 0xa6f4eb, 0xffc3a7] as const;

export interface QuadroDaFigura {
  modelo: string;
  estado: EstadoPersonagem;
  direcao: number;
  indice: number;
  /** A escala no mundo (a do atlas × a da entidade) e a altura acima do chão (px). */
  escala: number;
  alturaPx: number;
  tinta: number;
  equipamento: Equipamento3d | null;
  /** O brilho da arma: o branco da mira cheia (força 0 a 1) e o pulso (0 a 1). */
  branca: number;
  pulso: number;
  morto: boolean;
  /** A runa da magia em curso (o elemento dela), acesa no tomo enquanto lê; null sem magia. */
  runa: Runa | null;
  agoraMs: number;
  joias?: Partial<Record<'anel' | 'amuleto', string>> | undefined;
  grauDoApoio?: number;
  saque?: number;
  acessorio?: string | undefined;
}

export class Figura3d {
  readonly raiz = new Container();
  private readonly atras = new Container();
  private readonly corpo = new Sprite();
  private readonly frente = new Container();
  private readonly camadas: Sprite[] = [];
  private panoMs = 0;
  private inclinacao = 0;
  private velocidadePano = 0;
  private readonly maos = { d: new Sprite(), e: new Sprite() };
  private readonly tomos = { d: { abertura: 0, tempo: 0 }, e: { abertura: 0, tempo: 0 } };
  private readonly joias = { anel: new Sprite(), amuleto: new Sprite() };
  private readonly brilho = new Sprite();
  private readonly runa = new Graphics();
  private runaDesenhada: Runa | null = null;

  constructor() {
    this.raiz.addChild(this.atras, this.corpo, this.frente);
    this.brilho.blendMode = 'add';
    this.runa.blendMode = 'add';
  }

  /** Monta o quadro; false enquanto o atlas do corpo carrega (quem chama mostra o token desenhado). */
  atualizar(atlas: AtlasDePersonagens, q: QuadroDaFigura): boolean {
    const textura = atlas.quadro(q.modelo, q.estado, q.direcao, q.indice);
    const medidas = atlas.medidas(q.modelo);
    if (!textura || !medidas) return false;
    this.raiz.scale.set(q.escala);
    this.raiz.position.y = -q.alturaPx;
    this.corpo.texture = textura;
    this.corpo.anchor.set(medidas.ancoraX, medidas.ancoraY);
    this.corpo.tint = q.tinta;
    const eq = q.equipamento;
    this.vestir(atlas, q, eq);
    const coluna = atlas.coluna(q.modelo, q.estado, q.indice);
    const origem = { x: medidas.ancoraPxX, y: medidas.ancoraPxY };
    const principal = this.empunhar(atlas, q, 'd', eq?.arma ?? null, coluna, origem);
    const apoio = tomoDeApoio(q.acessorio, eq?.secundaria?.modelo);
    const secundaria = this.empunhar(atlas, q, 'e', apoio ? { modelo: 'tomo', grau: q.grauDoApoio ?? 0 } : eq?.secundaria ?? null, coluna, origem);
    const url = apoio ? undefined : imagemDoAcessorio(q.acessorio, eq?.secundaria?.modelo);
    const uso = q.saque ?? 0;
    if (url) {
      const s = this.maos.e, textura = texturaDoAcessorio(url);
      const mao = maoNoQuadro(q.modelo,'e',q.direcao,coluna);
      s.visible = !!textura && !!mao;
      if (textura && mao) {
        s.texture = textura;
        s.anchor.set(0.5);
        s.rotation = 0;
        s.position.set(mao.x-origem.x,mao.y-origem.y);
        const aljava = desenhoDeAljava(q.acessorio);
        s.scale.set(origem.y*(aljava || eq?.secundaria?.modelo === 'escudo' ? 0.36 : 0.16)/textura.height);
        const frente = aljava ? guardarNoAtlas(s,q.direcao,origem.y,0) : mao.frente;
        const pai = frente ? this.frente : this.atras;
        if (s.parent !== pai) pai.addChild(s);
      }
    } else if (eq?.secundaria && eq.secundaria.modelo !== 'escudo' && this.maos.e.visible && uso < 1) {
      const s = this.maos.e;
      const frente = guardarNoAtlas(s,q.direcao,origem.y,uso);
      const pai = uso < 0.5 ? (frente ? this.frente : this.atras) : s.parent;
      if (pai && s.parent !== pai) pai.addChild(s);
    }
    this.vestirJoias(q, coluna, origem);
    this.brilhar(principal, q, eq);
    const tomo = eq && TOMOS.has(eq.arma.modelo) ? principal : apoio || (eq && TOMOS.has(eq.secundaria?.modelo ?? '')) ? secundaria : null;
    this.ler(tomo, q);
    return true;
  }

  /**
   * 12/12/2026: o corpo, quando a figura é só ele (os monstros comuns: sem armadura, arma, joia nem runa à vista), para
   * a placa da cena 3D (cena3d/placas3d.ts); null quando há mais que o corpo (fica no Pixi).
   */
  soCorpo(): { textura: Texture; ancoraX: number; ancoraY: number; tinta: number } | null {
    if (this.atras.children.some((c) => c.visible) || this.frente.children.some((c) => c.visible)) return null;
    return { textura: this.corpo.texture, ancoraX: this.corpo.anchor.x, ancoraY: this.corpo.anchor.y, tinta: this.corpo.tint };
  }

  private vestirJoias(q: QuadroDaFigura, coluna: number, origem: {x: number; y: number}): void {
    const mao = maoNoQuadro(q.modelo, 'e', q.direcao, coluna);
    const rumo = q.direcao * Math.PI/4 - Math.PI/4;
    for (const slot of ['anel','amuleto'] as const) {
      const s = this.joias[slot], url = ilustracaoEquipada(q.joias?.[slot]);
      const textura = url ? texturaDoAcessorio(url) : null;
      const anel = slot === 'anel';
      s.visible = !!textura && (anel ? !!mao : !q.morto && Math.cos(rumo) >= 0);
      if (!s.visible || !textura) continue;
      const pai = anel && !mao?.frente ? this.atras : this.frente;
      if (s.parent !== pai) pai.addChild(s);
      s.anchor.set(0.5);
      s.texture = textura;
      s.scale.set(origem.y*(anel ? 0.033 : 0.082)/textura.height);
      if (anel && mao) s.position.set(mao.x-origem.x, mao.y-origem.y);
      else s.position.set(-Math.sin(rumo)*origem.y*0.065, -origem.y*0.65);
    }
  }

  /** A runa no meio da página do tomo, pulsando, por cima do livro. */
  private ler(tomo: Sprite | null, q: QuadroDaFigura): void {
    const g = this.runa;
    if (!tomo || !q.runa || q.morto || !LENDO.has(q.estado)) {
      g.visible = false;
      return;
    }
    if (this.runaDesenhada !== q.runa) {
      g.clear();
      desenharRunaDoElemento(g, q.runa, TAMANHO_RUNA);
      this.runaDesenhada = q.runa;
    }
    const pai = tomo.parent;
    if (!pai) return;
    // Por cima do livro (e do brilho, quando ele está no mesmo lado).
    if (g.parent !== pai) pai.addChild(g);
    else pai.setChildIndex(g, pai.children.length - 1);
    const t = tomo.texture;
    g.position.set(tomo.x + (0.5 - tomo.anchor.x) * t.width * tomo.scale.x, tomo.y + (0.5 - tomo.anchor.y) * t.height * tomo.scale.y);
    g.alpha = 0.7 + 0.3 * q.pulso;
    g.visible = true;
  }

  private vestir(atlas: AtlasDePersonagens, q: QuadroDaFigura, eq: Equipamento3d | null): void {
    const camadas = eq?.camadas ?? [];
    for (const [i, c] of camadas.entries()) {
      let s = this.camadas[i];
      if (!s) {
        s = new Sprite();
        this.camadas.push(s);
        this.corpo.addChild(s);
      }
      const t = atlas.quadro(c.nome, q.estado, q.direcao, q.indice);
      s.visible = t !== null;
      if (!t) continue;
      s.texture = t;
      // O último dígito da camada é o grau gravado no atlas.
      const grau = Number(c.nome.slice(-1));
      s.tint = TINTAS_DA_ARMADURA[grau] ?? 0xffffff;
      s.anchor.copyFrom(this.corpo.anchor);
      s.position.set(0);
      s.skew.x = 0;
      if (c.nome.includes('.capa-') && !q.morto) {
        const dt = Math.min(0.05, Math.max(0, (q.agoraMs - this.panoMs) / 1000));
        const anda = q.estado.startsWith('andar') || q.estado === 'correr';
        const alvo = anda ? -0.12 * Math.cos(q.direcao * Math.PI / 4) : 0;
        this.velocidadePano += (23 * (alvo - this.inclinacao) - 6 * this.velocidadePano) * dt;
        this.inclinacao += this.velocidadePano * dt;
        this.panoMs = q.agoraMs;
        // Os recortes já têm a oclusão do corpo. Um cisalhamento pequeno parte da gola.
        s.anchor.y = this.corpo.anchor.y * 0.45;
        s.y = (s.anchor.y - this.corpo.anchor.y) * t.height;
        s.skew.x = this.inclinacao;
      }
    }
    for (let i = camadas.length; i < this.camadas.length; i++) {
      const s = this.camadas[i];
      if (s) s.visible = false;
    }
  }

  /** A arma na mão do quadro (null: mão vazia, sem medida ou carregando). */
  private empunhar(
    atlas: AtlasDePersonagens,
    q: QuadroDaFigura,
    lado: 'd' | 'e',
    arma: Equipamento3d['arma'] | null,
    coluna: number,
    origem: { x: number; y: number },
  ): Sprite | null {
    const s = this.maos[lado];
    const tomo = this.tomos[lado];
    const passo = Math.max(0, Math.min(1, (q.agoraMs - tomo.tempo) / MS_ABRIR_TOMO));
    tomo.tempo = q.agoraMs;
    if (arma && TOMOS.has(arma.modelo)) {
      const outroTomoNaPrincipal = lado === 'e' && TOMOS.has(q.equipamento?.arma.modelo ?? '');
      const lendo = !q.morto && (lado === 'e' ? tomoDeApoio(q.acessorio, q.equipamento?.secundaria?.modelo) || (q.saque ?? 0) > 0.5 : !outroTomoNaPrincipal && !(q.saque ?? 0)) && LENDO.has(q.estado);
      tomo.abertura = q.morto ? 0 : lendo ? Math.min(1, tomo.abertura + passo) : Math.max(0, tomo.abertura - passo);
      const mao = tomo.abertura > 0 ? maoNoQuadro(q.modelo, lado, q.direcao, coluna) : null;
      const aberto = mao !== null && tomo.abertura >= 0.5;
      const livro = atlas.arma(aberto ? arma.modelo : tomoFechado(arma.modelo), arma.grau);
      s.visible = livro !== null;
      if (!livro) return null;
      const angulo = q.direcao * Math.PI / 4;
      const lateral = lado === 'd' ? -1 : 1;
      const frente = Math.sin(angulo);
      const x = lateral * (Math.abs(frente) * 0.1 + 0.035) * origem.y + Math.cos(angulo) * origem.y * 0.045;
      const y = -origem.y * 0.43;
      const visivel = mao && tomo.abertura >= 0.5 ? mao.frente : frente >= 0 || Math.sign(Math.cos(angulo)) === lateral;
      const pai = visivel ? this.frente : this.atras;
      if (s.parent !== pai) pai.addChild(s);
      s.texture = livro.textura;
      s.anchor.set(livro.pegaX, livro.pegaY);
      s.position.set(mao ? x + (mao.x - origem.x - x) * tomo.abertura : x,
        mao ? y + (mao.y - origem.y - y) * tomo.abertura : y);
      s.rotation = lateral * 0.16 * (1 - tomo.abertura);
      // A altura do recorte acompanha o antebraço, inclusive nos graus maiores.
      s.scale.set(origem.y * (aberto ? 0.23 : 0.24) / livro.textura.height);
      return aberto && lendo ? s : null;
    }
    tomo.abertura = 0;
    const mao = arma ? maoNoQuadro(q.modelo, lado, q.direcao, coluna) : null;
    const t = arma && mao && !ehOmbreira(arma.modelo) ? atlas.arma(arma.modelo, arma.grau) : null;
    if (!arma || !mao || !t) {
      s.visible = false;
      return null;
    }
    const pai = mao.frente ? this.frente : this.atras;
    if (s.parent !== pai) pai.addChild(s);
    s.texture = t.textura;
    s.anchor.set(t.pegaX, t.pegaY);
    s.position.set(mao.x - origem.x, mao.y - origem.y);
    const reta = SEM_GIRO.has(arma.modelo);
    s.rotation = reta ? 0 : mao.angulo;
    s.scale.set(1, reta ? 1 : mao.encurta);
    s.visible = true;
    return s;
  }

  private brilhar(arma: Sprite | null, q: QuadroDaFigura, eq: Equipamento3d | null): void {
    const b = this.brilho;
    const grau = eq?.arma.grau ?? 0;
    const cor = q.branca > 0 ? 0xffffff : (eq?.corElemento ?? BRILHO_DO_GRAU[grau] ?? null);
    if (!arma || cor === null || q.morto) {
      b.visible = false;
      return;
    }
    if (b.parent !== arma.parent) arma.parent?.addChild(b);
    b.texture = arma.texture;
    b.anchor.copyFrom(arma.anchor);
    b.position.copyFrom(arma.position);
    b.rotation = arma.rotation;
    b.scale.copyFrom(arma.scale);
    b.tint = cor;
    b.alpha = q.branca > 0 ? q.branca : eq?.corElemento != null ? 0.25 + 0.25 * q.pulso : 0.15 + 0.2 * q.pulso;
    b.visible = true;
  }

  destruir(): void {
    this.raiz.destroy({ children: true });
  }
}
