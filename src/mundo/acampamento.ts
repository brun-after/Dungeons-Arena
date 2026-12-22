import { gastarMaterial } from './selos';
import { revelarNaFogueira } from './magias-fogueira';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { aleatorio, criarRng, hashTexto } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { aplicarEfeito } from '../combat/efeitos';
import { indiceDaZona } from '../modos/regras-por-zona';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { construirEfeito } from '../combat/registro-efeitos';
import { vivo, type Entidade } from '../entities/entidade';
import { emCombate } from '../progression/buffs';
import { passavel } from '../world/fase';
import { ehDeAcampamento, fogoAceso, PREFIXO_ACAMPAMENTO } from '../world/fogo-aceso';
import { novoObjeto } from '../world/objeto-novo';
import { emPassagem } from '../world/passagem';
import { emRefugio, pertoDoSpawnDaVila } from '../world/refugio';

const chebyshev = (a: Celula, b: Celula) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** A chave do dono gravada no `ref` dos objetos do acampamento. */
export const donoDoAcampamento = (o: Pick<ObjetoNoMundo, 'ref'>): string => (o.ref ?? '').slice(PREFIXO_ACAMPAMENTO.length);

function livre(estado: EstadoJogo, ctx: ContextoSimulacao, c: Celula): boolean {
  const f = ctx.fase;
  return passavel(f, c.x, c.y) && !pertoDoSpawnDaVila(f, c.x, c.y) && !emRefugio(f, c.x, c.y) && !emPassagem(f, c.x, c.y) && !estado.objetos.some((o) => o.x === c.x && o.y === c.y);
}

const VIZINHAS: readonly Celula[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: -1 }];

/**
 * Monta o acampamento de `dono` perto de `e`: a fogueira (apagada, `valor` 0) e a caixa ao lado. Um segundo acampamento na região é recusado. Devolve false fora do exterior, na vila ou sem lugar.
 */
export function montarAcampamento(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dono: string, saida: EventoSimulacao[], nivelFogueira = e.nivel): boolean {
  if (!ctx.modo.acampamento || !ctx.fase.exterior || emRefugio(ctx.fase, e.x, e.y)) return false;
  const ref = `${PREFIXO_ACAMPAMENTO}${dono}`;
  const zona = ctx.modo.zonas;
  if (estado.objetos.some(o => o.ref === ref && (!zona || indiceDaZona(zona, o.x, o.y) === indiceDaZona(zona, e.x, e.y)))) return false;
  const mesmaZona = (c: Celula) => !zona || indiceDaZona(zona, c.x, c.y) === indiceDaZona(zona, e.x, e.y);
  const centros = [{ x: e.x, y: e.y }, ...VIZINHAS.map(d => ({ x: e.x + d.x, y: e.y + d.y }))];
  for (const totem of centros) {
    if (!mesmaZona(totem) || !livre(estado, ctx, totem)) continue;
    const eixo = VIZINHAS.find(d => [1, -1].every(sinal => {
      const c = { x: totem.x + sinal * d.x, y: totem.y + sinal * d.y };
      return mesmaZona(c) && livre(estado, ctx, c);
    }));
    if (!eixo) continue;
    const fogo = { x: totem.x + eixo.x, y: totem.y + eixo.y };
    const caixa = { x: totem.x - eixo.x, y: totem.y - eixo.y };
    const id = `acamp${String(estado.tick)}_${e.id}`;
    estado.objetos.push(novoObjeto(id, 'fogueira', fogo.x, fogo.y, { ref, valor: 0, nivelFogueira, protecao: { circulo: true, selos: [] } }));
    estado.objetos.push(novoObjeto(`${id}_totem`, 'totem_acampamento', totem.x, totem.y, { ref }));
    estado.objetos.push(novoObjeto(`${id}_caixa`, 'caixa_acampamento', caixa.x, caixa.y, { ref }));
    saida.push({ t: 'acampamentoMontado', nivelFogueira, totemDx: totem.x - fogo.x, totemDy: totem.y - fogo.y, caixaDx: caixa.x - fogo.x, caixaDy: caixa.y - fogo.y, dono, tick: estado.tick, id: e.id, objetoId: id, x: fogo.x, y: fogo.y });
    return true;
  }

  return false;
}

/** Acende a fogueira de acampamento até o próximo amanhecer, pagando três feixes. */
/** D-217: `gastar` paga a lenha (o totem usa a mochila e o baú da party; o resto, só a mochila). */
export function acenderAcampamento(estado: EstadoJogo, ctx: ContextoSimulacao, o: ObjetoNoMundo, saida: EventoSimulacao[], ator: Entidade, gastar?: (unidades: number) => boolean): boolean {
  const lenha = ctx.balance.mundo.acampamento.lenhaPorNoite;
  if (o.valor !== 0 || !ator.bolsa || !(gastar ? gastar(lenha) : gastarMaterial(ator.bolsa, 'lenha', lenha))) return false;
  delete o.magiaFogueira;
  o.valor = ctx.modo.amanhecerTick ?? estado.tick + ticksDe(ctx.balance.mundo.ciclo.minutos.noite * 60_000);
  saida.push({ t: 'acampamentoAceso', tick: estado.tick, objetoId: o.objetoId, dono: donoDoAcampamento(o), x: o.x, y: o.y, ateTick: o.valor });
  return true;
}

/** A fogueira de acampamento apagada: pode receber uma nova carga de lenha. */
export const apagadaDeAcampamento = (o: ObjetoNoMundo, tick: number): boolean => o.tipo === 'fogueira' && ehDeAcampamento(o) && !fogoAceso(o, tick);

/**
 * Etapa do tick: a skill de fogo mirada perto de uma fogueira de acampamento apagada (ou lançada por quem está ao lado
 * dela) a acende.
 */
export function processarAcampamentos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[], inicio: number): void {
  if (!ctx.modo.acampamento) return;
  let apagada = false;
  for (const o of estado.objetos) {
    if (o.tipo !== 'fogueira') continue;
    if (o.magiaFogueira === 'revelar') revelarNaFogueira(estado, ctx, o);
    if (apagadaDeAcampamento(o, estado.tick)) apagada = true;
  }
  if (!apagada) return;
  const raio = ctx.balance.mundo.acampamento.raioFogo;
  const fim = saida.length;
  for (let i = inicio; i < fim; i++) {
    const ev = saida[i];
    if (ev?.t !== 'acaoIniciada' || resolverHabilidade(ctx, ev.chave)?.elemento !== 'fogo') continue;
    const ator = estado.entidades.find((x) => x.id === ev.atorId);
    for (const o of estado.objetos) {
      if (!apagadaDeAcampamento(o, estado.tick)) continue;
      const mirou = Math.hypot(o.x - ev.alvoX, o.y - ev.alvoY) <= raio;
      if (ator && (mirou || chebyshev(ator, o) <= 1)) { acenderAcampamento(estado, ctx, o, saida, ator); break; }
    }
  }
}

/**
 * A conferência a cada segundo (pela sala, com a noite): quem descansa perto do fogo aceso à noite, vivo, fora de combate
 * e sem se mexer, recupera vida e mana e soma o tempo no efeito `descansado`; ao clarear, quem descansou o bastante
 * troca o `descansado` pelo bônus do amanhecer. O fogo de acampamento aceso à noite chama monstros (`nascerPerto`).
 */
export function conferirAcampamentos(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  escuro: number,
  nascerPerto: (centro: Celula, de: number, ate: number, id: string) => boolean,
  naZona: (c: Celula) => boolean = () => true,
): void {
  const a = ctx.balance.mundo.acampamento;
  const noite = escuro >= a.noiteDesde;
  const fogos = estado.objetos.filter((o) => o.tipo === 'fogueira' && ehDeAcampamento(o) && naZona(o) && fogoAceso(o, estado.tick));
  // D-217: as barracas da party. Quem interage com a própria, fora de combate, dorme: descansa como junto ao fogo
  // (de dia também) e o estudo de skill anda mais depressa.
  const barracas = estado.objetos.filter((o) => o.tipo === 'barraca_acampamento' && naZona(o));
  const tick = estado.tick;
  for (const e of estado.entidades) {
    if (!naZona(e) || !vivo(e) || e.controlador === 'ia' || e.arquetipo !== 'jogador') continue;
    const dorme = !!e.sono && barracas.some(o => o.objetoId === e.sono?.objetoId && chebyshev(o, e) === 0) && e.caminho.length === 0 && !emCombate(estado, ctx, e);
    if (dorme) {
      e.hp = Math.min(e.hpMax, e.hp + Math.ceil((e.hpMax * a.curaPctPorS) / 100));
      e.mana = Math.min(e.manaMax, e.mana + Math.ceil((e.manaMax * a.curaPctPorS) / 100));
    }
    const marca = e.efeitos.find((f) => f.tipo === 'descansado');
    if (!noite) {
      if (!marca) continue;
      e.efeitos = e.efeitos.filter((f) => f !== marca);
      if (marca.valor >= a.descansoMinS) aplicarEfeito(estado, ctx, e, construirEfeito('bonus_dano', { duracaoMs: a.bonusMin * 60_000, pct: a.bonusDanoPct }), { id: e.id, x: e.x, y: e.y }, null, []);
      continue;
    }
    if (!dorme && (!fogos.some((o) => chebyshev(o, e) <= a.raioDescanso) || emCombate(estado, ctx, e) || e.caminho.length > 0)) continue;
    if (!dorme) {
      e.hp = Math.min(e.hpMax, e.hp + Math.ceil((e.hpMax * a.curaPctPorS) / 100));
      e.mana = Math.min(e.manaMax, e.mana + Math.ceil((e.manaMax * a.curaPctPorS) / 100));
    }
    if (marca) {
      marca.valor += 1;
      marca.ateTick = tick + ticksDe(a.marcaMin * 60_000);
    } else {
      e.efeitos.push({ tipo: 'descansado', ateTick: tick + ticksDe(a.marcaMin * 60_000), origemId: e.id, valor: 1, pct: 0, proximoTick: 0, interno: null, ref: null, inicioTick: tick, acumulos: 1 });
    }
  }
  if (!noite) return;
  for (const o of fogos) {
    if (o.magiaFogueira === 'afastar') continue;
    const atrai = o.magiaFogueira === 'atrair';
    const rng = criarRng(hashTexto(`${o.objetoId}/atrai/${String(tick)}`));
    if (aleatorio(rng) * 100 * 60 >= a.atraiChancePorMinPct * (atrai ? a.magias.atracaoMult : 1)) continue;
    nascerPerto(o, a.atraiDistancia[0], atrai ? a.magias.raioAtracao : a.atraiDistancia[1], `${o.objetoId}:${String(tick)}`);
  }
}
