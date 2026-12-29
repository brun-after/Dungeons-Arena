import type { ContextoSimulacao } from '../core/contexto';
import { duracaoDoCiclo, type RegrasDoCiclo } from './ciclo';
import type { FichaDoMundo } from './ficha-mundo';
import type { MissaoDoMundo } from './missoes-mundo';
import { distanciasDasCidades } from './viagem-cidade';
import { territorioDoLugar, type Reino } from './reino';

export const DIAS_DE_PASSE = 365;
export const AJUDAS_POR_PONTO = 10;
type Mundo = ContextoSimulacao['balance']['mundo'];

export interface EntradaVila {
  regiao: string;
  missoes: number;
  ajudas?: number;
  penalidades: number;
  ouro: number;
  passeAte: number;
  visita: boolean;
}

/** O vencimento conserva a fração do dia em que terminou a campanha. */
export function concederPasse(ficha: FichaDoMundo, reino: string, agora: number, ciclo: RegrasDoCiclo): void {
  ficha.passesReais = { ...ficha.passesReais, [reino]: agora + DIAS_DE_PASSE * duracaoDoCiclo(ciclo) };
}

/** A região sem vila responde à vila paga mais próxima por estrada no próprio reino.
 * Empates seguem a ordem estável do catálogo. A sede do Eclipse também cobra no atlas. */
const jurisdicoes = new WeakMap<Reino, Map<string, string>>();
export function vilaResponsavel(reino: Reino, regiao: string): string | undefined {
  let mapa = jurisdicoes.get(reino);
  if (!mapa) { mapa = new Map(); jurisdicoes.set(reino, mapa); }
  const conhecida = mapa.get(regiao);
  if (conhecida) return conhecida;
  const territorio = territorioDoLugar(reino, regiao);
  const distancias = distanciasDasCidades(territorio, 'regiao:' + regiao);
  let melhor = Infinity;
  for (const r of territorio.regioes) {
    if (!r.vila || r.id === reino.inicio) continue;
    const distancia = distancias.get(r.id);
    if (distancia === undefined || distancia >= melhor) continue;
    melhor = distancia;
    mapa.set(regiao, r.id);
  }
  return mapa.get(regiao);
}

export function entradaVila(reino: Reino, regiao: string, ficha: FichaDoMundo, agora: number, mundo: Mundo, visita?: string): EntradaVila {
  const missoes = ficha.reputacao?.[regiao] ?? 0;
  let penalidades = 0;
  for (const [origem, qtd] of Object.entries(ficha.penalidadesNpc ?? {})) {
    if (qtd && vilaResponsavel(reino, origem) === regiao) penalidades += qtd;
  }
  const ate = ficha.passesReais?.[territorioDoLugar(reino, regiao).id] ?? 0;
  const passeAte = ate > agora ? ate : 0;
  const { ouroInicial, descontoPorMissao } = mundo.entradaVilas;
  const livre = regiao === reino.inicio || passeAte || visita === regiao;
  const ajudas = ficha.ajudasNpc?.[regiao] ?? 0;
  const desconto = Math.floor(ajudas * descontoPorMissao / AJUDAS_POR_PONTO);
  const ouro = livre ? 0 : Math.max(0, ouroInicial - (missoes - penalidades) * descontoPorMissao - desconto);
  return { regiao, missoes, ...(ajudas && { ajudas }), penalidades, ouro, passeAte, visita: visita === regiao };
}

/** Objetivos localizados beneficiam a região do alvo. Os demais ficam com quem fez o pedido. */
export function regiaoDaMissao(reino: Reino, m: MissaoDoMundo, origem?: string | null): string | undefined {
  const a = m.alvo;
  if (a.tipo === 'cacar' && a.regiao) return a.regiao;
  if (a.tipo === 'covil' || a.tipo === 'masmorra' || a.tipo === 'escoltar') {
    const local = reino.regioes.find(r => r.estruturas.some(e => a.tipo === 'escoltar'
      ? e.id === a.estrutura : e.destino.tipo === a.tipo && e.destino.id === (a.tipo === 'covil' ? a.covil : a.masmorra)));
    if (local) return local.id;
  }
  const fonte = origem ?? (m.vilas.length === 1 ? m.vilas[0] : undefined);
  return reino.regioes.find(r => r.id === fonte || r.andarilhos?.some(n => 'npc:' + n.id === fonte))?.id;
}

export function nomeDaReputacao(reino: Reino, m: MissaoDoMundo, origem?: string | null): string {
  const id = regiaoDaMissao(reino, m, origem);
  const r = reino.regioes.find(x => x.id === id);
  return r ? '+1 reputação em ' + (r.vila?.nome ?? r.nome) : '';
}
