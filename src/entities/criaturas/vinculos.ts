import type { Celula } from '../../core/comandos';
import { vizinhasLivres } from '../../combat/efeitos-fluxo';
import { alcancavelMaisPerto, caminho } from '../../world/navegacao';
import { reservaCelula } from '../../world/colisao';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { celulaOcupada } from '../../combat/geometria';
import { vivo, type Entidade } from '../entidade';
import { comecarPerseguicao, criarEstadoIa } from '../ia';
import { anel, criaturaDoChefe, objetosVivos, porNaArena } from './chefes-base';
import { vinculoDoChefe } from './placas-vida';

// Um ponto do anel pode estar atrás de uma parede ou num desnível sem passagem.
// Apenas a criação do objetivo consulta o mapa. Não há busca de caminho no pulso de reparo.
export function porVinculo(estado: EstadoJogo, ctx: ContextoSimulacao, chefe: Entidade, id: string,
  alvo: Celula, saida: EventoSimulacao[]): Entidade | null {
  const tipo = vinculoDoChefe(chefe.preset);
  if (!tipo) return null;
  const origem = chefe.criatura?.arena ?? celulaOcupada(chefe);
  const perto = alcancavelMaisPerto(ctx.fase, origem, alvo, 14);
  const livre = (p: Celula) => !estado.entidades.some(a => vivo(a) && reservaCelula(a, p.x, p.y));
  const ponto = livre(perto) ? perto : vizinhasLivres(estado, ctx, chefe, perto)
    .find(p => livre(p) && caminho(ctx.fase, origem, p, 14).status === 'alcancado');
  if (!ponto) return null;
  const objeto = porNaArena(estado, ctx, chefe, id, ponto, saida);
  if (objeto) criaturaDoChefe(objeto).vinculo = tipo;
  return objeto;
}

/** Os dois tenentes têm IA própria. Sombras roubadas e reforços nunca sustentam o escudo. */
export function convocarTenentes(estado: EstadoJogo, ctx: ContextoSimulacao, chefe: Entidade, saida: EventoSimulacao[]): void {
  const centro = celulaOcupada(chefe);
  const locais = anel(centro, 3, 2);
  const tenentes = [['aranha', 'Tecelã do Sepulcro'], ['faminto', 'Devorador do Sepulcro']] as const;
  for (const [i, [id, nome]] of tenentes.entries()) {
    const o = porVinculo(estado, ctx, chefe, id, locais[i] ?? centro, saida);
    if (!o) continue;
    o.nome = nome;
    o.hp = o.hpMax = Math.ceil(o.hpMax * 1.75);
    o.xpBase = 0;
    o.ia = criarEstadoIa(estado, o, ctx.balance.ia);
    if (chefe.ia?.alvoId) comecarPerseguicao(estado, ctx, o, o.ia, chefe.ia.alvoId, saida);
  }
  atualizarVinculos(estado, chefe);
  anunciarEscudo(estado, chefe, saida);
}

export function anunciarEscudo(estado: EstadoJogo, chefe: Entidade, saida: EventoSimulacao[]): void {
  const regra = vinculoDoChefe(chefe.preset);
  if (regra && chefe.criatura?.vinculosVivos) {
    saida.push({ t: 'regraDoChefe', id: chefe.id, tick: estado.tick, regra, ateTick: estado.tick + ticksDe(4000) });
  }
}

/** Só contam os objetivos que couberam na arena. Sem espaço para nenhum, o chefe pode ser atacado. */
export function atualizarVinculos(estado: EstadoJogo, chefe: Entidade, reparar = false): void {
  const tipo = vinculoDoChefe(chefe.preset);
  if (!tipo) return;
  const vivos = objetosVivos(estado, chefe).filter(o => o.criatura?.vinculo === tipo);
  criaturaDoChefe(chefe).vinculosVivos = vivos.length;
  if (!reparar || tipo === 'subchefe') return;

  // Um único reparo por pulso, mesmo com várias estruturas livres. Nunca recuperar uma peça destruída.
  const livre = vivos.some(o => (o.criatura?.reparoEm ?? 0) <= estado.tick);
  for (const o of vivos) {
    const c = criaturaDoChefe(o);
    const pausa = (c.reparoEm ?? 0) <= estado.tick;
    const cura = pausa ? Math.ceil(o.hpMax / 16) : livre ? Math.floor((c.danoParaReparo ?? 0) / 4) : 0;
    o.hp = Math.min(o.hpMax, o.hp + cura);
    c.danoParaReparo = 0;
  }
}

export function processarVinculos(estado: EstadoJogo, chefe: Entidade): void {
  const c = criaturaDoChefe(chefe);
  if (c.vinculosVivos === 0 || !vinculoDoChefe(chefe.preset)) return;
  if (c.vinculosVivos === undefined || estado.tick % ticksDe(250) === 0) atualizarVinculos(estado, chefe, true);
}
