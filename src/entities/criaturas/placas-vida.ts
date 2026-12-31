import { criarRng, hashTexto, inteiro, type EstadoRng } from '../../core/rng';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../entidade';

/** Somente servos da horda do Necromante. O dano ao corpo é independente. */
export const DANO_INVOCACAO_PLACA_PCT = 30;

/** A reserva de cada placa é independente dos PV do corpo e do traço de armadura do Orque. */
export function corpoDeInimigo(e: Entidade): boolean {
  return e.tipo === 'inimigo' && e.controlador === 'ia' && e.equipe === 'inimigos' && !e.bolsa &&
    !e.invocacao && !e.bonecoAte && !e.arvore && !e.criatura?.donoId && e.arquetipo !== 'boneco';
}

export function placasPorNivel(nivel: number, chefe: boolean): number {
  const n = Math.max(1, Math.min(100, nivel));
  return chefe ? 2 + Math.floor(n * 8 / 100) : 1 + Math.floor(n / 50);
}

export function totalPlacas(e: Entidade): number {
  return corpoDeInimigo(e) ? placasPorNivel(e.nivel, e.arquetipo === 'boss') : 1;
}

/** Uma barra simples (comuns até o nível 49, jogadores e invocações) representa só o corpo. */
export function placasRestantes(e: Entidade, total = totalPlacas(e)): number {
  if (total <= 1 || e.hp <= 0) return 0;
  return Math.max(0, total - (e.criatura?.placasQuebradas ?? 0));
}

export function capacidadeDaPlaca(e: Entidade): number {
  return Math.max(1, Math.round(e.hpMax * e.nivel / 500));
}

export function vidaDaPlaca(e: Entidade): number {
  return placasRestantes(e) ? Math.max(1, capacidadeDaPlaca(e) - Math.floor(e.criatura?.danoNaPlaca ?? 0)) : 0;
}

export function imuneNaTroca(e: Entidade, tick: number): boolean {
  return (e.criatura?.imunePlacaAte ?? 0) > tick && placasRestantes(e) > 0;
}

export function vinculoDoChefe(preset: string) {
  switch (preset) {
    case 'dragao_raio': return 'torre';
    case 'monarca_de_geodo': return 'pilar';
    case 'necromante_ancestral': return 'subchefe';
    default: return undefined;
  }
}

/** Antes da primeira ação da IA os objetivos ainda não nasceram. O disparo de abertura também é bloqueado. */
export function protegidoPorObjetivos(e: Entidade): boolean {
  return e.arquetipo === 'boss' && corpoDeInimigo(e) && !!vinculoDoChefe(e.preset) && e.criatura?.vinculosVivos !== 0;
}

export function imunePorPlacas(e: Entidade, tick: number): boolean {
  return protegidoPorObjetivos(e) || imuneNaTroca(e, tick);
}

/**
 * Atinge só a placa vigente. null indica corpo desprotegido.
 * A resistência aos servos da horda afeta somente a reserva da placa. O corpo recebe o golpe original se perfurar.
 */
export function atingirPlaca(e: Entidade, dano: number, tick: number, rng?: EstadoRng, deServoNecromante = false): number | null {
  const restam = placasRestantes(e);
  if (!restam) return null;
  const c = e.criatura ??= {};
  const capacidade = capacidadeDaPlaca(e);
  const antes = c.danoNaPlaca ?? 0;
  // Acumular em centésimos mantém dez golpes de 1 equivalentes a um golpe de 10.
  const desgaste = (Math.round(antes * 100) + dano * (deServoNecromante ? DANO_INVOCACAO_PLACA_PCT : 100)) / 100;
  if (desgaste < capacidade) {
    c.danoNaPlaca = desgaste;
    return Math.floor(desgaste) - Math.floor(antes);
  }
  const vida = capacidade - Math.floor(antes);
  c.placasQuebradas = (c.placasQuebradas ?? 0) + 1;
  delete c.danoNaPlaca;
  if (restam === 1) {
    delete c.imunePlacaAte;
    return vida;
  }
  // Reflexos e dano avulso sem estado de simulação usam um sorteio local reprodutível.
  const duracao = e.arquetipo === 'boss'
    ? inteiro(rng ?? criarRng(hashTexto([e.id, e.geracao, tick, restam].join('/'))), ticksDe(1000), ticksDe(3000))
    : ticksDe(1000);
  c.imunePlacaAte = tick + duracao;
  return vida;
}

export function repararAposRetirada(e: Entidade, ganho: number): void {
  const c = e.criatura;
  if (!c || (!c.placasQuebradas && !c.danoNaPlaca)) return;
  const capacidade = capacidadeDaPlaca(e);
  const falta = Math.max(0, (c.placasQuebradas ?? 0) * capacidade + (c.danoNaPlaca ?? 0) - ganho);
  c.placasQuebradas = Math.floor(falta / capacidade);
  c.danoNaPlaca = falta % capacidade;
}

export function pressaDasPlacas(nivel: number, chefe: boolean, quebradas: number): number {
  const grau = Math.min(1, Math.max(0, (nivel - 1) / 99));
  return chefe ? Math.min(45, 5 + 20 * grau + 20 * quebradas / 9) : Math.min(20, 12 * grau + 4 * quebradas);
}

export function preparoComPlacas(e: Entidade, ms: number): number {
  if (ms <= 0 || !corpoDeInimigo(e)) return ms;
  const pct = pressaDasPlacas(e.nivel, e.arquetipo === 'boss', e.criatura?.placasQuebradas ?? 0);
  return reduzirPreparo(ms, pct);
}

export function reduzirPreparo(ms: number, pct: number): number {
  // Nunca aumentar um preparo curto. Manter um aviso mínimo nos golpes demorados.
  return Math.max(Math.min(ms, 300), ms * (1 - pct / 100));
}

export function ritmoReforcos(nivel: number) {
  const grau = Math.max(0, Math.min(1, (nivel - 1) / 99));
  const quantidade = nivel >= 80 ? 3 : nivel >= 40 ? 2 : 1;
  return { quantidade, limite: quantidade + 1, primeiraMs: Math.round(7500 - 4500 * grau),
    intervaloMs: Math.round(18000 - 10000 * grau) };
}
