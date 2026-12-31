import { fatorCuraTerreno } from './selo-do-ocaso';
// As frações de passiva que a arma de outra classe dá na hora do abate (marco 27, 29/10/2026, D-126): a lâmina dá
// chance de cura ao abater (do Guerreiro), o cajado dá chance de o abatido se erguer como aliado curto (do
// Necromante). Só para quem tem bolsa; números em balance.armas.emprestimo. Puro.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { buscarEntidade, novoId } from '../core/estado';
import { ticksDe } from '../core/tempo';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { aleatorio } from '../core/rng';
import { vivo, type Entidade } from '../entities/entidade';
import { podeFerir } from '../modos/relacao';
import { temEmprestimo } from '../progression/armas';
import { soltarSucata } from './artifice/construtos';
import { erguerEmprestado } from './necromancia';
import { ehBasico } from './basico';
import type { Elemento } from './elementos';
import { aplicarEfeito } from './efeitos';
import { construirEfeito } from './registro-efeitos';
import type { Habilidade } from './habilidades';
import { proximos } from './alquimista/impactos';
import { chebyshev } from './geometria';
import { tiroLivre } from './linha-de-tiro';

export function aoAbaterComArmas(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, morto: Entidade, saida: EventoSimulacao[]): void {
  if (!quem.bolsa || !vivo(quem) || morto.invocacao || !podeFerir(quem, morto, ctx.modo)) return;
  const emp = ctx.balance.armas.emprestimo;
  if (temEmprestimo(ctx, quem, 'curaAoAbater') && aleatorio(estado.rng) * 100 < emp.curaAoAbaterChancePct) {
    const cura = Math.min(quem.hpMax - quem.hp, Math.round((quem.hpMax * emp.curaAoAbaterPct) / 100 * fatorCuraTerreno(quem, estado.tick)));
    if (cura > 0) {
      quem.hp += cura;
      saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: quem.id, origemId: quem.id, tipo: 'cura', dano: 0, cura, mana: 0 });
    }
  }
  if (morto.controlador === 'ia' && temEmprestimo(ctx, quem, 'reanimar') && aleatorio(estado.rng) * 100 < emp.reanimarChancePct) {
    erguerEmprestado(estado, ctx, quem, morto, emp.reanimarMs, saida);
  }
  // Marco 63 (23/12/2026, D-239): o Núcleo na mão de outra classe às vezes tira sucata de quem cai.
  const nucleo = ctx.balance.ajustesClasses.tecnoartifice.emprestimo;
  if (morto.controlador === 'ia' && temEmprestimo(ctx, quem, 'destrocosAoAbater') && aleatorio(estado.rng) * 100 < nucleo.chancePct) {
    soltarSucata(estado, ctx, { x: morto.px, y: morto.py }, { runa: 'psiquico' }, nucleo.pecas);
  }
}

/** O equipamento emprestado não usa a fila nem os botões das bombas da classe. */
type Detonador = Elemento | 'fisico' | 'arcano' | 'natural';
export interface CargaEmprestada {
  id: number;
  donoId: string;
  alvoId: string;
  geracao: number;
  x: number;
  y: number;
  ateTick: number;
  detonador?: Detonador;
}

const MAX_CARGAS = 4;
const DURACAO_CARGA_MS = 5000;
const CHANCE_CARGA = 0.2;

export function aoAcertarComManopla(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade,
                                    h: Habilidade, out: EventoSimulacao[]) {
  if (h.tags.includes('reacao_retorta') || !podeFerir(e, alvo, ctx.modo)) return;
  const basico = ehBasico(e, h.id) || ctx.conteudo.definicoes.get(h.id)?.basico;
  if (!basico) {
    // Uma habilidade ofensiva acende o pavio já existente, mesmo num golpe fatal.
    if (!h.formulaDano || !s.cargasEmprestadas) return;
    for (const c of s.cargasEmprestadas) {
      if (c.alvoId !== alvo.id || c.geracao !== alvo.geracao || c.detonador) continue;
      c.detonador = h.elemento ?? h.runa ?? (h.tipoAtaque === 'magico' ? 'arcano' : 'fisico');
    }
    return;
  }
  if (!e.bolsa || !vivo(e)) return;
  if (ctx.conteudo.armas.familiaDoBasico.get(h.id) === 'ombreira') {
    // A ampola se parte mesmo sem recursos na mochila. Os estilhaços não
    // contam como novos ataques básicos e não criam bombas adicionais.
    const origem = { id: e.id, x: alvo.x, y: alvo.y, habilidadeId: h.id };
    for (const o of proximos(s, ctx, e, alvo, 1.5)) {
      if (o !== alvo) aplicarEfeito(s, ctx, o, construirEfeito('dano_direto'), origem, null, out);
    }
  }
  if (!vivo(alvo) || !temEmprestimo(ctx, e, 'reacaoEmCadeia')) return;
  const minhas = s.cargasEmprestadas?.filter(c => c.donoId === e.id);
  if (minhas && (minhas.length >= MAX_CARGAS || minhas.some(c => c.alvoId === alvo.id))) return;
  if (aleatorio(s.rng) >= CHANCE_CARGA) return;
  (s.cargasEmprestadas ??= []).push({ id: novoId(s), donoId: e.id, alvoId: alvo.id, geracao: alvo.geracao,
    x: alvo.x, y: alvo.y, ateTick: s.tick + ticksDe(DURACAO_CARGA_MS) });
}

function detonarCarga(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, c: CargaEmprestada, out: EventoSimulacao[]) {
  const centro = { x: c.x, y: c.y };
  const origem = { id: e.id, ...centro, habilidadeId: 'frasco_essencia', raioCampo: 2, acaoId: c.id };
  const el = c.detonador;
  out.push({ t: 'pulsoAlquimico', tick: s.tick, fonteId: e.id, chave: 'frasco_essencia', ...centro,
    deX: centro.x, deY: centro.y, figura: el === 'terra' ? 'diagonais' : 'disco', raio: 2 });
  if (el === 'veneno') aplicarEfeito(s, ctx, e, construirEfeito('campo_veneno'), origem, centro, out);
  const vitimas = proximos(s, ctx, e, c, 2.5);
  for (const o of vitimas) {
    aplicarEfeito(s, ctx, o, construirEfeito('dano_direto'), origem, centro, out);
    if (el === 'natural' || el === 'veneno' || !el || !vivo(o)) continue;
    const tipo = el === 'fisico' ? 'empurrao' : el === 'arcano' ? 'puxao'
      : el === 'terra' ? 'sangrando' : el === 'gelo' ? 'congelado' : undefined;
    const ef = tipo ? construirEfeito(tipo) : ctx.conteudo.elementos.get(el as Elemento)?.estado;
    if (ef) aplicarEfeito(s, ctx, o, ef, origem, null, out);
  }
  if (el === 'raio') {
    // Cada salto só visita uma vítima e nunca dispara a passiva da manopla.
    let de = vitimas[0];
    for (let salto = 0; salto < 2 && de; salto++) {
      const outro = proximos(s, ctx, e, de, 3).find(o => !vitimas.includes(o));
      if (!outro) break;
      vitimas.push(outro);
      aplicarEfeito(s, ctx, outro, construirEfeito('dano_direto'), { ...origem, saltoDeId: de.id }, null, out);
      de = outro;
    }
  }
}

/** A posição acompanha a vida original. Se o alvo sumir ou renascer,
 * a bomba resolve na última célula conhecida, nunca na nova vida. */
export function processarCargasEmprestadas(s: EstadoJogo, ctx: ContextoSimulacao, out: EventoSimulacao[]) {
  const cargas = s.cargasEmprestadas;
  if (!cargas?.length) return;
  const fila: CargaEmprestada[] = [];
  const removidas = new Set<number>();
  for (const c of cargas) {
    const dono = buscarEntidade(s, c.donoId);
    if (!dono || !vivo(dono)) { removidas.add(c.id); continue; }
    const alvo = buscarEntidade(s, c.alvoId);
    const mesmaVida = alvo && alvo.geracao === c.geracao;
    if (mesmaVida) { c.x = alvo.x; c.y = alvo.y; }
    if (!mesmaVida || !vivo(alvo) || c.ateTick <= s.tick) c.detonador ??= 'natural';
    if (c.detonador) fila.push(c);
  }
  for (const c of fila) {
    const dono = buscarEntidade(s, c.donoId);
    if (!dono || removidas.has(c.id)) continue;
    removidas.add(c.id);
    detonarCarga(s, ctx, dono, c, out);
    for (const vizinha of cargas) {
      if (vizinha.donoId !== c.donoId || vizinha.detonador || chebyshev(c, vizinha) > 2 || !tiroLivre(s, ctx, c, vizinha)) continue;
      vizinha.detonador = c.detonador ?? 'natural';
      fila.push(vizinha);
    }
  }
  if (removidas.size) s.cargasEmprestadas = cargas.filter(c => !removidas.has(c.id));
}
