// Marco 63 (23/12/2026, D-239): a sucata dos construtos. Eles caem como destroços comuns, que o Arremesso em Massa usa;
// aqui fica o que essa sucata tem a mais: o elemento dela no acerto, a força a mais do estilo, a Lente que divide o
// voo e a carga que o arremesso cheio dá à ultimate. Também o que as peças e as máquinas trituram do chão. Puro.

import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import type { Entidade } from '../../entities/entidade';
import { marcoDe } from '../../progression/dominio';
import { inicioDaVolta } from '../../world/reconstrucao';
import { somarCarga } from '../carga-ultimate';
import { ticksDe } from '../../core/tempo';
import { soltarDestrocos } from '../destrocos-soltos';
import { aplicarEfeito } from '../efeitos';
import type { Telecinese } from '../telecinese';
import { ehArtifice, ehPlantado, montagemDe, regrasDe } from './estado';

/** O que um arremesso em massa carrega: o monte que a técnica junta. */
const MONTE = 5;

/** Tira até `max` destroços das pilhas a até `raio` células (as mais perto primeiro). Diz quantos saíram. */
export function tirarDestrocos(estado: EstadoJogo, centro: Pick<Entidade, 'px' | 'py'>, raio: number, max: number): number {
  let n = 0;
  const pilhas = estado.objetos
    .filter((o) => (o.destrocos ?? 0) > 0 && o.abertoTick && estado.tick < inicioDaVolta(o) && Math.hypot(o.x - centro.px, o.y - centro.py) <= raio + 0.5)
    .sort((a, b) => Math.hypot(a.x - centro.px, a.y - centro.py) - Math.hypot(b.x - centro.px, b.y - centro.py) || (a.objetoId < b.objetoId ? -1 : 1));
  for (const o of pilhas) {
    if (n >= max) break;
    const tira = Math.min(max - n, o.destrocos ?? 0);
    o.destrocos = (o.destrocos ?? 0) - tira;
    n += tira;
  }
  return n;
}

/** Junta num monte só, ao pé de `onde`, a sucata de construto solta a até `raio` células (até cinco peças). Diz quantas. */
export function juntarSucata(estado: EstadoJogo, onde: Celula, raio: number, duracaoMs: number): number {
  let n = 0;
  let maior: EstadoJogo['objetos'][number] | undefined;
  for (const o of estado.objetos) {
    if (o.ref !== 'engrenagem' || !((o.destrocos ?? 0) > 0) || !o.abertoTick || estado.tick >= inicioDaVolta(o) || Math.hypot(o.x - onde.x, o.y - onde.y) > raio + 0.5) continue;
    if (!maior || (o.destrocos ?? 0) > (maior.destrocos ?? 0)) maior = o;
  }
  if (!maior) return 0;
  const { reacao, x, y } = maior;
  for (const o of estado.objetos) {
    if (n >= MONTE || o.ref !== 'engrenagem' || !((o.destrocos ?? 0) > 0) || !o.abertoTick || estado.tick >= inicioDaVolta(o) || Math.hypot(o.x - onde.x, o.y - onde.y) > raio + 0.5) continue;
    const tira = Math.min(MONTE - n, o.destrocos ?? 0);
    o.destrocos = (o.destrocos ?? 0) - tira;
    n += tira;
  }
  soltarDestrocos(estado, onde, { x, y, quantidade: n, forma: 'engrenagem', abertoTick: Math.max(1, estado.tick), expiraEm: estado.tick + ticksDe(duracaoMs), ...(reacao && { reacao }) }, true);
  return n;
}

/** Uma peça só, puxada do chão ao pé de `onde` (o Ímã de Sucata onde não há nenhuma solta). */
export function arrancarSucata(estado: EstadoJogo, onde: Celula, duracaoMs: number): void {
  soltarDestrocos(estado, onde, { x: onde.x, y: onde.y, quantidade: 1, forma: 'engrenagem', abertoTick: Math.max(1, estado.tick), expiraEm: estado.tick + ticksDe(duracaoMs) }, true);
}

/** Há destroços perto? (a máquina que os procura) */
export function sucataMaisPerto(estado: EstadoJogo, centro: Pick<Entidade, 'px' | 'py'>, raio: number): Celula | null {
  let melhor: Celula | null = null;
  let menor = raio;
  for (const o of estado.objetos) {
    if (!((o.destrocos ?? 0) > 0) || !o.abertoTick || estado.tick >= inicioDaVolta(o)) continue;
    const d = Math.hypot(o.x - centro.px, o.y - centro.py);
    if (d < menor) {
      menor = d;
      melhor = { x: o.x, y: o.y };
    }
  }
  return melhor;
}

/** O arremesso passa por uma Lente plantada do mesmo dono? As peças que saem divididas somam 20% de força. */
function passaPelaLente(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, t: Telecinese): number {
  for (const e of estado.entidades) {
    if (!ehPlantado(e) || e.invocacao?.donoId !== ator.id) continue;
    const d = montagemDe(ctx, e)?.passiva.divide;
    if (!d) continue;
    const vx = t.mira.x - t.x, vy = t.mira.y - t.y;
    const n = Math.hypot(vx, vy) || 1;
    const k = ((e.px - t.x) * vx + (e.py - t.y) * vy) / n;
    const lado = Math.abs((e.px - t.x) * vy - (e.py - t.y) * vx) / n;
    if (k > 0 && k < 8 && lado <= d.raio + 0.5) return (d.partes * d.pct) / 100;
  }
  return 1;
}

/** A força a mais do Arremesso em Massa nas mãos do Artífice. */
export function forcaDaSucata(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, t: Telecinese): number {
  if (!ehArtifice(ator)) return 1;
  return (1 + marcoDe(ctx, ator, 'arremessoPct') / 100) * passaPelaLente(estado, ctx, ator, t);
}

/** Uma peça da sucata acertou: o estado do elemento dela e, com o arremesso cheio no mesmo alvo, a carga da ultimate. */
export function aoAcertarComSucata(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade, t: Telecinese, primeiro: boolean, saida: EventoSimulacao[]): void {
  const elemento = t.origens.find((o) => o.forma === 'engrenagem' && o.reacao)?.reacao;
  const estadoDoElemento = elemento && ctx.conteudo.elementos.get(elemento)?.estado;
  if (primeiro && estadoDoElemento) {
    const r = regrasDe(ctx).destrocos;
    aplicarEfeito(estado, ctx, alvo, { ...estadoDoElemento, duracaoMs: Math.round((estadoDoElemento.duracaoMs * r.estadoPct) / 100) }, { id: ator.id, x: ator.x, y: ator.y, habilidadeId: t.id }, null, saida);
  }
  const m = regrasDe(ctx).maquina;
  const n = (t.choques ?? []).filter((c) => c.alvoId === alvo.id).length;
  if (n >= m.arremessoPecas && !t.cheio && ehArtifice(ator)) {
    t.cheio = true;
    somarCarga(ctx, ator, m.arremessoCarga, estado.tick, saida);
  }
}
