// Marco 45 (16/11/2026, D-182): o catálogo das criaturas de Filo de geometria (sem rig), pelo modelo de inimigos.json,
// com a altura e o quadro do atlas. Os humanoides ficam em humanos.ts.

import type { Fera } from './kit';
import { APOIOS_FILO } from './apoios';
import { BRUXOS_FILO } from './bruxos';
import { breuzinho, candelinha, floquinho, gosminho, sonequinha, ticaozinho } from './bolhas';
import { bobinadora, enxamePutrido, maeColmeia, tecelaDoVazio, zunzum } from './insetos';
import { faminto, galgoDoVendaval, pedrico, pluminha } from './feras';
import { braseiro, caboVoltaico, casulo, cogumeloPulmao, colunaAntiga, estatuaDeGelo, obeliscoVigia, pedregulho, pilarDeCristal, torreEngrenada } from './construtos';
import { agulhaoDeVidro, estaladorDeBronze, mariposaDoVelorio, raspaTinta, relicarioErrante } from './sino-comuns';
import { cervaDosLutos, ceuCativo, devoradorDeEcos } from './sino-feras';
import { dragaoDaFornalha, dragaoDasRuinas, dragaoDoSilencio, dragaoEngrenado, dragaoFermentado } from './dragoes';

export { HUMANOS_FILO, CLIPE_DO_JEITO, type HumanoDeFilo, type Jeito, type Traje } from './humanos';

export interface ProcDeFilo {
  criar: () => Fera;
  altura: number;
  quadro?: { largura: number; altura: number; baixo: number };
  /** A conjuração é uma pose que se repete: o jogo entra nela a partir do repouso (elenco-vivo.ts). */
  conjuraEmCiclo?: boolean;
}

// 27/12/2026 (D-256): o quadro cobre a cauda estendida e a asa caída da queda.
const DRAGAO = { largura: 6.2, altura: 6, baixo: 1.9 };
const p = (criar: () => Fera, altura: number, quadro?: ProcDeFilo['quadro']): ProcDeFilo => (quadro ? { criar, altura, quadro } : { criar, altura });
const dragao = (criar: () => Fera): ProcDeFilo => ({ criar, altura: 2.6, quadro: DRAGAO, conjuraEmCiclo: true });

export const PROCS_FILO: Readonly<Record<string, ProcDeFilo>> = {
  ...APOIOS_FILO,
  ...BRUXOS_FILO,
  ticaozinho: p(ticaozinho, 0.6),
  floquinho: p(floquinho, 0.72),
  gosminho: p(gosminho, 0.55),
  breuzinho: p(breuzinho, 0.6),
  sonequinha: p(sonequinha, 0.55),
  candelinha: p(candelinha, 0.62),
  zunzum: p(zunzum, 0.62),
  bobinadora: p(bobinadora, 0.6, { largura: 1.9, altura: 1.5, baixo: 0.5 }),
  tecela_do_vazio: p(tecelaDoVazio, 0.7, { largura: 2, altura: 1.6, baixo: 0.55 }),
  enxame_putrido: p(enxamePutrido, 0.95, { largura: 2.6, altura: 2.6, baixo: 0.8 }),
  mae_colmeia: p(maeColmeia, 1.6, { largura: 4, altura: 3.6, baixo: 1.3 }),
  faminto: p(faminto, 0.85, { largura: 1.9, altura: 1.7, baixo: 0.5 }),
  pedrico: p(pedrico, 0.45),
  galgo_do_vendaval: p(galgoDoVendaval, 0.85, { largura: 1.9, altura: 1.7, baixo: 0.5 }),
  pluminha: p(pluminha, 0.55),
  obelisco_vigia: p(obeliscoVigia, 1.5, { largura: 1.6, altura: 2.1, baixo: 0.4 }),
  estatua_de_gelo: p(estatuaDeGelo, 1.2),
  torre_engrenada: p(torreEngrenada, 1.5, { largura: 1.6, altura: 2.1, baixo: 0.4 }),
  cabo_voltaico: p(caboVoltaico, 1.1),
  cogumelo_pulmao: p(cogumeloPulmao, 0.75),
  casulo: p(casulo, 0.7),
  braseiro: p(braseiro, 0.95),
  coluna_antiga: p(colunaAntiga, 1.7, { largura: 1.6, altura: 2.3, baixo: 0.4 }),
  pilar_de_cristal: p(pilarDeCristal, 1.4, { largura: 1.6, altura: 2, baixo: 0.4 }),
  pedregulho: p(pedregulho, 0.55),
  dragao_da_fornalha: dragao(dragaoDaFornalha),
  dragao_do_silencio: dragao(dragaoDoSilencio),
  dragao_engrenado: dragao(dragaoEngrenado),
  dragao_fermentado: dragao(dragaoFermentado),
  dragao_das_ruinas: dragao(dragaoDasRuinas),
  // O Último Sino (24/12/2026, D-243): os guardiões que não têm corpo de gente
  sino_voraz: p(devoradorDeEcos, 1.35, { largura: 4.2, altura: 3.6, baixo: 1.5 }),
  sino_astrolabio: p(ceuCativo, 1.75, { largura: 3.6, altura: 3.4, baixo: 0.8 }),
  sino_cerva: p(cervaDosLutos, 2.15, { largura: 4.4, altura: 4.2, baixo: 1.5 }),
  // e as comuns da campanha (25/12/2026, D-245)
  sino_raspa: p(raspaTinta, 1.05, { largura: 2.4, altura: 2, baixo: 0.6 }),
  sino_estalo: p(estaladorDeBronze, 1.1, { largura: 2.9, altura: 2.1, baixo: 0.65 }),
  sino_mariposa: p(mariposaDoVelorio, 1.45, { largura: 2.9, altura: 3.2, baixo: 1 }),
  sino_relicario: p(relicarioErrante, 1.32, { largura: 2.2, altura: 2.2, baixo: 0.6 }),
  sino_agulhao: p(agulhaoDeVidro, 1.02, { largura: 3.1, altura: 2.5, baixo: 0.85 }),
};

/** As criaturas de geometria como as feras do 3D em tempo real (palco-vivo.ts) e do atlas (criaturas3d.ts). */
export const CRIATURAS_FILO: Readonly<Record<string, () => Fera>> = Object.fromEntries(Object.entries(PROCS_FILO).map(([k, v]) => [k, v.criar]));
/** 25/12/2026 (D-245): as comuns de O Último Sino, que o mundo em 3D mostra ao vivo (as outras comuns de Filo são placas). */
export const COMUNS_DO_SINO = ['sino_raspa', 'sino_estalo', 'sino_mariposa', 'sino_relicario', 'sino_agulhao'] as const;
