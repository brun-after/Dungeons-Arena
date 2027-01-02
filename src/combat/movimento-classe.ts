import { observarRecuo } from './perfuracao-placas';
import { impulso as impulsoAtual } from './guerreiro/estado';
import { balancoDaCorda } from './balanco';
import { desembarcar, NEVOA_PULSO_MS, protegerPassageiro } from './viagem-nevoa';
import { soltarComImpulso } from './mira';
import { explosao } from './alquimista/impactos';
// Marco 40 (13/11/2026, D-164): o movimento da classe. Cada classe tem três mecânicas (data/movimentos.json), uma
// ativa por vez: o Shift usa a ativa e o G troca entre as liberadas (todas desde o nível 1, D-167). Sem dano direto.
// A primeira de cada classe é a de longa distância: o Voo Arcano do Mago, a Tirolesa do Arqueiro, o Salto de Guerra
// do Guerreiro, a Forma de Névoa do Necromante e o Lobo do Aventureiro.
// Ajuste de 13/11/2026 (D-164): o limite é de espaço e de tempo, não de força. Todo alcance cresce com o nível
// (`crescimento` células a cada 10 níveis: 10 a 20 nas de longa distância). Os modos de viagem (voo, montaria, névoa,
// marcha) duram o tempo que a entidade levaria para andar esse alcance na velocidade de agora, sem o bônus;
// com o bônus (`viagemPct`) cobrem mais. Atacar ou ser atingido tira o bônus até o modo acabar. Não há outro limite.
// Marco 40 (14/11/2026, D-168): as que miram (a Arremetida, o Posto dos Mortos) vão ao ponto pedido; o Acelerar
// substitui o Piscar; a Âncora tem duas ativações (o totem; a volta, com o eco a partir do 30); o Posto tem duas ativações (deixa o servo no ponto, depois troca); os marcos elementais levam a
// ponta do eneágono de quem usa (movimento-extras.ts); a névoa leva todos os servos em anel; o companheiro do
// Aventureiro precisa estar perto para montar e fica onde a viagem acabar.
// O Druida combina Corrida astral, Salto duplo e Travessia selvagem em druida/movimento-forma.ts.

import { criarInimigo } from '../entities/fabrica';
import { tornarInvocacao, vagasDeNpc } from './efeitos-fluxo';
import { criarTrampolim, processarTrampolins, quicarDeNovo, trajetoriaDoSalto } from './trampolim';
import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { lerMovimentos, parametros, TIPOS_MOVIMENTO, type MovimentoDaClasse, type ParametrosMovimento, type TipoMovimento } from './movimentos-dados';
export { lerMovimentos, parametros, TIPOS_MOVIMENTO, type MovimentoDaClasse, type ParametrosMovimento, type TipoMovimento };
import { buscarEntidade } from '../core/estado';
import { escolher } from '../core/rng';
import { posicionar, renovarSeguimento, vivo, type Entidade, type ModoDeMovimento } from '../entities/entidade';
import { fatorDeRecargaDasPecas } from './efeitos-de-peca';
import { podeFerir } from '../modos/relacao';
import { emCombate } from '../progression/buffs';
import { aplicarEfeito } from './efeitos';
import { avancar, teleportar, terrenoParaDeslocamento } from './efeitos-instantaneos';
import { chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { construirEfeito } from './registro-efeitos';
import { comecarDeslize, largarSeguirNoRecuo } from './deslize';
import { alternarAltura, atravessarVortice, TIPOS_DO_ARTIFICE, usarMovimentoDoArtifice } from './movimento-artifice';
import { estenderEspelho, lugarDoEspelho } from './linha-do-espelho';
import { sairDoVeu, TIPOS_ALQUIMICOS, usarMovimentoAlquimico } from './movimento-alquimista';
import { corpoCabe } from '../world/corpo';
import { passavel } from '../world/fase';
import { rumoPretendido, velocidadeDeViagem } from '../world/movimento';
import { armadilhaDoRecuo, assentarServo, deixarEco, estenderVoo, levarServosNaNevoa, pontaDaAfinidade, processarCirculos, servosDaNevoa, tocarEmVolta } from './movimento-extras';
import { animalAstral, bonusDaDisparada, continuarSalto, iniciarSaltoDruida } from './druida/movimento-forma';
import { premiar, trocarIsco, prepararFuga, conferirFuga } from './dominio-mortos';
import { carregarNaAncora, descarregar } from './sobrecarga';
import { acaoDoPosto, liberarTravessia, processarTravessia, servoDoPosto } from './posto-dos-mortos';

/** Os modos que dão o bônus de viagem (e o perdem ao atacar ou ser atingido). */
const VIAGEM: readonly ModoDeMovimento['tipo'][] = ['voo', 'nevoa', 'marcha'];
const classeDe = (e: Entidade) => e.bolsa?.classeId ?? e.classeId ?? '';

/** As mecânicas que a entidade já tem (pelo nível). */
export function movimentosLiberados(ctx: ContextoSimulacao, e: Entidade): MovimentoDaClasse[] {
  return (ctx.conteudo.movimentos.get(classeDe(e)) ?? []).filter((m) => m.nivel <= e.nivel);
}

/** O alcance no nível: o do nível 1 mais `crescimento` a cada 10 níveis (10 a 20 nas de longa distância). */
export function alcanceNoNivel(p: ParametrosMovimento, nivel: number): number {
  return p.alcance + Math.floor(Math.floor(Math.min(100, Math.max(1, nivel)) / 10) * p.crescimento);
}
export function distanciasDoAcelerar(ctx: ContextoSimulacao, nivel: number) {
  const b = ctx.balance.movimentoClasse.acelerar;
  const passo = Math.floor(nivel / Math.max(1, b.aproximaPorNiveis));
  return { perto: Math.max(0, b.distanciaMin - passo), longe: b.distanciaMax + passo };
}

export function movimentoAtivo(ctx: ContextoSimulacao, e: Entidade): MovimentoDaClasse | null {
  const liberados = movimentosLiberados(ctx, e);
  return liberados.find((m) => m.id === e.movimentoClasse?.ativo) ?? liberados[0] ?? null;
}

/** D-172: os movimentos nos botões, na ordem: o principal (Shift) e os outros da recarga menor para a maior (V e X, D-186). */
export function movimentosDosBotoes(ctx: ContextoSimulacao, e: Entidade): MovimentoDaClasse[] {
  const liberados = movimentosLiberados(ctx, e);
  const principal = liberados.find((m) => m.principal);
  const resto = liberados.filter((m) => m !== principal).sort((a, b) => a.base.recargaMs - b.base.recargaMs);
  return principal ? [principal, ...resto] : resto;
}
const ehPrincipal = (m: MovimentoDaClasse): boolean => m.principal;

const modo = (e: Entidade): ModoDeMovimento | undefined => e.movimentoClasse?.modo;
/** Voando ou no meio do salto: fora do alcance do que está no chão (armadilhas, rastros, campos, golpes de perto). */
export const noAr = (e: Entidade): boolean => modo(e)?.tipo === 'voo' || modo(e)?.tipo === 'salto';
/** Quem atravessa os corpos (a tirolesa, a névoa, o salto). */
export const atravessaCorpos = (e: Entidade): boolean => !!e.movimentoClasse?.passageiroDe || ['tirolesa', 'nevoa', 'salto', 'vestido'].includes(modo(e)?.tipo ?? '') || modo(e)?.atravessa === true; // D-215: o Véu escorre; D-223: a Disparada do falcão e do tatu
export const naTirolesa = (e: Entidade): boolean => modo(e)?.tipo === 'tirolesa';
export const noSalto = (e: Entidade): boolean => modo(e)?.tipo === 'salto';

function terminar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const mc = e.movimentoClasse;
  const m = mc?.modo;
  if (!m) return;
  delete mc.modo;
  const tick = estado.tick;
  if (m.id === 'chegada' && m.ponta && e.acao?.habilidadeId === e.ataqueBasico) {
    mc.tiroElemental = { ponta: m.ponta, ateTick: e.acao.lancamentoTick + 1 };
  }
  // D-251 (26/12/2026): a camuflagem agora é só a da poção (progression/pocoes.ts).
  if (m.tipo === 'camuflado') e.invisivelAteTick = Math.min(e.invisivelAteTick, tick);
  if (m.tipo === 'nevoa') {
    if (!m.semBuff) conferirFuga(estado, e);
    else if (e.dominioMortos) delete e.dominioMortos.fuga;
    sairDaNevoa(estado, ctx, e);
  }
  if (m.tipo === 'vestido') sairDoVeu(estado, ctx, e, m, saida); // Marco 60 (D-215): a emboscada pelo chão.
  // Só o uso pago ativa os efeitos das peças. Os quiques no chão não são novos usos da classe.
  if (m.trampolim === undefined || m.saltoInicial) saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'fim' });
}

/**
 * D-168: a névoa acaba para todos de uma vez: sai a proteção dela (o escudo amarelo não pisca ao reaparecer) e o servo
 * que ficou dentro de uma parede volta para junto do Necromante.
 */
function sairDaNevoa(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): void {
  const limite = estado.tick + ticksDe(NEVOA_PULSO_MS * 2);
  const daNevoa = (q: Entidade) => {
    q.efeitos = q.efeitos.filter((f) => !(f.origemId === e.id && (f.tipo === 'imune_dano' || f.tipo === 'acelerado') && f.ateTick <= limite));
  };
  daNevoa(e);
  for (const s of estado.entidades) {
    if (s.movimentoClasse?.passageiroDe === e.id) desembarcar(s);
    if (s.invocacao?.donoId !== e.id || s.invocacao.nevoaAteTick === undefined) continue;
    daNevoa(s);
    assentarServo(ctx, s, e);
  }
}

/** Só uma soltura voluntária na parte dourada do arco concede Mira. */
export function fimDaTirolesa(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[], soltou = false): void {
  const m = modo(e);
  if (m?.tipo !== 'tirolesa') return;
  if (soltou && m.id === 'chegada' && balancoDaCorda(m).impulso) soltarComImpulso(ctx, e, estado.tick);
  terminar(estado, ctx, e, saida);
}

/** O salto chegou: atordoa os inimigos em volta da queda. */
export function fimDoSalto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  if (!noSalto(e)) return;
  const m = modo(e);
  if (m?.saltosV !== undefined) {
    if (continuarSalto(estado, ctx, e, m, saida)) return;
    terminar(estado, ctx, e, saida);
    const mc = e.movimentoClasse;
    if (mc && m.astral && m.fimAstral !== undefined && m.fimAstral > estado.tick) {
      mc.ativo = 'disparada';
      mc.modo = { tipo: 'marcha', id: mc.ativo, desdeTick: estado.tick, ateTick: m.fimAstral, astral: m.astral, atravessa: true, ...(m.ponta && { ponta: m.ponta }), ...(e.formaCorpo && { forma: e.formaCorpo }) };
    }
    return;
  }
  const ponta = m?.ponta;
  terminar(estado, ctx, e, saida);
  if (m?.id === 'vestir_filo') {
    if (m.trampolim !== undefined && !m.velocidade) quicarDeNovo(estado, ctx, e, m);
    else if (m.trampolim === undefined || m.saltoInicial) explosao(estado,ctx,e,e,{a:'fulminato'},2,0.65,saida);
    return;
  }
  const s = ctx.balance.movimentoClasse.salto;
  const raio = s.raio;
  for (const o of estado.entidades) {
    if (o === e || !vivo(o) || chebyshev(o, e) > raio || !podeFerir(e, o, ctx.modo)) continue;
    aplicarEfeito(estado, ctx, o, construirEfeito('atordoar', { duracaoMs: s.atordoarMs }), { id: e.id, x: e.x, y: e.y }, null, saida);
  }
  // D-168: no marco elemental, a queda leva a ponta do Guerreiro (o Físico, dano bruto).
  if (ponta) tocarEmVolta(estado, ctx, e, { x: e.x, y: e.y }, s.raio, ponta, saida);
}

/**
 * Gasta uma carga (cada carga volta `recargaMs` depois); false se nenhuma está pronta. D-172: em combate, os movimentos
 * que não são o principal recarregam mais devagar (`recargaEmCombatePct`).
 */
function gastarCarga(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, m: MovimentoDaClasse, p: ParametrosMovimento): boolean {
  const mc = (e.movimentoClasse ??= { ativo: m.id, cargas: {} });
  const prontas = (mc.cargas[m.id] ?? []).filter((t) => t > estado.tick);
  if (prontas.length >= Math.max(1, p.cargas)) return false;
  // Marco 46 (D-189): as perneiras encurtam a recarga.
  const fator = (!ehPrincipal(m) && emCombate(estado, ctx, e) ? ctx.balance.movimentoClasse.recargaEmCombatePct / 100 : 1) * fatorDeRecargaDasPecas(ctx, e);
  mc.cargas[m.id] = [...prontas, estado.tick + ticksDe(p.recargaMs * fator)];
  renovarSeguimento(e);
  return true;
}

/** G: a próxima mecânica liberada (desfaz o modo em curso). */
export function trocarMovimento(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const liberados = movimentosLiberados(ctx, e);
  if (modo(e)?.tipo === 'vortice' || liberados.length === 0 || noSalto(e) || naTirolesa(e)) return;
  const atual = movimentoAtivo(ctx, e);
  const i = atual ? liberados.indexOf(atual) : -1;
  const proximo = liberados[(i + 1) % liberados.length];
  if (!proximo) return;
  if (modo(e)?.tipo === 'voo') pousar(estado, ctx, e);
  terminar(estado, ctx, e, saida);
  (e.movimentoClasse ??= { ativo: proximo.id, cargas: {} }).ativo = proximo.id;
  saida.push({ t: 'movimentoClasse', tick: estado.tick, id: e.id, mov: proximo.id, fase: 'ativo' });
}

/** Para onde a mecânica vai: o ponto mirado, o rumo pedido, o de quem anda ou para onde olha. */
export function rumoDoMovimento(e: Entidade, dx?: number, dy?: number, alvo?: Celula): { dx: number; dy: number } {
  if (alvo && (alvo.x !== e.x || alvo.y !== e.y)) return rumoDoMovimento(e, alvo.x - e.px, alvo.y - e.py);
  const [ux, uy] = dx !== undefined && dy !== undefined && (dx !== 0 || dy !== 0) ? [dx, dy] : e.direcao !== 'parado' && (e.rumoX !== 0 || e.rumoY !== 0) ? [e.rumoX, e.rumoY] : RUMOS[e.olhando ?? 'S'];
  const n = Math.hypot(ux, uy) || 1;
  return { dx: ux / n, dy: uy / n };
}
const RUMOS: Record<NonNullable<Entidade['olhando']>, [number, number]> = { N: [0, -1], NE: [1, -1], E: [1, 0], SE: [1, 1], S: [0, 1], SO: [-1, 1], O: [-1, 0], NO: [-1, -1] };

/**
 * Marco 53 (D-203): o rumo para longe do inimigo mais perto que persegue `e` (ou que `e` tem como alvo), a até
 * `movimentoClasse.fugaRaio` células; null sem ninguém (o recuo usa o "para trás" de sempre).
 */
function rumoDeFuga(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): { dx: number; dy: number } | null {
  let perto: Entidade | null = null;
  let menor = ctx.balance.movimentoClasse.fugaRaio + 1;
  for (const o of estado.entidades) {
    if (o === e || !vivo(o) || !podeFerir(e, o, ctx.modo)) continue;
    if (o.ia?.alvoId !== e.id && e.alvoSelecionado !== o.id) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y);
    if (d < menor && d > 0) {
      menor = d;
      perto = o;
    }
  }
  return perto ? { dx: (e.x - perto.x) / menor, dy: (e.y - perto.y) / menor } : null;
}

/** A célula a `n` células no rumo. */
const aFrente = (e: Entidade, r: { dx: number; dy: number }, n: number) => ({ x: Math.round(e.x + r.dx * n), y: Math.round(e.y + r.dy * n) });
const cabeAli = (ctx: ContextoSimulacao, x: number, y: number) => passavel(ctx.fase, Math.round(x), Math.round(y)) && corpoCabe(ctx.fase, x, y, ctx.balance.movimento.raioCorpo);

/** O voo acabou em cima de um telhado: desce na célula livre mais perto. */
function pousar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): void {
  if (cabeAli(ctx, e.px, e.py) && passavel(ctx.fase, e.x, e.y)) return;
  for (let r = 1; r <= 12; r++) {
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || !cabeAli(ctx, e.x + i, e.y + j)) continue;
        posicionar(e, e.x + i, e.y + j);
        e.waypoints = [];
        e.caminho = [];
        return;
      }
    }
  }
}

/** Quantos ticks o modo de viagem dura: o tempo de andar o alcance na velocidade de agora, sem o bônus. */
function duracaoDaViagem(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, celulas: number): number {
  const vel = Math.max(0.5, velocidadeDeViagem(quem, estado, ctx));
  return Math.max(1, ticksDe((celulas / vel) * 1000));
}

/** A célula mirada, puxada na linha até o alcance quando passa dele. */
function noAlcance(e: Entidade, c: Celula, alcance: number): Celula {
  const d = chebyshev(e, c);
  if (d <= alcance || d === 0) return c;
  const k = alcance / d;
  return { x: e.x + Math.round((c.x - e.x) * k), y: e.y + Math.round((c.y - e.y) * k) };
}

/**
 * 15/11/2026: as células a mais do Salto de Guerra. Parado, 0; correndo (a Marcha de Guerra, ainda com o bônus), de 1 até
 * `extensao` conforme o tempo, com a metade da duração da corrida já dando tudo; no fim da Arremetida, tudo.
 */
function extensaoDoSalto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, atual: ModoDeMovimento | undefined): number {
  const s = ctx.balance.movimentoClasse.salto;

  if (atual?.tipo !== 'marcha' || atual.semBuff || atual.ateTick === undefined) return 0;
  const total = Math.max(1, atual.ateTick - atual.desdeTick);
  const fracao = Math.min(1, (estado.tick - atual.desdeTick) / total / Math.max(0.01, s.corridaMetadePct / 100));
  return Math.min(s.extensao, Math.max(1, Math.round(1 + (s.extensao - 1) * fracao)));
}

/** Shift: usa (ou desfaz) a mecânica ativa. `alvo`: o ponto mirado (as que miram). */
export function usarMovimento(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[], dx?: number, dy?: number, alvo?: Celula, botao?: number): void {
  // D-172: cada movimento tem o próprio botão; usar um o torna o ativo (o que estava em curso acaba).
  const m = botao === undefined ? movimentoAtivo(ctx, e) : (movimentosDosBotoes(ctx, e)[botao] ?? null);
  if (!m || !vivo(e) || m.id === 'posturas') return;
  const p = parametros(m, e.nivel);
  const alcance = alcanceNoNivel(p, e.nivel);
  const tick = estado.tick;
  const recusar = (motivo: string) => { saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'recusado', motivo }); };
  const atual = modo(e);
  // Em voo, o movimento principal muda de função mesmo com o Vórtice em recarga.
  if (atual?.jetpack && m.tipo === 'vortice') {
    alternarAltura(estado, ctx, e, saida);
    return;
  }
  if (atual?.tipo === 'vortice' || atual?.trampolim !== undefined) return;
  if (atual?.tipo === 'voo' && m.tipo === 'voo') {
    descarregar(estado, ctx, e, null, false, saida);
    return;
  }
  const acaoPosto = m.tipo === 'posto' ? acaoDoPosto(estado, e, p.postos) : null;
  if (m.tipo === 'posto' && !acaoPosto) { recusar('sem_servo_posto'); return; }
  if (m.forma === 'salto' || m.forma === 'esquiva') {
    iniciarSaltoDruida(estado, ctx, e, m, rumoDoMovimento(e, dx, dy, alvo), alcance, () => gastarCarga(estado, ctx, e, m, p), recusar, saida);
    return;
  }
  if (atual?.tipo === 'tirolesa' && atual.id === 'chegada' && m.id === atual.id) {
    fimDaTirolesa(estado, ctx, e, saida, true);
    return;
  }
  if (atual && (atual.tipo === 'salto' || atual.tipo === 'tirolesa')) return;
  // 15/11/2026: lido antes de a corrida acabar (usar o salto encerra a marcha).
  const extensao = m.tipo === 'salto' ? extensaoDoSalto(estado, ctx, e, atual) : 0;
  const mc = (e.movimentoClasse ??= { ativo: m.id, cargas: {} });
  const ancora = mc.ancora && mc.ancora.ateTick > tick ? mc.ancora : undefined;
  // Fincar o totem no ar mantém o voo ativo, mesmo sobre um telhado. Voltar ainda exige pousar.
  const fincarEmVoo = atual?.tipo === 'voo' && m.tipo === 'ancora' && !ancora;
  const remanejarEmVoo = atual?.jetpack && m.tipo === 'remanejar';
  if (!remanejarEmVoo && !fincarEmVoo && !(atual?.tipo === 'voo' && m.tipo === 'acelerar')) {
    if (atual?.tipo === 'voo' && !cabeAli(ctx, e.px, e.py)) { recusar('pouso'); return; }
    mc.ativo = m.id;
    // Os modos de viagem desligam no mesmo botão.
    if (atual && atual.id === m.id) {
      terminar(estado, ctx, e, saida);
      return;
    }
    if (atual?.tipo === 'voo') pousar(estado, ctx, e);
    if (atual) terminar(estado, ctx, e, saida);
  }
  // D-168: a ponta do eneágono de quem usa, a partir do marco elemental da mecânica.
  const ponta = p.elemental > 0 ? pontaDaAfinidade(ctx, e, tick) : undefined;
  const iniciar = (tipo: ModoDeMovimento['tipo'], extra: Partial<ModoDeMovimento> = {}) => {
    mc.modo = { tipo, id: m.id, desdeTick: tick, ...(ponta && { ponta }), ...extra };
    saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio', ...(ponta && { ponta }) });
  };
  const r = rumoDoMovimento(e, dx, dy, alvo);
  // Marco 60 (05/12/2026, D-215): os movimentos do Alquimista (combat/movimento-alquimista.ts).
  const ferramentas = { gastar: () => gastarCarga(estado, ctx, e, m, p), recusar, iniciar, destino: noAlcance(e, alvo ?? aFrente(e, r, alcance), alcance), mira: alvo ?? null, rumo: r };
  if (TIPOS_ALQUIMICOS.includes(m.tipo)) {
    usarMovimentoAlquimico(estado, ctx, e, m, p, alcance, { ...ferramentas, gastar: () => {
      if (!ferramentas.gastar()) return false;
      (e.perfuracao ??= {}).janelaAte = tick + ticksDe(2000);
      return true;
    } }, saida);
    return;
  }
  // Marco 63 (23/12/2026, D-239): os do Artífice (combat/movimento-artifice.ts).
  if (TIPOS_DO_ARTIFICE.includes(m.tipo)) { usarMovimentoDoArtifice(estado, ctx, e, m, p, ferramentas, saida); return; }
  switch (m.tipo) {
    case 'voo':
    case 'marcha':
    case 'nevoa': {
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      const tipo = m.tipo;
      const duracao = duracaoDaViagem(estado, ctx, e, alcance);
      const daForma = m.forma === 'disparada' ? { astral: animalAstral(ctx, e), atravessa: true, ...(e.formaCorpo && { forma: e.formaCorpo }) } : {};
      if (m.forma === 'disparada' && e.seguindo?.andando) { e.waypoints = []; e.caminho = []; delete e.seguindo; }
      iniciar(tipo, { ateTick: tick + duracao, ...(m.pesada && { pesada: true }), ...daForma });
      if (m.id === 'marcha_de_guerra') (e.perfuracao ??= {}).janelaAte = tick + ticksDe(3000);
      if (tipo === 'voo' && mc.modo) {
        mc.modo.duracaoVoo = duracao;
        estenderVoo(e, ctx, tick);
      }
      // D-170: a névoa leva a cor da afinidade no rastro (só desenho).
      const viagem = mc.modo;
      if (tipo === 'nevoa' && viagem) viagem.ponta = pontaDaAfinidade(ctx, e, tick);
      if (tipo === 'nevoa') {
        prepararFuga(estado, e);
        // D-168: a névoa leva todos os servos (os do posto ficam), em volta do Necromante, até o fim.
        for (const s of servosDaNevoa(estado, e)) if (s.invocacao) s.invocacao.nevoaAteTick = tick + duracao;
        protegerNaNevoa(estado, ctx, e, saida);
      }
      return;
    }
    case 'posto': {
      if (acaoPosto === 'trocar') {
        trocarComPosto(estado, ctx, e, p, saida);
        return;
      }
      if (!vagasDeNpc(estado, ctx)) { recusar('limite'); return; }
      const c = noAlcance(e, alvo ?? aFrente(e, r, alcance), alcance);
      if (!cabeAli(ctx, c.x, c.y)) { recusar('bloqueado'); return; }
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      deixarNoPosto(estado, ctx, e, c, p, saida);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
      return;
    }
    case 'salto': {
      if (m.id === 'vestir_filo') {
        if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
        const rumo = dx || dy || alvo ? r : rumoPretendido(e);
        iniciar('salto', criarTrampolim(estado, ctx, e, p, alcance + extensao, rumo));
        return;
      }
      const destino = trajetoriaDoSalto(estado, ctx, e, r, alcance, extensao);
      if (!destino) { recusar('bloqueado'); return; }
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      e.waypoints = [];
      e.caminho = [];
      if (m.id === 'salto_de_guerra' && e.guerreiro) e.guerreiro.impulso = impulsoAtual(e, tick);
      iniciar('salto', destino);
      return;
    }
    case 'tirolesa':
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      e.waypoints = [];
      e.caminho = [];
      iniciar('tirolesa', { comprimentoCorda: alcance, rumoX: r.dx, rumoY: r.dy, restante: alcance, velocidade: p.velocidade });
      return;
    case 'espelho': {
      // D-251 (26/12/2026): a faixa que dobra os projéteis (combat/linha-do-espelho.ts). Encostado numa parede, ela recua.
      const lugar = lugarDoEspelho(estado, ctx, e, { lutando: emCombate(estado, ctx, e), pedido: dx || dy ? r : null, fuga: rumoDeFuga(estado, ctx, e), frente: r });
      const livre = passavel(ctx.fase, Math.round(e.px + lugar.rumo.dx * lugar.distancia), Math.round(e.py + lugar.rumo.dy * lugar.distancia));
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      mc.linha = estenderEspelho(ctx, e, lugar.rumo, livre ? lugar.distancia : lugar.distancia / 2, tick, p.duracaoMs);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
      return;
    }
    case 'avanco':
    case 'recuo':
    case 'teleporte': {
      // Marco 53 (22/11/2026, D-203): perseguido, o recuo foge de quem persegue (fugindo de costas para o inimigo, o
      // "para trás" do rumo levava para cima dele).
      const rumo = m.tipo === 'recuo' ? (rumoDeFuga(estado, ctx, e) ?? { dx: -r.dx, dy: -r.dy }) : r;
      // D-168: a Arremetida vai no rumo do ponto mirado.
      const destino = m.tipo === 'teleporte' && alvo ? noAlcance(e, alvo, alcance) : aFrente(e, rumo, alcance);
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      const { x, y } = e;
      const ok = m.tipo === 'teleporte' ? teleportar(estado, ctx, e, destino) : avancar(estado, ctx, e, destino, alcance);
      if (!ok) { recusar('bloqueado'); return; }
      const causa = m.tipo === 'teleporte' ? 'teleporte' : m.tipo === 'recuo' ? 'recuo' : 'avanco';
      saida.push({ t: 'deslocado', tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa });
      // 14/11/2026 (D-171): o corpo respeita a animação do deslize; o recuo larga o seguir alvo de quem ficou para trás.
      comecarDeslize(ctx, e, tick, causa, x, y);
      if (m.tipo === 'recuo') largarSeguirNoRecuo(estado, ctx, e, rumo);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio', ...(ponta && { ponta }) });
      if (m.tipo === 'recuo') {
        mc.recuoTick = tick;
        observarRecuo(estado, ctx, e, x, y);
      }
      if (m.tipo === 'avanco') mc.avancoAteTick = Math.max(tick, e.deslize?.ateTick ?? tick);
      if (m.tipo === 'recuo' && p.armadilha > 0) armadilhaDoRecuo(estado, ctx, e, { x, y }, pontaDaAfinidade(ctx, e, tick), saida);
      return;
    }
    case 'ancora': {
      // D-168: a 1ª ativação finca o totem (o ponto de volta); a 2ª, perto dele, volta para lá, deixando um rastro da ponta
      // do Mago (à vista de todos até o marco do eco; depois, só dele e dos aliados) e, no marco, o eco de isca.
      if (!ancora) {
        const c = fincarEmVoo && alvo ? alvo : e;
        if (fincarEmVoo) {
          if (Math.hypot(e.px - c.x, e.py - c.y) > alcance + 0.5) { recusar('ancora_longe'); return; }
          if (!terrenoParaDeslocamento(estado, ctx, e, c.x, c.y) || !cabeAli(ctx, c.x, c.y)) { recusar('bloqueado'); return; }
        }
        if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
        mc.ancora = { x: c.x, y: c.y, ateTick: tick + ticksDe(p.duracaoMs), raio: alcance };
        saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
        return;
      }
      // D-170: o alcance é um círculo de verdade (o mesmo desenhado no chão). 12/12/2026: pela posição contínua do corpo
      // e com a borda do anel (raio + 0,5); pela célula ocupada, a volta era recusada com o Mago ainda dentro do anel.
      if (Math.hypot(e.px - ancora.x, e.py - ancora.y) > alcance + 0.5) { recusar('ancora_longe'); return; }
      const { x, y } = e;
      if (!teleportar(estado, ctx, e, { x: ancora.x, y: ancora.y })) { recusar('bloqueado'); return; }
      delete mc.ancora;
      carregarNaAncora(ctx, e, tick, pontaDaAfinidade(ctx, e, tick), saida);
      const mana = Math.min(e.manaMax - e.mana, Math.round((ancora.manaGasta ?? 0) / 2));
      if (mana > 0) {
        e.mana += mana;
        saida.push({ t: 'efeitoResultado', tick, alvoId: e.id, origemId: e.id, habilidadeId: m.id, de: { x, y }, tipo: 'recuperar_recurso', dano: 0, cura: 0, mana });
      }
      const eco = p.eco > 0;
      saida.push({ t: 'deslocado', tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa: 'teleporte' });
      comecarDeslize(ctx, e, tick, 'teleporte', x, y);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio', ponta: pontaDaAfinidade(ctx, e, tick), ...(eco && { eco: true }) });
      if (eco) deixarEco(estado, ctx, e, { x, y }, saida);
      return;
    }
    case 'acelerar': {
      // D-170: o círculo vai à frente do Mago, entre a distância mínima e a máxima (5 e 7 células no começo); a cada
      // `aproximaPorNiveis`, a mínima cai 1 e a máxima sobe 1, até ele conjurar nos próprios pés. Sem ponto mirado, a
      // mínima; perto de uma parede, recua.
      const { perto, longe } = distanciasDoAcelerar(ctx, e.nivel);
      const pedida = alvo ? Math.hypot(alvo.x - e.px, alvo.y - e.py) : perto;
      let centro: Celula | null = null;
      for (let k = Math.round(Math.min(longe, Math.max(perto, pedida))); k >= 0 && !centro; k--) {
        const c = aFrente(e, r, k);
        if (cabeAli(ctx, c.x, c.y)) centro = c;
      }
      if (!centro) { recusar('bloqueado'); return; }
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      mc.circulo = { x: centro.x, y: centro.y, raio: p.raio, pct: 3, desdeTick: tick, ateTick: tick + ticksDe(p.duracaoMs), ...(ponta && { ponta }) };
      descarregar(estado, ctx, e, null, false, saida, mc.circulo);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio', ...(ponta && { ponta }) });
      return;
    }
    case 'troca': {
      const servo = servoPerto(estado, e, alcance);
      if (!servo) { recusar('sem_servo'); return; }
      if (!gastarCarga(estado, ctx, e, m, p)) { recusar('recarga'); return; }
      const { x, y } = e;
      posicionar(e, servo.x, servo.y);
      posicionar(servo, x, y);
      saida.push({ t: 'deslocado', tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa: 'teleporte' });
      comecarDeslize(ctx, e, tick, 'teleporte', x, y);
      saida.push({ t: 'movimentoClasse', tick, id: e.id, mov: m.id, fase: 'inicio' });
      return;
    }
  }
}

/** O servo do Necromante para a troca e a possessão: o selecionado, ou o mais longe dentro do alcance. */
export function servoPerto(estado: EstadoJogo, e: Entidade, alcance: number): Entidade | undefined {
  return estado.entidades.filter((s) => vivo(s) && s.invocacao?.donoId === e.id && !s.invocacao.posto && !s.invocacao.copiaPostoDe && chebyshev(s, e) <= alcance)
    .sort((a, b) => (a.id === e.alvoSelecionado ? -1 : 0) - (b.id === e.alvoSelecionado ? -1 : 0) || chebyshev(b, e) - chebyshev(a, e))[0];
}

/** A névoa: o Necromante e os servos dele ficam intocáveis (e os servos, rápidos) enquanto o bônus vale. */
function protegerNaNevoa(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const b = ctx.balance.movimentoClasse;
  const origem = { id: e.id, x: e.x, y: e.y };
  aplicarEfeito(estado, ctx, e, construirEfeito('imune_dano', { duracaoMs: NEVOA_PULSO_MS + 200 }), origem, null, saida, false);
  for (const s of estado.entidades) {
    if (s.movimentoClasse?.passageiroDe === e.id) protegerPassageiro(estado, ctx, s, e, saida);
    if (!vivo(s) || s.invocacao?.donoId !== e.id || (s.invocacao.nevoaAteTick ?? 0) <= estado.tick) continue;
    aplicarEfeito(estado, ctx, s, construirEfeito('imune_dano', { duracaoMs: NEVOA_PULSO_MS + 200 }), origem, null, saida, false);
    aplicarEfeito(estado, ctx, s, construirEfeito('acelerado', { pct: b.viagemPct, duracaoMs: NEVOA_PULSO_MS + 200 }), origem, null, saida, false);
  }
}

/** O servo na névoa do dono (anda com ela, não luta). */
export function naNevoaDoDono(estado: EstadoJogo, s: Entidade): boolean {
  return (s.invocacao?.nevoaAteTick ?? 0) > estado.tick;
}

/** A cada tick: o modo que vence (o voo pousa), a névoa que protege e leva os servos, o veículo, os postos e os círculos. */
export function processarMovimentoClasse(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const tick = estado.tick;
  processarPostos(estado, ctx, saida);
  processarCirculos(estado, ctx, saida);
  processarTrampolins(estado, ctx);
  for (const e of estado.entidades) {
    const mc = e.movimentoClasse;
    if (mc?.ancora && (mc.ancora.ateTick <= tick || !vivo(e))) delete mc.ancora;
    if (mc?.marcasTravessia && (!vivo(e) || mc.marcasTravessia.every(a => a.ateTick <= tick))) delete mc.marcasTravessia;
    if (e.formaPocao && (!vivo(e) || tick >= e.formaPocao.ateTick)) e.formaPocao = null;
    const m = e.movimentoClasse?.modo;
    if (!m) continue;
    if (!vivo(e)) { terminar(estado, ctx, e, saida); continue; }
    if (m.tipo === 'vortice') atravessarVortice(estado, ctx, e, saida);
    if (m.tipo !== 'preparo' && m.tipo !== 'salto' && !m.id.startsWith('pocao_') && m.id !== movimentoAtivo(ctx, e)?.id) {
      if (m.tipo === 'voo') pousar(estado, ctx, e);
      terminar(estado, ctx, e, saida);
      continue;
    }
    if (m.ateTick !== undefined && tick >= m.ateTick) {
      if (m.tipo === 'voo') pousar(estado, ctx, e);
      terminar(estado, ctx, e, saida);
      continue;
    }
    if (m.tipo === 'nevoa') {
      if (!m.semBuff && tick % ticksDe(NEVOA_PULSO_MS) === 0) protegerNaNevoa(estado, ctx, e, saida);
      levarServosNaNevoa(estado, ctx, e, velocidadeDeViagem(e, estado, ctx));
    }
  }
}

/** A skill que a entidade quer usar agora: o movimento deixa? (null = deixa; senão, o motivo). */
export function motivoDoMovimento(e: Entidade): string | null {
  const t = modo(e)?.tipo;
  return t === 'vortice' || t === 'preparo' || t === 'salto' ? t : null;
}

/** Perde o bônus de viagem até o modo acabar (o modo segue). */
function perderBonus(estado: EstadoJogo, e: Entidade, saida: EventoSimulacao[]): void {
  const m = modo(e);
  if (!m || m.jetpack || m.semBuff || !VIAGEM.includes(m.tipo)) return;
  m.semBuff = true;
  if (m.astral) { delete m.astral; delete m.atravessa; }
  saida.push({ t: 'movimentoClasse', tick: estado.tick, id: e.id, mov: m.id, fase: 'perdeu' });
}

/** Atacar tira o bônus de viagem; a camuflagem acaba (revela). */
export function aoAgir(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, saida: EventoSimulacao[]): void {
  apear(e); // D-173: usar uma skill apeia da montaria alugada.
  const m = modo(e);
  if (!m || !hab.formulaDano) return;
  if (m.tipo === 'camuflado') terminar(estado, ctx, e, saida);
  else if (m.tipo === 'vestido') { m.semBuff = true; terminar(estado, ctx, e, saida); } // D-215: atacar desfaz o Véu, sem emboscada
  else perderBonus(estado, e, saida);
}

/** Ser atingido tira o bônus de viagem (o urso, montaria pesada, segura). */
export function aoSerAtingido(estado: EstadoJogo, e: Entidade, saida: EventoSimulacao[]): void {
  apear(e); // D-173: levar dano apeia da montaria alugada.
  if (!modo(e)?.pesada) perderBonus(estado, e, saida);
}

/** D-173 (14/11/2026): a montaria alugada no Mundo (o efeito `montaria`) acaba ao levar dano ou usar uma skill. */
function apear(e: Entidade): void {
  if (e.efeitos.some((f) => f.tipo === 'montaria')) e.efeitos = e.efeitos.filter((f) => f.tipo !== 'montaria');
}

/** Multiplicador da velocidade de quem está num modo de movimento (1 = nada muda). */
export function fatorDeVelocidade(ctx: ContextoSimulacao, e: Entidade): number {
  const m = modo(e);
  if (!m) return 1;
  if (m.jetpack) {
    const b = ctx.balance.movimentoClasse.jetpack;
    return 1 + (m.jetpack === 'alto' ? b.altoPct : b.baixoPct) / 100;
  }
  if (m.tipo === 'camuflado') return 1 - (m.lentidaoPct ?? 0) / 100;
  if (m.semBuff || !VIAGEM.includes(m.tipo)) return 1;
  const b = ctx.balance.movimentoClasse;
  // D-223: a Disparada do Druida soma o bônus da forma (o lobo, mais rápido).
  return 1 + ((m.pesada ? b.viagemPesadaPct : b.viagemPct) + bonusDaDisparada(ctx, m)) / 100;
}

// O Posto dos Mortos (catálogo 1.3; D-168, 14/11/2026): duas ativações. A primeira põe uma cópia do servo no
// ponto mirado (até o alcance, que cresce com o nível como os outros); ele fica ali parado até 1 min, sem chamar a
// atenção dos monstros (só a dos jogadores, nas áreas hostis) e sem lutar. A segunda troca de corpo com ele, a qualquer
// distância: uma rota de fuga preparada antes do desafio. Marcos: 30 o servo parado recupera vida, 50 dois postos, 70 o
// servo original ganha escudo, 90 os outros servos se reúnem no Necromante ao trocar.

/** Prioriza o portador de uma bomba aliada. Entre iguais, vale a vida mais cheia e o sorteio de D-170. */
function servoParaPosto(estado: EstadoJogo, e: Entidade): Entidade | undefined {
  const livres = estado.entidades.filter((s) => servoDoPosto(s, e) && !s.invocacao?.posto);
  if (livres.length === 0) return undefined;
  const portadores = livres.filter(s => estado.bombas?.some(b => b.transportada && b.presa === s.id && b.ateTick > estado.tick));
  const candidatos = portadores.length ? portadores : livres;
  const fracao = (s: Entidade) => s.hp / Math.max(1, s.hpMax);
  const maior = Math.max(...candidatos.map(fracao));
  return escolher(estado.rng, candidatos.filter((s) => fracao(s) >= maior - 1e-9));
}

/** Só a cópia guarda o ponto. Não herda efeitos, ataques, reservas, nem a vaga do original. */
function deixarNoPosto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, c: Celula, p: ParametrosMovimento, saida: EventoSimulacao[]): void {
  const servo = servoParaPosto(estado, e);
  const preset = servo && ctx.conteudo.presets.get(servo.preset);
  if (!servo || !preset) return;
  const copia = criarInimigo(preset, 'v' + String(estado.proximoId++), c.x, c.y, ctx.balance, { nivel: servo.nivel });
  const ateTick = estado.tick + ticksDe(p.duracaoMs);
  tornarInvocacao(copia, e, estado.tick, ateTick, 0);
  if (!copia.invocacao) return;
  copia.hpMax = servo.hpMax;
  copia.hp = servo.hp;
  copia.invocacao.extra = true;
  copia.invocacao.copiaPostoDe = servo.id;
  copia.invocacao.posto = { x: c.x, y: c.y, ateTick };
  estado.entidades.push(copia);
  for (const b of estado.bombas ?? []) {
    if (b.transportada && b.presa === servo.id) {
      b.presa = copia.id;
      b.x = c.x;
      b.y = c.y;
    }
  }
  saida.push({ t: 'deslocado', tick: estado.tick, id: copia.id, deX: servo.x, deY: servo.y, paraX: c.x, paraY: c.y, origemId: e.id, causa: 'teleporte' });
}

/** A segunda ativação: troca de corpo com o servo do posto (com dois, o mais longe). */
function trocarComPosto(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, p: ParametrosMovimento, saida: EventoSimulacao[]): void {
  const servo = estado.entidades.filter(s => servoDoPosto(s, e) && !s.invocacao?.posto?.aliadoId && (s.invocacao?.posto?.ateTick ?? 0) > estado.tick)
    .sort((a, b) => chebyshev(b, e) - chebyshev(a, e) || a.id.localeCompare(b.id))[0];
  if (!servo?.invocacao) return;
  delete servo.invocacao.posto;
  const { x, y } = e;
  posicionar(e, servo.x, servo.y);
  const original = servo.invocacao.copiaPostoDe ? buscarEntidade(estado, servo.invocacao.copiaPostoDe) : servo;
  if (servo.invocacao.copiaPostoDe) {
    // A carga volta ao ponto de partida. A cópia se dissipa e deixa a bomba no chão.
    for (const b of estado.bombas ?? []) if (b.transportada && b.presa === servo.id) {
      b.x = x;
      b.y = y;
    }
    if (trocarIsco(estado, e, servo, x, y)) {
      posicionar(servo, x, y);
      premiar(e, estado.tick, 'posto', 15, 4000);
    } else servo.hp = 0;
  }
  else posicionar(servo, x, y);
  // A troca com o servo do posto passa pela escuridão (não desliza pelo mapa).
  saida.push({ t: 'deslocado', tick: estado.tick, id: e.id, deX: x, deY: y, paraX: e.x, paraY: e.y, origemId: e.id, causa: 'teleporte' });
  comecarDeslize(ctx, e, estado.tick, 'teleporte', x, y);
  saida.push({ t: 'movimentoClasse', tick: estado.tick, id: e.id, mov: movimentoAtivo(ctx, e)?.id ?? 'posto_dos_mortos', fase: 'inicio' });
  if (p.escudo > 0 && original && vivo(original)) aplicarEfeito(estado, ctx, original, construirEfeito('escudo', { valor: p.escudo, duracaoMs: 8000 }), { id: e.id, x: e.x, y: e.y }, null, saida);
  if (p.reuniao > 0) {
    // A reunião: os outros servos livres vêm para perto do Necromante.
    for (const s of estado.entidades) {
      if (s === servo || !vivo(s) || s.invocacao?.donoId !== e.id || !s.invocacao.necromancia || s.invocacao.posto) continue;
      teleportar(estado, ctx, s, { x: e.x, y: e.y });
    }
  }
}

/** D-170: quem está camuflado (quem já o perseguia segue atrás, sem conseguir atacar). */
export const emCamuflagem = (e: Entidade): boolean => modo(e)?.tipo === 'camuflado';

/** O servo está no posto: fica parado e não luta (a IA dele espera). */
export function postoDormente(_estado: EstadoJogo, _ctx: ContextoSimulacao, s: Entidade): boolean {
  return !!s.invocacao?.posto || !!s.invocacao?.copiaPostoDe;
}

/** A isca do Posto continua visível. A horda que só acompanha o dono não atrai a IA. */
export function ocultoDosMonstros(ator: Entidade, alvo: Entidade, tick: number): boolean {
  const inv = alvo.invocacao;
  if (!inv) return false;
  if (inv.posto) return !ator.bolsa;
  if (!inv.necromancia || inv.copiaPostoDe || inv.dominado || inv.exercitoBoss || ator.controlador !== 'ia') return false;
  // O dano indireto também inicia combate com a vítima, mesmo antes do próximo turno de IA do servo.
  return !alvo.acao && alvo.ia?.modo !== 'perseguindo' &&
    !ator.participacao.some(p => p.id === alvo.id && tick - p.tick <= ticksDe(5000));
}

/** Os servos nos postos: ficam no ponto até o prazo e, a partir do marco 30, recuperam vida. */
function processarPostos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const tick = estado.tick;
  const pulso = tick % ticksDe(500) === 0;
  for (const s of estado.entidades) {
    const posto = s.invocacao?.posto;
    if (!posto || !s.invocacao) continue;
    const dono = buscarEntidade(estado, s.invocacao.donoId);
    if (!vivo(s) || !dono || !vivo(dono) || (posto.ateTick ?? 0) <= tick) {
      liberarTravessia(estado, s);
      delete s.invocacao.posto;
      if (s.invocacao.copiaPostoDe) s.hp = 0;
      continue;
    }
    // D-170: longe demais do Necromante (o limite, alto), o servo volta para perto dele e deixa o posto.
    if (Math.hypot(dono.px - posto.x, dono.py - posto.y) > ctx.balance.movimentoClasse.posto.limite) { // 12/12/2026: o corpo, como a linha desenhada
      liberarTravessia(estado, s);
      delete s.invocacao.posto;
      if (s.invocacao.copiaPostoDe) { s.hp = 0; continue; }
      const { x, y } = s;
      if (teleportar(estado, ctx, s, { x: dono.x, y: dono.y })) saida.push({ t: 'deslocado', tick, id: s.id, deX: x, deY: y, paraX: s.x, paraY: s.y, origemId: dono.id, causa: 'teleporte' });
      continue;
    }
    if (s.x !== posto.x || s.y !== posto.y) posicionar(s, posto.x, posto.y);
    s.waypoints = [];
    s.caminho = [];
    s.direcao = 'parado';
    s.alvoSelecionado = null;
    if (posto.aliadoId && processarTravessia(estado, ctx, dono, s, saida)) continue;
    if (!pulso) continue;
    const mov = movimentosLiberados(ctx, dono).find((m) => m.tipo === 'posto');
    const cura = mov ? parametros(mov, dono.nivel).curaPctPorS : 0;
    // O pulso é a cada meio segundo: metade da cura por segundo.
    if (cura > 0) s.hp = Math.min(s.hpMax, s.hp + Math.max(1, Math.round((s.hpMax * cura) / 200)));
  }
}
