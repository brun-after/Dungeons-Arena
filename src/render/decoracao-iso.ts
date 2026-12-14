// Enfeites altos e pilares em pé no isométrico (marco 26, 25/10/2026, D-109). No chão do terreno eles achatavam com a
// matriz do piso e pareciam pintados; aqui ficam de pé, na camada das entidades, com a profundidade da diagonal
// (um Graphics por x + y, como as paredes de paredes-iso.ts): quem passa atrás de uma árvore fica atrás dela.
// - enfeite em pé: o mesmo desenho de render/decoracao.ts, sem a matriz, com a base no centro da célula;
// - enfeite de parede (tocha, estandarte, estante…): a base na aresta norte, encostado na parede de cima;
// - pilar: a coluna do tema esticada até cerca de 1 célula de altura, sobre uma sombra no losango da célula.
// Os enfeites de chão (pedras, tapete, poça…) seguem no terreno; de cima, nada muda.
// Marco 31 (31/10/2026, D-130): com o pintor (render/pintura.ts), cada enfeite e pilar é um sprite repintado (sem o
// ar chapado), na mesma posição e profundidade; a variante do desenho vai em 6 passos (as texturas se repetem).

import { Container, Graphics, Sprite } from 'pixi.js';
import { decoracoesDaFase, ehDecoracaoDeParede, ehDecoracaoEmPe, ehPilar, hashCelula, type Decoracao, type TipoPilar } from '../world/decoracao';
import type { PecaDoCenario } from '../world/composicao-cenario';
import type { Fase } from '../world/fase';
import type { PaletaTema, Tema } from '../world/temas';
import { CELULA_PX } from './camera-calculo';
import { desenharDecoracao, desenharPilar } from './decoracao';
import { varianteEmPassos, type PintorDeDesenhos } from './pintura';
import { profundidade, type Projecao } from './projecao';
import { paletaDe } from './terreno';
import { ehObjeto3d, type ObjetosPreRenderizados } from './objetos-3d';

const P = CELULA_PX;
/** O pilar fica 1,5 vez mais alto que o desenho de cima (a base em 0,85 da célula: cerca de 1 célula de altura). */
export const ESTICA_PILAR = 1.5;
/** Onde o desenho do enfeite toca o chão, em px da célula (de cima para baixo). */
const BASE_ENFEITE = P * 0.75;
/** O enfeite de parede: a altura do desenho que fica acima da aresta. */
const BASE_DE_PAREDE = 30;

export interface DecoracaoIso {
  pecas: readonly PecaDoCenario[];
  destruir: () => void;
}

type Item = { tipo: 'enfeite'; d: Decoracao } | { tipo: 'pilar'; x: number; y: number };

/** O que fica em pé na fase, agrupado pela diagonal x + y (pura). */
export function itensEmPe(fase: Fase, tema: Tema | null, pular: ReadonlySet<string> = new Set()): Map<number, Item[]> {
  const porDiagonal = new Map<number, Item[]>();
  const por = (d: number, item: Item) => {
    const lista = porDiagonal.get(d) ?? [];
    lista.push(item);
    porDiagonal.set(d, lista);
  };
  for (let y = 0; y < fase.altura; y++) for (let x = 0; x < fase.largura; x++) if (ehPilar(fase, x, y)) por(x + y, { tipo: 'pilar', x, y });
  // Marco 26 (D-113): os quebráveis ficam em pé pelo estado (render/objetos.ts).
  for (const d of decoracoesDaFase(fase, tema)) if (ehDecoracaoEmPe(d.tipo) && !pular.has(d.tipo)) por(d.x + d.y, { tipo: 'enfeite', d });
  return porDiagonal;
}

/** As mudas das trilhas e os pilares vegetais vão para o mesmo lote das árvores da mata.
 * Os quebráveis já foram excluídos em itensEmPe e continuam sob o controle do estado. */
export function decoracaoDoTema(fase: Fase, tema: Tema | null, pular?: ReadonlySet<string>) {
  const enfeites = itensEmPe(fase, tema, pular);
  const pecas = [...(fase.cenario ?? [])];
  for (const [diagonal, itens] of enfeites) {
    const outros: Item[] = [];
    for (const it of itens) {
      const tipo = it.tipo === 'pilar' ? tema?.pilar : it.d.tipo;
      const { x, y } = it.tipo === 'pilar' ? it : it.d;
      let nome: string;
      switch (tipo) {
        case 'pinheiro': nome = 'pinheiro_neve'; break;
        case 'arvore_morta': nome = 'morta'; break;
        case 'arvore': nome = hashCelula(x, y, 81) < 0.5 ? 'carvalho' : 'faia'; break;
        case 'arbusto': nome = 'arbusto'; break;
        default: outros.push(it); continue;
      }
      const porte = tipo === 'arbusto' ? 0.83 : it.tipo === 'pilar' ? 0.56 : 0.36;
      pecas.push({ nome, x, y, escala: porte * (0.8 + hashCelula(x, y, 82) * 0.4), solido: it.tipo === 'pilar' });
    }
    if (outros.length) enfeites.set(diagonal, outros);
    else enfeites.delete(diagonal);
  }
  return { enfeites, pecas };
}

function desenharItem(g: Graphics, item: Item, p: Projecao, paleta: PaletaTema, pilar: TipoPilar): void {
  if (item.tipo === 'pilar') {
    const { x, y } = item;
    const c = p.projetar((x + 0.5) * P, (y + 0.5) * P);
    // A sombra no losango da célula.
    const canto = (cx: number, cy: number) => p.projetar(cx * P, cy * P);
    const n = canto(x + 0.15, y + 0.15);
    const l = canto(x + 0.85, y + 0.15);
    const s = canto(x + 0.85, y + 0.85);
    const o = canto(x + 0.15, y + 0.85);
    g.poly([n.x, n.y, l.x, l.y, s.x, s.y, o.x, o.y]).fill({ color: 0x000000, alpha: 0.3 });
    // A base do desenho (y + P − 6) cai no centro da célula; esticado para cima.
    g.save().translateTransform(c.x, c.y).scaleTransform(1, ESTICA_PILAR).translateTransform(-(x + 0.5) * P, -((y + 1) * P - 6));
    desenharPilar(g, pilar, x, y, paleta, hashCelula(x, y, 4), false);
    g.restore();
    return;
  }
  const d = item.d;
  const deParede = ehDecoracaoDeParede(d.tipo);
  // Enfeite de parede: na aresta norte (encostado na placa); os outros, no centro da célula.
  const chao = p.projetar((d.x + 0.5) * P, (d.y + (deParede ? 0.08 : 0.5)) * P);
  const base = d.y * P + (deParede ? BASE_DE_PAREDE : BASE_ENFEITE);
  if (!deParede) g.ellipse(chao.x, chao.y, P * 0.3, P * 0.12).fill({ color: 0x000000, alpha: 0.22 });
  g.save().translateTransform(chao.x - (d.x + 0.5) * P, chao.y - base);
  desenharDecoracao(g, d, paleta);
  g.restore();
}

/**
 * Marco 31 (D-130): o item como sprite repintado, com a sombra num Graphics por baixo. Ajuste de 31/10/2026: o que tem
 * modelo 3D pré-renderizado (render/objetos-3d.ts: barril, caixote, vaso, livros, vela, estante, coluna…) usa ele.
 */
function itemPintado(c: Container, item: Item, p: Projecao, paleta: PaletaTema, pilar: TipoPilar, pintor: PintorDeDesenhos, chavePaleta: string, modelos: ObjetosPreRenderizados | null, pularModelos: boolean): void {
  // D-221: com o mundo em 3D, o que tem modelo pré-renderizado fica de pé lá (render/cena3d/enfeites3d.ts).
  if (pularModelos && (item.tipo === 'pilar' ? ehObjeto3d(pilar) : !ehDecoracaoDeParede(item.d.tipo) && ehObjeto3d(item.d.tipo))) return;
  const sombra = new Graphics();
  c.addChild(sombra);
  const modelo = (nome: string, x: number, y: number): boolean => {
    const sp = modelos?.sprite(nome);
    if (!sp) return false;
    sp.position.set(x, y);
    c.addChild(sp);
    return true;
  };
  if (item.tipo === 'pilar') {
    const { x, y } = item;
    const centro = p.projetar((x + 0.5) * P, (y + 0.5) * P);
    if (modelos?.tem(pilar)) {
      sombra.ellipse(centro.x, centro.y, P * 0.42, P * 0.18).fill({ color: 0x000000, alpha: 0.3 });
      modelo(pilar, centro.x, centro.y);
      return;
    }
    const canto = (cx: number, cy: number) => p.projetar(cx * P, cy * P);
    const n = canto(x + 0.15, y + 0.15);
    const l = canto(x + 0.85, y + 0.15);
    const s = canto(x + 0.85, y + 0.85);
    const o = canto(x + 0.15, y + 0.85);
    sombra.poly([n.x, n.y, l.x, l.y, s.x, s.y, o.x, o.y]).fill({ color: 0x000000, alpha: 0.3 });
    const variante = hashCelula(x, y, 4);
    const pintura = pintor.pintura(`pilar:${pilar}:${variante}:${chavePaleta}`, (g) => { desenharPilar(g, pilar, 0, 0, paleta, variante, false); });
    if (!pintura) return;
    // A base do desenho (y + P − 6) cai no centro da célula; esticado para cima (como em `desenharItem`).
    const sp = new Sprite(pintura.textura);
    sp.position.set(centro.x + pintura.x - 0.5 * P, centro.y + ESTICA_PILAR * (pintura.y - (P - 6)));
    sp.width = pintura.largura;
    sp.height = pintura.altura * ESTICA_PILAR;
    c.addChild(sp);
    return;
  }
  const d = item.d;
  const deParede = ehDecoracaoDeParede(d.tipo);
  const chao = p.projetar((d.x + 0.5) * P, (d.y + (deParede ? 0.08 : 0.5)) * P);
  const base = deParede ? BASE_DE_PAREDE : BASE_ENFEITE;
  if (!deParede) sombra.ellipse(chao.x, chao.y, P * 0.3, P * 0.12).fill({ color: 0x000000, alpha: 0.22 });
  if (!deParede && modelo(d.tipo, chao.x, chao.y)) return;
  const variante = varianteEmPassos(d.variante);
  const pintura = pintor.pintura(`enfeite:${d.tipo}:${variante}:${chavePaleta}`, (g) => { desenharDecoracao(g, { tipo: d.tipo, x: 0, y: 0, variante }, paleta); });
  if (!pintura) return;
  const sp = new Sprite(pintura.textura);
  sp.position.set(chao.x - 0.5 * P + pintura.x, chao.y - base + pintura.y);
  sp.width = pintura.largura;
  sp.height = pintura.altura;
  c.addChild(sp);
}

export function criarDecoracaoIso(camada: Container, fase: Fase, tema: Tema | null, p: Projecao, pular: ReadonlySet<string> = new Set(), pintor: PintorDeDesenhos | null = null, modelos: ObjetosPreRenderizados | null = null, pularModelos = false): DecoracaoIso {
  const paleta = tema?.paleta ?? paletaDe(fase.matizGraus);
  const pilar: TipoPilar = tema?.pilar ?? 'coluna';
  const chavePaleta = tema?.id ?? `matiz${fase.matizGraus}`;
  const graficos: Container[] = [];
  const { enfeites, pecas } = decoracaoDoTema(fase, tema, pular);
  for (const [d, itens] of enfeites) {
    const g = pintor ? new Container() : new Graphics();
    // Os enfeites de trás da diagonal primeiro (o x maior fica mais à direita, na mesma altura).
    for (const item of itens) {
      if (pintor) itemPintado(g, item, p, paleta, pilar, pintor, chavePaleta, modelos, pularModelos);
      else if (g instanceof Graphics) desenharItem(g, item, p, paleta, pilar);
    }
    g.zIndex = profundidade(p, d, 0) - 0.005;
    g.label = `enfeites-${d}`;
    g.cullable = true;
    camada.addChild(g);
    graficos.push(g);
  }
  return {
    pecas,
    destruir: () => {
      for (const g of graficos) g.destroy({ children: true });
      graficos.length = 0;
    },
  };
}
