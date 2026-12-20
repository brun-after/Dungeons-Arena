import type { EfeitoCanonico } from './registro-efeitos';

export const CIRCULO_RUNICO = 'nova_glacial';
export const POTENCIA_RUNICA = 0.8;
export const PULSOS_RUNICOS = 3;
export const USO_DO_CIRCULO = 'Marca quem estiver na área quando o círculo surgir. Cada alvo sofre 25% do dano na hora e o restante em 3 pulsos, um por segundo, mesmo se sair.';

/** A chave guarda o rank, as leituras e a runa da ação original, inclusive para o abate. */
export interface MarcaRunica {
  readonly chave: string;
  readonly saldo: number;
}

/** Os ecos do Ocultista e os bônus do Artilheiro e da Lâmina reforçam os pulsos da mesma vítima. */
export function ecoRunico(efeito: EfeitoCanonico): number {
  return efeito.tipo === 'efeito_atrasado' && efeito.em === 'alvo' && efeito.interno?.tipo === 'dano_direto'
    ? efeito.interno.valor : 0;
}

/** Arredonda os acumulados para não perder nem criar pontos a cada pulso. */
export function parcelaRunica(saldo: number, indice: number): number {
  if (indice < 1 || indice > PULSOS_RUNICOS) return 0;
  return Math.round(saldo * indice / PULSOS_RUNICOS) - Math.round(saldo * (indice - 1) / PULSOS_RUNICOS);
}
