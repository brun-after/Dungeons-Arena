import type { Slot } from '../modos/modo';

/** Aparência pública do equipamento, compartilhada com os outros jogadores. */
export interface AparenciaEquipada {
  desenhos?: Partial<Record<Slot, string>>;
  acabamentos?: Partial<Record<'arma_principal' | 'arma_secundaria', string>>;
  arma: string | null;
  secundaria: string | null;
  cabeca: string | null; corpo: string | null; capa: string | null;
  maos?: string | null; pernas?: string | null; pes?: string | null;
  /** Marco 18 (D-069): a forma da arma (null = sem forma) e o elemento dela. */
  formaArma: string | null;
  elementoArma: string | null;
  /** Marco 18: a forma mais alta entre as peças vestidas (o brilho e a aura do token). */
  formaMaxima: string | null;
  /** Marco 32 (31/10/2026, D-131): a raridade da arma de cada mão (o modelo 3D cresce e se enfeita com ela). */
  raridadeArma?: string | null;
  raridadeSecundaria?: string | null;
  /** 06/11/2026: a skin ativa; com ela, o equipamento não aparece no personagem (palco-vivo.ts). */
  skin?: string | null;
  /** Marco 46 (D-189): o visual de cada peça (`<propósito>.<estilo>.<marca>`) e o elemento do vínculo (degrau 0–4). */
  vestes?: Partial<Record<'capa' | 'corpo' | 'pernas' | 'pes' | 'maos' | 'cabeca', string>>;
  elementoVeste?: string | null; vinculoVeste?: number;
}

export function clonarAparencia(a: AparenciaEquipada | null): AparenciaEquipada | null {
  if (!a) return null;
  return {
    ...a,
    ...(a.vestes && { vestes: { ...a.vestes } }),
    ...(a.desenhos && { desenhos: { ...a.desenhos } }),
    ...(a.acabamentos && { acabamentos: { ...a.acabamentos } }),
  };
}
