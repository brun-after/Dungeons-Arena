import type { Celula } from '../../core/comandos';
import type { Entidade } from '../../entities/entidade';
import type { EstadoTecnica } from '../../progression/tecnicas';
import type { Formula } from './tipos';

export interface Guarda extends Celula {
  ate: number;
  acompanhar?: string;
  devolver?: boolean;
  onda?: boolean;
}

export interface Esteira {
  de: Celula;
  ate: Celula;
  fim: number;
  desvia?: boolean;
  escolta?: boolean;
  repele?: boolean;
  formula?: Formula;
  outra?: Formula;
  atingidos: string[];
}

export interface EstadoDaVia {
  alvo?: string;
  ultimo?: Formula;
  antidoto?: Formula;
  cascalho?: number;
  contato?: string;
  movimento?: boolean;
  opcao?: string;
  acaoDorsal?: number;
  ultimaColisao?: Celula;
  posicao?: Celula;
  guarda?: Guarda;
  esteira?: Esteira;
  marcas?: Celula[];
  armou?: number;
  fratura?: number;
  gotas?: number[];
  dorsal?: number;
  corpo?: boolean;
  carga?: { a: Formula; b?: Formula; x: number; y: number; ate: number; alvo: string; saida: boolean };
  abrigo?: Celula & { ate: number };
}

// Clonagem explícita para as simulações de previsão, sem referências a entidades ou bombas.
export function clonarVia(v: EstadoDaVia): EstadoDaVia {
  return {
    ...v,
    ...(v.ultimaColisao && { ultimaColisao: { ...v.ultimaColisao } }),
    ...(v.posicao && { posicao: { ...v.posicao } }),
    ...(v.guarda && { guarda: { ...v.guarda } }),
    ...(v.marcas && { marcas: v.marcas.map(p => ({ ...p })) }),
    ...(v.gotas && { gotas: [...v.gotas] }),
    ...(v.esteira && { esteira: { ...v.esteira, de: { ...v.esteira.de }, ate: { ...v.esteira.ate }, atingidos: [...v.esteira.atingidos] } }),
    ...(v.carga && { carga: { ...v.carga } }),
    ...(v.abrigo && { abrigo: { ...v.abrigo } }),
  };
}

export function memoriaDaVia(e: Entidade, id: string): EstadoTecnica {
  const t = e.tecnica;
  if (t?.id === id) return t;
  return e.tecnica = { id, ate: 0, pronta: t?.pronta ?? 0, dupla: t?.dupla ?? 0, modo: 0, valor: 0, pulso: 0 };
}

export function dados(t: EstadoTecnica): EstadoDaVia {
  return t.retorta ??= {};
}

export function dupla(t: EstadoTecnica, tick: number, nome: string) {
  return t.par === nome && (t.parAte ?? 0) > tick && !t.retorta?.opcao;
}

// A postura permanece ativa, mesmo quando a ação da dupla já foi consumida.
export function consumirDupla(t: EstadoTecnica) {
  if (t.par) dados(t).opcao = t.par;
}
