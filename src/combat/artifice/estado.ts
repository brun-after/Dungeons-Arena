// Marco 63 (23/12/2026, D-239): as consultas ao estado da tecnomagia (combat/artifice/tipos.ts): quem é o dono, onde
// estão as peças, o que vale agora no corpo ou no chão, a runa dos golpes e a integridade. Puro.

import type { EntidadeId } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import type { PontaElemental } from '../../progression/vinculo';
import { ehPeca, parDe, type Carga, type DefinicaoEncaixe, type DefinicaoObra, type Montagem, type Peca } from './dados';
import type { EstadoMaquina, EstadoTecno, PecaMontada } from './tipos';

export type { EstadoMaquina, EstadoTecno, PecaMontada, ZonaTecno } from './tipos';

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

export const regrasDe = (ctx: Pick<ContextoSimulacao, 'balance'>) => ctx.balance.ajustesClasses.tecnoartifice;

/** Quem tem tecnomagia em volta de si, para ler e escrever. */
export function tecnoDe(e: Entidade): EstadoTecno {
  return (e.tecno ??= {});
}

/** Tira o que ficou vazio, para o patch não levar restos. */
export function enxugarTecno(e: Entidade): void {
  const t = e.tecno;
  if (!t) return;
  if (t.pecas?.length === 0) delete t.pecas;
  if (t.guardadas?.length === 0) delete t.guardadas;
  if (t.zonas?.length === 0) delete t.zonas;
  if (!t.pecas && !t.maquina) {
    delete t.cargas;
    delete t.contador;
    delete t.foco;
    delete t.domo;
    delete t.pulsos;
    delete t.bate;
    delete t.barrouTick;
    delete t.posturaAteTick;
    delete t.solto;
    delete t.rumo;
  }
  if (Object.keys(t).length === 0) e.tecno = null;
}

/** O corpo de um construto plantado ou de uma máquina vazia (uma invocação que não segue a IA das invocações). */
export const ehConstruto = (e: Entidade): boolean => !!e.invocacao?.tecno;
export const ehPlantado = (e: Entidade): boolean => e.invocacao?.tecno === 'peca';
/** Lê o relógio ativo sem alterar o estado replicado entre trocas. */
export function tempoDaPeca(p: PecaMontada, plantada: boolean, tick: number): number {
  return Math.max(0, (plantada ? p.chaoTicks : p.corpoTicks) - (tick - p.desdeTick));
}

/** Ao sair do modo ativo, desdeTick passa a marcar o instante em que a peça parou. */
export const fimDaTroca = (ctx: Pick<ContextoSimulacao, 'balance'>, p: PecaMontada): number =>
  p.desdeTick + ticksDe(regrasDe(ctx).janelaTrocaPecaMs);

export const ehMaquinaVazia = (e: Entidade): boolean => e.invocacao?.tecno === 'maquina';

export const ehArtifice = (e: Entidade): boolean => (e.bolsa?.classeId ?? e.classeId) === 'tecnoartifice';

/** As peças que o Artífice tem montadas, com quem as leva. */
export function pecasDoDono(estado: EstadoJogo, donoId: EntidadeId): { portador: Entidade; peca: PecaMontada }[] {
  const saida: { portador: Entidade; peca: PecaMontada }[] = [];
  for (const e of estado.entidades) for (const p of e.tecno?.pecas ?? []) if (p.donoId === donoId) saida.push({ portador: e, peca: p });
  return saida;
}

/** Quem está com a máquina do Artífice: o piloto ou o corpo dela. */
export function portadorDaMaquina(estado: EstadoJogo, donoId: EntidadeId): Entidade | undefined {
  return estado.entidades.find((e) => e.tecno?.maquina?.donoId === donoId && (vivo(e) || ehMaquinaVazia(e)));
}

/** O dono da tecnomagia que este corpo leva (a ficha que dá a força dos golpes). */
export function artificeDe(estado: EstadoJogo, e: Entidade): Entidade | undefined {
  const id = e.tecno?.maquina?.donoId ?? e.tecno?.pecas?.[0]?.donoId;
  if (id) return id === e.id ? e : buscarEntidade(estado, id);
  return e.invocacao?.tecno ? buscarEntidade(estado, e.invocacao.donoId) : undefined;
}

export function obraDe(ctx: Ctx, m: EstadoMaquina | undefined): DefinicaoObra | undefined {
  return m && ctx.conteudo.artifice.obras.get(m.obra);
}

export function encaixeDe(ctx: Ctx, pecas: readonly { peca: Peca }[] | undefined): DefinicaoEncaixe | undefined {
  const [a, b] = pecas ?? [];
  return a && b ? ctx.conteudo.artifice.encaixes.get(parDe(a.peca, b.peca)) : undefined;
}

/** O que vale agora para quem leva as peças: o encaixe das duas ou a única, no corpo ou no chão. */
export function montagemDe(ctx: Ctx, e: Entidade): Montagem | undefined {
  const pecas = e.tecno?.pecas;
  const primeira = pecas?.[0];
  if (!primeira) return undefined;
  const def = encaixeDe(ctx, pecas) ?? ctx.conteudo.artifice.pecas.get(primeira.peca);
  return def && (ehPlantado(e) ? def.plantado : def.vestido);
}

/** A passiva que vale agora: a da máquina, para quem está nela, ou a do que está montado. */
export function passivaDe(ctx: Ctx, e: Entidade): Montagem['passiva'] | undefined {
  if (!e.tecno) return undefined;
  return e.tecno.maquina ? obraDe(ctx, e.tecno.maquina)?.passiva : montagemDe(ctx, e)?.passiva;
}

/** O golpe é da tecnomagia? (as peças, os encaixes e as máquinas) */
export const ehGolpeTecno = (ctx: Pick<ContextoSimulacao, 'conteudo'>, id: string): boolean => ctx.conteudo.artifice.golpes.has(id);

/** A peça da skill de construto, se for uma. */
export const pecaDaSkill = (ctx: Pick<ContextoSimulacao, 'conteudo'>, id: string): Peca | undefined => {
  const p = ctx.conteudo.artifice.porSkill.get(id);
  return ehPeca(p) ? p : undefined;
};

/** A runa que os golpes deste corpo levam: a da máquina ou a da peça (no encaixe, a da peça do golpe). */
export function runaDaTecnomagia(ctx: Ctx, e: Entidade, golpe: string): { runa: PontaElemental; faixa: number } | undefined {
  const t = e.tecno;
  if (!t) return undefined;
  if (t.maquina) return { runa: t.maquina.runa, faixa: t.maquina.faixa };
  const pecas = t.pecas;
  if (!pecas?.length) return undefined;
  const assinatura = ctx.conteudo.definicoes.get(golpe)?.base.visual?.assinatura;
  const daPeca = pecas.find((p) => `tec_${ctx.conteudo.artifice.pecas.get(p.peca)?.runa ?? ''}` === assinatura) ?? pecas[0];
  return daPeca && { runa: daPeca.runa, faixa: daPeca.faixa };
}

/** Soma (ou tira) das cargas, até `max`. */
export function somarCargaTecno(e: Entidade, carga: Carga, valor: number, max: number): void {
  const cargas = (tecnoDe(e).cargas ??= {});
  cargas[carga] = Math.max(0, Math.min(max, (cargas[carga] ?? 0) + valor));
}

export const integridadeDe = (pecas: readonly PecaMontada[] | undefined): number => (pecas ?? []).reduce((s, p) => s + p.integridade, 0);

/** Tira `valor` da integridade das peças, dividido pelo que cada uma tem. */
export function gastarIntegridade(pecas: PecaMontada[], valor: number): void {
  const total = integridadeDe(pecas);
  if (total <= 0 || valor <= 0) return;
  let resta = Math.min(total, Math.round(valor));
  pecas.forEach((p, i) => {
    const parte = i === pecas.length - 1 ? resta : Math.min(resta, Math.round((valor * p.integridade) / total));
    const tira = Math.min(p.integridade, parte);
    p.integridade -= tira;
    resta -= tira;
  });
}

/** Devolve `valor` à integridade das peças, começando pela mais gasta. Diz quanto voltou. */
export function consertar(pecas: PecaMontada[], valor: number): number {
  let resta = Math.max(0, Math.round(valor));
  const antes = resta;
  for (const p of [...pecas].sort((a, b) => a.integridade / a.max - b.integridade / b.max)) {
    const cabe = Math.min(resta, p.max - p.integridade);
    p.integridade += cabe;
    resta -= cabe;
  }
  return antes - resta;
}

/** O peso (0 a 1) do estilo na máquina, fixado ao montar. */
export const pesoDoEstilo = (m: EstadoMaquina | undefined, id: string): number => Math.min(1, Math.max(0, (m?.estilos[id] ?? 0) / 10));

export const venceu = (tick: number, ate: number | undefined): boolean => ate === undefined || tick >= ate;
export const daqui = (estado: Pick<EstadoJogo, 'tick'>, ms: number): number => estado.tick + ticksDe(ms);

/** A máquina que anda mais rápido (o Cerco Dentado). */
export const ritmoDaTecnomagia = (ctx: Ctx, e: Entidade): number => (e.tecno?.maquina ? 1 + (obraDe(ctx, e.tecno.maquina)?.passiva.velocidadePct ?? 0) / 100 : 1);

/** A máquina que passa por cima dos corpos (o Desmanche), a que está no meio de um salto e o construto de carona. */
export const passaPorCimaDosCorpos = (ctx: Ctx, e: Entidade): boolean => !!e.tecno?.carona || !!e.tecno?.maquina?.salto || !!obraDe(ctx, e.tecno?.maquina)?.passiva.atravessa;
