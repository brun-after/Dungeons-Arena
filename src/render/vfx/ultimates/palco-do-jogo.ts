// O palco montado a partir do jogo (marco 59, 06/12/2026, D-214): no `acaoIniciada` de uma ultimate, a skill compilada
// (com o rank do nível, as leituras do estilo e a runa) diz o tamanho, a cor e quando cada etapa sai; a ultimate diz o
// plano e o lugar do círculo; o perfil de quem lança diz os estilos. Só leitura do que a simulação já decidiu.

import type { Habilidade } from '../../../combat/habilidades';
import type { Animal } from '../../../combat/druida/dados';
import type { Ultimate } from '../../../combat/ultimates';
import type { CenaVfx, P } from '../cena';
import { ehClasseComRuna, type Runa } from '../manifestacao-runa';
import { coresDa, type EstiloNoPalco, type PalcoUltimate } from './palco';

export interface PedidoDoPalco {
  c: CenaVfx;
  h: Habilidade;
  ultimate: Ultimate;
  atorId: string;
  origem: () => P;
  inicio: P;
  mira: P;
  conjuraMs: number;
  estilos: readonly EstiloNoPalco[];
  /** A cor da skill (só vale sem runa). */
  cor: number;
  /** Marco 61 (D-222): o animal que a Forma Primordial do Druida deixa gigante (e o doador da quimera). */
  forma?: { corpo: Animal; doador: Animal | null } | null;
}

/** O número da etapa no fim do id (`<ultimate>_n`); fora disso, null. */
export function numeroDaEtapa(ultimateId: string, ref: string): number | null {
  if (!ref.startsWith(`${ultimateId}_`)) return null;
  const n = Number(ref.slice(ultimateId.length + 1));
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** As etapas da skill compilada, na ordem em que saem (o rank 5 repete a última). */
export function etapasDa(h: Habilidade, ultimateId: string): { n: number; ms: number }[] {
  const lista: { n: number; ms: number }[] = [];
  for (const ef of h.efeitos) {
    if (ef.tipo !== 'fase' || !ef.ref) continue;
    const n = numeroDaEtapa(ultimateId, ef.ref);
    if (n !== null) lista.push({ n, ms: ef.duracaoMs });
  }
  return lista.sort((a, b) => a.ms - b.ms);
}

/** A direção unitária de `de` para `ate`; parado em cima da mira, para baixo (a frente da câmera). */
function direcao(de: P, ate: P): P {
  const dx = ate.x - de.x, dy = ate.y - de.y;
  const d = Math.hypot(dx, dy);
  return d < 0.01 ? { x: 0, y: 1 } : { x: dx / d, y: dy / d };
}

export function montarPalco(o: PedidoDoPalco, reduzido: boolean): PalcoUltimate | null {
  if (!ehClasseComRuna(o.ultimate.classe)) return null;
  const runa: Runa = o.h.runa ?? 'fisico';
  const cores = coresDa(o.h.runa, o.cor);
  const rank = Math.max(1, Math.min(5, o.h.rank));
  const estilo = [...o.estilos].sort((a, b) => b.faixa - a.faixa)[0] ?? null;
  return {
    c: o.c,
    classe: o.ultimate.classe,
    atorId: o.atorId,
    origem: o.origem,
    mira: o.mira,
    dir: direcao(o.inicio, o.mira),
    runa,
    ...cores,
    raio: Math.max(1, o.h.raioArea),
    rank,
    n: (rank - 1) / 4,
    estilo,
    estilos: o.estilos,
    conjuraMs: Math.max(0, o.conjuraMs),
    etapas: etapasDa(o.h, o.ultimate.id),
    plano: o.ultimate.circulo.plano,
    onde: o.ultimate.circulo.onde,
    reduzido,
    forma: o.forma ?? null,
  };
}
