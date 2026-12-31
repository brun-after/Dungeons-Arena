import { fatorCuraTerreno } from '../combat/selo-do-ocaso';
// Objetos coletáveis (§2.1): orbes de HP, de recurso e de efeito (marco 8A), posicionados pela fase
// ou largados por inimigos, e itens (marco 6) largados por inimigos. A coleta acontece na etapa 7 do tick (gatilhos por célula alcançada) como uma
// transação: o primeiro coletor válido, na ordem rotativa do tick, consome o objeto, que sai do
// mundo no mesmo tick. Dez jogadores na mesma célula no mesmo tick resultam em uma coleta (§3.6).
// Marco 9A (14/10/2026): ouro (vai para a bolsa), loot com quantidade e os interagíveis (baú e loja),
// que não são coletados ao pisar: abrem pelo comando `interagir` (world/interacao.ts).

import { origemDoSaque } from '../combat/posse';
import { inicioDaVolta } from './reconstrucao';
import { chaoAVista } from './geografia';
import { TIPOS_DO_MUNDO } from '../mundo/objetos-mundo';
import { armarBuff, EFEITOS_OFENSIVOS } from '../progression/buffs';
import { aplicarEfeito } from '../combat/efeitos';
import type { EfeitoCanonico } from '../combat/registro-efeitos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { ordemRotativa } from './colisao';
import { coletarOrbesXp } from '../progression/orbe-xp';
import { entraNoFiltro, quantidadeAutomatica, receberLoot } from '../progression/filtro-loot';

// 25/10/2026: `novoObjeto` mora em objeto-novo.ts (só tipos), para o e2e importar sem puxar o núcleo inteiro.
import { novoObjeto } from './objeto-novo';
import { ticksDe } from '../core/tempo';
import { RARIDADES } from '../modos/modo';

export { novoObjeto };

/** Quanto o orbe daria a esta entidade agora (0 = não serve, não coleta). */
export function ganhoDoObjeto(o: ObjetoNoMundo, e: Entidade, tick?: number): number {
  const [atual, maximo] = o.tipo === 'orbe_hp' ? [e.hp, e.hpMax] : [e.mana, e.manaMax];
  const bruto = o.modo === 'pct' ? Math.round((maximo * o.valor) / 100) : o.valor;
  return Math.max(0, Math.min(maximo - atual, o.tipo === 'orbe_hp' && tick !== undefined ? Math.round(bruto * fatorCuraTerreno(e, tick)) : bruto));
}

/** Baú e loja abrem por `interagir`; o resto é coletado ao pisar. */
export function interagivel(o: ObjetoNoMundo): boolean {
  return o.tipo === 'bau' || o.tipo === 'loja' || o.tipo === 'santuario' || TIPOS_DO_MUNDO.has(o.tipo);
}

/** Ninguém coleta: interagíveis e a porta temporária do boss (marco 10A-1, world/portas.ts). */
// 16/11/2026 (D-184): a luz de XP tem coleta própria (só o dono, de perto; progression/orbe-xp.ts).
function coletavel(o: ObjetoNoMundo): boolean {
  return o.tipo !== 'lobo_entregador' && !interagivel(o) && o.tipo !== 'saida' && o.tipo !== 'quebravel' && o.tipo !== 'destrocos' && o.tipo !== 'orbe_xp';
}

/**
 * Já há um objeto na célula? O quebrável não conta (marco 26, D-113): o que cai no chão fica junto dele, e o saque
 * nasce onde ele estava.
 */
function ocupada(estado: EstadoJogo, x: number, y: number): boolean {
  return estado.objetos.some((o) => o.x === x && o.y === y && o.tipo !== 'quebravel' && o.tipo !== 'destrocos' && o.tipo !== 'orbe_xp');
}

/** Quem coleta: entidades controladas por jogadores (local ou remoto), nunca a IA. */
function coletor(e: Entidade): boolean {
  return e.controlador !== 'ia' && vivo(e);
}

/** Marco 53 (22/11/2026, D-203): quem soltou o item ainda espera para recolhê-lo (a mochila aberta ou os 5 s). */
export function acabouDeSoltar(o: ObjetoNoMundo, id: string, tick: number): boolean {
  return o.soltoPor === id && (o.soltoAteTick ?? 0) > tick;
}

export function coletarObjetos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (estado.objetos.length === 0 || !ctx.modo.objetosDeFase) return;
  coletarOrbesXp(estado, ctx, saida);
  const consumidos = new Set<string>();
  for (const o of estado.objetos) {
    if (!o.aguardaSaidaDe) continue;
    const dono = estado.entidades.find((e) => e.id === o.aguardaSaidaDe);
    // A coleta usa x/y (passo concluído), não a reserva de combate que muda no meio do passo.
    const origem = dono && origemDoSaque(estado, dono);
    if (!origem || origem.x !== o.x || origem.y !== o.y) delete o.aguardaSaidaDe;
  }
  for (const e of ordemRotativa(estado.entidades, estado.tick)) {
    // Marco 61 (D-223): o falcão do Aventureiro, que recolhia para o dono, saiu.
    if (!coletor(e)) continue;
    const saque = origemDoSaque(estado, e);
    const o = estado.objetos.find((x) => {
      const origem = x.tipo === 'ouro' || x.tipo === 'item' ? saque : e;
      return x.x === origem.x && x.y === origem.y && x.aguardaSaidaDe !== e.id
        && !acabouDeSoltar(x, e.id, estado.tick) && !consumidos.has(x.objetoId) && coletavel(x);
    });
    if (!o) continue;
    const quem = e;
    // Transação: verificar -> consumir -> transferir -> registrar, tudo neste tick.
    if (o.tipo === 'item') {
      // O excedente do filtro permanece disponível para coleta manual.
      const item = o.itemId ? ctx.conteudo.itens.get(o.itemId) : undefined;
      // 06/12/2026 (D-218): onde o modo filtra, o que fica fora do filtro só sai pela lista de loots próximos.
      if (!item || !quem.bolsa || !entraNoFiltro(ctx, quem, item, o.ref)) continue;
      const qtd = quantidadeAutomatica(ctx, quem, item, o.ref, o.valor);
      const ganho = receberLoot(ctx, quem, item, qtd, o.ref, estado.tick, saida, o.objetoId);
      if (!ganho) continue;
      if (ganho === o.valor) consumidos.add(o.objetoId);
      else o.valor -= ganho;
      continue;
    }
    if (o.tipo === 'ouro') {
      // Ouro (marco 9A): só quem tem bolsa (a ficha de sessão da arena não tem economia).
      if (!quem.bolsa) continue;
      consumidos.add(o.objetoId);
      quem.bolsa.ouro += o.valor;
      saida.push({ t: 'coletou', tick: estado.tick, id: quem.id, objetoId: o.objetoId, tipo: o.tipo, ganho: o.valor, itemId: null });
      continue;
    }
    if (o.tipo === 'orbe_refugio') {
      // D-067: uma carga só; quem já tem deixa no chão.
      if (quem.refugio || !quem.bolsa) continue;
      consumidos.add(o.objetoId);
      quem.refugio = true;
      saida.push({ t: 'coletou', tick: estado.tick, id: quem.id, objetoId: o.objetoId, tipo: o.tipo, ganho: 1, itemId: null });
      continue;
    }
    if (o.tipo === 'orbe_efeito') {
      // Orbe de efeito: sempre serve; o efeito passa pelo dispatcher único (§2.8). D-067: o ofensivo chega armado.
      if (!o.efeito) continue;
      consumidos.add(o.objetoId);
      if (EFEITOS_OFENSIVOS.has(o.efeito.tipo)) armarBuff(estado, ctx, quem, o.efeito, saida);
      else aplicarEfeito(estado, ctx, quem, o.efeito, { id: quem.id, x: quem.x, y: quem.y }, null, saida);
      saida.push({ t: 'coletou', tick: estado.tick, id: quem.id, objetoId: o.objetoId, tipo: o.tipo, ganho: 1, itemId: null });
      continue;
    }
    const ganho = ganhoDoObjeto(o, quem, estado.tick);
    if (ganho <= 0) continue;
    consumidos.add(o.objetoId);
    if (o.tipo === 'orbe_hp') quem.hp += ganho;
    else quem.mana += ganho;
    saida.push({ t: 'coletou', tick: estado.tick, id: quem.id, objetoId: o.objetoId, tipo: o.tipo, ganho, itemId: null });
  }
  if (consumidos.size > 0) estado.objetos = estado.objetos.filter((o) => !consumidos.has(o.objetoId));
}

const VIZINHANCA: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];

/**
 * A célula pode já ter um objeto: tenta ela e as vizinhas passáveis, numa ordem fixa. Marco 53 (22/11/2026, D-203):
 * nunca sob uma árvore, um rochedo, um arbusto ou uma peça do cenário (o item sumia embaixo dela); sem lugar nas
 * vizinhas, tenta o anel seguinte.
 */
export function largarPerto(ctx: ContextoSimulacao, x0: number, y0: number, largar: (x: number, y: number) => boolean, raio = 2): boolean {
  for (const [dx, dy] of VIZINHANCA) {
    const x = x0 + dx;
    const y = y0 + dy;
    if (chaoAVista(ctx.fase, x, y) && largar(x, y)) return true;
  }
  for (let r = 2; r <= raio; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (chaoAVista(ctx.fase, x0 + dx, y0 + dy) && largar(x0 + dx, y0 + dy)) return true;
      }
    }
  }
  return false;
}

/** Coloca um orbe no mundo, se a célula estiver livre de outro objeto. */
export function largarObjeto(
  estado: EstadoJogo,
  tipo: 'orbe_hp' | 'orbe_recurso',
  x: number,
  y: number,
  valor: number,
  modo: 'abs' | 'pct',
  saida: EventoSimulacao[],
  objetoId = `d:${estado.proximoId++}`,
): boolean {
  if (ocupada(estado, x, y)) return false;
  estado.objetos.push(novoObjeto(objetoId, tipo, x, y, { valor, modo, largadoTick: estado.tick }));
  saida.push({ t: 'objetoSurgiu', tick: estado.tick, objetoId, tipo, x, y });
  return true;
}

/** Coloca uma pilha no chão. Só o saque da morte admite sobreposição se faltarem células livres. */
export function largarItem(
  estado: EstadoJogo,
  itemId: string,
  x: number,
  y: number,
  saida: EventoSimulacao[],
  qtd = 1,
  objetoId = `d:${estado.proximoId++}`,
  ref: string | null = null,
  prazoMs?: number,
  permitirSobreposicao = false,
  autorDoDrop?: string,
): boolean {
  if (!permitirSobreposicao && ocupada(estado, x, y)) return false;
  const item = novoObjeto(objetoId, 'item', x, y, { valor: qtd, itemId, ref, largadoTick: estado.tick, ...(prazoMs !== undefined && { prazoMs }) });
  if (autorDoDrop) item.autorDoDrop = autorDoDrop;
  estado.objetos.push(item);
  saida.push({ t: 'objetoSurgiu', tick: estado.tick, objetoId, tipo: 'item', x, y });
  return true;
}

/** Coloca ouro no mundo (marco 9A), se a célula estiver livre de outro objeto. */
export function largarOuro(estado: EstadoJogo, quantia: number, x: number, y: number, saida: EventoSimulacao[], permitirSobreposicao = false): boolean {
  if (quantia <= 0 || (!permitirSobreposicao && ocupada(estado, x, y))) return false;
  const objetoId = `d:${estado.proximoId++}`;
  estado.objetos.push(novoObjeto(objetoId, 'ouro', x, y, { valor: quantia, largadoTick: estado.tick }));
  saida.push({ t: 'objetoSurgiu', tick: estado.tick, objetoId, tipo: 'ouro', x, y });
  return true;
}

/** Coloca um orbe de efeito no mundo (marco 8A), se a célula estiver livre de outro objeto. */
export function largarOrbeEfeito(
  estado: EstadoJogo,
  efeito: EfeitoCanonico,
  x: number,
  y: number,
  saida: EventoSimulacao[],
  objetoId = `d:${estado.proximoId++}`,
): boolean {
  if (ocupada(estado, x, y)) return false;
  estado.objetos.push(novoObjeto(objetoId, 'orbe_efeito', x, y, { efeito: { ...efeito }, largadoTick: estado.tick }));
  saida.push({ t: 'objetoSurgiu', tick: estado.tick, objetoId, tipo: 'orbe_efeito', x, y });
  return true;
}

/** O prazo no chão do drop, em ms (null: não some). Marco 26 (D-122). */
export function prazoNoChaoMs(ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, o: Pick<ObjetoNoMundo, 'tipo' | 'itemId' | 'ref' | 'prazoMs'>): number | null {
  const p = ctx.balance.economia.prazoNoChao;
  switch (o.tipo) {
    case 'orbe_hp':
    case 'orbe_recurso':
    case 'orbe_efeito':
      return p.orbeMs;
    case 'ouro':
      return o.prazoMs ?? p.ouroMs;
    case 'orbe_xp':
      return ctx.balance.xp.orbe.prazoMs;
    case 'item': {
      if (o.prazoMs !== undefined) return o.prazoMs;
      const item = o.itemId ? ctx.conteudo.itens.get(o.itemId) : undefined;
      if (!item || o.ref || item.tipo === 'livro' || item.progressao || RARIDADES.indexOf(item.raridade) >= RARIDADES.indexOf('raro')) return null;
      return p.itemMs;
    }
    default:
      return null;
  }
}

/** A cada segundo, tira do chão os drops que passaram do prazo (determinístico, em ticks). */
const CHECAGEM_TICKS = 60;
export function expirarDrops(estado: EstadoJogo, ctx: ContextoSimulacao): void {
  if (estado.tick % CHECAGEM_TICKS !== 0) return;
  const vencido = (o: ObjetoNoMundo): boolean => {
    if (o.tipo === 'destrocos') return !o.destrocos || estado.tick >= inicioDaVolta(o);
    if (o.largadoTick === undefined) return false;
    const ms = prazoNoChaoMs(ctx, o);
    return ms !== null && estado.tick - o.largadoTick >= ticksDe(ms);
  };
  if (estado.objetos.some(vencido)) estado.objetos = estado.objetos.filter((o) => !vencido(o));
}
