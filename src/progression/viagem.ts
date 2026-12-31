import { hashTexto } from '../core/rng';
import type { Bolsa } from '../entities/entidade';

export interface ProgressoEconomico {
  /** Aventura persistida. Nenhuma dessas contagens depende de pegar o item. */
  viagem?: string;
  encomendas?: number;
  sucata?: number;
  trofeus?: Record<string,number>;
  desafiosCovil?: string[];
  abatesLoot?: number;
  semArma?: number;
  semLivro?: number;
}

// Uma opção simples por família. A identidade do personagem vem do criador, não do relógio da sala.
export const vinculado = (id:string) => id.startsWith('vinc_') || id.startsWith('viagem_');

export const iniciais = ['espada_curta','cajado_aprendiz','arco_simples','tomo_aprendiz',
  'ombreira_couro','nucleo_de_cobre','bumerangue_madeira','garras_de_ferro'];

export function iniciarViagem(b: Bolsa) {
  b.viagem = iniciais[hashTexto('viagem/'+b.personagemId) % iniciais.length] ?? 'espada_curta';
  b.abatesLoot = 0;
  b.equipamento.arma_principal = null;
  restaurarViagem(b);
}

// Reserva vinculada. Respeita a retirada manual. Nunca restaura outra cópia enquanto estiver na mochila.
export function restaurarViagem(b: Bolsa) {
  const reserva=b.viagem;
  if (reserva && !b.equipamento.arma_principal && !b.mochila.some(i=>i.itemId==='viagem_'+reserva)) {
    b.equipamento.arma_principal = { invId: 'viagem', itemId: 'viagem_'+reserva, qtd: 1, ref: null };
  }
}

export function perdaDeFamilia(progressao:boolean, b: Bolsa | null | undefined, pct: number) {
  if (!progressao || !b?.viagem || pct >= -10) return pct;
  const t = Math.max(0, Math.min(1, ((b.abatesLoot ?? 0)-20)/20));
  return -10 + t * (pct+10);
}
