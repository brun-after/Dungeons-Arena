import { comSobrevida } from '../progression/sobrevida';
import { vinculado } from '../progression/viagem';
import { estacaoDaRegiao } from '../progression/estacoes';
import { DURACAO_RECONSTRUCAO, inicioDaVolta } from '../world/reconstrucao';
import { povoarFontes, renovarFonte } from './fontes';
import { PREFIXO_SAQUE_NOTURNO } from './noite';
import { rendimentoDaFonte } from '../modos/regras-por-zona';
// Os objetos do Mundo (marco 29, 30/10/2026, D-128), montados a partir do exterior gerado:
// - as lojas dos NPCs (mercador, ferreiro, alquimista) são objetos `loja` com o papel em `ref` e o estoque do reino;
// - o quadro de missões é um `npc`; as pedras de save e de portal e as portas das estruturas pedem ao servidor
//   (evento `pedidoDoMundo`), porque salvar, viajar e entrar trocam de sala;
// - o nó de coleta canaliza (o dano interrompe), entrega o material e renasce depois de um tempo;
// - o túmulo guarda a mochila e o equipado de quem morreu fora de dungeon. Fora do PvP, só o dono abre por um tempo.
// Puro.

import { ehDeAcampamento } from '../world/fogo-aceso';
import { pvpEm } from '../modos/regras-por-zona';
import { chefePertoDaTocha } from './magias-fogueira';
import { duracaoDoCiclo, horaDoMundo } from './ciclo';
import type { FichaDoMundo } from './ficha-mundo';
import { apagadaDeAcampamento } from './acampamento';

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo, TipoObjeto } from '../core/estado';
import type { EventoSimulacao, MotivoItem } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import type { Entidade, ItemNaMochila } from '../entities/entidade';
import { aplicarEfeito } from '../combat/efeitos';
import { recalcularFicha } from '../progression/derivados';
import { guardarItem, recusarItem } from '../progression/inventario';
import { largarItem, largarPerto } from '../world/objetos';
import { novoObjeto } from '../world/objeto-novo';
import type { ExteriorGerado } from '../world/gerador-exterior';
import type { PapelNpc, Reino } from './reino';

/**
 * Os papéis que atendem como loja (o estoque vem de `reino.lojas`). Marco 38 (08/11/2026, D-142): o mercado é uma
 * loja só, com o estoque do reino (o do antigo mercador) e, pelo botão, os anúncios dos jogadores.
 */
const PAPEIS_DE_LOJA: ReadonlySet<PapelNpc> = new Set(['mercador', 'ferreiro', 'alquimista', 'mercado']);
/** Marco 38: o prefixo do `ref` do andarilho (o `itemId` guarda a aparência, para o render). */
export const PREFIXO_ANDARILHO = 'andarilho:';
/** Marco 38: o `ref` da loja do mercador errante que anda pela região. */
export const REF_ERRANTE = 'errante';
/** 09/11/2026 (D-143): os itens do Portal temporário (mundo/portais-temporarios.ts). */
export const PORTAL_TEMPORARIO = 'portal_temporario';
export const FRAGMENTO_DE_PORTAL = 'fragmento_portal';
/** O objeto de cada papel que não é loja. */
const OBJETO_DO_PAPEL: Readonly<Partial<Record<PapelNpc, TipoObjeto>>> = { missoes: 'npc', save: 'pedra_save', portal: 'pedra_portal' };
/** Os que só pedem ao servidor (sem efeito no tick). */
const PEDIDOS: ReadonlySet<TipoObjeto> = new Set(['npc', 'pedra_save', 'pedra_portal', 'porta_estrutura', 'portal_temporario', 'totem_acampamento', 'caixa_acampamento', 'barraca_acampamento']);
/** Interagíveis do Mundo sempre disponíveis (sem reserva nem estado de aberto). */
export const SEMPRE_DISPONIVEIS: ReadonlySet<TipoObjeto> = new Set([...PEDIDOS, 'poste_tocha', 'fogueira', 'tumulo']);
/** Marco 42 (15/11/2026, D-176): os que acendem a tocha de quem interage (com a duração do item Tocha). */
export const ACENDEM_TOCHA: ReadonlySet<TipoObjeto> = new Set(['poste_tocha', 'fogueira']);
/** O item cujo efeito os postes e as fogueiras aplicam. */
export const ITEM_TOCHA = 'tocha';
export const TIPOS_DO_MUNDO: ReadonlySet<TipoObjeto> = new Set([...SEMPRE_DISPONIVEIS, 'coleta']);

/** Os objetos da região: lojas e NPCs da vila, pedras, portas das estruturas e nós de coleta. */
export function objetosDoExterior(reino: Reino, exterior: ExteriorGerado, chegada = exterior.fase.spawns[0]): ObjetoNoMundo[] {
  const objetos: ObjetoNoMundo[] = [];
  const regiao = reino.regioes.find((r) => exterior.fase.id === 'mundo_' + reino.id + '_' + r.id);
  for (const [i, p] of exterior.pontos.entries()) {
    const id = `m${i}`;
    if (p.tipo === 'estrutura') {
      // Marco 57 (28/11/2026, D-210): a estrutura à vista se entra descendo a escadaria (mundo/escadas.ts); só a escondida tem a porta do E.
      if (p.escondida) objetos.push(novoObjeto(id, 'porta_estrutura', p.porta.x, p.porta.y, { ref: p.estruturaId, escondido: true }));
    } else if (p.tipo === 'luz') {
      objetos.push(novoObjeto(id, p.objeto, p.x, p.y, {}));
    } else if (p.tipo === 'coleta') {
      objetos.push({ ...novoObjeto(id, 'coleta', p.x, p.y, { itemId: p.itemId, valor: p.itemId === 'lenha' ? 3 : 1 }), ...(regiao && { biomaColeta: regiao.bioma }) });
    } else if (p.tipo === 'andarilho') {
      objetos.push(novoObjeto(id, 'npc', p.x, p.y, { ref: `${PREFIXO_ANDARILHO}${p.id}`, itemId: p.aparencia }));
    } else if (PAPEIS_DE_LOJA.has(p.papel)) {
      const papel = p.papel === 'mercador' ? 'mercado' : p.papel;
      const estoque = papel === 'mercado' ? (reino.lojas.mercado ?? reino.lojas.mercador ?? []) : (reino.lojas[papel] ?? []);
      objetos.push(novoObjeto(id, 'loja', p.x, p.y, { ref: papel, itens: [...estoque] }));
    } else {
      objetos.push(novoObjeto(id, OBJETO_DO_PAPEL[p.papel] ?? 'npc', p.x, p.y, { ref: p.papel }));
    }
  }
  const numero = regiao && estacaoDaRegiao(regiao.id);
  if (numero && chegada) objetos.push(novoObjeto('forja-regional', 'poste_tocha', chegada.x, chegada.y, { ref: 'forja:' + String(numero) }));
  // Marco 38: os mercadores errantes começam no início da rota (a sala os faz andar).
  for (const [i, rota] of exterior.rotas.entries()) {
    const c = rota[0];
    if (c) objetos.push(novoObjeto(`errante-${i}`, 'loja', c.x, c.y, { ref: REF_ERRANTE, itens: [...reino.mercadorErrante] }));
  }
  return objetos;
}

/** A chave do dono do túmulo: o personagem (estável entre salas), ou a entidade sem ficha. */
export function chaveDoDono(e: Entidade): string {
  return e.bolsa?.personagemId || e.id;
}

type RegistroTocha = { ficha: Pick<FichaDoMundo, 'tochaMagicaLivreEm'>; agora: number };

export function acenderTocha(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, fogo: ObjetoNoMundo, saida: EventoSimulacao[], registro?: RegistroTocha): MotivoItem | null {
  const ciclo = ctx.balance.mundo.ciclo;
  if (registro ? horaDoMundo(registro.agora, ciclo).fase === 'dia' : ctx.modo.dia) return 'tocha_dia';
  if (apagadaDeAcampamento(fogo, estado.tick)) return 'fogo_apagado';
  const item = ctx.conteudo.itens.get(ITEM_TOCHA);
  if (!item) return 'nao_encontrado';
  const magia = registro && registro.agora >= (registro.ficha.tochaMagicaLivreEm ?? 0) &&
    fogo.magiaFogueira && !chefePertoDaTocha(estado, ctx, e) ? fogo.magiaFogueira : undefined;
  for (const ef of item.efeitos) {
    const efeito = ef.tipo === 'tocha' && magia ? { ...ef, ref: magia } : ef;
    aplicarEfeito(estado, ctx, e, efeito, { id: e.id, x: e.x, y: e.y }, null, saida);
  }
  if (registro && magia && e.efeitos.some(f => f.tipo === 'tocha' && f.ref === magia && f.inicioTick === estado.tick)) {
    registro.ficha.tochaMagicaLivreEm = registro.agora + 10 * duracaoDoCiclo(ciclo);
  }
  return null;
}

/** Interação com um objeto do Mundo; devolve o motivo da recusa, ou null. */
export function interagirNoMundo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: ObjetoNoMundo, saida: EventoSimulacao[]): MotivoItem | null {
  const tick = estado.tick;
  if (o.tipo === 'fogueira' && ehDeAcampamento(o) && ctx.modo.acampamento) {
    saida.push({ t: 'pedidoDoMundo', tick, id: e.id, tipo: o.tipo, ref: o.ref ?? '', objetoId: o.objetoId });
    return null;
  }
  if (PEDIDOS.has(o.tipo)) {
    saida.push({ t: 'pedidoDoMundo', tick, id: e.id, tipo: o.tipo, ref: o.ref ?? '', ...((o.tipo === 'barraca_acampamento' || o.tipo === 'caixa_acampamento' || o.tipo === 'totem_acampamento') && { objetoId: o.objetoId }) });
    return null;
  }
  if (o.tipo === 'tumulo') return abrirTumulo(estado, ctx, e, o, saida);
  if (ACENDEM_TOCHA.has(o.tipo)) return acenderTocha(estado, ctx, e, o, saida);
  // Coleta: canaliza parado; o fim (ou a interrupção pelo dano) sai em `concluirColeta`.
  o.abridorId = e.id;
  const ateTick = tick + ticksDe(ctx.balance.mundo.coleta.canalMs);
  e.interacao = { tipo: 'coleta', objetoId: o.objetoId, ateTick };
  e.direcao = 'parado';
  e.caminho = [];
  e.waypoints = [];
  saida.push({ t: 'interacaoIniciada', tick, id: e.id, objetoId: o.objetoId, tipo: 'coleta', ateTick });
  return null;
}

/** Fim do canal: quem levou dano durante ele não coleta (o nó fica livre); senão o material vai para a mochila. */
export function concluirColeta(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const i = e.interacao;
  e.interacao = null;
  const o = i ? estado.objetos.find((x) => x.objetoId === i.objetoId) : undefined;
  if (!i || !o || o.abridorId !== e.id || !e.bolsa) return;
  o.abridorId = null;
  const inicio = i.ateTick - ticksDe(ctx.balance.mundo.coleta.canalMs);
  if (e.participacao.some((p) => p.tick >= inicio)) {
    recusarItem(e, 'interrompido', estado.tick, saida);
    return;
  }
  const item = o.itemId ? ctx.conteudo.itens.get(o.itemId) : undefined;
  if (!item || !o.itemId) return;
  const itemId = o.itemId;
  const qtd = o.valor * rendimentoDaFonte(ctx.modo, o.x, o.y);
  if (!guardarItem(e.bolsa, item, qtd, ctx.balance.inventario)) largarPerto(ctx, e.x, e.y, (x, y) => largarItem(estado, itemId, x, y, saida, qtd));
  o.abertoTick = Math.max(1, estado.tick);
  saida.push({ t: 'coletado', tick: estado.tick, id: e.id, objetoId: o.objetoId, itemId, qtd });
}

/** Uma pilha por célula livre ao alcance da coleta. Em passagens apertadas a lista permite pegar até pilhas sobrepostas. */
function espalharNaNoite(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, pilhas: ItemNaMochila[], saida: EventoSimulacao[]): void {
  const prazo = ctx.balance.mundo.tumulo.duracaoS * 1000;
  const livres: { x: number; y: number }[] = [];
  const ocupados: { x: number; y: number }[] = [];
  largarPerto(ctx, e.x, e.y, (x, y) => {
    if (estado.objetos.some(o => o.x === x && o.y === y)) ocupados.push({ x, y });
    else livres.push({ x, y });
    return livres.length === pilhas.length;
  }, ctx.balance.coletaLoot.raioPegar);
  const pontos = livres.length ? livres : ocupados;
  if (!pontos.length) pontos.push(e);
  for (const [i, m] of pilhas.entries()) {
    const p = pontos[i % pontos.length] ?? e;
    largarItem(estado, m.itemId, p.x, p.y, saida, m.qtd, `${PREFIXO_SAQUE_NOTURNO}${estado.proximoId++}`, m.ref, prazo, true);
  }
}

/** Fora de dungeon a mochila e o equipamento ficam em um túmulo de dia ou espalhados pelo chão à noite. */
export function criarTumulo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[], semTumulo = false): void {
  const bolsa = e.bolsa;
  if (!bolsa) return;
  // 02/11/2026: pedras subsidiadas não se convertem em pedras revendáveis no loot do túmulo.
  const manter = (m: (typeof bolsa.mochila)[number]) => {
    if (vinculado(m.itemId)) return true;
    if (!m.ref || !comSobrevida(ctx.conteudo.itens.get(m.itemId), m.ref)) return false;
    m.ref = null;
    return true;
  };
  const pilhas: typeof bolsa.mochila = [];
  bolsa.mochila = bolsa.mochila.filter(m => {
    if (manter(m)) return true;
    if (m.ref !== 'resgate_dungeon') pilhas.push(m);
    return false;
  });
  for (const [slot, m] of Object.entries(bolsa.equipamento)) {
    if (!m) continue;
    if (manter(m)) continue;
    pilhas.push(m);
    bolsa.equipamento[slot as keyof typeof bolsa.equipamento] = null;
  }
  recalcularFicha(e, ctx);
  if (pilhas.length === 0) return;
  if (semTumulo) {
    espalharNaNoite(estado, ctx, e, pilhas, saida);
    const itens = pilhas.reduce((total, m) => total + m.qtd, 0);
    saida.push({ t: 'tumuloCriado', tick: estado.tick, id: e.id, objetoId: '', x: e.x, y: e.y, itens });
    return;
  }
  const itens: string[] = [];
  let refsTumulo: Record<number, string> | undefined;
  for (const m of pilhas) for (let k = 0; k < m.qtd; k++) {
    if (m.ref !== null) (refsTumulo ??= {})[itens.length] = m.ref;
    itens.push(m.itemId);
  }
  const regras = ctx.balance.mundo.tumulo;
  const liberaTick = pvpEm(ctx.modo, e) ? estado.tick : estado.tick + ticksDe(regras.donoExclusivoS * 1000);
  const objetoId = `t${estado.tick}_${e.id}`;
  estado.objetos.push(novoObjeto(objetoId, 'tumulo', e.x, e.y, { itens, ...(refsTumulo && { refsTumulo }), ref: chaveDoDono(e), valor: liberaTick, largadoTick: estado.tick }));
  saida.push({ t: 'tumuloCriado', tick: estado.tick, id: e.id, objetoId, x: e.x, y: e.y, itens: itens.length });
}

function abrirTumulo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, o: ObjetoNoMundo, saida: EventoSimulacao[]): MotivoItem | null {
  const bolsa = e.bolsa;
  if (!bolsa) return 'sem_mochila';
  if (o.ref !== chaveDoDono(e) && estado.tick < o.valor) return 'trancado';
  const sobra: string[] = [];
  let refs: Record<number, string> | undefined;
  for (const [i, itemId] of o.itens.entries()) {
    const item = ctx.conteudo.itens.get(itemId);
    const ref = o.refsTumulo?.[i] ?? null;
    if (item && guardarItem(bolsa, item, 1, ctx.balance.inventario, ref)) continue;
    if (ref !== null) (refs ??= {})[sobra.length] = ref;
    sobra.push(itemId);
  }
  // O que não coube fica no túmulo (ele só some vazio ou no prazo).
  const pegou = o.itens.length - sobra.length;
  o.itens = sobra;
  if (refs) o.refsTumulo = refs;
  else delete o.refsTumulo;
  saida.push({ t: 'tumuloAberto', tick: estado.tick, id: e.id, objetoId: o.objetoId, itens: pegou, restantes: sobra.length });
  if (sobra.length > 0) recusarItem(e, 'mochila_cheia', estado.tick, saida);
  return null;
}

/** O saque da morte vence no mesmo tick que o túmulo venceria, mesmo fora da checagem periódica dos drops. */
function fimDoSaque(o: ObjetoNoMundo, limite: number): boolean {
  if (o.tipo === 'tumulo') return o.itens.length === 0 || (o.largadoTick ?? 0) <= limite;
  return o.tipo === 'item' && (o.largadoTick ?? 0) <= limite && o.objetoId.startsWith(PREFIXO_SAQUE_NOTURNO);
}

/** Etapa dos objetos do Mundo: os nós coletados renascem e o saque vencido some. */
export function processarObjetosDoMundo(estado: EstadoJogo, ctx: ContextoSimulacao): void {
  const regras = ctx.balance.mundo;
  povoarFontes(estado, ctx);
  const renascer = ticksDe(regras.coleta.renascerS * 1000);
  const limite = estado.tick - ticksDe(regras.tumulo.duracaoS * 1000);
  let some = false;
  for (const o of estado.objetos) {
    const cenario = o.tipo === 'quebravel' || o.ref === 'fonte_natural';
    if ((cenario || o.tipo === 'coleta') && o.abertoTick > 0 && estado.tick >= (cenario ? inicioDaVolta(o) + DURACAO_RECONSTRUCAO : o.abertoTick + renascer)) {
      o.abertoTick = 0;
      delete o.reacao;
      delete o.arcos;
      delete o.destrocos;
      delete o.reconstruirEm;
      if (o.ref === 'fonte_natural') some = true;
      else if (!cenario) renovarFonte(estado, ctx, o);
    }
    if (fimDoSaque(o, limite)) some = true;
  }
  if (some) estado.objetos = estado.objetos.filter((o) => (o.ref !== 'fonte_natural' || o.abertoTick > 0) && !fimDoSaque(o, limite));
}
