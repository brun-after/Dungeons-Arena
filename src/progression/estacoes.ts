import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import dados from '../data/obras-forja.json';

export function estacaoDaRegiao(regiao: string) {
  return dados.estacoes.findIndex(e => e.regiao === regiao) + 1;
}

/** Consulta somente ao abrir a bancada ou ao receber um trabalho. No atlas, as coordenadas já são globais. */
export function bancadaMaisProxima(s: EstadoJogo, j: Entidade) {
  let perto: { nome: string; numero: number; distancia: number; x: number; y: number } | undefined;
  for (const o of s.objetos) {
    const vila = o.tipo === 'loja' && o.ref === 'ferreiro';
    if (!vila && (o.tipo !== 'poste_tocha' || !o.ref?.startsWith('forja:'))) continue;
    const numero = vila ? 0 : Number(o.ref?.slice(6));
    const nome = vila ? 'Bigorna da vila' : dados.estacoes[numero - 1]?.nome;
    if (!nome) continue;
    const distancia = Math.max(Math.abs(o.x - j.x), Math.abs(o.y - j.y));
    if (!perto || distancia < perto.distancia) perto = { numero, nome, distancia, x: o.x, y: o.y };
  }
  return perto;
}
export const alcanceDaBigorna = 2;
export const raridadeDaBase = (grau: number) => grau === 3 ? 'raro' : grau === 4 ? 'epico' : grau === 5 ? 'lendario' : null;
export const nomeDaBase = (grau: number) => grau === 3 ? 'rara' : grau === 4 ? 'épica' : 'lendária';
