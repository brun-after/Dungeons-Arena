// 23/12/2026 (D-235): a curva de XP mudou (progression/curva-xp.ts). O XP guardado é o que já se andou dentro do nível, e
// na curva nova o mesmo número valeria outra parte da barra. A conversão mantém a parte: quem estava em 60% do nível
// continua em 60%. O nível não muda. A curva antiga só existe aqui.

import { BALANCE_PADRAO } from '../core/contexto';
import type { CurvaXp } from '../core/regras-xp';
import { ehObjeto, type Objeto } from '../core/validar';
import { xpParaProximo } from '../progression/curva-xp';

const TABELA_ANTIGA = [30, 60, 100, 150, 220, 300, 400, 520, 660, 820];

/** O XP que o nível custava antes da D-235: tabela até o 10, nível × 100 depois, e mais 4% por nível acima do 30. */
export function xpParaProximoAntigo(nivel: number): number {
  return Math.round((TABELA_ANTIGA[nivel - 1] ?? nivel * 100) * (1 + (Math.max(0, nivel - 30) * 4) / 100));
}

/** O XP guardado, na mesma parte da barra da curva nova (sem nunca completar o nível). A curva é a do modo da ficha. */
export function converterXp(nivel: number, xp: number, curva: CurvaXp): number {
  if (!(nivel >= 1) || !(xp > 0)) return 0;
  const novo = xpParaProximo(nivel, curva);
  return Math.min(novo - 1, Math.floor((xp / xpParaProximoAntigo(nivel)) * novo));
}

/** Converte `nivel`/`xp` de uma ficha (a entidade do save ou o personagem do Mundo). */
export function migrarXpDaFicha(e: Objeto, curva: CurvaXp): Objeto {
  return typeof e.nivel === 'number' && typeof e.xp === 'number' ? { ...e, xp: converterXp(e.nivel, e.xp, curva) } : e;
}

/** Campanha da versão 36 para a 37: só quem tem ficha guarda XP. */
export function migrarCurvaDeXp(r: Objeto): Objeto {
  const estado = (v: unknown): unknown => (ehObjeto(v) && Array.isArray(v.entidades)
    ? { ...v, entidades: v.entidades.map((e: unknown) => (ehObjeto(e) && ehObjeto(e.bolsa) ? migrarXpDaFicha(e, BALANCE_PADRAO.xp.curva) : e)) } : v);
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, v]) => [id, estado(v)])) : r.fasesVisitadas;
  return { ...r, estado: estado(r.estado), fasesVisitadas };
}
