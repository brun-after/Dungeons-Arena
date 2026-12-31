import type { ContextoSimulacao } from '../../core/contexto';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../entidade';

export interface MemoriaVeterana {
  /** Decisões privadas dos veteranos. Apenas os sinais de combate vão no estado da criatura. */
  ameacas?: import('./tipos').Ameaca[];
  ofensivaRecente?: number;
  ofensivaTick?: number;
  apoioEm?: number;
  analisarEm?: number;
  curadoAte?: number;
  observarEm?: number;
  observandoDono?: string;
  perceberDonoTick?: number;
  enganoAte?: number;
  miraHorda?: string;
  miraHordaEm?: number;
  rondaHordaAte?: number;
  desvioHordaAte?: number;
  ameacaFront?: string;
  ameacaFrontAte?: number;
  alertaDoBando?: number;
  reposicionarEm?: number;
  lembrarAte?: number;
  observado?: string;
  golpeVisto?: string;
  golpeTick?: number;
  repeticoes?: number;
  paradoDesde?: number;
  vistoX?: number;
  vistoY?: number;
  reservouControle?: string;
  controleAte?: number;
  focoAte?: number;
  baixas?: number;
  ultimaBaixa?: number;
  defesaPronta?: number;
  /** Último acerto direto, sem consultar comandos futuros. */
  acertoVisto?: { autor: string; geracao: number; acao: number; tick: number; x: number; y: number; dx: number; dy: number; preparado: boolean };
  lendoGolpe?: { autor: string; geracao: number; acao: number };
  novaLeituraEm?: number;
  linha?: { ate: number; dx: number; dy: number };
  ondaPronta?: number;
  origemOnda?: { x: number; y: number };
  janelaDano?: number;
  danoNaJanela?: number;
  tentarEm?: number;
  retiradaAte?: number;
  concentracaoDesde?: number;
}

export const NIVEL = { leitura: 21, formacao: 31, cooperacao: 41, memoria: 51, combo: 61, emboscada: 76, mestre: 91 } as const;
export const guardaNatural = (id: string) => ['orc', 'troll', 'guardiao_de_marmore', 'fornalheiro', 'penitente'].includes(id);
export const moralDaEspecie = (id: string) =>
  ['esqueleto', 'obelisco_vigia', 'bobinadora', 'slime', 'enxame_putrido', 'guardiao_de_marmore', 'para_raios'].includes(id)
    ? 'firme' : ['faminto', 'vampiro', 'penitente'].includes(id) ? 'furia' : 'abalo';

/** As defesas de objetivo já têm a própria abertura. Não sobrepor duas guardas. */
export const guardaDoChefe = (mecanica?: string) =>
  !['geodo', 'mascaras', 'torresDeRecarga', 'refens', 'voo'].includes(mecanica ?? '');

export function veterano(ctx: ContextoSimulacao, e: Entidade): boolean {
  return e.nivel >= NIVEL.leitura && e.controlador === 'ia' && e.equipe === 'inimigos' && !e.invocacao && !e.bolsa
    && !e.arvore && !e.bonecoAte && e.arquetipo !== 'boneco' && !e.criatura?.donoId
    && (ctx.modo.id === 'mundo' || ctx.modo.id === 'campanha');
}

/** Defesa treinada dos comuns, em pontos percentuais. Não aumenta HP nem penaliza dano periódico. */
export function defesaTreinadaPct(nivel: number): number {
  return Math.min(12, Math.max(0, nivel - 20) / 5);
}

export function defesaDoComum(ctx: ContextoSimulacao, alvo: Entidade, atacante: Entidade | undefined, tick: number, costas: boolean): number {
  if (costas || alvo.arquetipo === 'boss' || !veterano(ctx, alvo) || (!atacante?.bolsa && !atacante?.invocacao)) return 1;
  const c = alvo.criatura;
  if ((c?.brechaAte ?? 0) > tick || (c?.moralAte ?? 0) > tick || (c?.guardaAte ?? 0) > tick || (c?.coberturaAte ?? 0) > tick
    || sobControle(alvo, tick) || alvo.efeitos.some(f => f.ateTick > tick && ['exposto', 'enraizado', 'sem_movimento'].includes(f.tipo))) return 1;
  return 1 - defesaTreinadaPct(alvo.nivel) / 100;
}

export const sobControle = (e: Entidade, tick: number) => e.efeitos.some(f =>
  f.ateTick > tick && ['congelado', 'petrificado', 'atordoar', 'adormecido', 'aterrorizado', 'confuso'].includes(f.tipo));

/** 30/12/2026. A escolta só absorve o excesso de área fora do alvo escolhido e pela frente. */
export function protegerLinha(ctx: ContextoSimulacao, e: Entidade, fonte: Entidade, tick: number, dano: number): number {
  const linha = e.ia?.linha;
  if (!linha || linha.ate <= tick || e.id === fonte.alvoSelecionado || e.arquetipo === 'boss'
    || (e.criatura?.coberturaAte ?? 0) <= tick || (e.criatura?.brechaAte ?? 0) > tick
    || (e.criatura?.moralAte ?? 0) > tick || sobControle(e,tick)
    || (fonte.px - e.px) * linha.dx + (fonte.py - e.py) * linha.dy <= 0
    || e.efeitos.some(f => f.ateTick > tick && ['exposto','enraizado','sem_movimento'].includes(f.tipo))) return dano;
  const regra = ctx.balance.veteranos.linha;
  const excesso = dano - e.hpMax * regra.livre;
  if (excesso <= 0) return dano;
  return Math.round(dano - excesso * excesso / (e.hpMax * regra.margem + excesso));
}

export function abrirGuarda(e: Entidade, alvo: Entidade, tick: number): void {
  const c = e.criatura ??= {};
  const chefe = e.arquetipo === 'boss';
  c.guardaX = alvo.px - e.px;
  c.guardaY = alvo.py - e.py;
  c.guardaHp = e.hp;
  c.guardaAte = tick + ticksDe(chefe ? 3200 : 1350);
  if (e.ia) e.ia.defesaPronta = tick + ticksDe(chefe ? 9600 : 7500);
}

export function romperGuarda(e: Entidade, tick: number): void {
  const c = e.criatura;
  if (!c || !c.guardaAte) return;
  c.guardaAte = 0;
  c.brechaAte = tick + ticksDe(e.arquetipo === 'boss' ? 1900 : 1200);
}

/** O arco fica travado no rumo anunciado. Sair dele ou controlar o defensor abre a brecha. */
export function revisarGuarda(e: Entidade, tick: number): void {
  const c = e.criatura;
  if (!c?.guardaAte) return;
  if (tick >= c.guardaAte || (c.guardaHp ?? e.hp) - e.hp >= e.hpMax * (e.arquetipo === 'boss' ? 0.23 : 0.18)
    || sobControle(e, tick) || (c.expostoAteTick ?? 0) > tick || (c.moralAte ?? 0) > tick) romperGuarda(e, tick);
}

export function naFrente(e: Entidade, fonte: Entidade): boolean {
  return (fonte.px - e.px) * (e.criatura?.guardaX ?? 0) + (fonte.py - e.py) * (e.criatura?.guardaY ?? 0) >= 0;
}

export function fatorPostura(e: Entidade, fonte: Entidade, tick: number): number {
  const c = e.criatura;
  if (!c) return 1;
  if ((c.brechaAte ?? 0) > tick) return (c.expostoAteTick ?? 0) > tick ? 1 : 1.25;
  if ((c.moralAte ?? 0) > tick) return 1.18;
  if ((c.guardaAte ?? 0) > tick && !sobControle(e, tick)) {
    if (!naFrente(e, fonte)) return 1.25;
    return e.arquetipo === 'boss' ? 0.42 : 0.55;
  }
  return (c.coberturaAte ?? 0) > tick ? 0.8 : 1;
}

/** Pressão compartilhada por ataques, efeitos, jogadores e servos. Só se conta vida efetivamente perdida. */
export function registrarPressao(e: Entidade, fonte: Entidade | undefined, tick: number, perda: number): void {
  const ia = e.ia;
  if (!ia || !fonte || perda <= 0 || (!fonte.bolsa && !fonte.invocacao)) return;
  if (e.criatura?.guardaAte && !naFrente(e, fonte)) romperGuarda(e, tick);
  revisarGuarda(e, tick);
  if (e.arquetipo !== 'boss') return;
  if (tick >= (ia.janelaDano ?? 0)) {
    ia.janelaDano = tick + ticksDe(1000);
    ia.danoNaJanela = 0;
  }
  ia.danoNaJanela = (ia.danoNaJanela ?? 0) + perda;
}

/** Após a curva por impacto, considera a sequência inteira, inclusive golpes simultâneos.
 * A abertura tática dá margem maior. Não há bloqueio, piso de vida nem espera obrigatória. */
export function amortecerSequencia(ctx: ContextoSimulacao, e: Entidade, fonte: Entidade, tick: number, dano: number): number {
  if (e.nivel <= 20 || e.arquetipo !== 'boss' || !e.ia || fonte.nivel > e.nivel
    || e.hp <= e.hpMax / 4 || (e.criatura?.expostoAteTick ?? 0) > tick || dano <= 0) return dano;
  const regra = ctx.balance.veteranos.chefe;
  const grau = Math.min(1, (e.nivel - 20) / regra.rampaNiveis);
  const anterior = (e.ia.janelaDano ?? 0) > tick ? e.ia.danoNaJanela ?? 0 : 0;
  const brecha = (e.criatura?.brechaAte ?? 0) > tick
    || ((e.criatura?.guardaAte ?? 0) > tick && !naFrente(e,fonte));
  const livre = Math.max(0, e.hpMax * (brecha ? regra.livreBrecha : regra.livre) - anterior);
  if (dano <= livre) return dano;
  const margem = e.hpMax * (brecha ? regra.margemBrecha : regra.margem);
  const gasto = Math.max(0, anterior - e.hpMax * (brecha ? regra.livreBrecha : regra.livre));
  const excesso = dano - livre;
  const restante = Math.max(0, margem - gasto);
  const amortecido = excesso * restante / (restante + excesso);
  return Math.max(1, Math.round(dano - grau * regra.atenuacao * (excesso - amortecido)));
}

/** Só o excesso em rajadas perde eficiência. A brecha e a fase final liberam o combo. */
export function ajusteDePressao(e: Entidade, tick: number, dano: number): number {
  if (e.arquetipo !== 'boss' || e.hp <= e.hpMax * 0.25 || (e.criatura?.brechaAte ?? 0) > tick
    || (e.criatura?.expostoAteTick ?? 0) > tick) return dano;
  const anterior = (e.ia?.janelaDano ?? 0) > tick ? e.ia?.danoNaJanela ?? 0 : 0;
  const livre = Math.max(0, e.hpMax * 0.28 - anterior);
  const excesso = Math.max(0, dano - livre);
  return dano - excesso * Math.min(0.55, 0.2 + (e.nivel - 20) * 0.009);
}
