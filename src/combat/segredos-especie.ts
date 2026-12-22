// O mesmo perfil informa a ficha e o dano. Os segredos valem desde o encontro,
// mesmo antes da consulta ao Monstruário.
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { ehNpcAliado } from '../entities/npc-aliado';
import type { PresetInimigo } from '../entities/presets';
import { ELEMENTOS, resistenciaNaturalPct } from './elementos';
import type { Habilidade } from './habilidades';
import type { PontaDaNatureza } from './naturezas';

type Catalogo = Pick<ContextoSimulacao, 'conteudo'>;
type Alvo = Pick<Entidade, 'controlador' | 'invocacao' | 'bolsa' | 'preset'>;

export function especieDoMonstruario(p: PresetInimigo): boolean {
  return !p.invocacao && p.arquetipo !== 'boneco';
}

function especieLivre(ctx: Catalogo, e: Alvo): PresetInimigo | undefined {
  if (e.controlador !== 'ia' || e.invocacao || e.bolsa) return;
  const p = ctx.conteudo.presets.get(e.preset);
  return p && especieDoMonstruario(p) ? p : undefined;
}

/** A visibilidade e a relação com o observador dependem da cena e do modo. */
export function especieInspecionavel(ctx: Catalogo, e: Alvo): boolean {
  return !!especieLivre(ctx, e);
}

export const MAGIAS_DA_ESPECIE = {
  alvo_unico: 'Magias de alvo único',
  area: 'Magias em área',
  escombros: 'Escombros',
  cadeia: 'Magias em cadeia',
  feixe: 'Feixes mágicos',
};
export type TipoDeMagia = keyof typeof MAGIAS_DA_ESPECIE;

/** Cada impacto tem no máximo uma categoria. A Chuva de Entulho, por exemplo,
 * conta como escombros mesmo atingindo uma área. A forma já inclui os modificadores. */
export function tipoDeMagia(h: Habilidade): TipoDeMagia | null {
  if (h.tipoAtaque !== 'magico') return null;
  if (h.tags.includes('telecinese')) return 'escombros';
  if (h.saltos || h.saltosExtrasCombo) return 'cadeia';
  if (h.entrega?.cadencia === 'feixe') return 'feixe';
  if (h.politicaImpacto === 'area' || h.tipoArea !== 'nenhuma' || h.raioArea > 0) return 'area';
  if (h.politicaAlvo !== 'hostil' || h.perfura || h.perfuraAlvos || h.lanca) return null;
  if (h.entrega && (h.entrega.cadencia !== 'golpe' || h.entrega.circulos > 1 || h.entrega.corpo === 'graos')) return null;
  return 'alvo_unico';
}

export function fatorDaMagia(estado: EstadoJogo, ctx: Catalogo, alvo: Entidade, tipo: TipoDeMagia | null): number {
  // O viajante de missão toma emprestado o preset de uma criatura.
  if (!tipo || ehNpcAliado(estado, alvo)) return 1;
  return 1 - (especieLivre(ctx, alvo)?.resistenciasMagias?.[tipo] ?? 0) / 100;
}

interface Segredo { nome: string; pct: number }

/** Valores da espécie sem afinidade individual, equipamentos ou efeitos temporários. */
export function segredosDaEspecie(ctx: Catalogo, p: PresetInimigo, nomeDoElemento: (id: PontaDaNatureza) => string) {
  const fraquezas: Segredo[] = [], resistencias: Segredo[] = [];
  const incluir = (nome: string, pct: number) => {
    if (pct < 0) fraquezas.push({ nome, pct: -pct });
    if (pct > 0) resistencias.push({ nome, pct });
  };
  for (const tipo of Object.keys(MAGIAS_DA_ESPECIE) as TipoDeMagia[]) {
    incluir(MAGIAS_DA_ESPECIE[tipo], p.resistenciasMagias?.[tipo] ?? 0);
  }
  const alvo = { preset: p.id, bolsa: null };
  for (const el of [...ELEMENTOS, 'fisico'] as const) {
    incluir(nomeDoElemento(el), resistenciaNaturalPct(ctx, alvo, el === 'fisico' ? null : el));
  }
  return { fraquezas, resistencias };
}
