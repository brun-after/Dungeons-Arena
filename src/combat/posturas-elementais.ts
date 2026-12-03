import type { EfeitoAtivo } from '../entities/entidade';
import type { TipoEfeito } from './registro-efeitos';

const EFEITOS_DA_POSTURA = {
  postura_fogo: ['bonus_dano'],
  postura_terra: ['escudo', 'atolado'],
  postura_raio: ['acelerado', 'ab_recarga'],
  postura_sagrado: ['cura_periodica', 'bonus_dano'],
} as const;
export type PosturaElemental = keyof typeof EFEITOS_DA_POSTURA;
export type JanelasDePostura = Partial<Record<PosturaElemental, number>>;

export function ehPosturaElemental(id?: string): id is PosturaElemental {
  return !!id && Object.hasOwn(EFEITOS_DA_POSTURA, id);
}

export function efeitoDaPostura(id: string | undefined, tipo: TipoEfeito): id is PosturaElemental {
  if (!ehPosturaElemental(id)) return false;
  const tipos: readonly TipoEfeito[] = EFEITOS_DA_POSTURA[id];
  return tipos.includes(tipo);
}

type Fonte = Pick<EfeitoAtivo, 'tipo' | 'habilidadeId' | 'posturasAte' | 'ateTick'>;

/** Dois bônus de dano podem compartilhar o registro de combate sem prolongar a animação um do outro. */
export function janelasDaPostura(efeito: Fonte | undefined): JanelasDePostura | undefined {
  if (!efeito) return undefined;
  if (efeito.posturasAte) return efeito.posturasAte;
  // Compatibilidade com estados que só guardavam o ID da última aplicação.
  if (efeitoDaPostura(efeito.habilidadeId, efeito.tipo)) return { [efeito.habilidadeId]: efeito.ateTick };
  return undefined;
}
