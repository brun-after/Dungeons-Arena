import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import type { PontaElemental } from '../../progression/vinculo';
import { armaNaMao } from '../../progression/armas';
import { ehBasico } from '../basico';
import { emFrenesi, temFuria } from '../furia';
import type { Habilidade } from '../habilidades';

export function campo(
  e: Entidade,
  c: Celula,
  tick: number,
  tipo: CampoMarcial['tipo'],
  ms: number,
  aura: PontaElemental,
  raio = 0,
  dano = 0,
): CampoMarcial {
  const lista = (marcial(e).campos ??= []);
  const novo: CampoMarcial = { tipo, x: c.x, y: c.y, inicio: tick, ate: tick + ticksDe(ms), aura, raio, dano };
  lista.push(novo);
  return novo;
}
export function trilha(e: Entidade, c: Celula, tick: number, aura: PontaElemental, ms = 4000) {
  const atual = e.guerreiro?.campos?.find((f) => f.tipo === 'trilha' && f.x === c.x && f.y === c.y);
  if (atual) {
    atual.ate = Math.max(atual.ate, tick + ticksDe(ms));
    atual.aura = aura;
  } else campo(e, c, tick, 'trilha', ms, aura);
}
export const POSTURAS = ['Ofensiva', 'Defensiva', 'Técnica'] as const;
export const NOMES: Record<string, readonly string[]> = {
  redemoinho: ['Tormenta de Aço', 'Fortaleza Giratória', 'Vórtice'],
  investida_de_escudo: ['Aríete', 'Avanço da Muralha', 'Carga de Captura'],
  brado: ['Grito de Guerra', 'Bradar do Guardião', 'Ruptura Sonora'],
  lamina_em_brasa: ['Corte Devastador', 'Corte de Contenção', 'Corte de Reversão'],
  desafio: ['Carnificina', 'Sentença do Guardião', 'Decreto de Morte'],
  salto_esmagador: ['Fratura', 'Bastião', 'Abalo Sísmico'],
};
export type Postura = 0 | 1 | 2;
export interface GolpeMarcial {
  postura: Postura;
  aura: PontaElemental;
  frenesi: boolean;
  impulso: number;
  salto: boolean;
  melee: boolean;
}
export interface CampoMarcial extends Celula {
  tipo: 'trilha' | 'giro' | 'corte' | 'parede' | 'bastiao' | 'pilar' | 'fenda' | 'onda' | 'abalo' | 'decreto' | 'impacto' | 'reflexo';
  ate: number;
  inicio: number;
  aura: PontaElemental;
  raio: number;
  dano: number;
  proximo?: number;
  alvo?: string;
  geracao?: number;
  atingidos?: string[];
  colisoes?: string[];
  bloqueia?: boolean;
  golpe?: GolpeMarcial;
  dx?: number;
  dy?: number;
  etapa?: number;
}
export interface EstadoGuerreiro {
  /** A postura escolhe a versão das habilidades e fica até a próxima escolha. */
  postura: Postura;
  aura: PontaElemental;
  /** 26/12/2026 (D-254): até quando vale o efeito da postura (o elemento nos básicos, a absorção e o rastro). */
  efeitoAte?: number;
  efeitoDesde?: number;
  proxima: PontaElemental;
  impulso?: number;
  desde?: number;
  dx?: number;
  dy?: number;
  campos?: CampoMarcial[];
  fila?: { id: string; alvo?: string | Celula };
  pousou?: number;
  visual?: GolpeMarcial & { id: string; ate: number; inicio: number; x: number; y: number };
}
export const marcial = (e: Entidade): EstadoGuerreiro => (e.guerreiro ??= { postura: 0, aura: 'fisico', proxima: 'fisico' });
export const chavePostura = (i: number) => 'postura_guerreiro_' + String(i);
/** 26/12/2026 (D-254): a postura cujo efeito está valendo; null depois que ele acaba, até a próxima escolha. */
export function posturaAcesa(e: Entidade, tick: number): Postura | null {
  const g = e.guerreiro;
  return g && (g.efeitoAte ?? 0) > tick ? g.postura : null;
}
type ComBalance = Pick<ContextoSimulacao, 'balance'>;
/** A recarga de cada postura no nível: um degrau a menos a cada 30 níveis. */
export function recargaDaPosturaMs(ctx: ComBalance, nivel: number): number {
  const { recargaMs, niveisPorDegrau } = ctx.balance.ajustesClasses.guerreiro.posturas;
  return recargaMs[Math.min(recargaMs.length - 1, Math.max(0, Math.floor(nivel / niveisPorDegrau)))] ?? 0;
}
export function trocarPostura(ctx: ComBalance, e: Entidade, i: number, tick: number) {
  if (!temFuria(e) || e.hp <= 0 || (i !== 0 && i !== 1 && i !== 2)) return false;
  const mov = (e.movimentoClasse ??= { ativo: 'posturas', cargas: {} });
  const chave = chavePostura(i);
  if ((mov.cargas[chave]?.[0] ?? 0) > tick) return false;
  const g = marcial(e);
  g.postura = i;
  if (e.perfuracao) delete e.perfuracao.postura;
  g.aura = g.proxima;
  g.efeitoDesde = tick;
  g.efeitoAte = tick + ticksDe(ctx.balance.ajustesClasses.guerreiro.posturas.duracaoMs);
  mov.cargas[chave] = [tick + ticksDe(recargaDaPosturaMs(ctx, e.nivel))];
  return true;
}
export const emMarcha = (e: Entidade) => e.movimentoClasse?.modo?.id === 'marcha_de_guerra' && !e.movimentoClasse.modo.semBuff;
export const emSalto = (e: Entidade) => e.movimentoClasse?.modo?.id === 'salto_de_guerra';
export function impulso(e: Entidade, tick: number) {
  const g = e.guerreiro;
  if (!g?.impulso) return 0;
  if (emSalto(e)) return g.impulso;
  return g.impulso * Math.max(0, 1 - Math.max(0, tick - (g.desde ?? tick) - 1) / ticksDe(1500));
}
export const faixa = (n: number) => (n >= 8 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : n > 0 ? 1 : 0);
export const bonusImpulso = (n: number) => [0, 0.05, 0.1, 0.2, 0.3][faixa(n)] ?? 0;
export function passoDaMarcha(e: Entidade, tick: number, dx: number, dy: number) {
  if (!emMarcha(e)) return;
  const d = Math.hypot(dx, dy);
  if (d < 0.00001) return;
  const g = marcial(e);
  const anterior = (g.dx ?? 0) * dx + (g.dy ?? 0) * dy;
  g.impulso = Math.min(8, (anterior <= -0.7071 * d ? 0 : impulso(e, tick)) + d * 2);
  if (g.impulso > 7.99999) g.impulso = 8;
  g.dx = dx / d;
  g.dy = dy / d;
  g.desde = tick;
}
export const custoIra = (hp: number) => Math.max(0, Math.min(hp - 1, Math.round(hp / 5)));
export function prepararMarcial(ctx: ContextoSimulacao, e: Entidade, h: Habilidade, tick: number) {
  const basico = ehBasico(e, h.id);
  if (!temFuria(e) || (!basico && !NOMES[h.id])) return undefined;
  const g = marcial(e);
  const familia = basico
    ? armaNaMao(ctx, e, h.id === e.armas?.secundario && h.id !== e.ataqueBasico ? 'arma_secundaria' : 'arma_principal')?.familia
    : null;
  return {
    postura: g.postura,
    aura: g.aura,
    frenesi: !basico && emFrenesi(e, tick),
    impulso: impulso(e, tick),
    salto: g.pousou === tick,
    melee: familia === 'lamina' || familia === 'garras',
  };
}
export function consumirMarcial(e: Entidade, h: Habilidade, m: GolpeMarcial, tick: number) {
  if (!ehBasico(e, h.id) && h.id !== 'brado') marcial(e).impulso = 0;
  if (m.frenesi) {
    e.furia = { valor: 0, ultimoTick: tick };
    e.efeitos = e.efeitos.filter((f) => f.tipo !== 'frenesi');
  }
}
export function registrarComum(e: Entidade, h: Habilidade) {
  if (!temFuria(e) || ehBasico(e, h.id) || h.tags.includes('ultimate') || NOMES[h.id] || !e.bolsa?.barra.slice(2).includes(h.id)) return;
  const elemento = h.runa ?? h.elemento ?? (h.tipoAtaque === 'fisico' ? 'fisico' : null);
  if (elemento) marcial(e).proxima = elemento;
}
export function parcelaAbsorvida(e: Entidade, h: Habilidade, dano: number, tick: number): number {
  const propria = posturaAcesa(e, tick) === 1 ? e.guerreiro?.aura : null;
  const grupo = e.protecaoMarcial && e.protecaoMarcial.ate > tick ? e.protecaoMarcial.elemento : null;
  if (!propria && !grupo) return 0;
  const elemento = h.elemento ?? (h.tipoAtaque === 'fisico' ? 'fisico' : null);
  if (!elemento || (elemento !== propria && elemento !== grupo)) return 0;
  return Math.min(Math.max(0, dano - 1), Math.round(dano * (elemento === 'fisico' ? 0.25 : 0.75 * (h.fracaoElemental ?? 1))));
}

/**
 * 08/11/2026 (D-141): quanto mais rápido a skill do guerreiro sai (1 = normal): a que começa até `encadeioMs` depois do
 * início do básico tem a preparação e o golpe `encadeioVelocidade` vezes mais rápidos.
 */
export function encadeioDoGuerreiro(estado: { tick: number }, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade): number {
  const r = ctx.balance.ajustesClasses.guerreiro;
  if (!temFuria(ator) || ehBasico(ator, hab.id) || ator.ultimoBasicoTick === undefined) return 1;
  return estado.tick - ator.ultimoBasicoTick <= ticksDe(r.encadeioMs) ? Math.max(1, r.encadeioVelocidade) : 1;
}

export function depoisDoPasso(e: Entidade, tick: number, x0: number, y0: number, salto: boolean) {
  if (!e.deslize) passoDaMarcha(e, tick, e.px - x0, e.py - y0);
  if (salto && !emSalto(e)) {
    const g = marcial(e);
    g.pousou = g.desde = tick;
  }
  if (e.guerreiro && posturaAcesa(e, tick) === 2 && !emSalto(e) && (salto || Math.round(x0) !== e.x || Math.round(y0) !== e.y))
    trilha(e, e, tick, e.guerreiro.aura);
}
