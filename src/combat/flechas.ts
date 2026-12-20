import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { resolverHabilidade } from './compilar-habilidade';
import type { FonteDeDano } from './dano';
import { celulaOcupada, chebyshev } from './geometria';
import { aplicarImpacto } from './golpe';
import type { Habilidade } from './habilidades';
import { impactoEmArea } from './impacto-area';
import { temMira } from './mira';
import { quantidadeDeSaltos, saltar } from './saltos';

const MODIFICADORES = new Set(['flecha_perfurante', 'tiro_em_leque', 'olho_de_aguia', 'flecha_explosiva', 'marca_do_cacador']);
export const modificadorDoArqueiro = (e: Entidade, id: string) => temMira(e) && MODIFICADORES.has(id);
export const PREPARO_S = 5;
type Pronta = NonNullable<Entidade['flechaPronta']>;

// A ponta fica na corda até o lançamento efetivo. Interromper um básico não desperdiça o preparo.
export function armarFlecha(estado: EstadoJogo, e: Entidade, h: Habilidade, custoMana: number, custoVida: number, saida: EventoSimulacao[]) {
  const tick = estado.tick, acaoId = novoId(estado);
  e.flechaPronta = { id: h.id, chave: h.chave, acaoId, desdeTick: tick, ateTick: tick + ticksDe(PREPARO_S * 1000),
    ...(e.acao && { puxada: e.acao.acaoId }) };
  saida.push({ t: 'acaoIniciada', tick, atorId: e.id, acaoId, habilidadeId: h.id, chave: h.chave,
    custoMana, custoVida, inicioTick: tick, lancamentoTick: tick, impactoPrevistoTick: tick, alvoId: e.id, alvoX: e.x, alvoY: e.y });
  return true;
}

export function alcanceDaFlecha(ctx: ContextoSimulacao, e: Entidade, basico: Habilidade, tick: number, normal: number) {
  const f = e.flechaPronta;
  if (!f || f.ateTick <= tick || basico.politicaImpacto !== 'projetil') return normal;
  const h = resolverHabilidade(ctx, f.chave);
  return Math.max(normal, h?.alcanceCelulas ?? 0);
}

// Apenas dados de lançamento. A chave recompõe a leitura da skill no impacto, mesmo se a barra mudar.
export interface PontaArqueiro {
  id: string;
  chave: string;
  acaoId: number;
  x: number;
  y: number;
  fonte: FonteDeDano;
  travado?: string;
  raioArea: number;
  alcanceCelulas: number;
  efeitos?: Habilidade['efeitos'];
}

export function prepararPonta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, f: Pronta, basicoId: number,
  disparo: FonteDeDano, alvo: Entidade | null, mira: Celula, saida: EventoSimulacao[], andando: boolean,
  preparar: (h: Habilidade) => { hab: Habilidade; fonte: FonteDeDano } | undefined) {
  delete e.flechaPronta;
  const original = resolverHabilidade(ctx, f.chave);
  if (!original || f.ateTick <= estado.tick || !modificadorDoArqueiro(e, original.id)) return;
  const uso = preparar(original);
  if (!uso) return;
  const { hab, fonte } = uso;
  const origem = celulaOcupada(e);
  const ponto = alvo ? celulaOcupada(alvo) : mira;
  const acaoId = f.acaoId;
  if (hab.id === 'olho_de_aguia') {
    // O crítico pertence a esta puxada. Não pode vazar para uma magia ou para outro básico.
    if (f.puxada === basicoId) disparo.d20Minimo = 20;
    const propria = { ...hab, efeitos: hab.efeitos.filter(ef => ef.tipo !== 'critico_garantido') };
    aplicarImpacto(estado, ctx, e, { acaoId, fonte, hab: propria, indice: 0 }, saida);
    return;
  }
  if (hab.id === 'tiro_em_leque') {
    const passo = andando || e.movimentoClasse?.modo?.id === 'chegada' ? 1 : 0;
    const leque = { ...hab, raioArea: hab.raioArea + passo, alcanceCelulas: hab.alcanceCelulas + passo };
    impactoEmArea(estado, ctx, e, leque, { acaoId, fonte, hab: leque, mira: ponto }, origem, ponto, saida);
    return;
  }
  return { id: hab.id, chave: hab.chave, acaoId, fonte, ...origem,
    raioArea: hab.raioArea, alcanceCelulas: hab.alcanceCelulas,
    ...(hab.efeitosDoCombo && { efeitos: hab.efeitosDoCombo }),
    ...(e.alvoTravado && e.alvoSelecionado ? { travado: e.alvoSelecionado } : {}) };
}

export function impactoDaPonta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade,
  p: PontaArqueiro, indice: number, saida: EventoSimulacao[], emAcao = !!(alvo.acao || alvo.canal)) {
  const lida = resolverHabilidade(ctx, p.chave);
  if (!lida) return;
  const h = { ...lida, efeitos: p.efeitos ?? lida.efeitos, raioArea: p.raioArea, alcanceCelulas: p.alcanceCelulas };
  const mira = celulaOcupada(alvo);
  const origem = { x: p.x, y: p.y };
  const { acaoId } = p;
  if (h.id === 'flecha_explosiva') {
    const raio = emAcao ? 1 : 0;
    const area = { ...h, raioArea: h.raioArea + raio, alcanceCelulas: h.alcanceCelulas + raio };
    impactoEmArea(estado, ctx, e, area, { acaoId, fonte: p.fonte, hab: area, mira }, origem, mira, saida);
    return;
  }
  const hab = h.id === 'marca_do_cacador' && p.travado === alvo.id
    ? { ...h, efeitos: h.efeitos.map(ef => ef.tipo === 'marca_cacador' ? { ...ef, duracaoMs: ef.duracaoMs + 2000 } : ef) } : h;
  const fonte = h.id === 'flecha_perfurante'
    ? { ...p.fonte, multDano: p.fonte.multDano * (chebyshev(origem, mira) >= 4 ? 1 : 0.65) } : p.fonte;
  const base = { acaoId, fonte, hab, mira };
  const saltos = indice === 0 ? quantidadeDeSaltos(hab, alvo, estado.tick, e, ctx) : 0;
  aplicarImpacto(estado, ctx, alvo, { ...base, indice, secundario: indice > 0 }, saida);
  if (saltos) saltar(estado, ctx, e, hab, alvo, saltos, base, [alvo.id], saida);
}
