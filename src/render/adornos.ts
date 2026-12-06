// O equipamento do personagem pré-renderizado (marco 32, D-131): as camadas de armadura do atlas pelo grau e pelo
// propósito, e as armas de cada mão. 06/12/2026: o equipamento desenhado em SVG no token 2D saiu com o desenho 2D.

import type { AparenciaEquipada } from '../entities/entidade';
import { ARMA_DE_CLASSE, ehClasseJogavel } from './classes-jogaveis';
import { grauDe, modeloDaArma3d, nomeDaCamada, PECAS_DE_ARMADURA } from './equipamento-3d';
import { camadaDaPeca, propositoDoModelo, vesteDe } from './vestes';
import { camadaDaOmbreira, ehOmbreira } from './ombreira-camada';

/** Combinações guardadas; passando disso, o cache recomeça. */
const MAXIMO = 96;

/** Cor (número) de um elemento, pelo conteúdo oficial carregado na cena (injetada; null = sem cor). */
let corDoElemento: (elemento: string) => number | null = () => null;

/** A cena informa as cores dos elementos (do conteúdo), para o brilho da arma elemental. */
export function definirCoresDosElementos(f: (elemento: string) => number | null): void {
  corDoElemento = f;
}

/** Marco 32 (31/10/2026, D-131): uma peça de armadura do personagem pré-renderizado (o atlas da camada). */
export interface Camada3d {
  nome: string;
}

/** Uma arma na mão: o modelo 3D (armas/<modelo>.webp) e o grau (0 a 5). */
export interface Arma3d {
  modelo: string;
  grau: number;
}

export interface Equipamento3d {
  camadas: readonly Camada3d[];
  arma: Arma3d;
  secundaria: Arma3d | null;
  /** A cor do elemento da arma (o brilho por cima dela), ou null. */
  corElemento: number | null;
}

const cache3d = new Map<string, Equipamento3d>();

/**
 * O equipamento do personagem pré-renderizado (null: o modelo não é de classe): a capa, o peito e a cabeça pelo grau
 * da raridade (só as peças vestidas) e as armas de cada mão pelo desenho e pelo grau (a raridade ou a forma). Mãos
 * vazias: a arma da classe, no grau comum.
 */
export function equipamento3d(modelo: string, aparencia: AparenciaEquipada | null, existeArma: (m: string) => boolean, existeCamada: (nome: string) => boolean = () => true): Equipamento3d | null {
  if (!ehClasseJogavel(modelo)) return null;
  const padrao = ARMA_DE_CLASSE[modelo];
  const eq = aparencia;
  const desenho = eq ? (eq.arma ?? '') : padrao.arma;
  const secundaria = eq ? eq.secundaria : padrao.secundaria;
  const elemento = eq?.arma ? eq.elementoArma : null;
  const pecas = PECAS_DE_ARMADURA.map(peca => `${eq?.[peca] ?? ''}:${eq?.vestes?.[peca] ?? ''}`).join('|');
  const chave = `${modelo}|${desenho}|${secundaria}|${pecas}|${elemento}|${eq?.raridadeArma}|${eq?.raridadeSecundaria}|${eq?.formaArma}`;
  const pronto = cache3d.get(chave);
  if (pronto) return pronto;
  const camadas: Camada3d[] = [];
  for (const peca of PECAS_DE_ARMADURA) {
    const raridade = eq?.[peca] ?? null;
    if (!raridade) continue;
    // Marco 46 (16/11/2026, D-189): a camada é do propósito da peça; sem o atlas dele neste corpo, a do kit da classe.
    const v = vesteDe(eq, peca, grauDe(raridade), modelo);
    const nome = nomeDaCamada(modelo, camadaDaPeca(peca, v));
    camadas.push({ nome: existeCamada(nome) ? nome : nomeDaCamada(modelo, camadaDaPeca(peca, { ...v, proposito: propositoDoModelo(modelo) })) });
  }
  // 06/12/2026 (D-215): a ombreira do Alquimista é a camada do braço (ombreira-camada.ts), não a arma da mão.
  const modeloDaMao = desenho ? modeloDaArma3d(desenho, existeArma) : '';
  const ombreira = ehOmbreira(modeloDaMao) ? nomeDaCamada(modelo, camadaDaOmbreira(modeloDaMao, eq?.arma ? grauDe(eq.raridadeArma, eq.formaArma) : 0)) : null;
  if (ombreira && existeCamada(ombreira)) camadas.push({ nome: ombreira });
  const saida: Equipamento3d = {
    camadas,
    arma: { modelo: desenho ? modeloDaArma3d(desenho, existeArma) : '', grau: eq?.arma ? grauDe(eq.raridadeArma, eq.formaArma) : 0 },
    secundaria: secundaria ? { modelo: modeloDaArma3d(secundaria, existeArma), grau: grauDe(eq?.raridadeSecundaria) } : null,
    corElemento: elemento ? corDoElemento(elemento) : null,
  };
  if (cache3d.size >= MAXIMO) cache3d.clear();
  cache3d.set(chave, saida);
  return saida;
}
