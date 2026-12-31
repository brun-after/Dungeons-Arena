import { servoDaHorda } from '../entities/dados-invocacao';
import { perfuraPorEstado } from './perfuracao-placas';
import { imunePorPlacas } from '../entities/criaturas/placas-vida';
import { desviarDano } from './artifice/defesa';
import { limiteDaHorda, prepararReservas, retirarVida } from './reserva-necromante';
import { prepararPoderDoMorto } from './magias-horda';
import { chaoAVista } from '../world/geografia';
import { seloImpedePasso } from '../mundo/selos';
import { noAr } from './movimento-classe';
import { classeDe, extraGuerreiro, protecaoInicial, pulsarAura } from './ajustes-classes';
// Efeitos de fluxo próprio (§2.8, §2.9, §2.11). Marco 8A-2 (14/10/2026), D-049.
//   efeito_atrasado  -> estado.atrasados, dispara o efeito carregado no alvo depois do prazo;
//   rastro_*         -> status na entidade; cada célula por onde ela passa vira rastro (estado.rastros);
//   armadilha        -> estado.armadilhas, disparo único no primeiro hostil (por `relacao()`);
//   invocar          -> entidades `invocacao` da equipe do dono, com prazo e limite do modo;
//   dominar_ao_matar -> status no alvo; quem morre com ele volta do lado de quem o aplicou.
// Tudo passa pelo dispatcher único (`aplicarEfeito`); aqui ficam o estado e os gatilhos por tick.
// Marco 10A-3 (14/10/2026): comportamento e avatar vindos do preset, avatares contados à parte,
// cascata de dominação em dados, dispensa e a explosão da isca (D-054).

import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { armadilhaCobre, buscarEntidade, type Armadilha, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { posicionar, vivo, type Entidade } from '../entities/entidade';
import { criarInimigo } from '../entities/fabrica';
import { ladoDoDono, mesmoGrupo, podeAjudar, podeFerir } from '../modos/relacao';
import { celulaLivrePara, ordemRotativa, reservaCelula } from '../world/colisao';
import { passavel } from '../world/fase';
import { aprenderArmadilha } from '../world/perigos';
import { danoDaArmadilha, efeitoDoDisparo, estiloDaArmadilha, gastarPassoLeve, puxarAoHostil } from './armadilhas-disparo';
import { celulaOcupada, chebyshev } from './geometria';
import { registrarParticipacao } from './participacao';
import { imuneATeia, protegerDeTeia } from './controle-teia';
import { consumirFileira } from './minas-riscador';
import { rolar } from './dados';
import { construirEfeito, REGISTRO_EFEITOS, type EfeitoCanonico } from './registro-efeitos';
import { fatorDeDominio, marcoDe } from '../progression/dominio';
import { efeitosDeEstiloDe } from '../progression/estilos';

export interface OrigemFluxo {
  deServoNecromante?: boolean;
  perfuraPlaca?: boolean;
  saltoDeId?: EntidadeId;
  habilidadeId?: string;
  id: EntidadeId;
  x: number;
  y: number;
}

/** Dano direto (rastro, armadilha): sem rolagem, respeitando imunidade; conta participação. */
export type AplicarDireto = (alvo: Entidade, ef: EfeitoCanonico, origem: OrigemFluxo, mira: Celula | null) => void;

/** Invocações vivas (não dominadas e que não são avatar) de um dono. */
export function contarInvocacoes(estado: EstadoJogo, donoId: EntidadeId): number {
  // Marco 22: o falcão do Aventureiro tem vaga própria.
  // Marco 24: as temporárias (Levante profano) ficam fora do limite.
  // Marco 27 (D-126): as de pergaminho também (acumulam no teto próprio delas).
  return estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === donoId && !e.invocacao.dominado && !e.invocacao.avatar && !e.invocacao.extra && !e.invocacao.pergaminho).length;
}

/** Marco 27 (29/10/2026, D-126): as invocações de pergaminho de pé, que acumulam até `invocacoesDePergaminho`. */
export function contarPergaminhos(estado: EstadoJogo, donoId: EntidadeId): number {
  return estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === donoId && e.invocacao.pergaminho && !e.invocacao.dominado).length;
}

export function contarAvatares(estado: EstadoJogo, donoId: EntidadeId): number {
  return estado.entidades.filter((e) => vivo(e) && e.invocacao?.donoId === donoId && e.invocacao.avatar).length;
}

/** Teto das invocações comuns. Os reforços temporários têm prazo próprio. */
export function limiteDeInvocacoes(ctx: ContextoSimulacao, dono: Entidade): number {
  const necromante = (dono.classeId ?? dono.bolsa?.classeId) === 'necromante';
  return necromante ? limiteDaHorda(ctx) : ctx.modo.limites.invocacoesPorJogador;
}

/** A vaga do servo da passiva fica reservada mesmo durante a recarga do retorno. */
export function vagasDaHorda(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, paraServo = false): number {
  const reservar = !paraServo && !estado.entidades.some((e) => vivo(e) && e.invocacao?.donoId === dono.id && e.invocacao.necromancia === 'servo');
  return Math.max(0, limiteDeInvocacoes(ctx, dono) - contarInvocacoes(estado, dono.id) - (reservar ? 1 : 0));
}

export function vagasDeNpc(estado: EstadoJogo, ctx: ContextoSimulacao): number {
  return Math.max(0, ctx.modo.limites.npcs - estado.entidades.filter((e) => vivo(e) && e.controlador === 'ia').length);
}

/** Só as de habilidade contam no limite do modo (as de fase e do spawner não têm dono jogador). */
export function contarArmadilhas(estado: EstadoJogo, donoId: EntidadeId): number {
  return estado.armadilhas.filter((a) => a.donoId === donoId && a.origem === 'habilidade').length;
}

/**
 * O teto de armadilhas de habilidade de quem as arma. 06/11/2026 (D-135): o monstro (sem ficha) tem o próprio, quando o
 * modo o dá.
 */
export function limiteDeArmadilhas(ctx: ContextoSimulacao, dono: Entidade): number {
  const lim = ctx.modo.limites;
  return !dono.bolsa && dono.controlador === 'ia' ? (lim.armadilhasPorInimigo ?? lim.armadilhasPorJogador) : lim.armadilhasPorJogador;
}

/**
 * Os limites do modo valem antes de cobrar recurso e recarga (§5.6): a ação é recusada inteira. 23/12/2026 (D-238): cada
 * teto só barra a ação que põe mais daquilo; o que já está de pé nunca trava o básico nem as outras skills.
 */
export function excedeLimite(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, efeitos: readonly EfeitoCanonico[], pergaminho = false): boolean {
  const lim = ctx.modo.limites;
  let invocacoes = 0;
  let reforcos = 0;
  let avatares = 0;
  let armadilhas = 0;
  for (const ef of efeitos) {
    if (ef.tipo === 'invocar_temporario') {
      // O excedente pode nascer com prazo, mas ainda precisa caber na sala.
      if ((ator.classeId ?? ator.bolsa?.classeId) === 'necromante') reforcos += Math.max(1, ef.valor);
      continue;
    }
    const fluxo = REGISTRO_EFEITOS[ef.tipo].fluxo;
    const avatar = fluxo === 'invocar' && ef.ref !== null && ctx.conteudo.presets.get(ef.ref)?.invocacao?.avatar === true;
    if (avatar) avatares += Math.max(1, ef.valor);
    else if (fluxo === 'invocar') invocacoes += Math.max(1, ef.valor);
    if (fluxo === 'armadilha') armadilhas += 1;
  }
  if (reforcos > 0 && reforcos > vagasDeNpc(estado, ctx)) return true;
  if (invocacoes > 0) {
    // Marco 28 (D-127): o Engenho do Aventureiro abre vagas a mais para pergaminhos.
    const teto = pergaminho ? lim.invocacoesDePergaminho + marcoDe(ctx, ator, 'pergaminhosExtras') : limiteDeInvocacoes(ctx, ator);
    if (invocacoes + (pergaminho ? contarPergaminhos(estado, ator.id) : contarInvocacoes(estado, ator.id)) > teto) return true;
  }
  if (avatares > 0 && avatares + contarAvatares(estado, ator.id) > lim.avataresPorJogador) return true;
  return armadilhas > 0 && armadilhas + contarArmadilhas(estado, ator.id) > limiteDeArmadilhas(ctx, ator);
}

export function agendarAtrasado(estado: EstadoJogo, alvo: Entidade, ef: EfeitoCanonico, origem: OrigemFluxo): void {
  if (!ef.interno) return;
  estado.atrasados.push({
    ...(origem.habilidadeId && { habilidadeId: origem.habilidadeId }),
    alvoId: alvo.id,
    origemId: origem.id,
    ...((origem.deServoNecromante || servoDaHorda(buscarEntidade(estado, origem.id))) && { deServoNecromante: true }),
    origemX: origem.x,
    origemY: origem.y,
    ...(origem.habilidadeId === 'marca_fogo' && { inicioTick: estado.tick }),
    disparaTick: estado.tick + ticksDe(ef.duracaoMs),
    efeito: { ...ef.interno, interno: null },
  });
}

export function armarArmadilha(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  dono: Entidade,
  ef: EfeitoCanonico,
  mira: Celula | null,
  saida: EventoSimulacao[],
  habilidadeId?: string,
  fileira?: number,
): void {
  const ocupada = (x: number, y: number) => estado.armadilhas.some((a) => armadilhaCobre(a, x, y));
  let c = mira ?? { x: dono.x, y: dono.y };
  // Marco 40 (13/11/2026, D-161): na célula que já tem armadilha, a nova vai na seguinte da linha (armadilhas em linha).
  if (ocupada(c.x, c.y)) c = { x: c.x + Math.sign(c.x - dono.x), y: c.y + Math.sign(c.y - dono.y) };
  // Marco 53 (22/11/2026, D-203): nunca sob uma árvore, um rochedo ou uma peça do cenário (sumia embaixo do desenho).
  if (!chaoAVista(ctx.fase, c.x, c.y) || ocupada(c.x, c.y)) return;
  // 22/11/2026: a armadilha de quadrado (`lado`) cobre a célula mirada e as vizinhas do lado de quem a arma, por onde o
  // inimigo que vem na direção dele vai passar (fica mais fácil acertar onde ele está ou estará).
  const lado = ef.lado ?? 1;
  if (lado > 1) {
    const recua = (de: number, para: number) => (para < de ? de - (lado - 1) : de);
    c = { x: recua(c.x, dono.x), y: recua(c.y, dono.y) };
  }
  const id = estado.proximoId++;
  // 06/11/2026 (D-135): a runa de pé do armadilheiro leva o elemento dele (o estado do elemento no lugar do interno).
  const estilo = estiloDaArmadilha(ctx, dono);
  estado.armadilhas.push({
    ...(servoDaHorda(dono) && { deServoNecromante: true }),
    ...(fileira !== undefined && { fileira }),
    ...(habilidadeId && { habilidadeId }),
    ...(estilo.runa && { runa: true }),
    ...(estilo.elemento && { elemento: estilo.elemento }),
    id,
    donoId: dono.id,
    equipeDono: dono.equipe,
    x: c.x,
    y: c.y,
    valor: ef.valor,
    interno: estilo.elemento ? null : ef.interno ? { ...ef.interno, interno: null } : null,
    ateTick: estado.tick + ticksDe(ef.duracaoMs),
    origem: 'habilidade',
    permanente: false,
    rearmeTicks: 0,
    inerteAteTick: 0,
    reveladaPara: [],
    // Marco 40 (13/11/2026, D-161): os rearmes (`pct`) e o presente ao aliado que pisa.
    ...(ef.pct > 0 && { rearmes: Math.round(ef.pct) }),
    ...(ef.aliado && { aoAliado: { ...ef.aliado } }),
    ...(lado > 1 && { lado }),
  });
  saida.push({ t: 'armadilhaArmada', tick: estado.tick, donoId: dono.id, armadilhaId: id, ...(habilidadeId && { habilidadeId }), x: c.x, y: c.y });
}

/**
 * Células livres ao redor do dono, das mais próximas às mais distantes (até 2), em ordem fixa. 23/12/2026 (D-234): fora
 * do acampamento cuja barreira barra `passa` (quem chega ali; na invocação ainda sem dono, o dono).
 */
export function vizinhasLivres(estado: EstadoJogo, ctx: ContextoSimulacao, quem: Entidade, centro: Celula, passa = quem): Celula[] {
  const livres: Celula[] = [];
  for (let r = 1; r <= 2; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = centro.x + dx;
        const y = centro.y + dy;
        if (passavel(ctx.fase, x, y) && celulaLivrePara(quem, x, y, estado.entidades, ctx.balance.colisao)
          && !(ctx.modo.acampamento && seloImpedePasso(estado, passa, x, y, false))) livres.push({ x, y });
      }
    }
  }
  return livres;
}

export function invocar(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, ef: EfeitoCanonico, saida: EventoSimulacao[], habilidadeId?: string, destino?: Celula): void {
  const preset = ef.ref ? ctx.conteudo.presets.get(ef.ref) : undefined;
  if (!preset) return;
  const quantidade = Math.max(1, ef.valor);
  const mortoAtivo = ef.tipo === 'invocar_temporario' && (dono.classeId ?? dono.bolsa?.classeId) === 'necromante';
  if (mortoAtivo && quantidade > vagasDeNpc(estado, ctx)) return;
  // Preenche as vagas livres primeiro. Só os mortos além delas expiram com o efeito.
  const vagas = mortoAtivo ? vagasDaHorda(estado, ctx, dono) : 0;
  for (let i = 0; i < quantidade; i++) {
    const cria = habilidadeId === 'ninhada_viscosa';
    const e = criarInimigo(preset, `v${estado.proximoId++}`, dono.x, dono.y, ctx.balance, cria ? { nivel: dono.nivel } : {});
    if (cria) e.criatura = { dividiu: true };
    const p = preset.invocacao;
    if (p?.avatar) e.tipo = 'avatar';
    // Marco 28 (30/10/2026, D-127): aliado não bloqueia invocação, então a 1ª vizinha "livre" era a mesma para todas e as
    // criaturas iguais nasciam empilhadas. Prefere a célula que ninguém vivo ocupa.
    const livres = vizinhasLivres(estado, ctx, e, destino ?? celulaOcupada(dono), dono);
    if (destino && passavel(ctx.fase, destino.x, destino.y) && celulaLivrePara(e, destino.x, destino.y, estado.entidades, ctx.balance.colisao)
      && !(ctx.modo.acampamento && seloImpedePasso(estado, dono, destino.x, destino.y, false))) livres.unshift(destino);
    const lugar = livres.find((c) => !estado.entidades.some((o) => vivo(o) && reservaCelula(o, c.x, c.y))) ?? livres[0];
    if (!lugar) return;
    const duracaoMs = ef.duracaoMs;
    tornarInvocacao(e, dono, estado.tick, estado.tick + ticksDe(duracaoMs), 0, p?.avatar ? 'avatar' : 'invocacao');
    if (e.invocacao && p) {
      e.invocacao.comportamento = p.comportamento;
      e.invocacao.avatar = p.avatar;
      // Avatar (§2.9): golpesRestantes = rolar('1d4') (ou a fórmula do preset), pelo PRNG do estado.
      if (p.golpes) e.invocacao.golpesRestantes = Math.max(1, rolar(estado.rng, p.golpes).total);
    }
    if (e.invocacao && ef.tipo === 'invocar_temporario') e.invocacao.extra = i >= vagas;
    if (e.invocacao && (habilidadeId === 'invocar_fogo' || habilidadeId === 'invocar_terra')) e.invocacao.materiaDoLivro = habilidadeId === 'invocar_fogo' ? 'fogo' : 'terra';
    // Marco 39 (D-148): a força das invocações do estilo do dono (dano e vida), fixada ao invocar.
    const estiloInvoc = efeitosDeEstiloDe(ctx, dono).invoc;
    if (e.invocacao && estiloInvoc > 0) {
      e.invocacao.estiloPct = Math.round(estiloInvoc * 100);
      e.hpMax = Math.max(1, Math.round(e.hpMax * (1 + estiloInvoc)));
      e.hp = e.hpMax;
    }
    if (mortoAtivo && e.invocacao) {
      e.invocacao.necromancia = 'reanimado';
      prepararPoderDoMorto(ctx, e, dono);
      e.hpMax = Math.max(1, Math.round(e.hpMax * fatorDeDominio(ctx, dono, 'servos')));
      prepararReservas(e, dono, ctx, estado);
    }
    posicionar(e, lugar.x, lugar.y);
    e.origemX = lugar.x;
    e.origemY = lugar.y;
    estado.entidades.push(e);
    saida.push({ t: 'invocou', tick: estado.tick, donoId: dono.id, id: e.id, ...(habilidadeId && { habilidadeId, x: lugar.x, y: lugar.y }) });
  }
}

/**
 * Invocação herda a equipe do dono (§2.9) e não dá XP nem drops a quem a derrota. `nivelDominacao`
 * 0 é invocação; ≥ 1, dominado. O comportamento padrão é `agressivo` (lacaios e dominados).
 */
export function tornarInvocacao(e: Entidade, dono: Entidade, tick: number, expiraTick: number, nivelDominacao: number, tipo: 'invocacao' | 'avatar' = 'invocacao'): void {
  e.tipo = tipo;
  e.equipe = dono.equipe;
  if (dono.grupo || e.grupo) e.grupo = dono.grupo ?? null;
  if (dono.expedicaoSino) e.expedicaoSino = dono.expedicaoSino;
  e.xpBase = 0;
  e.invocacao = {
    donoId: dono.id,
    expiraTick,
    dominado: nivelDominacao > 0,
    comportamento: 'agressivo',
    avatar: false,
    golpesRestantes: 0,
    abates: 0,
    criadoTick: tick,
    nivelDominacao,
  };
}

/**
 * Dominação (§2.9): quem morre com `dominar_ao_matar` ativo volta na equipe de quem aplicou, com
 * parte do HP e por um tempo. A cascata é limitada por `balance.invocacoes.cascataDominacao`: com 1,
 * dominados não dominam. Devolve se dominou.
 */
export function tentarDominar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): boolean {
  if (e.controlador !== 'ia' || e.invocacao?.dominado || e.invocacao?.golem || e.invocacao?.tecno) return false;
  const marca = e.efeitos.find((f) => REGISTRO_EFEITOS[f.tipo].domina && f.ateTick > estado.tick);
  const dono = marca ? buscarEntidade(estado, marca.origemId) : undefined;
  const nivelDono = dono?.invocacao?.nivelDominacao ?? 0;
  if (!dono || !vivo(dono) || nivelDono >= ctx.balance.invocacoes.cascataDominacao) return false;
  const regras = ctx.balance.efeitos;
  tornarInvocacao(e, dono, estado.tick, estado.tick + ticksDe(regras.dominacaoMs), nivelDono + 1);
  e.hp = Math.max(1, Math.round((e.hpMax * regras.dominacaoHpPct) / 100));
  e.efeitos = [];
  e.participacao = [];
  e.acao = null;
  e.alvoSelecionado = null;
  e.alvoTravado = false;
  // A IA recomeça do zero, agora do outro lado.
  e.ia = null;
  saida.push({ t: 'dominou', tick: estado.tick, donoId: dono.id, id: e.id });
  return true;
}

/** Etapa 4: atrasados que vencem; invocações vencidas ou sem dono morrem; rastros e armadilhas expiram. */
export function processarFluxo(estado: EstadoJogo, ctx: ContextoSimulacao, aplicar: AplicarDireto): void {
  const tick = estado.tick;
  if (estado.atrasados.length > 0) {
    const vencidos = estado.atrasados.filter((a) => a.disparaTick <= tick);
    estado.atrasados = estado.atrasados.filter((a) => a.disparaTick > tick);
    for (const a of vencidos) {
      const alvo = buscarEntidade(estado, a.alvoId);
      if (!alvo || !vivo(alvo)) continue;
      const origem = { id: a.origemId, ...(a.deServoNecromante && { deServoNecromante: true }), x: a.origemX, y: a.origemY, ...(a.habilidadeId && { habilidadeId: a.habilidadeId }) };
      const centro = celulaOcupada(alvo);
      aplicar(alvo, a.efeito, origem, centro);
      // O pavio viaja com o portador. Mesmo se ele morrer na explosão,
      // a onda parte da posição que ele ocupava no instante da detonação.
      if (a.habilidadeId === 'marca_fogo' && a.efeito.tipo === 'dano_direto') {
        const dono = buscarEntidade(estado, a.origemId);
        if (!dono) continue;
        for (const vizinho of estado.entidades) {
          if (vizinho === alvo || !vivo(vizinho) || !podeFerir(dono, vizinho, ctx.modo) || chebyshev(centro, celulaOcupada(vizinho)) > 2) continue;
          aplicar(vizinho, { ...a.efeito, valor: Math.round(a.efeito.valor / 2) }, origem, centro);
        }
      }
    }
  }
  for (const e of estado.entidades) {
    const inv = e.invocacao;
    if (!inv || !vivo(e)) continue;
    const dono = buscarEntidade(estado, inv.donoId);
    const semDono = !inv.dominado && !inv.tecno && (!dono || !vivo(dono)); // D-239: a tecnomagia cuida das dela
    if (tick >= inv.expiraTick || semDono || inv.ataquesRestantes === 0 || inv.resistenciaRestante === 0) e.hp = 0;
  }
  if (estado.rastros.length > 0) estado.rastros = estado.rastros.filter((r) => r.ateTick > tick);
  // 27/12/2026 (D-257): a lista só é refeita quando alguma venceu (o atlas tem milhares, quase todas permanentes).
  if (estado.armadilhas.some((a) => !a.permanente && a.ateTick <= tick)) estado.armadilhas = estado.armadilhas.filter((a) => a.permanente || a.ateTick > tick);
}

/**
 * Etapa 7 (gatilhos por célula): quem tem rastro ativo marca a célula onde está; quem é hostil ao
 * dono e entra numa célula de rastro é atingido uma vez por célula; armadilhas disparam no primeiro
 * hostil, na ordem rotativa do tick (sem prioridade fixa, §3.6).
 */
export function processarGatilhos(estado: EstadoJogo, ctx: ContextoSimulacao, aplicar: AplicarDireto, saida: EventoSimulacao[]): void {
  const tick = estado.tick;
  const duracao = ticksDe(ctx.balance.efeitos.rastroCelulaMs);
  for (const e of estado.entidades) {
    if (!vivo(e)) continue;
    for (const f of e.efeitos) {
      const tipoRastro = REGISTRO_EFEITOS[f.tipo].rastro;
      if (!tipoRastro || f.ateTick <= tick) continue;
      const tipo = tipoRastro === 'dano' ? 'rastro_dano' : 'rastro_efeito';
      const existente = estado.rastros.find((r) => r.x === e.x && r.y === e.y && r.donoId === e.id && r.tipo === tipo);
      if (existente) existente.ateTick = tick + duracao;
      else {
        estado.rastros.push({ x: e.x, y: e.y, donoId: e.id, ...(servoDaHorda(e) && { deServoNecromante: true }), equipeDono: e.equipe, ...(f.habilidadeId && { habilidadeId: f.habilidadeId }), tipo, valor: f.valor, interno: f.interno, ateTick: tick + duracao, atingidos: [] });
      }
    }
  }
  if (estado.rastros.length === 0 && estado.armadilhas.length === 0) return;
  const ordem = ordemRotativa(estado.entidades, tick);
  for (const r of estado.rastros) {
    const dono = ladoDoDono(estado, r);
    const podeReceber = r.interno?.tipo === 'cura' ? podeAjudar : podeFerir;
    for (const e of ordem) {
      // Ajuste de 24/10/2026 (D-091): o falcão do Aventureiro voa por cima de rastros e armadilhas.
      // Marco 40 (13/11/2026, D-164): quem voa (o Voo Arcano) também.
      if (e.x !== r.x || e.y !== r.y || !vivo(e) || noAr(e) || r.atingidos.includes(e.id) || !podeReceber(dono, e, ctx.modo)) continue;
      r.atingidos.push(e.id);
      const efeito = r.tipo === 'rastro_dano' ? null : r.interno;
      const origem = { id: r.donoId, ...(r.deServoNecromante && { deServoNecromante: true }), x: r.x, y: r.y, ...(r.perfuraPlaca && { perfuraPlaca: true }) };
      if (efeito) aplicar(e, efeito, origem, null);
      else causarDano(estado, ctx, e, r.valor, r.donoId, 'rastro_dano', saida, r);
    }
  }
  const disparadas = new Set<number>();
  const consumir = (a: Armadilha, alvo: Entidade) => {
    disparadas.add(a.id);
    consumirFileira(estado, a, alvo.id, disparadas, saida);
  };
  // 06/11/2026 (D-135): quem está em cada célula, uma vez por tick (o Mundo tem centenas de armadilhas e entidades).
  const porCelula = new Map<number, Entidade[]>();
  for (const e of ordem) {
    if (!vivo(e) || noAr(e)) continue;
    const chave = e.y * ctx.fase.largura + e.x;
    const lista = porCelula.get(chave);
    if (lista) lista.push(e);
    else porCelula.set(chave, [e]);
  }
  for (const a of estado.armadilhas) {
    // Marco 9A-2: com rearme, a armadilha fica inerte depois de disparar.
    if (a.inerteAteTick > tick || disparadas.has(a.id)) continue;
    // D-170: a armadilha pisada pelo Arqueiro espera o retardo; se ele saltou para trás nesse meio-tempo, ela dispara
    // no vazio e some (ele se salvou por um triz); se não, pega-o onde estiver.
    if (a.pisada) {
      if (a.pisada.ateTick > tick) continue;
      const { id, desdeTick } = a.pisada;
      delete a.pisada;
      const quem = buscarEntidade(estado, id);
      if (quem && vivo(quem) && podeFerir(ladoDoDono(estado, a), quem, ctx.modo)) {
        if ((quem.movimentoClasse?.recuoTick ?? -1) >= desdeTick) {
          if (quem.bolsa?.classeId === 'arqueiro') (quem.perfuracao ??= {}).aposEsquiva = true;
          saida.push({ t: 'armadilhaDisparou', tick, donoId: a.donoId, armadilhaId: a.id, alvoId: quem.id, ...(a.habilidadeId && { habilidadeId: a.habilidadeId }), x: a.x, y: a.y, ...(a.elemento && { elemento: a.elemento }), ...(a.runa && { runa: true }), protegido: true });
          consumir(a, quem);
        } else if (dispararArmadilha(estado, ctx, a, quem, aplicar, saida)) consumir(a, quem);
        continue;
      }
    }
    // 22/11/2026: quem está em qualquer célula do quadrado dela (a de 1 célula olha só a dela)
    const l = a.lado ?? 1;
    let naCelula: Entidade[] | null = null;
    for (let dy = 0; dy < l; dy++) for (let dx = 0; dx < l; dx++) {
      const la = porCelula.get((a.y + dy) * ctx.fase.largura + a.x + dx);
      if (la) naCelula = naCelula ? [...naCelula, ...la] : la;
    }
    if (!naCelula) continue; // 27/12/2026 (D-257): quase sempre não há ninguém em cima.
    const dono = ladoDoDono(estado, a);
    const alvo = naCelula.find((e) => vivo(e) && armadilhaCobre(a, e.x, e.y) && podeFerir(dono, e, ctx.modo));
    // Marco 40 (D-161): o aliado que pisa ganha o presente dela, uma vez.
    if (!alvo && a.aoAliado) {
      const amigo = naCelula.find((e) => vivo(e) && armadilhaCobre(a, e.x, e.y) && !e.invocacao && podeAjudar(dono, e, ctx.modo));
      if (amigo) {
        aplicar(amigo, a.aoAliado, { id: a.donoId, x: a.x, y: a.y }, null);
        delete a.aoAliado;
      }
    }
    if (!alvo) continue;
    if (pisarComRetardo(estado, ctx, a, alvo, saida)) continue;
    if (dispararArmadilha(estado, ctx, a, alvo, aplicar, saida)) consumir(a, alvo);
  }
  if (disparadas.size > 0) estado.armadilhas = estado.armadilhas.filter((a) => !disparadas.has(a.id));
}

/**
 * Dispara a armadilha em `alvo` (dano, efeito interno e evento). Com rearme fica inerte; sem, devolve true para quem
 * chamou tirá-la. Marco 18: também usado na falha do desarme (world/armadilhas-ocultas.ts).
 */
export function dispararArmadilha(estado: EstadoJogo, ctx: ContextoSimulacao, a: Armadilha, alvo: Entidade, aplicar: AplicarDireto, saida: EventoSimulacao[]): boolean {
  const tick = estado.tick;
  // Marco 40 (D-161): com rearmes, fica inerte 1 s e volta (gasta um rearme).
  const rearma = (a.rearmes ?? 0) > 0;
  const some = a.rearmeTicks <= 0 && !rearma;
  if (rearma) {
    a.rearmes = (a.rearmes ?? 0) - 1;
    a.inerteAteTick = tick + ticksDe(1000);
  } else if (!some) a.inerteAteTick = tick + a.rearmeTicks;
  const visual = { ...(a.habilidadeId && { habilidadeId: a.habilidadeId }), ...(a.elemento && { elemento: a.elemento }), ...(a.runa && { runa: true }) };
  // 06/11/2026 (D-135): o Passo leve gasta-se aqui; a armadilha some (ou rearma) sem ferir.
  if (gastarPassoLeve(estado, alvo)) {
    saida.push({ t: 'armadilhaDisparou', tick, donoId: a.donoId, armadilhaId: a.id, alvoId: alvo.id, x: a.x, y: a.y, ...visual, protegido: true });
    return some;
  }
  // 06/11/2026 (D-135): o valor mais uma parte da vida atual; o estado do elemento (ou o atordoar da explosão) e o
  // puxão na direção do hostil mais perto de quem pisou.
  causarDano(estado, ctx, alvo, danoDaArmadilha(ctx, a, alvo), a.donoId, 'armadilha', saida, a);
  const origem = { id: a.donoId, ...(a.deServoNecromante && { deServoNecromante: true }), x: a.x, y: a.y, ...(a.habilidadeId && { habilidadeId: a.habilidadeId }) };
  // Dentes conserva a aproximação do kit inicial do Arqueiro. Só o
  // movimento depois da queda pode agravar a ferida no primeiro pulso.
  const dentes = a.habilidadeId === 'armadilha_fisico';
  if (dentes) puxarAoHostil(estado, ctx, alvo, a.donoId, saida);
  const teia = a.habilidadeId === 'armar_teia';
  const protegidoDaTeia = teia && imuneATeia(alvo, tick);
  if (!protegidoDaTeia) {
    if (a.interno && vivo(alvo)) aplicar(alvo, a.interno, origem, null);
    const doDisparo = efeitoDoDisparo(ctx, a);
    if (doDisparo && vivo(alvo)) aplicar(alvo, doDisparo, origem, null);
    if (teia) protegerDeTeia(alvo, a.donoId, tick);
  }
  saida.push({ t: 'armadilhaDisparou', tick, donoId: a.donoId, armadilhaId: a.id, alvoId: alvo.id, x: a.x, y: a.y, ...visual });
  if (a.habilidadeId === 'armadilha_fogo' || a.habilidadeId === 'armadilha_raio') {
    propagarDisparo(estado, ctx, a, alvo, aplicar);
  } else if (!dentes && !protegidoDaTeia) {
    puxarAoHostil(estado, ctx, alvo, a.donoId, saida);
  }
  // Marco 25 (25/10/2026, D-100): quem viu disparar pode aprender a contornar as armadilhas desse dono.
  aprenderArmadilha(estado, ctx, a);
  return some;
}

/** Somente a primeira vítima sofre a parcela baseada na vida atual.
 * A Mina queima o entorno. O Fio busca os dois vizinhos mais próximos,
 * um salto por vez, sem atingir o mesmo corpo duas vezes. */
function propagarDisparo(estado: EstadoJogo, ctx: ContextoSimulacao, a: Armadilha, alvo: Entidade, aplicar: AplicarDireto): void {
  const dono = ladoDoDono(estado, a);
  const origem = { id: a.donoId, ...(a.deServoNecromante && { deServoNecromante: true }), x: alvo.x, y: alvo.y, ...(a.habilidadeId && { habilidadeId: a.habilidadeId }) };
  const candidatos = estado.entidades.filter(e => e !== alvo && vivo(e) && !noAr(e) && podeFerir(dono, e, ctx.modo));
  if (a.habilidadeId === 'armadilha_fogo') {
    for (const e of candidatos) {
      if (chebyshev(e, alvo) > 1) continue;
      aplicar(e, construirEfeito('dano_direto', { valor: a.valor }), origem, null);
      if (a.interno && vivo(e)) aplicar(e, a.interno, origem, null);
    }
    return;
  }
  const carga = construirEfeito('eletrizado', { duracaoMs: 3000 });
  if (vivo(alvo)) aplicar(alvo, carga, origem, null);
  let de = alvo;
  for (let i = 0; i < 2; i++) {
    candidatos.sort((x, y) => chebyshev(de, x) - chebyshev(de, y) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    const e = candidatos.shift();
    if (!e || chebyshev(de, e) > 3) break;
    aplicar(e, construirEfeito('atordoar', { duracaoMs: 400 }), origem, null);
    aplicar(e, carga, { ...origem, saltoDeId: de.id }, null);
    de = e;
  }
}

/**
 * D-170: quem tem retardo (o Arqueiro, `armadilhas.retardoPorClasse`) vê a armadilha sob os pés por um instante antes
 * do disparo. Logo depois de um Salto para Trás, não: quem cai em outra armadilha leva o dano na hora.
 */
function pisarComRetardo(estado: EstadoJogo, ctx: ContextoSimulacao, a: Armadilha, alvo: Entidade, saida: EventoSimulacao[]): boolean {
  const b = ctx.balance.armadilhas;
  const retardo = b.retardoPorClasse[classeDe(alvo)] ?? 0;
  const recuo = alvo.movimentoClasse?.recuoTick;
  if (retardo <= 0 || (recuo !== undefined && estado.tick - recuo < ticksDe(b.semRetardoDepoisDoRecuoMs))) return false;
  a.pisada = { id: alvo.id, desdeTick: estado.tick, ateTick: estado.tick + ticksDe(retardo) };
  if (!a.reveladaPara.includes(alvo.id)) {
    a.reveladaPara.push(alvo.id);
    saida.push({ t: 'armadilhaRevelada', tick: estado.tick, id: alvo.id, armadilhaId: a.id, x: a.x, y: a.y });
  }
  return true;
}

/** Dano fixo de rastro ou armadilha: respeita `imune_dano` e conta participação para o XP. */
export function causarDano(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  alvo: Entidade,
  valor: number,
  origemId: EntidadeId,
  tipo: 'rastro_dano' | 'armadilha' | 'reflexo',
  saida: EventoSimulacao[],
  origem: Pick<OrigemFluxo, 'perfuraPlaca' | 'deServoNecromante'> = {},
): void {
  const imune = imunePorPlacas(alvo, estado.tick) || alvo.efeitos.some((f) => f.ateTick > estado.tick && REGISTRO_EFEITOS[f.tipo].imuneDano);
  const quem = buscarEntidade(estado, origemId);
  if (quem && quem !== alvo && mesmoGrupo(quem, alvo)) return;
  const fator = (quem ? extraGuerreiro(ctx, quem, alvo) : 1) * protecaoInicial(estado, ctx, alvo, quem);
  const recebido = desviarDano(estado, ctx, alvo, imune ? 0 : Math.max(0, Math.round(valor * fator)), undefined, quem, saida).dano;
  const dano = retirarVida(alvo, recebido, estado.tick, estado.rng,
    origem.perfuraPlaca || perfuraPorEstado(estado, quem, alvo), origem.deServoNecromante || servoDaHorda(quem));
  if (quem) pulsarAura(estado, ctx, quem, alvo, dano, saida);
  if (dano > 0) registrarParticipacao(alvo, origemId, estado.tick, ctx);
  saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: alvo.id, origemId, tipo, dano, cura: 0, mana: 0 });
}
