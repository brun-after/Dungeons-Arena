// Marco 56 (27/11/2026, D-209), refeito no marco 57 (29/11/2026, D-211): a tela entre um lugar e outro ao entrar numa
// masmorra, trocar de andar ou sair. A cena de antes fica na tela enquanto a nova monta escondida (D-169); por cima dela
// fica o véu escuro com o medalhão da runa. Ao entrar numa dungeon, a runa é sorteada: passa de dimensão em dimensão,
// cada vez mais devagar, até parar na da dimensão que domina aquela dungeon (e só então a cena nova aparece). Ao trocar
// de andar ou sair, a runa da dimensão já aparece parada. A nova cena aparece saindo do escuro (`chegada-escada`, no CSS).

import { caractereDaRuna } from './runa-texto';
import { t, type ChaveTexto } from '../i18n';
import type { Dimensao } from '../entities/criaturas/dimensoes';
import { lerLugar, type Lugar } from '../mundo/lugares';
import { estruturaDoDestino, type Reino } from '../mundo/reino';

/** Para onde a escada leva quem a usa. */
export type SentidoDaEscada = 'descer' | 'subir';

export interface DescidaNaTela {
  sentido: SentidoDaEscada;
  texto: string;
  /** A dimensão que domina a dungeon (a do lugar de que se sai ou a que se entra); null: sem runa. */
  dimensao: Dimensao | null;
  /** Entrando de fora: a runa é sorteada até parar na da dimensão. */
  sorteio: boolean;
}

const interior = (l: Lugar | null): l is Extract<Lugar, { tipo: 'masmorra' | 'covil' }> => l?.tipo === 'masmorra' || l?.tipo === 'covil';
const dados = (l: Extract<Lugar, { tipo: 'masmorra' | 'covil' }>) => (l.tipo === 'masmorra' ? l.masmorra : l.covil);
const andarDe = (l: Extract<Lugar, { tipo: 'masmorra' | 'covil' }>) => (l.tipo === 'masmorra' ? (l.andar ?? 1) : 1);

/** O que a troca de `de` para `para` mostra: entrar, trocar de andar ou sair de um interior (null fora disso). */
export function descidaDaTroca(reino: Reino, de: string, para: string, dimensoes: ReadonlyMap<string, Dimensao> = new Map()): DescidaNaTela | null {
  const a = lerLugar(reino, de);
  const b = lerLugar(reino, para);
  const alvo = interior(b) ? b : interior(a) ? a : null;
  if (!alvo) return null;
  const torre = estruturaDoDestino(reino, dados(alvo).id)?.estrutura.tipo === 'torre';
  const entrando: SentidoDaEscada = torre ? 'subir' : 'descer';
  const saindo: SentidoDaEscada = torre ? 'descer' : 'subir';
  const nome = dados(alvo).nome;
  const dimensao = dimensoes.get(dados(alvo).dimensao ?? '') ?? null;
  if (interior(b) && !interior(a)) return { sentido: entrando, texto: t(entrando === 'descer' ? 'mundo.escada.descer' : 'mundo.escada.subir', { nome }), dimensao, sorteio: dimensao !== null };
  if (interior(a) && !interior(b)) return { sentido: saindo, texto: t('mundo.escada.sair', { nome }), dimensao, sorteio: false };
  if (!interior(a) || !interior(b)) return null;
  const numero = andarDe(b);
  const sentido = numero > andarDe(a) ? entrando : saindo;
  return { sentido, texto: t(sentido === 'descer' ? 'mundo.escada.descerAndar' : 'mundo.escada.subirAndar', { numero, nome }), dimensao, sorteio: false };
}

/** Os passos do sorteio: a ordem das dimensões a partir de uma sorteada, uma ou duas voltas (nunca menos de ~15 passos), parando na `alvo`. */
export function passosDoSorteio(total: number, alvo: number, inicio: number): number[] {
  const resto = (alvo - inicio + total) % total;
  const n = 1 + total * (resto >= 5 ? 1 : 2) + resto;
  return Array.from({ length: n }, (_, i) => (inicio + i) % total);
}

/** O atraso (ms) antes de passar do passo `i` ao próximo: rápido no começo, cada vez mais devagar. */
export function atrasoDoPasso(i: number, n: number): number {
  return 48 + 280 * (i / Math.max(1, n)) ** 3;
}

/** Quanto a runa fica parada, depois de pousar, antes de a cena nova aparecer. */
const SEGURA_MS = 950;

export interface DescidaMostrada {
  /** Resolve quando a runa pousou e ficou parada o tempo de se ler (na hora, sem sorteio). */
  pronto: Promise<void>;
}

/** A tela da troca por cima da cena que sai (some com ela). `todas` são as dimensões, na ordem do sorteio. */
export function mostrarDescida(camada: HTMLElement, d: DescidaNaTela, todas: readonly Dimensao[] = [], reduzido = false): DescidaMostrada {
  const el = document.createElement('div');
  el.className = 'descida-escada';
  el.dataset.sentido = d.sentido;
  el.dataset.fase = d.sorteio ? 'sorteio' : 'pouso';
  el.setAttribute('role', 'status');
  const medalhao = document.createElement('div');
  medalhao.className = 'descida-medalhao';
  const runa = document.createElement('span');
  runa.className = 'descida-runa';
  runa.setAttribute('aria-hidden', 'true');
  medalhao.append(runa);
  const dimensao = document.createElement('strong');
  dimensao.className = 'descida-dimensao';
  const lugar = document.createElement('span');
  lugar.className = 'descida-lugar';
  lugar.textContent = d.texto;
  el.append(medalhao, dimensao, lugar);
  (camada.querySelector('.camada-ui') ?? camada).append(el);

  const pintar = (dim: Dimensao) => {
    runa.textContent = caractereDaRuna(dim.sotaque);
    el.style.setProperty('--dim-cor', dim.cor);
  };
  const pousar = (dim: Dimensao) => {
    pintar(dim);
    dimensao.textContent = t(`dimensao.${dim.id}.nome` as ChaveTexto);
    el.dataset.fase = 'pouso';
  };
  if (!d.dimensao) return { pronto: Promise.resolve() };
  const alvo = d.dimensao;
  if (!d.sorteio || reduzido || todas.length < 2) {
    pousar(alvo);
    return { pronto: d.sorteio ? new Promise((r) => setTimeout(r, SEGURA_MS / 2)) : Promise.resolve() };
  }
  const indiceAlvo = Math.max(0, todas.findIndex((x) => x.id === alvo.id));
  const passos = passosDoSorteio(todas.length, indiceAlvo, Math.floor(Math.random() * todas.length));
  return {
    pronto: new Promise((resolver) => {
      const passo = (i: number) => {
        const dim = todas[passos[i] ?? indiceAlvo] ?? alvo;
        if (i >= passos.length - 1) {
          pousar(alvo);
          setTimeout(resolver, SEGURA_MS);
          return;
        }
        pintar(dim);
        setTimeout(() => { passo(i + 1); }, atrasoDoPasso(i, passos.length));
      };
      passo(0);
    }),
  };
}
