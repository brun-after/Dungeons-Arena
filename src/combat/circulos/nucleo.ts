// Os círculos do Alquimista no lançamento (marco 60, 05/12/2026, D-215): a skill de círculo inscreve (e, apertada de
// novo, libera); o golpe mirado no círculo escolhido vai a ele, nunca erra e não fere ninguém; o golpe que passa pelo
// círculo, ou que sai de dentro dele, alimenta mais fraco e ainda fere. Cada golpe alimenta cada círculo uma vez só
// (o maior dos pesos fracos). Só os golpes do dono alimentam, menos no Círculo Maior (a ultimate), em que os aliados
// também. Puro e determinístico.

import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAjudar } from '../../modos/relacao';
import { fatorDeDominio, marcoDe } from '../../progression/dominio';
import type { FonteDeDano } from '../dano';
import { ehElemento } from '../elementos';
import { aplicarEfeito } from '../efeitos';
import { celulaOcupada } from '../geometria';
import { aliadosEmVolta } from '../golpe';
import type { Habilidade } from '../habilidades';
import { perfilPara } from '../perfil';
import { somaDeSintonia } from '../../progression/sintonia';
import {
  cheioDe, dentroDoCirculo, segmentoCruza, type CirculoAlquimico, type FonteDoCirculo, type FaseDoCirculo, type ParteDaMistura, type RegrasCirculos,
} from './tipos';

export const regrasDosCirculos = (ctx: Pick<ContextoSimulacao, 'balance'>): RegrasCirculos => ctx.balance.circulosAlquimicos;

/** A chave da recarga (a mesma de combat/acao.ts: `<entidade>_<habilidade>`). */
export const chaveDaRecarga = (donoId: string, habilidadeId: string): string => `${donoId}_${habilidadeId}`;

export const circuloDe = (estado: EstadoJogo, id: number | undefined): CirculoAlquimico | undefined =>
  id === undefined ? undefined : estado.circulos?.find((c) => c.id === id);

/** O círculo que a skill do dono mantém no chão (um por skill; o par da Transposição conta como um). */
export const circuloDaSkill = (estado: EstadoJogo, donoId: string, habilidadeId: string): CirculoAlquimico | undefined =>
  estado.circulos?.find((c) => c.donoId === donoId && c.habilidadeId === habilidadeId);

/** O valor contínuo da melhoria de estilo (0 sem o estilo); `marcoDe` para os inteiros. */
export const melhoria = (ctx: ContextoSimulacao, e: Entidade, chave: string): number => (fatorDeDominio(ctx, e, chave) - 1) * 100;
export const marcoDaMelhoria = (ctx: ContextoSimulacao, e: Entidade, chave: string): number => marcoDe(ctx, e, chave);

export function eventoDoCirculo(estado: EstadoJogo, c: CirculoAlquimico, fase: FaseDoCirculo, saida: EventoSimulacao[], extra: Partial<Extract<EventoSimulacao, { t: 'circulo' }>> = {}): void {
  // 06/12/2026: o quanto está cheio (o desenho cresce com ele) e, no círculo da ultimate, qual ela é.
  saida.push({ t: 'circulo', tick: estado.tick, fase, circuloId: c.id, donoId: c.donoId, habilidadeId: c.habilidadeId, tipo: c.tipo, x: c.x, y: c.y, raio: c.raio, cheio: cheioDe(c), ...(c.ultimate && { ultimateId: c.ultimate.id, chave: c.ultimate.chave }), ...extra });
}

/** Quem pode alimentar o círculo: o dono; no Círculo Maior, também os aliados dele. */
export function podeAlimentar(estado: EstadoJogo, ctx: ContextoSimulacao, c: CirculoAlquimico, ator: Entidade): boolean {
  if (ator.id === c.donoId) return true;
  const dono = buscarEntidade(estado, c.donoId);
  return !!dono && vivo(dono) && (dono.alquimia?.maiorAteTick ?? 0) > estado.tick && podeAjudar(dono, ator, ctx.modo);
}

/** O círculo escolhido como alvo (a escolha some com o círculo, ou quando ele não aceita mais o golpe de quem mira). */
export function circuloMirado(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade): CirculoAlquimico | undefined {
  const id = ator.alquimia?.alvoCirculo;
  if (id === undefined) return undefined;
  const c = circuloDe(estado, id);
  if (c && podeAlimentar(estado, ctx, c, ator)) return c;
  if (ator.alquimia) delete ator.alquimia.alvoCirculo;
  return undefined;
}

/** Escolhe (ou larga, com `id` negativo) um círculo como alvo; escolher um círculo larga o hostil selecionado. */
export function selecionarCirculo(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, id: number): void {
  const c = circuloDe(estado, id);
  if (!c || !podeAlimentar(estado, ctx, c, ator)) {
    if (ator.alquimia) delete ator.alquimia.alvoCirculo;
    return;
  }
  ator.alquimia = { ...ator.alquimia, alvoCirculo: c.id };
  // 06/12/2026: escolher de novo desfaz o cancelamento do andar até ele (combat/circulos/rumo.ts).
  delete ator.alquimia.rumoCanceladoDe;
  ator.alvoSelecionado = null;
  ator.alvoTravado = false;
}

/** O golpe que pode alimentar: fere (o de suporte e o que só se move, não), não é ultimate nem outro círculo. */
export const golpeQueAlimenta = (hab: Habilidade): boolean =>
  hab.formulaDano !== null && !hab.circulo && !hab.tags.includes('ultimate') && hab.politicaAlvo !== 'aliado' && hab.politicaAlvo !== 'aliados' && hab.politicaAlvo !== 'proprio';

/** Enquanto o círculo está no chão, a tecla rearma logo (o segundo aperto libera); a recarga cheia vem depois. */
export function rearmarCirculo(estado: EstadoJogo, ctx: ContextoSimulacao, chave: string): void {
  estado.recargas[chave] = estado.tick + ticksDe(regrasDosCirculos(ctx).rearmeMs);
}

/** As partes que o golpe traz à mistura: a fusão traz todas; o frasco básico traz o elemento dele ou a runa do círculo. */
function partesDoGolpe(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, c: CirculoAlquimico): ParteDaMistura[] {
  const parte = (v: unknown): ParteDaMistura => (ehElemento(v) ? v : 'neutro');
  if (hab.elementosFusao?.length) return hab.elementosFusao.map(parte);
  if (!ctx.conteudo.definicoes.get(hab.id)?.basico) return [parte(hab.elemento)];
  if (hab.variacao?.alternaElemento) {
    const n = (ator.alquimia?.alternados ?? 0) + 1;
    ator.alquimia = { ...ator.alquimia, alternados: n };
    return [parte(n % 2 === 1 ? (c.runa ?? hab.elemento) : (hab.elemento ?? c.runa))];
  }
  return [parte(hab.elemento ?? c.runa)];
}

/** Põe uma alimentação no ar: chega ao círculo no tick dela (processar.ts resolve). */
export function enfileirar(estado: EstadoJogo, c: CirculoAlquimico, origemId: string, peso: number, partes: ParteDaMistura[], ticks: number, direta: boolean): void {
  c.pendentes.push({ tick: estado.tick + Math.max(1, ticks), peso, partes, origemId, direta });
}

/**
 * No lançamento (combat/acao.ts > lancar): a skill de círculo inscreve; o golpe no círculo escolhido o alimenta sem
 * ferir (true: o lançamento acaba aqui); o golpe que passa ou sai de dentro alimenta e segue (false).
 */
export function aoLancarNoCirculo(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, fonte: FonteDeDano, mira: Celula, saida: EventoSimulacao[]): boolean {
  if (hab.circulo) {
    inscrever(estado, ctx, ator, hab, fonte, mira, saida);
    return true;
  }
  if (!estado.circulos?.length || !golpeQueAlimenta(hab)) return false;
  const r = regrasDosCirculos(ctx);
  const de = celulaOcupada(ator);
  const mirado = circuloMirado(estado, ctx, ator);
  if (mirado && mira.x === mirado.x && mira.y === mirado.y) {
    const ticks = ticksDe((Math.hypot(mirado.x - de.x, mirado.y - de.y) / r.velocidadeFrasco) * 1000);
    enfileirar(estado, mirado, ator.id, r.pesos.direta, partesDoGolpe(ctx, ator, hab, mirado), ticks, true);
    eventoDoCirculo(estado, mirado, 'frasco', saida, { deX: de.x, deY: de.y, chegaTick: estado.tick + Math.max(1, ticks), peso: r.pesos.direta });
    return true;
  }
  const dono = (c: CirculoAlquimico) => (c.donoId === ator.id ? ator : buscarEntidade(estado, c.donoId));
  const viagem = hab.politicaImpacto === 'projetil' && hab.velocidadeProjetil > 0 ? ticksDe((Math.hypot(mira.x - de.x, mira.y - de.y) / hab.velocidadeProjetil) * 1000) : 1;
  for (const c of estado.circulos) {
    if (!podeAlimentar(estado, ctx, c, ator)) continue;
    const d = dono(c);
    const passagem = r.pesos.passagem * (1 + (d ? melhoria(ctx, d, 'passagemPct') : 0) / 100);
    const passa = hab.politicaImpacto === 'area' ? dentroDoCirculo(c, mira) : segmentoCruza(c, de, mira);
    const peso = Math.max(dentroDoCirculo(c, de) ? r.pesos.dentro : 0, passa ? passagem : 0);
    if (peso > 0) enfileirar(estado, c, ator.id, peso, partesDoGolpe(ctx, ator, hab, c), viagem, false);
  }
  return false;
}

/** Inscreve o círculo na célula mirada (a Transposição inscreve o par: o segundo sob quem lançou). */
function inscrever(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, fonte: FonteDeDano, mira: Celula, saida: EventoSimulacao[]): void {
  const def = hab.circulo;
  if (!def) return;
  const r = regrasDosCirculos(ctx);
  const antigo = circuloDaSkill(estado, ator.id, hab.id);
  if (antigo && estado.circulos) estado.circulos = estado.circulos.filter((c) => c.habilidadeId !== hab.id || c.donoId !== ator.id);
  // A força do golpe fica no círculo; quem fere e de que lado é o dono, lido na hora.
  const forca: Partial<FonteDeDano> = { ...fonte };
  delete forca.id;
  delete forca.equipe;
  const novo = (x: number, y: number): CirculoAlquimico => ({
    id: novoId(estado), donoId: ator.id, equipeDono: ator.equipe, habilidadeId: hab.id, chave: hab.chave, tipo: def.tipo, x, y,
    raio: hab.raioArea, desdeTick: estado.tick, ateTick: estado.tick + ticksDe(def.duracaoMs + somaDeSintonia(ctx, ator, 'circuloDuracao', 'ms', estado.tick)), carga: 0, cargaMax: def.cargaMax,
    mistura: {}, guardado: def.tipo === 'espelho' ? r.espelho.espessuraInicial : 0, doses: {}, runa: hab.elemento,
    recargaMs: hab.recargaMs * (1 + perfilPara(ctx, ator, hab).recargaPct / 100), pendentes: [], fonte: { ...(forca as FonteDoCirculo) },
  });
  const c = novo(mira.x, mira.y);
  const lista = (estado.circulos ??= []);
  lista.push(c);
  eventoDoCirculo(estado, c, 'inscrito', saida, { elemento: c.runa });
  if (def.tipo === 'transposicao') {
    const aqui = celulaOcupada(ator);
    const par = novo(aqui.x, aqui.y);
    c.parId = par.id;
    par.parId = c.id;
    lista.push(par);
    eventoDoCirculo(estado, par, 'inscrito', saida, { elemento: par.runa, deX: c.x, deY: c.y });
  }  // O círculo não fere ao nascer: o que a skill (ou o combo dela) põe em quem conjura e nos aliados vale na inscrição.
  const origem = { id: ator.id, x: ator.x, y: ator.y, habilidadeId: hab.id };
  for (const ef of hab.efeitos) {
    if (ef.em === 'conjurador') aplicarEfeito(estado, ctx, ator, ef, origem, mira, saida);
    else if (ef.em === 'aliados') for (const a of aliadosEmVolta(estado, ctx, ator)) aplicarEfeito(estado, ctx, a, ef, origem, mira, saida);
  }
}

/** Tira o círculo (e o par) do chão e começa a recarga cheia da skill. */
export function removerCirculo(estado: EstadoJogo, c: CirculoAlquimico): void {
  if (estado.circulos) estado.circulos = estado.circulos.filter((x) => x.id !== c.id && x.id !== c.parId);
  if (estado.circulos?.length === 0) delete estado.circulos;
  estado.recargas[chaveDaRecarga(c.donoId, c.habilidadeId)] = estado.tick + ticksDe(c.recargaMs);
}
