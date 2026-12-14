// O calendário das cidades (14/12/2026, D-229). Antes, todas as vilas fechavam juntas por dez dias e abriam juntas
// num (`calendarioDaVila`); agora cada vila tem o seu dia, para quem se desloca achar loja e banco abertos em mais
// dias. Dentro de cada território as vilas se espalham pelo período (`balance.mundo.calendarioVilas`), e cada
// território começa um dia depois do anterior. A conta sai do relógio de parede, a mesma no servidor e no cliente,
// sem estado guardado. Puro.

import type { Reino } from './reino';
import { diaDoCiclo, duracaoDoCiclo, type RegrasDoCiclo } from './ciclo';

export interface RegrasDoCalendario {
  /** De quantos em quantos dias a mesma vila volta a abrir. */
  periodoDias: number;
  /** Quantos dias seguidos ela fica aberta em cada período. */
  diasAbertos: number;
}

/** A defasagem (em dias) de cada vila do reino: espalhadas no território e os territórios deslocados um dia. */
const cache = new WeakMap<Reino, { chave: string; defasagens: Map<string, number> }>();

export function defasagensDasVilas(reino: Reino, r: RegrasDoCalendario): Map<string, number> {
  const chave = `${String(r.periodoDias)}:${String(r.diasAbertos)}`;
  const guardado = cache.get(reino);
  if (guardado?.chave === chave) return guardado.defasagens;
  const periodo = Math.max(1, Math.floor(r.periodoDias));
  const defasagens = new Map<string, number>();
  (reino.territorios ?? [reino]).forEach((territorio, k) => {
    const vilas = territorio.regioes.filter((g) => g.vila);
    vilas.forEach((g, j) => { defasagens.set(g.id, (Math.floor((j * periodo) / vilas.length) + k) % periodo); });
  });
  cache.set(reino, { chave, defasagens });
  return defasagens;
}

const resto = (a: number, b: number): number => ((a % b) + b) % b;

/** Quantos dias faltam para a vila abrir (0 = aberta hoje). */
export function diasParaAbrir(defasagem: number, dia: number, r: RegrasDoCalendario): number {
  const periodo = Math.max(1, Math.floor(r.periodoDias));
  const fase = resto(dia - defasagem, periodo);
  return fase < Math.max(1, r.diasAbertos) ? 0 : periodo - fase;
}

export interface CalendarioDasVilas {
  dia: number;
  /** As vilas (ids das regiões) de portões fechados hoje. */
  fechadas: string[];
  abertas: string[];
  /** Quando o dia vira (ms), para a sala reler o calendário. */
  amanhecer: number;
}

export function calendarioDasVilas(agora: number, reino: Reino, ciclo: RegrasDoCiclo, r: RegrasDoCalendario): CalendarioDasVilas {
  const dia = diaDoCiclo(agora, ciclo);
  const fechadas: string[] = [], abertas: string[] = [];
  for (const [id, defasagem] of defasagensDasVilas(reino, r)) (diasParaAbrir(defasagem, dia, r) === 0 ? abertas : fechadas).push(id);
  return { dia, fechadas, abertas, amanhecer: (dia + 1) * duracaoDoCiclo(ciclo) };
}

/** Põe no modo as vilas fechadas e as abertas agora (a sala do Mundo e a tela, com o mesmo relógio). */
export function aplicarCalendario(modo: { vilasFechadas?: readonly string[]; vilasAbertas?: readonly string[] }, agora: number, reino: Reino, balance: { mundo: { ciclo: RegrasDoCiclo; calendarioVilas: RegrasDoCalendario } }): CalendarioDasVilas {
  const c = calendarioDasVilas(agora, reino, balance.mundo.ciclo, balance.mundo.calendarioVilas);
  modo.vilasFechadas = c.fechadas;
  modo.vilasAbertas = c.abertas;
  return c;
}

/** As próximas aberturas, da mais perto à mais longe (para o relógio e o portal dizerem aonde ir). */
export function proximasAberturas(agora: number, reino: Reino, ciclo: RegrasDoCiclo, r: RegrasDoCalendario): { regiao: string; emDias: number }[] {
  const dia = diaDoCiclo(agora, ciclo);
  return [...defasagensDasVilas(reino, r)].map(([regiao, d]) => ({ regiao, emDias: diasParaAbrir(d, dia, r) })).sort((a, b) => a.emDias - b.emDias);
}
