// A skin Orango do Druida (26/12/2026, D-248): o id no catálogo (entities/skins.ts) e o sufixo da chave dos modelos das
// formas (`forma:<animal>:orango`, `quimera:<corpo>:<doador>:orango`), como o `:magico` do Mágico.

export const SKIN_ORANGO = 'aventureiro-orango';
export const SUFIXO_ORANGO = ':orango';
/** É uma forma ou quimera do Orango? (a skin prevalece: sem o equipamento e sem as garras na mão). */
export const ehDoOrango = (modelo: string): boolean => modelo.endsWith(SUFIXO_ORANGO);
/** O Orango em qualquer modelo: em humano ou numa forma. */
export const ehDaSkinOrango = (modelo: string): boolean => modelo === `skin:${SKIN_ORANGO}` || ehDoOrango(modelo);
