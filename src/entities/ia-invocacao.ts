import { distribuir, posicionar } from './tatica-horda';
import { faixaDaFormula } from '../combat/dados';
// IA das invocações (§2.9). Marco 10A-3 (14/10/2026), D-054. Etapa 2 do tick, no lugar da IA comum
// para quem tem `invocacao`. Alvos sempre por `relacao()` (alvoOfensivoValido), com o avatar hostil
// primeiro. Raio de engajamento de 5 células; ataca adjacente (Chebyshev ≤ 1); sem alvo, segue o
// dono a 2 células. Comportamentos:
//   agressivo -> o hostil mais próximo;  assassino -> o de menor HP;
//   protetor  -> só quem ameaça o dono, a até 3 células dele, sem se afastar mais que isso do dono;
//   curador   -> não ataca: cura o dono pelo dispatcher, com recarga própria;
//   isca      -> imóvel.
// Ao engajar, a invocação fica em `perseguindo` (a regeneração enxerga o perigo).

import { naNevoaDoDono, postoDormente } from '../combat/movimento-classe';
import { alvoOfensivoValido, iniciarAcao, prioridadeDeAlvo, recargaRestante } from '../combat/acao';
import { aplicarEfeito } from '../combat/efeitos';
import { celulaOcupada, chebyshev } from '../combat/geometria';
import { construirEfeito } from '../combat/registro-efeitos';
import { ataqueDoMorto } from '../combat/sintonia-necromante';
import { aliadoProximo, mestre, servoReal } from '../combat/dominio-mortos';
import { ataqueAutomaticoPausado } from '../combat/pausa-automatica';
import { DISPARO_DA_HORDA, magiasDaHorda } from '../combat/magias-horda';
import { habilidadeDoAtor } from '../combat/perfil';
import { tiroLivre } from '../combat/linha-de-tiro';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import type { Celula } from '../core/comandos';
import { passavel } from '../world/fase';
import { temTronco } from '../world/troncos';
import { pararMovimento, planejarCaminho } from '../world/movimento';
import { emPasso, vivo, type Entidade, type EstadoIa } from './entidade';
import type { PresetInvocacao, PresetInimigo } from './presets';

const chaveCura = (id: string) => `${id}_cura_invocacao`;

function ameacaODono(estado: EstadoJogo, x: Entidade, dono: Entidade, janelaTicks: number): boolean {
  if (x.ia?.alvoId === dono.id) return true;
  return dono.participacao.some((p) => p.id === x.id && estado.tick - p.tick <= janelaTicks);
}

/** O alvo da vez pelo comportamento; avatar hostil sempre primeiro. */
function escolherAlvo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dono: Entidade | undefined): Entidade | null {
  const inv = e.invocacao;
  if (!inv) return null;
  const r = ctx.balance.invocacoes;
  const origem = celulaOcupada(e);
  const janela = ticksDe(ctx.balance.combate.janelaParticipacaoS * 1000);
  let melhor: Entidade | null = null;
  let chaveMelhor: number[] = [];
  for (const x of estado.entidades) {
    if (x.id === e.id || !alvoOfensivoValido(estado, ctx, e, x)) continue;
    const d = chebyshev(origem, celulaOcupada(x));
    if (d > r.raioEngajamento) continue;
    if (inv.comportamento === 'protetor') {
      if (!dono || chebyshev(celulaOcupada(dono), celulaOcupada(x)) > r.raioProtetor || !ameacaODono(estado, x, dono, janela)) continue;
    }
    const ordem = dono?.tecnica;
    if (ordem && ordem.ate > estado.tick && ordem.alvo === x.id &&
        (ordem.id === 'senhor_da_horda' || (ordem.id === 'mestre_de_feras' && ordem.vinculo === e.id))) return x;
    const chave = inv.comportamento === 'assassino' ? [prioridadeDeAlvo(x), x.hp, d] : [prioridadeDeAlvo(x), d, x.hp];
    const c = melhor ? compara(chave, chaveMelhor) : -1;
    if (!melhor || c < 0 || (c === 0 && x.id < melhor.id)) {
      melhor = x;
      chaveMelhor = chave;
    }
  }
  return melhor;
}

/** Sem percepção própria. Só a defesa automática depende da distância ao mestre. */
function alvoDaHorda(s: EstadoJogo, ctx: ContextoSimulacao, servo: Entidade, dono: Entidade) {
  const buscar = (id?: string | null) => {
    const x = id && buscarEntidade(s, id);
    return x && alvoOfensivoValido(s, ctx, servo, x) ? x : null;
  };
  const comandante = (dono.posseId && buscarEntidade(s, dono.posseId)) || dono;
  const selecionado = buscar(comandante.alvoSelecionado);
  const h = dono.dominioMortos;
  const foco = h?.focoDirigido;
  if (foco) {
    if (foco.comandante === comandante.id && selecionado?.id === foco.alvo && selecionado.geracao === foco.geracao)
      return { alvo: selecionado, investir: true };
    if (comandante.alvoSelecionado !== foco.alvo || comandante.id !== foco.comandante || (selecionado && selecionado.geracao !== foco.geracao))
      delete h.focoDirigido;
  }
  const tecnica = dono.tecnica;
  const ordem = tecnica?.id === 'senhor_da_horda' && tecnica.ate > s.tick && buscar(tecnica.alvo);
  if (ordem) return { alvo: ordem, investir: true };

  // O último agressor válido tem prioridade sobre a defesa automática, mesmo longe do mestre.
  const desde = s.tick - ticksDe(ctx.balance.combate.janelaParticipacaoS * 1000);
  for (let i = servo.participacao.length - 1; i >= 0; i--) {
    const golpe = servo.participacao[i];
    if (!golpe || golpe.tick < desde) break;
    const agressor = buscar(golpe.id);
    if (agressor) return { alvo: agressor, investir: true };
  }
  if (dono.formacaoHorda === 'alvo') return { alvo: selecionado, investir: true };

  const centro = celulaOcupada(dono);
  const origem = celulaOcupada(servo);
  const atingido = h?.preparado && h.preparado.ate >= s.tick ? h.preparado.alvo : null;
  let alvo = buscar(comandante.acao?.alvoId) ?? selecionado ?? buscar(atingido);
  let menor = alvo ? distribuir(s, ctx, servo, alvo, chebyshev(origem, celulaOcupada(alvo))) : Infinity;
  for (const x of s.entidades) {
    const ia = x.ia;
    const notou = ia?.alvoId === dono.id && (ia.modo === 'perseguindo' || (ia.modo === 'hesitando' && !ia.foraDaZonaTicks));
    if (x === alvo) continue;
    if (x.acao?.alvoId === servo.id && alvoOfensivoValido(s, ctx, servo, x)) return { alvo: x, investir: true };
    if (!notou && x.acao?.alvoId !== dono.id) continue;
    const pos = celulaOcupada(x);
    if (chebyshev(centro, pos) > ctx.balance.invocacoes.raioEngajamento || !alvoOfensivoValido(s, ctx, servo, x)) continue;
    const peso = distribuir(s, ctx, servo, x, chebyshev(origem, pos));
    if (peso < menor || (peso === menor && alvo && alvo !== selecionado && x.id < alvo.id)) {
      alvo = x;
      menor = peso;
    }
  }
  return { alvo, investir: false };
}

function compara(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// Marco 28 (30/10/2026, D-127): invocação não colide com aliado, então criaturas iguais seguiam o dono e cercavam o alvo
// pela mesma célula, uma sobre a outra. Cada uma tem um lugar próprio: o índice entre as do mesmo dono (por id).
const ANEL: readonly (readonly [number, number])[] = [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, 2], [-2, 0], [2, 0], [0, -2], [-2, 2], [2, 2], [-2, -2], [2, -2]];
const VIZINHAS: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

function irmas(estado: EstadoJogo, e: Entidade): Entidade[] {
  const dono = e.invocacao?.donoId;
  if (!dono) return [];
  return estado.entidades.filter((x) => vivo(x) && x.invocacao?.donoId === dono).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** A célula da vez em volta de `centro`, a partir do índice de `e` entre as irmãs, pulando paredes e irmãs. */
function lugarProprio(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, centro: Celula, offsets: readonly (readonly [number, number])[]): Celula | null {
  const lista = irmas(estado, e);
  const i = Math.max(0, lista.indexOf(e));
  for (let k = 0; k < offsets.length; k++) {
    const [dx, dy] = offsets[(i + k) % offsets.length] ?? [0, 0];
    const c = { x: centro.x + dx, y: centro.y + dy };
    if (!passavel(ctx.fase, c.x, c.y) || temTronco(ctx.fase, c.x, c.y)) continue;
    if (lista.some((x) => x !== e && celulaOcupada(x).x === c.x && celulaOcupada(x).y === c.y)) continue;
    return c;
  }
  return null;
}

/** Outra irmã com id menor está na mesma célula: esta é quem sai. */
function empilhada(estado: EstadoJogo, e: Entidade): boolean {
  const aqui = celulaOcupada(e);
  return irmas(estado, e).some((x) => x.id < e.id && celulaOcupada(x).x === aqui.x && celulaOcupada(x).y === aqui.y);
}

function seguirDono(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dono: Entidade | undefined, guarda = false): void {
  if (!dono || !vivo(dono) || emPasso(e) || e.caminho.length > 0) return;
  const perto = chebyshev(celulaOcupada(e), celulaOcupada(dono)) <= (guarda ? 1 : ctx.balance.invocacoes.distanciaDono);
  if (perto && !empilhada(estado, e)) return;
  const lugar = lugarProprio(estado, ctx, e, celulaOcupada(dono), guarda ? VIZINHAS : ANEL) ?? { x: dono.x, y: dono.y };
  planejarCaminho(e, lugar, ctx, estado.tick, [], ctx.balance.ia.maxPassosPerseguicao);
}

function curarDono(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dono: Entidade | undefined, p: PresetInvocacao, saida: EventoSimulacao[]): void {
  const cura = p.cura;
  if (!cura || !dono || !vivo(dono) || dono.hp >= dono.hpMax) return;
  if (chebyshev(celulaOcupada(e), celulaOcupada(dono)) > ctx.balance.invocacoes.raioEngajamento) return;
  const chave = chaveCura(e.id);
  if ((estado.recargas[chave] ?? 0) > estado.tick) return;
  estado.recargas[chave] = estado.tick + ticksDe(cura.recargaMs);
  const antes = dono.hp;
  aplicarEfeito(estado, ctx, dono, construirEfeito('cura', { valor: cura.valor }), { id: e.id, x: e.x, y: e.y }, null, saida);
  saida.push({ t: 'invocacaoCurou', tick: estado.tick, id: e.id, donoId: dono.id, cura: dono.hp - antes });
}

function mudarModo(ia: EstadoIa, modo: EstadoIa['modo'], alvoId: string | null, tick: number): void {
  if (ia.modo === modo && ia.alvoId === alvoId) return;
  ia.modo = modo;
  ia.alvoId = alvoId;
  ia.modoDesdeTick = tick;
  ia.alvoCacheX = -1;
  ia.alvoCacheY = -1;
}

export function processarInvocacao(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, preset: PresetInimigo, saida: EventoSimulacao[]): void {
  const inv = e.invocacao;
  if (!inv) return;
  const dono = buscarEntidade(estado, inv.donoId);
  if (dono?.posseId === e.id) return;
  if (dono?.guardia?.pet?.alvo===e.id && dono.guardia.pet.ate>estado.tick) {
    e.formaCorpo = dono.formaCorpo ?? null;
    seguirDono(estado,ctx,e,dono);
    return;
  }
  if (inv.comportamento === 'isca' || inv.tecno) return; // D-239: a máquina do Artífice tem a IA dela
  // Marco 40 (13/11/2026, D-164): o servo do Posto dos Mortos espera parado. D-168: o servo na névoa vai com o
  // Necromante (o núcleo o leva, sem lutar).
  if (postoDormente(estado, ctx, e) || naNevoaDoDono(estado, e)) return;
  if (inv.comportamento !== 'curador' && inv.comportamento !== 'escoltado' && ataqueAutomaticoPausado(estado, ctx, e, dono)) {
    if (ia.alvoId) pararMovimento(e);
    mudarModo(ia, 'patrulha', null, estado.tick);
    if (inv.comportamento !== 'torre') seguirDono(estado, ctx, e, dono);
    return;
  }
  // Marco 28 (D-127): a Flecha-âncora do Arqueiro não anda; atira no hostil mais perto no alcance do básico dela.
  if (inv.comportamento === 'torre') {
    atirarDaTorre(estado, ctx, e, ia, preset, saida);
    return;
  }
  const farol = dono?.guardia?.farol;
  if (farol && farol.ate>estado.tick && dono.guardia?.vida === dono.geracao) {
    if (!emPasso(e) && !e.caminho.length && chebyshev(e,farol)>1) planejarCaminho(e,farol,ctx,estado.tick,[],ctx.balance.ia.maxPassosPerseguicao);
    return;
  }
  // Marco 38 (08/11/2026, D-142): o protegido da escolta só acompanha quem o leva.
  if (inv.comportamento === 'escoltado') {
    mudarModo(ia, 'patrulha', null, estado.tick);
    seguirDono(estado, ctx, e, dono);
    return;
  }
  if (inv.comportamento === 'curador') {
    if (preset.invocacao) curarDono(estado, ctx, e, dono, preset.invocacao, saida);
    mudarModo(ia, 'patrulha', null, estado.tick);
    seguirDono(estado, ctx, e, dono);
    return;
  }
  const ordem = dono?.tecnica;
  const guarda = dono && ordem?.id === 'senhor_da_horda' && ordem.modo === 2 && ordem.ate > estado.tick;
  const horda = dono && mestre(dono) && servoReal(e) ? alvoDaHorda(estado, ctx, e, dono) : undefined;
  const formacao = horda && !horda.investir ? dono?.formacaoHorda : undefined;
  const protegido = formacao === 'aliado' && dono ? aliadoProximo(estado, ctx, dono) : formacao === 'mestre' ? dono : undefined;
  const alvo = horda ? horda.alvo : escolherAlvo(estado, ctx, e, dono);
  if (horda && ia.alvoId !== (alvo?.id ?? null)) {
    pararMovimento(e);
    // A nova ordem interrompe o preparo contra o alvo anterior, sem mexer em projéteis já lançados ou na recarga.
    if (ia.alvoId && alvo && dono?.dominioMortos?.focoDirigido?.alvo === alvo.id && e.acao) {
      saida.push({ t: 'acaoCancelada', tick: estado.tick, acaoId: e.acao.acaoId, atorId: e.id, motivo: 'substituido' });
      e.acao = null;
    }
  }
  if (protegido && !alvo) {
    mudarModo(ia, 'patrulha', null, estado.tick);
    seguirDono(estado, ctx, e, protegido, inv.modo !== 'caster');
    return;
  }
  if (guarda && !horda?.investir && (!alvo || chebyshev(celulaOcupada(dono), celulaOcupada(alvo)) > 2)) {
    mudarModo(ia, 'patrulha', null, estado.tick);
    seguirDono(estado, ctx, e, dono);
    return;
  }
  // O protetor não se afasta do dono além do raio dele.
  const longeDemais = !horda && inv.comportamento === 'protetor' && dono !== undefined && chebyshev(celulaOcupada(e), celulaOcupada(dono)) > ctx.balance.invocacoes.raioProtetor;
  if (!alvo || longeDemais) {
    mudarModo(ia, 'patrulha', null, estado.tick);
    seguirDono(estado, ctx, e, dono);
    return;
  }
  mudarModo(ia, 'perseguindo', alvo.id, estado.tick);
  if (dono && mestre(dono) && posicionar(estado,ctx,e,alvo,protegido && chebyshev(protegido, alvo) <= 2 ? protegido : undefined)) return;
  if (inv.necromancia && inv.modo === 'caster' && dono) {
    if (e.acao || estado.tick < ia.proximoAtaqueTick) return;
    const magia = escolherMagia(estado, ctx, e, dono, alvo, ia.ataquesFeitos);
    if (magia) perseguirEAtacar(estado, ctx, e, ia, preset, alvo, magia.alcance, magia.id, saida, magia.celula);
    return;
  }
  // Marco 24 (D-095): com a vertente Lich, os mortos atiram de longe.
  if (inv.materiaDoLivro === 'fogo') {
    // Usa o feitiço do piromante com a mira fixa de área. Só o servo deste
    // livro muda de comportamento, sem alterar os monstros do mesmo preset.
    ia.proximoAtaqueTick = Math.max(ia.proximoAtaqueTick, estado.tick + recargaRestante(estado, e.id, 'bola_de_fogo'));
    perseguirEAtacar(estado, ctx, e, ia, preset, alvo, ctx.balance.invocacoes.raioEngajamento, 'bola_de_fogo', saida);
    return;
  }
  const lich = ataqueDoMorto(estado, ctx, e);
  perseguirEAtacar(estado, ctx, e, ia, preset, alvo, lich?.alcance ?? 1, lich?.habilidade ?? e.ataqueBasico, saida);
}

/** Alterna as técnicas prontas, preferindo uma que já alcance o alvo. */
function escolherMagia(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, dono: Entidade, alvo: Entidade, vez: number) {
  const ids = magiasDaHorda(ctx, e, dono);
  const origem = celulaOcupada(e), destino = celulaOcupada(alvo);
  const distancia = chebyshev(origem, destino);
  let melhor: { id: string; alcance: number; celula: boolean } | undefined;
  let maior = -1;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[(vez + i) % ids.length];
    if (!id || recargaRestante(estado, e.id, id)) continue;
    const h = habilidadeDoAtor(ctx, e, id, estado.tick);
    if (!h) continue;
    const alcance = h.tipoArea === 'ao_redor' ? h.raioArea : h.alcanceCelulas;
    const livre = h.politicaImpacto !== 'projetil' || tiroLivre(estado, ctx, origem, destino);
    const magia = { id, alcance: livre ? alcance : 0, celula: h.politicaAlvo === 'celula' };
    if (distancia <= magia.alcance) {
      if (dono.formacaoHorda !== 'alvo') return magia;
      const faixa = h.formulaDano && faixaDaFormula(h.formulaDano);
      const peso = faixa ? faixa.min + faixa.max : 0;
      if (peso > maior) { maior = peso; melhor = magia; }
    } else if (maior < 0 && (!melhor || magia.alcance > melhor.alcance)) melhor = magia;
  }
  if (melhor || recargaRestante(estado, e.id, DISPARO_DA_HORDA)) return melhor;
  // A técnica original tem prioridade. Durante a recarga, não deixa o morto parado por vários segundos.
  const disparo = ctx.conteudo.habilidades.get(DISPARO_DA_HORDA);
  if (!disparo) return;
  return { id: disparo.id, alcance: tiroLivre(estado, ctx, origem, destino) ? disparo.alcanceCelulas : 0, celula: false };
}

/** Vai até o alvo (sem empilhar com as irmãs) e, no alcance, ataca no intervalo do preset. */
function perseguirEAtacar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, preset: PresetInimigo, alvo: Entidade, alcance: number, habilidade: string, saida: EventoSimulacao[], miraCelula = habilidade === 'bola_de_fogo'): void {
  const celulaAlvo = celulaOcupada(alvo);
  if (chebyshev(celulaOcupada(e), celulaAlvo) <= alcance) {
    const caster = e.invocacao?.modo === 'caster';
    if (caster && e.caminho.length > 0 && !empilhada(estado, e)) pararMovimento(e);
    // Na mesma célula de uma irmã: dá um passo para outra vizinha do alvo antes de golpear.
    if (!emPasso(e) && e.caminho.length === 0 && empilhada(estado, e)) {
      const lugar = lugarProprio(estado, ctx, e, celulaAlvo, VIZINHAS);
      if (lugar) {
        planejarCaminho(e, lugar, ctx, estado.tick, saida, ctx.balance.ia.maxPassosPerseguicao);
        return;
      }
    }
    if (!emPasso(e) && e.caminho.length === 0) pararMovimento(e);
    if (!e.acao && estado.tick >= ia.proximoAtaqueTick && iniciarAcao(estado, ctx, e, habilidade, miraCelula ? celulaAlvo : alvo.id, saida)) {
      const intervalo = caster ? Math.max(preset.intervaloAtaqueMs, ctx.balance.necromancia.caster.recargaMinMs) : preset.intervaloAtaqueMs;
      ia.proximoAtaqueTick = estado.tick + ticksDe(intervalo);
      ia.ataquesFeitos++;
    }
    return;
  }
  // Recalcula o caminho quando o alvo andou ou o caminho acabou (cache como o do perseguidor, §2.3).
  const andou = ia.alvoCacheX !== celulaAlvo.x || ia.alvoCacheY !== celulaAlvo.y;
  if (!andou && (emPasso(e) || e.caminho.length > 0 || e.waypoints.length > 0)) return;
  ia.alvoCacheX = celulaAlvo.x;
  ia.alvoCacheY = celulaAlvo.y;
  planejarCaminho(e, lugarProprio(estado, ctx, e, celulaAlvo, VIZINHAS) ?? celulaAlvo, ctx, estado.tick, saida, ctx.balance.ia.maxPassosPerseguicao);
}

function atirarDaTorre(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, preset: PresetInimigo, saida: EventoSimulacao[]): void {
  const alvo = escolherAlvo(estado, ctx, e, undefined);
  mudarModo(ia, alvo ? 'perseguindo' : 'patrulha', alvo?.id ?? null, estado.tick);
  if (!alvo || e.acao || estado.tick < ia.proximoAtaqueTick) return;
  if (iniciarAcao(estado, ctx, e, e.ataqueBasico, alvo.id, saida)) ia.proximoAtaqueTick = estado.tick + ticksDe(preset.intervaloAtaqueMs);
}
