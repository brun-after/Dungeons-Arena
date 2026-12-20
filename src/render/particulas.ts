import { ehChama } from './vfx/grimorio/pigmentos';
// Sistema de partículas (§2.16). Marco 12 (14/10/2026), D-056. Texturas geradas uma vez (ponto, brilho,
// fumaça, anel, estrela, faísca) e partículas reaproveitadas num pool. Vivem em coordenadas de mundo, então
// acompanham câmera e zoom. O teto vem da qualidade (§4.10): no mínimo, nenhuma partícula. Usa um PRNG
// visual próprio (Math.random): nunca consome a sequência da simulação (§2.1).
// Marco 13 (14/10/2026): a origem é projetada (de cima ou isométrica); a partícula voa no espaço da tela.
// Marco 11A (16/10/2026, D-066): ParticleContainer do Pixi (dois: aditivo e normal) com todas as texturas num atlas
// só, gerado uma vez — muito mais partículas pelo mesmo custo. Formas de emissão, cor ao longo da vida, giro e
// arrasto. Com movimento reduzido, metade das partículas e nada de giro.
// Marco 26 (29/10/2026, D-124): um segundo atlas, rico (vfx/texturas.ts, canvas com gradiente), com os seus dois
// contêineres; flipbook (`quadros`), `esticar`, curvas de vida, cores em paradas, turbulência e `aoMorrer`. As peças,
// fitas e marcas pegam as texturas daqui (`textura`) e emitem em px de tela (`emitirNaTela`).

import { CanvasSource, Container, Graphics, ParticleContainer, Rectangle, RenderTexture, Texture, type IParticle, type Renderer } from 'pixi.js';
import { CELULA_PX } from './camera-calculo';
import { centroDaCelula, type Projecao } from './projecao';
import { PRESETS_PARTICULA, TEXTURAS_PARTICULA, type CurvaVida, type Emissao, type NomePreset, type TexturaParticula } from './presets-particula';
import { celulaDaTextura, LADO_HD, LADO_RICO, pintarAtlasHd, pintarAtlasRico, TEXTURAS_HD, TEXTURAS_RICAS, type TexturaRica } from './vfx/texturas';

/** A altura (células) das partículas no ar no isométrico: a do corpo e a dos projéteis em voo. */
export const ALTURA_NO_AR = 0.4;

/** Um único objeto reutilizado pelo Pixi e pelo movimento. As curvas e os quadros
 * pertencem à emissão inteira e a reserva não retém a receita do último golpe. */
class Particula implements IParticle {
  readonly anchorX = 0.5;
  readonly anchorY = 0.5;
  x = 0;
  y = 0;
  scaleX = 0;
  scaleY = 0;
  rotation = 0;
  color = 0;
  emissao: Emissao | null = null;
  vx = 0;
  vy = 0;
  idadeMs = 0;
  vidaMs = 0;
  cor = 0;
  corHabilidade = 0;
  giro = 0;
  quadro0 = 0;
  esticar = 0;
  fase = 0;
  filha = false;
  detalhe = false;
  acumuladoMs = 0;

  constructor(public texture: Texture) {}
}

type Ponto = { x: number; y: number };
interface Rajada {
  e: Emissao;
  a: Ponto;
  cor: number;
  total: number;
  partes: number;
  parte: number;
}

const DETALHES = new Set(['espectro', 'fumaca', 'fumaca1', 'fumaca2', 'fumaca3', 'cinza', 'brasa', 'cintilar', 'folha', 'faisca']);

const LADO = 32;
const entre = (a: number, b: number) => a + Math.random() * (b - a);

/** IParticle.color guarda RGBA em um único inteiro, com o vermelho no byte baixo. */
function corPixi(rgb: number, alpha: number): number {
  const a = Math.min(1, Math.max(0, alpha)) * 255;
  return (a << 24) | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >>> 16) & 0xff);
}

function misturar(a: number, b: number, f: number): number {
  const c = (s: number) => Math.round(((a >> s) & 0xff) + (((b >> s) & 0xff) - ((a >> s) & 0xff)) * f);
  return (c(16) << 16) | (c(8) << 8) | c(0);
}

/** Desenha cada textura numa célula de 32 px (centro em 16,16). */
function desenharTextura(g: Graphics, tipo: TexturaParticula, ox: number): void {
  const cx = ox + 16;
  const cy = 16;
  switch (tipo) {
    case 'ponto':
      g.circle(cx, cy, 6).fill(0xffffff);
      return;
    case 'brilho':
      for (let r = 15; r >= 1; r--) g.circle(cx, cy, r).fill({ color: 0xffffff, alpha: 0.07 + (15 - r) * 0.004 });
      return;
    case 'fumaca':
      for (let r = 15; r >= 3; r--) g.circle(cx + Math.sin(r) * 1.5, cy + Math.cos(r) * 1.5, r).fill({ color: 0xffffff, alpha: 0.06 });
      return;
    case 'anel':
      g.circle(cx, cy, 12).stroke({ width: 2, color: 0xffffff });
      return;
    case 'estrela': {
      const pontos: number[] = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 14 : 6;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pontos.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      g.poly(pontos).fill(0xffffff);
      return;
    }
    case 'faisca':
      g.poly([cx, cy - 15, cx + 2, cy, cx, cy + 15, cx - 2, cy]).fill(0xffffff);
      return;
    case 'gota':
      g.circle(cx, cy + 4, 7).fill(0xffffff);
      g.poly([cx - 6, cy + 1, cx, cy - 13, cx + 6, cy + 1]).fill(0xffffff);
      return;
    case 'floco':
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        g.moveTo(cx, cy)
          .lineTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13)
          .stroke({ width: 2, color: 0xffffff });
      }
      g.circle(cx, cy, 3).fill(0xffffff);
      return;
    case 'runa':
      g.circle(cx, cy, 12).stroke({ width: 2, color: 0xffffff, alpha: 0.7 });
      g.moveTo(cx - 6, cy - 8).lineTo(cx + 6, cy - 8).lineTo(cx - 4, cy + 8).lineTo(cx + 6, cy + 8).stroke({ width: 2, color: 0xffffff });
      g.moveTo(cx, cy - 11).lineTo(cx, cy + 11).stroke({ width: 2, color: 0xffffff });
      return;
    case 'bolha':
      g.circle(cx, cy, 11).fill({ color: 0xffffff, alpha: 0.18 }).stroke({ width: 2, color: 0xffffff });
      g.circle(cx - 4, cy - 4, 3).fill(0xffffff);
      return;
    case 'lasca':
      g.poly([cx, cy - 14, cx + 6, cy + 2, cx - 1, cy + 14, cx - 6, cy]).fill(0xffffff);
      return;
    case 'corte':
      // Arco de golpe: a meia-lua afinando nas pontas.
      g.arc(cx, cy + 6, 14, Math.PI * 1.1, Math.PI * 1.9).arc(cx, cy + 10, 11, Math.PI * 1.9, Math.PI * 1.1, true).fill(0xffffff);
      return;
    case 'chama':
      g.circle(cx, cy + 5, 8).fill(0xffffff);
      g.poly([cx - 8, cy + 4, cx - 2, cy - 6, cx, cy - 15, cx + 3, cy - 5, cx + 8, cy + 4]).fill(0xffffff);
      return;
    case 'flecha':
      // Ajuste de 16/10/2026 (D-067): apontando para cima (−y), como a faísca — haste fina, ponta e penas.
      g.moveTo(cx, cy - 10).lineTo(cx, cy + 13).stroke({ width: 2, color: 0xb9a382 });
      g.poly([cx, cy - 15, cx + 3.5, cy - 8, cx - 3.5, cy - 8]).fill(0xffffff);
      g.poly([cx, cy + 8, cx + 4, cy + 14, cx + 4, cy + 10, cx, cy + 5]).fill({ color: 0xffffff, alpha: 0.85 });
      g.poly([cx, cy + 8, cx - 4, cy + 14, cx - 4, cy + 10, cx, cy + 5]).fill({ color: 0xffffff, alpha: 0.85 });
      return;
    case 'arco': {
      // Marco 24 (25/10/2026): o raio que se ramifica — um zigue-zague com dois galhos.
      const traco = { width: 2, color: 0xffffff };
      g.moveTo(cx - 2, cy - 15).lineTo(cx + 4, cy - 6).lineTo(cx - 3, cy + 1).lineTo(cx + 3, cy + 8).lineTo(cx - 1, cy + 15).stroke(traco);
      g.moveTo(cx + 4, cy - 6).lineTo(cx + 11, cy - 2).lineTo(cx + 13, cy + 4).stroke({ width: 1.5, color: 0xffffff, alpha: 0.8 });
      g.moveTo(cx - 3, cy + 1).lineTo(cx - 10, cy + 4).stroke({ width: 1.5, color: 0xffffff, alpha: 0.7 });
      return;
    }
    case 'cristal':
      // O gelo facetado: losango alongado com a face clara e a escura.
      g.poly([cx, cy - 15, cx + 7, cy - 2, cx, cy + 15, cx - 7, cy - 2]).fill({ color: 0xffffff, alpha: 0.75 });
      g.poly([cx, cy - 15, cx + 7, cy - 2, cx, cy + 3]).fill(0xffffff);
      g.moveTo(cx, cy - 15).lineTo(cx, cy + 15).stroke({ width: 1, color: 0xffffff, alpha: 0.9 });
      return;
    case 'teia':
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 4) * i;
        g.moveTo(cx - Math.cos(a) * 13, cy - Math.sin(a) * 13)
          .lineTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13)
          .stroke({ width: 1.5, color: 0xffffff });
      }
      g.circle(cx, cy, 5).stroke({ width: 1.5, color: 0xffffff });
      g.circle(cx, cy, 10).stroke({ width: 1.5, color: 0xffffff, alpha: 0.8 });
      return;
  }
}


/** Marco 26 (D-124): a curva da vida (0 a 1) de cada `CurvaVida`. */
export function curva(c: CurvaVida | undefined, f: number): number {
  switch (c) {
    case 'sai':
      return 1 - (1 - f) * (1 - f) * (1 - f);
    case 'entra':
      return f * f;
    case 'pulso':
      return Math.sin(f * Math.PI);
    case 'sino':
      return f < 0.5 ? f * 2 : 2 - f * 2;
    default:
      return f;
  }
}

/** Marco 26 (D-124): a cor de uma lista de paradas na fração `f` da vida. */
export function corNasParadas(cores: readonly (number | null)[], f: number, cor = 0xffffff): number {
  if (cores.length === 1) return cores[0] ?? cor;
  const pos = Math.min(0.9999, Math.max(0, f)) * (cores.length - 1);
  const i = Math.floor(pos);
  return misturar(cores[i] ?? cor, cores[i + 1] ?? cor, pos - i);
}

/** A textura e a família de atlas dela (os dois atlas não se misturam num ParticleContainer). */
interface TexturaNoAtlas {
  t: Texture;
  rica: boolean;
}

export class SistemaParticulas {
  private readonly camada = new Container({ label: 'particulas' });
  private readonly normal: ParticleContainer<Particula>;
  private readonly aditiva: ParticleContainer<Particula>;
  /** Marco 26 (D-124): os contêineres do atlas rico (outra textura-base). */
  private readonly normalRica: ParticleContainer<Particula> | null = null;
  private readonly aditivaRica: ParticleContainer<Particula> | null = null;
  private readonly camadas: ParticleContainer<Particula>[];
  private readonly atlas: Texture;
  private readonly atlasRico: Texture | null = null;
  private readonly texturas = new Map<string, TexturaNoAtlas>();
  /** 07/12/2026: as cópias grandes do círculo e das runas, só para o pincel. */
  private readonly texturasHd = new Map<string, Texture>();
  private readonly vivas: Particula[] = [];
  private readonly livres: Particula[] = [];
  private mortas = 0;
  private readonly rajadas: Rajada[] = [];
  private pendentes = 0;
  private economiaMs = 0;
  private intervaloMs = 0;
  /** Teto de partículas vivas, da qualidade atual. */
  limite = 300;
  /** Movimento reduzido: metade das partículas e sem giro. */
  reduzido = false;

  constructor(
    pai: Container,
    renderer: Renderer,
    private readonly projecao: () => Projecao,
  ) {
    pai.addChild(this.camada);
    const g = new Graphics();
    TEXTURAS_PARTICULA.forEach((tipo, i) => {
      desenharTextura(g, tipo, i * LADO);
    });
    // Um retângulo invisível garante a largura toda do atlas.
    g.rect(0, 0, TEXTURAS_PARTICULA.length * LADO, LADO).fill({ color: 0x000000, alpha: 0 });
    this.atlas = renderer.generateTexture({ target: g, resolution: 2, frame: new Rectangle(0, 0, TEXTURAS_PARTICULA.length * LADO, LADO) });
    g.destroy();
    TEXTURAS_PARTICULA.forEach((tipo, i) => {
      this.texturas.set(tipo, { t: new Texture({ source: this.atlas.source, frame: new Rectangle(i * LADO, 0, LADO, LADO) }), rica: false });
    });
    // Só o atlas rico tem animação de textura. No básico, os UVs só mudam com a composição da camada.
    const dinamicas = { position: true, rotation: true, color: true, vertex: true, uvs: false };
    this.normal = new ParticleContainer({ texture: this.atlas, dynamicProperties: dinamicas });
    this.aditiva = new ParticleContainer({ texture: this.atlas, dynamicProperties: dinamicas });
    this.aditiva.blendMode = 'add';
    // Marco 26 (29/10/2026, D-124): o atlas rico, pintado em canvas (64 px vistos como 32: a mesma escala).
    const canvas = pintarAtlasRico();
    if (canvas) {
      const fonte = new CanvasSource({ resource: canvas, resolution: LADO_RICO / LADO });
      this.atlasRico = new Texture({ source: fonte });
      for (const nome of TEXTURAS_RICAS) {
        const c = celulaDaTextura(nome);
        const k = LADO / LADO_RICO;
        this.texturas.set(nome, { t: new Texture({ source: fonte, frame: new Rectangle(c.x * k, c.y * k, LADO, LADO) }), rica: true });
      }
      const animadas = { ...dinamicas, uvs: true };
      this.normalRica = new ParticleContainer({ texture: this.atlasRico, dynamicProperties: animadas });
      this.aditivaRica = new ParticleContainer({ texture: this.atlasRico, dynamicProperties: animadas });
      this.aditivaRica.blendMode = 'add';
    }
    // 07/12/2026: as cópias de 256 px (vistas como 32, a mesma escala), para o círculo grande não pixelar.
    const hd = pintarAtlasHd();
    if (hd) {
      const fonte = new CanvasSource({ resource: hd, resolution: LADO_HD / LADO });
      TEXTURAS_HD.forEach((nome, i) => this.texturasHd.set(nome, new Texture({ source: fonte, frame: new Rectangle(i * LADO, 0, LADO, LADO) })));
    }
    this.camadas = [this.normal, this.normalRica, this.aditiva, this.aditivaRica]
      .filter((c): c is ParticleContainer<Particula> => c !== null);
    for (const camada of this.camadas) this.camada.addChild(camada);
  }

  /** Na entrada da cena e ao escolher uma qualidade maior no menu. */
  preparar(renderer: Renderer): void {
    // Folga para as filhas que já nascem antes da reciclagem das mães no fim do quadro.
    const reserva = Math.ceil(this.limite * 1.25);
    const existentes = this.livres.length + this.vivas.length;
    if (existentes >= reserva) return;
    // Uma mudança de qualidade pode ocorrer com uma animação em curso.
    const tamanhos = this.camadas.map(c => c.particleChildren.length);
    const alvo = RenderTexture.create({ width: 2, height: 2 });
    try {
      for (let i = 0; i < reserva - existentes; i++) {
        const camada = i < this.limite ? this.camadas[i % this.camadas.length] ?? this.normal : this.aditiva;
        const p = new Particula(camada.texture);
        this.livres.push(p);
        camada.particleChildren.push(p);
      }
      for (const camada of this.camadas) {
        // O Pixi dimensiona o buffer de cada camada pelo primeiro desenho. Uma explosão
        // concentra 54 de 62 partículas na aditiva. Repetir uma referência invisível
        // no aquecimento reserva os vértices sem duplicar o pool ou as texturas.
        const lista = camada.particleChildren;
        const modelo = lista[0];
        const teto = camada.blendMode === 'add' ? this.limite : Math.ceil(this.limite / this.camadas.length);
        if (modelo) while (lista.length < teto) lista.push(modelo);
        camada.update();
      }
      renderer.render({ container: this.camada, target: alvo, clear: true });
    } finally {
      this.camadas.forEach((camada, i) => {
        camada.particleChildren.length = tamanhos[i] ?? 0;
        camada.update();
      });
      alvo.destroy(true);
    }
  }

  /** Quantas estão vivas (para o teto e para o diagnóstico/e2e). */
  get quantidade(): number {
    return this.vivas.length - this.mortas;
  }

  /** Marco 26 (D-124): a textura pelo nome (as peças, fitas e marcas usam as mesmas do atlas). */
  textura(nome: TexturaParticula | TexturaRica): Texture | null {
    return this.texturas.get(nome)?.t ?? null;
  }

  /** 07/12/2026: a textura para o pincel (sprite solto): a cópia grande quando há, senão a do atlas. */
  texturaDoPincel(nome: TexturaParticula | TexturaRica): Texture | null {
    return this.texturasHd.get(nome) ?? this.textura(nome);
  }

  /** Marco 26 (D-124): o centro de uma célula na tela, na altura do corpo (como as emissões). */
  naTela(x: number, y: number): { x: number; y: number } {
    // A altura do corpo (e dos projéteis em voo) no isométrico: ALTURA_NO_AR células acima do chão.
    const proj = this.projecao();
    const c = centroDaCelula(x, y);
    const p = proj.projetar(c.x, c.y);
    return { x: p.x, y: p.y - (proj.visao === 'iso' ? CELULA_PX * ALTURA_NO_AR : 0) };
  }

  /**
   * Marco 49 (21/11/2026, D-194): a célula equivalente a (x, y) erguida `z` células (a parábola, a queda), para as
   * emissões de quem voa alto saírem na altura dele.
   */
  elevar(x: number, y: number, z: number): { x: number; y: number } {
    if (Math.abs(z) < 1e-3) return { x, y };
    const proj = this.projecao();
    const iso = proj.visao === 'iso';
    const c0 = centroDaCelula(x, y);
    const c1 = iso ? centroDaCelula(x + 1, y + 1) : centroDaCelula(x, y + 1);
    const porUnidade = proj.projetar(c1.x, c1.y).y - proj.projetar(c0.x, c0.y).y;
    if (porUnidade <= 1e-6) return { x, y };
    const k = (z * CELULA_PX * 0.6) / porUnidade;
    return iso ? { x: x - k, y: y - k } : { x, y: y - k };
  }

  /** O centro de uma célula no chão (sem a altura do corpo): as marcas e o que brota. */
  noChao(x: number, y: number): { x: number; y: number } {
    const c = centroDaCelula(x, y);
    return this.projecao().projetar(c.x, c.y);
  }

  get iso(): boolean {
    return this.projecao().visao === 'iso';
  }

  /**
   * Emite um preset em (x, y) de célula; com `ate`, espalha ao longo do segmento (raio, relâmpago, rastro) — ou, nas
   * emissões em cone, aponta para lá. `dir` (em células) é a direção do voo, para as emissões `orientada` (D-067).
   */
  emitir(nome: NomePreset, x: number, y: number, cor: number, ate?: { x: number; y: number }, dir?: { x: number; y: number }): void {
    this.emitirLista(PRESETS_PARTICULA[nome], x, y, cor, ate, dir);
  }

  /** Marco 26 (D-124): emite uma lista de emissões (as das assinaturas), como `emitir`. */
  emitirLista(lista: readonly Emissao[], x: number, y: number, cor: number, ate?: { x: number; y: number }, dir?: { x: number; y: number }): void {
    if (this.limite <= 0) return;
    const a = this.naTela(x, y);
    const b = ate ? this.naTela(ate.x, ate.y) : null;
    // D-067: a direção do voo na tela (projetada), para as emissões orientadas.
    const d = dir ? this.naTela(x + dir.x, y + dir.y) : null;
    const anguloVoo = d ? Math.atan2(d.y - a.y, d.x - a.x) : null;
    this.distribuir(lista, a, b, anguloVoo, cor);
  }

  /** Marco 26 (D-124): emite em px de tela (as peças e fitas que já sabem onde estão). */
  emitirNaTela(lista: readonly Emissao[], x: number, y: number, cor: number, ate?: { x: number; y: number }, angulo?: number): void {
    if (this.limite <= 0) return;
    this.distribuir(lista, { x, y }, ate ?? null, angulo ?? null, cor);
  }

  // Intercalar índices deixa o anel completo desde o impacto. Linhas e rastros não esperam.
  private distribuir(lista: readonly Emissao[], a: Ponto, b: Ponto | null, angulo: number | null, cor: number): void {
    let n = 0;
    if (!b && angulo === null) for (const e of lista) n += this.contar(e);
    const quadros = n >= 48 ? 3 : n >= 18 ? 2 : 1;
    for (const e of lista) {
      const total = Math.min(this.contar(e), this.limite - this.quantidade - this.pendentes);
      if (total <= 0) continue;
      const partes = total >= 6 && e.vidaMs[0] >= 120 && e.direcao !== 'orientada' ? quadros : 1;
      this.nascer(e, a, b, angulo, cor, false, total, 0, partes);
      if (partes > 1) {
        this.pendentes += total - Math.ceil(total / partes);
        this.rajadas.push({ e, a, cor, total, partes, parte: 0 });
      }
    }
  }

  private contar(e: Emissao): number {
    return this.reduzido ? Math.ceil(e.quantidade / 2) : e.quantidade;
  }

  private continuarRajadas(): void {
    for (let i = this.rajadas.length - 1; i >= 0; i--) {
      const r = this.rajadas[i];
      if (!r) continue;
      // O primeiro atualizar() ainda pertence ao quadro da emissão.
      const inicio = r.parte++;
      if (inicio === 0) continue;
      this.pendentes -= Math.ceil((r.total - inicio) / r.partes);
      this.nascer(r.e, r.a, null, null, r.cor, false, r.total, inicio, r.partes);
      if (r.parte === r.partes) this.rajadas.splice(i, 1);
    }
  }

  private nascer(e: Emissao, a: Ponto, b: Ponto | null, anguloVoo: number | null, cor: number, filha = false,
    quantidade = this.contar(e), inicio = 0, passo = 1): void {
    // O cone vale com `ate` (aponta para lá); as outras formas com `ate` correm ao longo do segmento.
    const forma = e.forma === 'cone' ? 'cone' : b ? 'linha' : (e.forma ?? 'ponto');
    const fim = b ?? a;
    const tex = this.texturas.get(e.quadros?.[0] ?? e.textura);
    if (!tex) return;
    const destino = tex.rica ? (e.aditivo ? this.aditivaRica : this.normalRica) : e.aditivo ? this.aditiva : this.normal;
    if (!destino) return;
    const sobe = ehChama(e.textura) || !!e.quadros?.some(ehChama);
    const corInicial = e.cores?.[0] === null ? cor : e.cores?.[0] ?? e.cor ?? cor;
    const color = corPixi(corInicial, e.alpha[0]);
    const detalhe = DETALHES.has(e.textura) && e.vidaMs[0] >= 200 && !b && e.direcao !== 'orientada';
    const aponta = APONTAM.has(e.textura) || (e.textura === 'corte' && (forma === 'anel' || forma === 'espiral'));
    const ereta = sobe || ERETAS.has(e.textura);
    for (let i = inicio; i < quantidade && this.quantidade < this.limite; i += passo) {
      let ox = a.x;
      let oy = a.y;
      let angulo: number;
      if (forma === 'anel' || forma === 'espiral') {
        const t = (i / quantidade) * Math.PI * 2 + entre(-0.1, 0.1);
        ox += Math.cos(t) * e.raio;
        oy += Math.sin(t) * e.raio;
        // Espiral: a velocidade sai tangente (o redemoinho gira em volta do centro).
        angulo = forma === 'espiral' ? t + Math.PI / 2 : t;
      } else {
        if (forma === 'linha') {
          const t = Math.random();
          ox += (fim.x - a.x) * t;
          oy += (fim.y - a.y) * t;
        }
        ox += entre(-e.raio, e.raio);
        oy += entre(-e.raio, e.raio);
        const abertura = e.abertura ?? (forma === 'cone' ? 0.5 : e.direcao === 'baixo' ? 0.5 : 0.7);
        angulo =
          forma === 'cone'
            ? Math.atan2(fim.y - a.y, fim.x - a.x) + entre(-abertura, abertura)
            : e.direcao === 'orientada'
              ? (anguloVoo ?? entre(0, Math.PI * 2)) + entre(-(e.abertura ?? 0), e.abertura ?? 0)
              : e.direcao === 'cima'
                ? -Math.PI / 2 + entre(-abertura, abertura)
                : e.direcao === 'baixo'
                  ? Math.PI / 2 + entre(-abertura, abertura)
                  : e.direcao === 'fora'
                    ? Math.atan2(oy - a.y, ox - a.x)
                    : entre(0, Math.PI * 2);
      }
      oy -= e.alturaInicial ?? 0;
      const v = entre(e.velocidade[0], e.velocidade[1]);
      const p = this.livres.pop() ?? new Particula(tex.t);
      p.texture = tex.t;
      p.x = ox;
      p.y = oy;
      p.scaleX = e.escala[0];
      p.scaleY = e.escala[0];
      // Faísca, lasca, gota e flecha apontam para onde voam (a orientada, para a direção pedida, mesmo parada).
      // Marco 24 (D-098): o corte em anel ou espiral sai tangente (as lâminas do giro em volta do corpo).
      p.rotation = ereta ? entre(-0.12, 0.12) : aponta || e.direcao === 'orientada' || e.esticar ? angulo + Math.PI / 2 : e.textura === 'corte' ? entre(-0.6, 0.6) : entre(0, Math.PI * 2);
      p.color = color;
      p.emissao = e;
      p.vx = Math.cos(angulo) * v;
      p.vy = Math.sin(angulo) * v;
      p.idadeMs = 0;
      p.vidaMs = entre(e.vidaMs[0], e.vidaMs[1]);
      p.cor = corInicial;
      p.corHabilidade = cor;
      p.giro = e.giro && !sobe && !this.reduzido ? entre(e.giro[0], e.giro[1]) : 0;
      p.detalhe = detalhe;
      p.acumuladoMs = 0;
      p.quadro0 = e.quadros ? Math.floor(Math.random() * 8) : 0;
      p.esticar = sobe ? 0 : e.esticar ?? 0;
      p.fase = e.turbulencia ? Math.random() * Math.PI * 2 : 0;
      p.filha = filha;
      destino.particleChildren.push(p);
      this.vivas.push(p);
    }
    destino.update();
  }

  private esvaziarCamadas(): void {
    for (const camada of this.camadas) {
      camada.particleChildren.length = 0;
      camada.update();
    }
  }

  /** Mantém a ordem de pintura. Uma passagem linear substitui uma busca e dois
   * deslocamentos de vetor por partícula que expira (inclusive em rajadas). */
  private reciclarMortas(): void {
    for (const camada of this.camadas) {
      const lista = camada.particleChildren;
      let n = 0;
      for (const p of lista) if (p.emissao) lista[n++] = p;
      if (n !== lista.length) {
        lista.length = n;
        camada.update();
      }
    }
    let n = 0;
    for (const p of this.vivas) {
      if (p.emissao) this.vivas[n++] = p;
      else this.livres.push(p);
    }
    this.vivas.length = n;
    this.mortas = 0;
  }

  /** Sob carga, só os adornos passam a 30 Hz. A idade e o descarte seguem em tempo real. */
  atualizar(dtMs: number): boolean {
    if (this.rajadas.length) this.continuarRajadas();
    this.economiaMs = dtMs > 20 || (this.limite > 0 && this.vivas.length >= this.limite * 0.75)
      ? 500 : Math.max(0, this.economiaMs - dtMs);
    const periodo = 1000 / 30;
    this.intervaloMs += dtMs;
    const detalhes = !this.economiaMs || dtMs >= 30 || this.intervaloMs >= periodo - 0.5;
    if (detalhes) this.intervaloMs = this.economiaMs && dtMs < 30 ? Math.max(0, this.intervaloMs - periodo) : 0;
    for (let i = this.vivas.length - 1; i >= 0; i--) {
      const p = this.vivas[i];
      const e = p?.emissao;
      if (!e) continue;
      p.idadeMs += dtMs;
      if (p.idadeMs >= p.vidaMs) {
        p.emissao = null;
        this.mortas++;
        // Marco 26 (D-124): o que nasce quando morre (uma geração só: as filhas não têm `aoMorrer` encadeado).
        if (!p.filha && e.aoMorrer) for (const filha of e.aoMorrer) this.nascer(filha, p, null, null, p.cor, true);
        continue;
      }
      if (!detalhes && p.detalhe) {
        p.acumuladoMs += dtMs;
        continue;
      }
      const dt = (p.acumuladoMs + dtMs) / 1000;
      p.acumuladoMs = 0;
      const f = p.idadeMs / p.vidaMs;
      if (e.arrasto && e.arrasto > 0) {
        const freio = Math.max(0, 1 - e.arrasto * dt);
        p.vx *= freio;
        p.vy *= freio;
      }
      p.vy += e.gravidade * dt;
      if (e.turbulencia && e.turbulencia > 0) {
        // Ruído barato: senos da posição e da idade, com a fase da partícula (sobe ondulando).
        p.vx += Math.sin(p.y * 0.09 + p.idadeMs * 0.008 + p.fase) * e.turbulencia * dt * 6;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const s = e.escala[0] + (e.escala[1] - e.escala[0]) * curva(e.curvaEscala, f);
      if (p.esticar > 0) {
        const rapidez = Math.hypot(p.vx, p.vy);
        p.rotation = Math.atan2(p.vy, p.vx) + Math.PI / 2;
        p.scaleX = s;
        p.scaleY = s * (1 + (p.esticar * rapidez) / 200);
      } else {
        p.scaleX = s;
        p.scaleY = s;
      }
      const alpha = e.alpha[0] + (e.alpha[1] - e.alpha[0]) * curva(e.curvaAlpha, f);
      if (p.giro !== 0) p.rotation += p.giro * dt;
      const cor = e.cores ? corNasParadas(e.cores, f, p.corHabilidade) : e.corFinal != null ? misturar(p.cor, e.corFinal, f) : p.cor;
      p.color = corPixi(cor, alpha);
      if (e.quadros) {
        // O flipbook roda a ~16 quadros/s, começando de um quadro sorteado (as chamas não tremulam juntas).
        const nome = e.quadros[(p.quadro0 + Math.floor(p.idadeMs / 60)) % e.quadros.length];
        if (nome) p.texture = this.textura(nome) ?? p.texture;
      }
    }
    if (this.mortas) this.reciclarMortas();
    return detalhes;
  }

  /** Some com todas as partículas (qualidade "mínimo" ou troca de fase). */
  limpar(): void {
    this.esvaziarCamadas();
    for (const p of this.vivas) {
      p.emissao = null;
      this.livres.push(p);
    }
    this.vivas.length = 0;
    this.rajadas.length = 0;
    this.mortas = this.pendentes = this.economiaMs = this.intervaloMs = 0;
  }

  destruir(): void {
    this.limpar();
    this.livres.length = 0;
    for (const t of this.texturas.values()) t.t.destroy(false);
    const fonteHd = this.texturasHd.get('glifo')?.source;
    for (const t of this.texturasHd.values()) t.destroy(false);
    fonteHd?.destroy();
    this.atlas.destroy(true);
    this.atlasRico?.destroy(true);
    this.camada.destroy({ children: true });
  }
}

/** Texturas que apontam para onde voam. */
const APONTAM: ReadonlySet<string> = new Set(['faisca', 'lasca', 'gota', 'flecha', 'gelo', 'pena', 'estilhaco', 'lamina', 'gota_viva']);
/** Marco 26 (D-124): texturas que ficam de pé (a chama sobe, a mão brota, o olho não gira). */
const ERETAS: ReadonlySet<string> = new Set(['espectro', 'chama0', 'chama1', 'chama2', 'chama3', 'chama4', 'chama5', 'chama6', 'chama7', 'alma', 'cranio', 'mao_ossea', 'espinho', 'olho', 'mira_alvo', 'onda_som', 'asa']);
