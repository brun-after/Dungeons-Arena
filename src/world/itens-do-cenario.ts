// 20/12/2026. A simulação e as duas cenas consultam o mesmo catálogo, sem carregar Pixi ou Three no servidor.
import CATALOGO from '../assets/cenario/catalogo.json';
import CENARIO from '../data/mundo/cenario.json';
import { rochaDoPenhasco } from './cenario-baixo';
import type { PecaDoCenario } from './composicao-cenario';
import type { Fase } from './fase';
import { OBSTACULO } from './geografia';

export type NomeCenario = keyof typeof CATALOGO;
export const ehNome = (n: string): n is NomeCenario => Object.hasOwn(CATALOGO, n);

/** As variantes de cada série (carvalho vira carvalho_1, carvalho_2...; o nome sem número vale sozinho). */
const VARIANTES = new Map<string, NomeCenario[]>();
for (const nome of Object.keys(CATALOGO)) {
  if (!ehNome(nome)) continue;
  const serie = /^(.*)_\d+$/.exec(nome)?.[1] ?? nome;
  VARIANTES.set(serie, [...(VARIANTES.get(serie) ?? []), nome]);
  if (serie !== nome) VARIANTES.set(nome, [nome]);
}

function hash(x: number, y: number, s: number): number {
  let h = (Math.imul(x, 374_761_393) + Math.imul(y, 668_265_263) + Math.imul(s, 1_013_904_223)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}

const escolher = <T>(lista: readonly T[], t: number): T | undefined => lista[Math.min(lista.length - 1, Math.floor(t * lista.length))];

type Bioma = keyof typeof CENARIO.arvores;
const ehBioma = (b: string | undefined): b is Bioma => b !== undefined && Object.hasOwn(CENARIO.arvores, b);

export interface ItemDoCenario {
  natural?: boolean;
  nome: NomeCenario;
  /** Posição em células (o centro da célula é o inteiro). */
  x: number;
  y: number;
  escala: number;
}

function itemNatural(serie: string | undefined, x: number, y: number, s: number, jitter: number, escala: [number, number]): ItemDoCenario | undefined {
  const nome = serie ? escolher(VARIANTES.get(serie) ?? [], hash(x, y, s + 1)) : undefined;
  if (!nome) return;
  return {
    nome, natural: true,
    x: x + (hash(x, y, s + 2) - 0.5) * jitter,
    y: y + (hash(x, y, s + 3) - 0.5) * jitter,
    escala: escala[0] + hash(x, y, s + 4) * (escala[1] - escala[0]),
  };
}

/** Mesma árvore para o cenário e o encontro. No atlas a posição física é global, o hash é local à região. */
export function arvoreDoTalhao(fase: Fase, cx: number, cy: number, bioma: Bioma, origem?: { x: number; y: number }): ItemDoCenario | undefined {
  const x = cx - (origem?.x ?? 0), y = cy - (origem?.y ?? 0);
  const naMata = fase.matas?.some(m => Math.hypot(cx - m.x, cy - m.y) <= m.raio);
  const altitude = fase.alturas?.[cy * fase.largura + cx] ?? 0;
  const t = CENARIO.talhaoCelulas;
  const talhao = hash(Math.floor((x + (hash(x, y, 17) - 0.5) * 4) / t), Math.floor((y + (hash(x, y, 18) - 0.5) * 4) / t), 19);
  const lista = naMata ? CENARIO.matas[bioma] : altitude >= CENARIO.altitudeAlta ? CENARIO.arvoresAltas[bioma] : CENARIO.arvores[bioma];
  const serie = escolher(lista, hash(x, y, 21) < 0.15 ? hash(x, y, 22) : talhao);
  return itemNatural(serie, x, y, 20, 0.45, [0.85, 1.15]);
}

/** O que fica em pé na fase (puro): os obstáculos naturais pelo bioma e as peças compostas. */
export function itensDoCenario(fase: Fase, pecas: readonly PecaDoCenario[] = []): ItemDoCenario[] {
  const itens: ItemDoCenario[] = [];
  const obst = fase.obstaculos;
  const bioma: Bioma = ehBioma(fase.bioma) ? fase.bioma : 'campo';
  const altura = (x: number, y: number) => fase.alturas?.[y * fase.largura + x] ?? 0;
  const obstaculoEm = (x: number, y: number) => (x < 0 || y < 0 || x >= fase.largura || y >= fase.altura ? 0 : (obst?.[y * fase.largura + x] ?? 0));
  /** O rochedo grande só no pé do penhasco (o vizinho bem mais alto) ou da serra. */
  const pePenhasco = (x: number, y: number) => rochaDoPenhasco(obstaculoEm, altura, x, y);
  const por = (...args: Parameters<typeof itemNatural>) => {
    const item = itemNatural(...args);
    if (item) itens.push(item);
  };
  if (obst) {
    for (let y = 0; y < fase.altura; y++) {
      for (let x = 0; x < fase.largura; x++) {
        const o = obst[y * fase.largura + x] ?? 0;
        if (o === OBSTACULO.arvore) {
          const arvore = arvoreDoTalhao(fase, x, y, bioma);
          if (arvore) itens.push(arvore);
        }
        // 16/11/2026: o arbusto da borda da mata (o gerador marca, world/cenario-baixo.ts).
        else if (o === OBSTACULO.arbusto) por(escolher(CENARIO.subosque[bioma], hash(x, y, 16)), x, y, 20, 0.45, [0.85, 1.15]);
        else if (o === OBSTACULO.rochedo) por(escolher(pePenhasco(x, y) ? CENARIO.pePenhasco[bioma] : CENARIO.rochedos[bioma], hash(x, y, 12)), x, y, 30, 0.3, [0.8, 1.15]);
        else if (o === OBSTACULO.montanha && hash(x, y, 13) * 100 < CENARIO.montanha.densidadePct) por(escolher(CENARIO.montanha[bioma], hash(x, y, 14)), x, y, 40, 0.6, [0.9, 1.35]);
      }
    }
  }
  for (const p of pecas) {
    const nome = escolher(VARIANTES.get(p.nome) ?? [], hash(Math.round(p.x * 3), Math.round(p.y * 3), 50));
    if (nome) itens.push({ nome, x: p.x, y: p.y, escala: p.escala ?? 1 });
  }
  return itens;
}
