// Terreno em blocos de 16×16 células (§2.16): cada bloco é desenhado uma vez por fase e
// escondido quando sai da viewport. Até o tileset (marco 11A), as células são cores lisas (D-009).
// Marco 10A-2 (14/10/2026): o matiz da fase (`matizGraus`) gira a paleta uma vez, ao criar o terreno.
// Marco 11A (16/10/2026, D-066): com o tileset do jogador, cada bloco vira um Container de sprites (peça do
// autotiling ou a escolhida à mão, NEAREST); sem tileset, as cores lisas de sempre. O matiz não tinge o tileset.
// Marco 23 (24/10/2026, D-092): na fase com tema, a paleta é a do tema (sem matiz), e cada bloco ganha os enfeites e
// os pilares do tema (render/decoracao.ts), também sobre o tileset.
// Marco 26 (25/10/2026, D-109): no isométrico, os enfeites altos e os pilares saem do terreno (ficam de pé em
// render/decoracao-iso.ts); sob o pilar fica o piso.
// Marco 31 (31/10/2026, D-130): com o solo (render/solo/), o chão de cada bloco é pintado num canvas com as texturas
// CC0 do tema, sem a grade das células: a cor lisa aparece só até o bloco ser assado (um por quadro) e continua como
// reserva (sem texturas, editor e tileset do jogador).

import { CanvasSource, Container, Graphics, ImageSource, Sprite, Texture, type MeshSimple } from 'pixi.js';
import { estiloDoPenhasco } from './penhascos';
import { OBSTACULO } from '../world/geografia';
import { relevoDaFase } from './relevo-tela';
import { deslocamentoDaCelula, malhaDoBloco, verticesDaCelula } from './solo/malha-relevo';
import { criarAssador, type AssadorDoBloco, type ImagemAssada } from './solo/assador-remoto';
import { pesosDoBloco, type ConfigSolo } from './solo/mascaras';
import type { TexturasDoSolo } from './solo/texturas';
import { varianteEmPassos, type PintorDeDesenhos } from './pintura';
import type { SoloTema } from '../world/solo';
import { desenharAmbiente } from './ambiente';
import { desenharDecoracao, desenharPilar } from './decoracao';
import { decoracoesDaFase, ehDecoracaoEmPe, ehPilar, hashCelula, type Decoracao } from '../world/decoracao';
import type { Tema } from '../world/temas';
import { eixoDaPonte, tipoEm, type Fase, type TipoCelula } from '../world/fase';
import { pecaDaCelula } from '../world/tileset';
import { CELULA_PX } from './camera-calculo';
import { CORES_EXTERIOR, COR_BRILHO_AGUA, desenharBrilhoDaAgua, desenharCelulaExterior, ehCelulaExterior } from './terreno-exterior';
import type { TexturasTileset } from './tileset-textura';
import { chaveDoAssado, guardarAssado, pegarAssado, soltarAssado, temAssado } from './solo/assados-guardados';

export const BLOCO_CELULAS = 16;

const COR_PAREDE = 0x15131b;
const COR_PAREDE_TOPO = 0x4a4357;
const COR_JUNTA = 0x2a2633;
const CORES_PISO = [0x3a3546, 0x3f3a4d, 0x36313f] as const;
const COR_SAIDA = 0xc98a1a;
const COR_SAIDA_MIOLO = 0xf3b442;

export interface Paleta {
  parede: number;
  paredeTopo: number;
  junta: number;
  piso: readonly [number, number, number];
}

/** Gira o matiz de uma cor (rotação no espaço RGB, matriz de matiz padrão); 0° devolve a mesma cor. */
export function girarMatiz(cor: number, graus: number): number {
  if (graus % 360 === 0) return cor;
  const r = (cor >> 16) & 0xff;
  const g = (cor >> 8) & 0xff;
  const b = cor & 0xff;
  const rad = (graus * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const canal = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = r * (0.213 + c * 0.787 - s * 0.213) + g * (0.715 - c * 0.715 - s * 0.715) + b * (0.072 - c * 0.072 + s * 0.928);
  const ng = r * (0.213 - c * 0.213 + s * 0.143) + g * (0.715 + c * 0.285 + s * 0.14) + b * (0.072 - c * 0.072 - s * 0.283);
  const nb = r * (0.213 - c * 0.213 - s * 0.787) + g * (0.715 - c * 0.715 + s * 0.715) + b * (0.072 + c * 0.928 + s * 0.072);
  return (canal(nr) << 16) | (canal(ng) << 8) | canal(nb);
}

export function paletaDe(matiz: number): Paleta {
  const gira = (cor: number) => girarMatiz(cor, matiz);
  return {
    parede: gira(COR_PAREDE),
    paredeTopo: gira(COR_PAREDE_TOPO),
    junta: gira(COR_JUNTA),
    piso: [gira(CORES_PISO[0]), gira(CORES_PISO[1]), gira(CORES_PISO[2])],
  };
}

/** Variação de piso por posição, com avalanche para não formar padrão diagonal (§2.16). */
export function variacaoPiso(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function desenharCelula(g: Graphics, fase: Fase, paleta: Paleta, x: number, y: number, tipo: TipoCelula, comTema = false): void {
  const px = x * CELULA_PX;
  const py = y * CELULA_PX;
  switch (tipo) {
    case 'piso': {
      const v = variacaoPiso(x, y);
      // 17/10/2026: base contínua, sem juntas por célula nem mudanças quadradas de cor.
      g.rect(px, py, CELULA_PX, CELULA_PX).fill(paleta.piso[0]);
      const p = CELULA_PX;
      // Marcas esparsas e irregulares: pedra gasta, cascalho, musgo e fissuras curtas.
      if (v < 0.17) {
        const dx = p * (0.25 + variacaoPiso(x + 71, y) * 0.5);
        const dy = p * (0.25 + variacaoPiso(x, y + 37) * 0.5);
        g.ellipse(px + dx, py + dy, p * 0.22, p * 0.12).fill({ color: paleta.piso[2], alpha: 0.35 });
        if (v < 0.045) {
          g.moveTo(px + dx - 6, py + dy + 2).lineTo(px + dx, py + dy - 3).lineTo(px + dx + 5, py + dy);
          g.stroke({ width: 1.3, color: paleta.junta, alpha: 0.6 });
        } else {
          g.circle(px + dx, py + dy, 1.4).fill({ color: paleta.piso[1], alpha: 0.7 });
          g.circle(px + dx + 4, py + dy - 3, 0.8).fill({ color: paleta.paredeTopo, alpha: 0.5 });
        }
      }
      // Só as bordas reais da sala têm sombra; o piso continua aberto entre células adjacentes.
      if (tipoEm(fase, x, y - 1) === 'parede') g.rect(px, py, p, 7).fill({ color: 0x0c0c13, alpha: 0.22 });
      if (tipoEm(fase, x - 1, y) === 'parede') g.rect(px, py, 5, p).fill({ color: 0x0c0c13, alpha: 0.16 });
      break;
    }
    case 'parede': {
      g.rect(px, py, CELULA_PX, CELULA_PX).fill(paleta.parede);
      // Face superior mais clara quando há piso abaixo: dá leitura de altura à parede.
      const sobrePiso = tipoEm(fase, x, y + 1) === 'piso' || tipoEm(fase, x, y + 1) === 'saida';
      if (sobrePiso) {
        g.rect(px, py + CELULA_PX - 8, CELULA_PX, 8).fill(paleta.paredeTopo);
        g.rect(px, py + CELULA_PX - 8, CELULA_PX, 2).fill({ color: 0xc3b5c6, alpha: 0.15 });
        // Marco 23 (D-092): na fase com tema, a face da parede ganha blocos na cor das juntas do tema.
        if (comTema) {
          const desvio = (y % 2) * (CELULA_PX / 4);
          g.rect(px, py + CELULA_PX - 24, CELULA_PX, 16).fill({ color: paleta.paredeTopo, alpha: 0.35 });
          g.rect(px, py + CELULA_PX - 17, CELULA_PX, 1.5).fill({ color: paleta.junta, alpha: 0.9 });
          for (const bx of [desvio, desvio + CELULA_PX / 2]) g.rect(px + bx, py + CELULA_PX - 24, 1.5, 7).fill({ color: paleta.junta, alpha: 0.9 });
          for (const bx of [desvio + CELULA_PX / 4, desvio + (3 * CELULA_PX) / 4]) if (bx < CELULA_PX) g.rect(px + bx, py + CELULA_PX - 16, 1.5, 8).fill({ color: paleta.junta, alpha: 0.9 });
        }
      }
      break;
    }
    case 'saida':
      g.rect(px, py, CELULA_PX, CELULA_PX).fill(COR_SAIDA);
      g.rect(px + 10, py + 10, CELULA_PX - 20, CELULA_PX - 20).fill(COR_SAIDA_MIOLO);
      break;
    case 'vazio':
      break;
    default:
      // Marco 29 (D-128): o chão do exterior do Mundo.
      desenharCelulaExterior(g, fase, x, y, tipo);
      break;
  }
}

export interface Terreno {
  /** Todas as câmeras do quadro: nenhuma delas pode descartar o chão usado pelas demais. */
  prepararVistas: (vistas: readonly (readonly [number, number, number, number])[]) => void;
  /**
   * Marco 30 (30/10/2026, D-129): o retângulo visível (px de mundo). Os blocos são desenhados quando chegam perto da
   * vista e descartados quando ficam longe (a região do Mundo tem 128×128 células).
   */
  atualizarVisibilidade: (x0: number, y0: number, x1: number, y1: number) => void;
  /** Marco 30 (D-129): a água ondula (o brilho oscila e corre); com movimento reduzido, fica parada. */
  animar: (agoraMs: number, reduzido: boolean) => void;
  /** Editor (marco 6C): redesenha o bloco da célula e o de cima (a parede depende de quem está abaixo). */
  redesenharCelula: (x: number, y: number) => void;
  /** Marco 26 (D-109): no isométrico, sem os enfeites altos e os pilares (redesenha os blocos na troca). */
  definirVisao: (iso: boolean) => void;
  /** Marco 41 (14/11/2026, D-169): o chão à vista já está assado (a cena nova da troca de região espera por isto). */
  pronto: () => boolean;
  destruir: () => void;
}

interface Bloco {
  /** Container do bloco: as cores lisas (Graphics) e, com tileset, os sprites por cima. */
  c: Container;
  g: Graphics;
  bx: number;
  by: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Marco 30 (D-129): desenhado agora (os longe da vista ficam vazios até voltarem). */
  desenhado: boolean;
  /** A camada animada do brilho da água (null sem água no bloco). */
  agua: Graphics | null;
  /** Marco 31 (D-130): o chão assado (embaixo de `g`), com o canvas e a textura dele. */
  /** Marco 43 (D-177): no relevo, a malha erguida no lugar do sprite. */
  solo: { sprite: Sprite | MeshSimple; canvas: ImagemAssada; chave: string } | null;
}

/** Marco 31 (D-130): o chão texturizado da fase (sem ele, as cores lisas de sempre). */
export interface SoloDoTerreno {
  tema: SoloTema;
  cfg: ConfigSolo;
  /** Pixels do canvas por pixel de mundo (a qualidade). */
  escala: number;
  /** A semente do ruído (a mesma fase, o mesmo chão). */
  semente: number;
  texturas: Promise<TexturasDoSolo>;
  /** Os enfeites repintados (render/pintura.ts); null desenha os de antes. */
  pintor?: PintorDeDesenhos | null;
}

/** Até quantos blocos a fase desenha tudo de uma vez (64×64 células); acima, sob demanda. */
const BLOCOS_DE_UMA_VEZ = 16;
/** 22/11/2026 (D-202): quantos blocos ficam no trabalhador ao mesmo tempo (o seguinte já espera, sem fila lá dentro). */
const PINTANDO_MAX = 2;

/** Margem (px de mundo) em volta da vista: perto dela o bloco é desenhado; além de três, descartado. */
const MARGEM_BLOCO = BLOCO_CELULAS * CELULA_PX;

export function criarTerreno(
  camada: Container,
  fase: Fase,
  tileset: TexturasTileset | null = null,
  tema: Tema | null = null,
  /** Marco 26 (D-113): os enfeites que vêm do estado (os quebráveis), desenhados por render/objetos.ts. */
  pular: ReadonlySet<string> = new Set(),
  solo: SoloDoTerreno | null = null,
): Terreno {
  const blocos: Bloco[] = [];
  // Marco 31 (D-130): o assador nasce quando as texturas chegam; os blocos desenhados entram na fila.
  let assador: AssadorDoBloco | null = null;
  const fila = new Set<Bloco>();
  /** 22/11/2026 (D-202): os blocos no trabalhador, com a chave pedida (o chão chega alguns quadros depois). */
  const pintando = new Map<Bloco, string>();
  let vistas: readonly (readonly [number, number, number, number])[] = [];
  let assouNoQuadro = false;
  let destruido = false;
  let soloResolvido = !solo || tileset !== null;
  if (solo && !tileset) {
    void solo.texturas.then((texturas) => {
      soloResolvido = true;
      if (destruido || texturas.size === 0) return;
      assador = criarAssador(texturas, solo.tema, solo.escala, fase.ambientes ?? [], solo.semente);
      // Marco 41 (14/11/2026, D-169): na fila, um por quadro (assar todos de uma vez travava a tela).
      for (const b of blocos) if (b.desenhado && !usarGuardado(b)) fila.add(b);
    });
  }
  const paleta: Paleta = tema ? tema.paleta : paletaDe(fase.matizGraus);
  let iso = false;
  // Marco 43 (15/11/2026, D-177): o relevo ergue o chão no isométrico (o assado vira malha; o resto, por célula).
  const relevo = relevoDaFase(fase);
  const rocha = estiloDoPenhasco(fase).rocha;
  const ergue = () => (iso ? relevo : null);
  /** Desenha `f` com o Graphics erguido pela altura da célula (x, y). */
  const naAltura = (gr: Graphics, x: number, y: number, f: () => void) => {
    const d = deslocamentoDaCelula(ergue(), x, y);
    if (d === 0) {
      f();
      return;
    }
    gr.setTransform(1, 0, 0, 1, -d, -d);
    f();
    gr.setTransform(1, 0, 0, 1, 0, 0);
  };
  // Os enfeites, por bloco (calculados uma vez; o editor não tem tema).
  const enfeites = new Map<number, Decoracao[]>();
  const porLinhaBlocos = Math.ceil(fase.largura / BLOCO_CELULAS);
  for (const d of decoracoesDaFase(fase, tema)) {
    if (pular.has(d.tipo)) continue;
    const chave = Math.floor(d.y / BLOCO_CELULAS) * porLinhaBlocos + Math.floor(d.x / BLOCO_CELULAS);
    const lista = enfeites.get(chave) ?? [];
    lista.push(d);
    enfeites.set(chave, lista);
  }
  /** Tira do bloco tudo menos a cor lisa e o chão assado. */
  const limparEnfeites = (b: Bloco) => {
    for (const filho of [...b.c.children]) {
      if (filho === b.g || filho === b.solo?.sprite) continue;
      b.c.removeChild(filho);
      filho.destroy();
    }
  };
  const soltarSolo = (b: Bloco) => {
    if (!b.solo) return;
    b.solo.sprite.destroy({ texture: true, textureSource: true });
    // Marco 41 (D-169): o canvas volta à guarda (render/solo/assados-guardados.ts), que decide quando apagá-lo.
    soltarAssado(b.solo.chave);
    b.solo = null;
  };
  const temaDoSolo = solo ? JSON.stringify(solo.tema) : '';
  const chaveDe = (b: Bloco) => chaveDoAssado(fase, b.bx, b.by, Math.min(fase.largura, b.bx + BLOCO_CELULAS), Math.min(fase.altura, b.by + BLOCO_CELULAS), temaDoSolo);
  /** Põe no bloco o chão pronto (a textura do bitmap do trabalhador ou da tela pintada na página). */
  const colocarSolo = (b: Bloco, imagem: ImagemAssada, chave: string) => {
    const fimX = Math.min(fase.largura, b.bx + BLOCO_CELULAS);
    const fimY = Math.min(fase.altura, b.by + BLOCO_CELULAS);
    soltarSolo(b);
    const textura = new Texture({ source: 'close' in imagem ? new ImageSource({ resource: imagem }) : new CanvasSource({ resource: imagem }) });
    const r = ergue();
    let sprite: Sprite | MeshSimple;
    if (r) sprite = malhaDoBloco(textura, r, { bx: b.bx, by: b.by, fimX, fimY });
    else {
      sprite = new Sprite(textura);
      sprite.position.set(b.x0, b.y0);
      sprite.width = b.x1 - b.x0;
      sprite.height = b.y1 - b.y0;
    }
    b.c.addChildAt(sprite, 0);
    b.solo = { sprite, canvas: imagem, chave };
    desenharBloco(b);
  };
  /** O chão já pronto na guarda (desta cena, da vizinha além da borda ou da região de antes): na hora. */
  const usarGuardado = (b: Bloco): boolean => {
    const chave = chaveDe(b);
    if (!temAssado(chave)) return false;
    const imagem = pegarAssado(chave);
    if (!imagem) return false;
    colocarSolo(b, imagem, chave);
    return true;
  };
  /**
   * 22/11/2026 (D-202): os pesos saem aqui e a pintura vai para o trabalhador (render/solo/assador-remoto.ts). O que
   * chega vai para a guarda; se o bloco saiu da vista ou mudou no caminho, fica só lá (a próxima vista o usa).
   */
  const pintarBloco = (b: Bloco) => {
    const a = assador;
    if (!a || !solo) return;
    const fimX = Math.min(fase.largura, b.bx + BLOCO_CELULAS);
    const fimY = Math.min(fase.altura, b.by + BLOCO_CELULAS);
    const chave = chaveDe(b);
    const pesos = pesosDoBloco(fase, solo.tema, b.bx, b.by, fimX - b.bx, fimY - b.by, solo.cfg, solo.semente);
    pintando.set(b, chave);
    void a.assar(pesos, b.x0, b.y0, a.lado(fimX - b.bx), a.lado(fimY - b.by)).then((imagem) => {
      if (pintando.get(b) === chave) pintando.delete(b);
      if (!imagem) {
        if (!destruido && b.desenhado && !b.solo) fila.add(b);
        return;
      }
      guardarAssado(chave, imagem);
      if (!destruido && b.desenhado && !b.solo && chaveDe(b) === chave) colocarSolo(b, imagem, chave);
      else soltarAssado(chave);
    });
  };
  const desenharBloco = (b: Bloco) => {
    b.g.clear();
    limparEnfeites(b);
    b.agua = null;
    b.desenhado = true;
    // Marco 41 (D-169): o bloco sem o chão assado sai na cor lisa e entra na fila (assar aqui, vários blocos no
    // mesmo quadro, travava a tela por segundos ao andar e na troca de região).
    if (assador && !b.solo) {
      // Já assado (por esta cena antes, pela vizinha além da borda ou pela cena da região de antes): na hora.
      if (usarGuardado(b)) return;
      fila.add(b);
    }
    const fimX = Math.min(fase.largura, b.bx + BLOCO_CELULAS);
    const fimY = Math.min(fase.altura, b.by + BLOCO_CELULAS);
    for (let y = b.by; y < fimY; y++) {
      for (let x = b.bx; x < fimX; x++) {
        const tipo = tipoEm(fase, x, y);
        const eixo = tipo === 'estrada' && eixoDaPonte(fase, x, y);
        if (eixo) {
          naAltura(b.g, x, y, () => {
            const p = CELULA_PX;
            b.g.rect(x * p, y * p, p, p).fill(0x513824);
            for (let i = 0; i < 4; i++) {
              const d = p * i / 4;
              b.g.rect(x * p + (eixo === 'x' ? d : 0), y * p + (eixo === 'y' ? d : 0), eixo === 'x' ? p / 4 - 1 : p, eixo === 'y' ? p / 4 - 1 : p).fill(i % 2 ? 0xaa8053 : 0x987045);
            }
          });
          continue;
        }
        // Marco 31 (D-130): com o chão assado, a cor lisa só desenha a saída (o resto já está no canvas).
        if (b.solo) {
          if (tipo === 'saida') naAltura(b.g, x, y, () => { desenharCelula(b.g, fase, paleta, x, y, tipo, tema !== null); });
          continue;
        }
        const peca = tileset ? pecaDaCelula(fase, x, y, 0) : null;
        const textura = peca && tileset ? tileset.textura(peca) : null;
        if (!textura) {
          // Uma placa plana na altura central deixava frestas nas encostas até chegar a textura.
          const r = ergue();
          if (r && tipo !== 'vazio' && tipo !== 'saida' && (!tileset || tipo !== 'parede')) {
            // Mesmo substrato do solo texturizado sob montanhas, rochedos e árvores.
            const natural = fase.obstaculos?.[y * fase.largura + x];
            const cor = natural === OBSTACULO.montanha ? rocha : natural ? CORES_EXTERIOR.mato
              : ehCelulaExterior(tipo) ? CORES_EXTERIOR[tipo] : tipo === 'piso' ? paleta.piso[0] : paleta.parede;
            b.g.poly(verticesDaCelula(r, x, y)).fill(cor);
            continue;
          }
          // Sem tileset (ou sem a peça no atlas): a cor lisa; parede funda com tileset fica no escuro.
          if (!tileset || tipo === 'piso' || tipo === 'saida' || ehCelulaExterior(tipo)) naAltura(b.g, x, y, () => { desenharCelula(b.g, fase, paleta, x, y, tipo, tema !== null); });
          continue;
        }
        const s = new Sprite(textura);
        s.position.set(x * CELULA_PX, y * CELULA_PX);
        s.width = CELULA_PX;
        s.height = CELULA_PX;
        b.c.addChild(s);
      }
    }
    if (tema) {
      const enfeite = new Graphics();
      // Marco 31 (D-130): com o chão assado, os enfeites e pilares viram sprites repintados.
      const pintor = b.solo ? (solo?.pintor ?? null) : null;
      const pintado = (chave: string, desenhar: (g: Graphics) => void, x: number, y: number) => {
        const pintura = pintor?.pintura(chave, desenhar);
        if (!pintura) return;
        const sp = new Sprite(pintura.textura);
        const d = deslocamentoDaCelula(ergue(), x, y);
        sp.position.set(x * CELULA_PX + pintura.x - d, y * CELULA_PX + pintura.y - d);
        sp.width = pintura.largura;
        sp.height = pintura.altura;
        b.c.addChild(sp);
      };
      for (let y = b.by; y < fimY; y++) for (let x = b.bx; x < fimX; x++) {
        if (!ehPilar(fase, x, y)) continue;
        if (iso) {
          if (!b.solo) enfeite.rect(x * CELULA_PX, y * CELULA_PX, CELULA_PX, CELULA_PX).fill(tema.paleta.piso[0]);
          continue;
        }
        const variante = hashCelula(x, y, 4);
        if (pintor) pintado(`pilar-chao:${tema.pilar}:${variante}:${tema.id}`, (g) => { desenharPilar(g, tema.pilar, 0, 0, tema.paleta, variante); }, x, y);
        else desenharPilar(enfeite, tema.pilar, x, y, tema.paleta, variante);
      }
      for (const d of enfeites.get((b.by / BLOCO_CELULAS) * porLinhaBlocos + b.bx / BLOCO_CELULAS) ?? []) {
        if (iso && ehDecoracaoEmPe(d.tipo)) continue;
        if (!pintor) {
          naAltura(enfeite, d.x, d.y, () => { desenharDecoracao(enfeite, d, tema.paleta); });
          continue;
        }
        const variante = varianteEmPassos(d.variante);
        pintado(`enfeite:${d.tipo}:${variante}:${tema.id}`, (g) => { desenharDecoracao(g, { tipo: d.tipo, x: 0, y: 0, variante }, tema.paleta); }, d.x, d.y);
      }
      b.c.addChild(enfeite);
    }
    // 17/10/2026: o perigo fica sobre o atlas também; uma textura própria não pode escondê-lo.
    // Marco 31 (D-130): com o chão assado, as áreas elementais já estão pintadas nele (render/solo/).
    if (fase.ambientes?.length && !b.solo) {
      const ambientes = new Graphics();
      for (let y = b.by; y < fimY; y++) for (let x = b.bx; x < fimX; x++) {
        const tipo = tipoEm(fase, x, y);
        if (tipo === 'piso' || tipo === 'saida') naAltura(ambientes, x, y, () => { desenharAmbiente(ambientes, fase, x, y); });
      }
      b.c.addChild(ambientes);
    }
    // Marco 30 (D-129): o brilho da água numa camada própria, por cima, para ondular sem redesenhar.
    let temAgua = false;
    const agua = new Graphics();
    for (let y = b.by; y < fimY; y++) for (let x = b.bx; x < fimX; x++) {
      if (tipoEm(fase, x, y) !== 'agua') continue;
      naAltura(agua, x, y, () => { desenharBrilhoDaAgua(agua, x, y); });
      temAgua = true;
    }
    if (temAgua) {
      agua.stroke({ width: 1.2, color: COR_BRILHO_AGUA, alpha: 1 });
      agua.alpha = 0.45;
      b.c.addChild(agua);
      b.agua = agua;
    } else agua.destroy();
  };
  const descartarBloco = (b: Bloco) => {
    b.g.clear();
    limparEnfeites(b);
    soltarSolo(b);
    fila.delete(b);
    b.agua = null;
    b.desenhado = false;
  };
  const porLinha = Math.ceil(fase.largura / BLOCO_CELULAS);
  // Marco 30 (D-129): só a fase grande (a região do Mundo) desenha sob demanda; a pequena desenha tudo de uma vez.
  const sobDemanda = porLinha * Math.ceil(fase.altura / BLOCO_CELULAS) > BLOCOS_DE_UMA_VEZ;
  for (let by = 0; by < fase.altura; by += BLOCO_CELULAS) {
    for (let bx = 0; bx < fase.largura; bx += BLOCO_CELULAS) {
      const fimX = Math.min(fase.largura, bx + BLOCO_CELULAS);
      const fimY = Math.min(fase.altura, by + BLOCO_CELULAS);
      const c = new Container();
      const g = new Graphics();
      c.addChild(g);
      const b: Bloco = { c, g, bx, by, x0: bx * CELULA_PX, y0: by * CELULA_PX, x1: fimX * CELULA_PX, y1: fimY * CELULA_PX, desenhado: false, agua: null, solo: null };
      // Marco 30 (D-129): sob demanda, o bloco nasce vazio e a primeira vista o desenha.
      if (sobDemanda) c.visible = false;
      else desenharBloco(b);
      camada.addChild(c);
      blocos.push(b);
    }
  }
  const blocoDe = (x: number, y: number) =>
    x < 0 || y < 0 || x >= fase.largura || y >= fase.altura
      ? undefined
      : blocos[Math.floor(y / BLOCO_CELULAS) * porLinha + Math.floor(x / BLOCO_CELULAS)];
  return {
    prepararVistas: (novas) => { vistas = novas; assouNoQuadro = false; },
    pronto: () => soloResolvido && ![...fila].some((f) => f.c.visible) && ![...pintando.keys()].some((f) => f.c.visible),
    redesenharCelula: (x, y) => {
      // O autotiling olha os 8 vizinhos: redesenha os blocos da vizinhança 3×3 (sem repetir).
      const tocados = new Set<Bloco>();
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const b = blocoDe(x + dx, y + dy);
        if (b) tocados.add(b);
      }
      for (const b of tocados) {
        if (!b.desenhado) continue;
        soltarSolo(b);
        desenharBloco(b);
      }
    },
    definirVisao: (v) => {
      if (v === iso) return;
      iso = v;
      for (const b of blocos) if (b.desenhado) desenharBloco(b);
    },
    // Retângulo visível em px de mundo.
    atualizarVisibilidade: (x0, y0, x1, y1) => {
      const dentro = (b: Bloco, m: number) => b.x1 > x0 - m && b.x0 < x1 + m && b.y1 > y0 - m && b.y0 < y1 + m;
      for (const b of blocos) {
        if (!sobDemanda) {
          b.c.visible = dentro(b, 0);
          continue;
        }
        if (dentro(b, MARGEM_BLOCO)) {
          if (!b.desenhado) desenharBloco(b);
        } else if (b.desenhado && !dentro(b, MARGEM_BLOCO * 3) && !vistas.some(([vx0, vy0, vx1, vy1]) =>
          b.x1 > vx0 - MARGEM_BLOCO * 3 && b.x0 < vx1 + MARGEM_BLOCO * 3 && b.y1 > vy0 - MARGEM_BLOCO * 3 && b.y0 < vy1 + MARGEM_BLOCO * 3)) descartarBloco(b);
        b.c.visible = b.desenhado && dentro(b, 0);
      }
      // Marco 31 (D-130): um bloco por quadro, o visível primeiro. D-202: pintado no trabalhador, até PINTANDO_MAX
      // de uma vez (o que já está a caminho com a mesma chave não vai de novo).
      if (fila.size > 0 && !assouNoQuadro && pintando.size < PINTANDO_MAX) {
        let escolhido: Bloco | undefined;
        for (const b of fila) {
          if (b.c.visible) {
            escolhido = b;
            break;
          }
          escolhido ??= b;
        }
        if (escolhido) {
          assouNoQuadro = vistas.length > 0;
          fila.delete(escolhido);
          if (!escolhido.solo && pintando.get(escolhido) !== chaveDe(escolhido) && !usarGuardado(escolhido)) pintarBloco(escolhido);
        }
      }
    },
    animar: (agoraMs, reduzido) => {
      for (const b of blocos) {
        if (!b.agua || !b.c.visible) continue;
        if (reduzido) {
          b.agua.alpha = 0.45;
          b.agua.x = 0;
          continue;
        }
        const fase = (b.bx * 0.37 + b.by * 0.61) % (Math.PI * 2);
        b.agua.alpha = 0.3 + 0.25 * Math.sin(agoraMs / 650 + fase);
        b.agua.x = 2 * Math.sin(agoraMs / 1100 + fase);
      }
    },
    destruir: () => {
      destruido = true;
      assador?.soltar();
      for (const b of blocos) {
        soltarSolo(b);
        b.c.destroy({ children: true });
      }
      blocos.length = 0;
      fila.clear();
    },
  };
}
