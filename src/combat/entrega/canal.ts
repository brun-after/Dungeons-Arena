// Marco 49 (21/11/2026, D-194): o canal — a rajada (um fluxo de projéteis por alguns segundos) e o feixe (o laser do
// elemento). Fica na entidade que canaliza (`canal`), paga mana por pulso, segue o alvo e acaba quando o tempo passa,
// a mana falta, o alvo cai ou sai do alcance, quem canaliza é impedido ou começa outra ação, ou pede a mesma skill de
// novo (soltar). O feixe segue o alvo que o jogador escolher enquanto dura e, se o alvo cai, salta para o hostil mais
// perto de onde ele caiu (até `saltoRaio`, dentro do alcance) em vez de apagar. No feixe, cada pulso empilha exposição no alvo: o pulso seguinte fere mais, e o estado do elemento
// cresce enquanto ele fica no raio. Quem canaliza o feixe anda devagar (world/movimento.ts). Puro.

import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { podeAtingir, podeFerir } from '../../modos/relacao';
import { resolverHabilidade } from '../compilar-habilidade';
import type { FonteDeDano } from '../dano';
import { acaoBloqueada, aplicarEfeito } from '../efeitos';
import { construirEfeito } from '../registro-efeitos';
import { elementoDoCenario, quebrarEm } from '../quebraveis';
import { moldarTerra } from '../relevo-temporario';
import { muralhaEm } from '../tatica';
import { registrarExposicao } from '../elos-forma';
import { celulasDaLinha } from '../formas';
import { celulaOcupada, chebyshev } from '../geometria';
import { aliadosEmVolta, aplicarImpacto } from '../golpe';
import type { Habilidade } from '../habilidades';
import { ritmoDoCanal } from './cadencias';
import { criarProjetil } from './projetil';
import type { CanalAtivo } from './tipos';

/** Solta o canal (a mesma skill pedida de novo). */
export function soltarCanal(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, saida: EventoSimulacao[]): boolean {
  const c = ator.canal;
  // Só soltar de propósito converte o calor. Perder a vítima, ser
  // interrompido ou chegar ao fim do tempo dissipa a reserva.
  if (c?.habilidadeId === 'fio_fogo' && c.brasas && c.brasas >= 3 && c.ateTick > estado.tick &&
      !acaoBloqueada(ator, estado.tick, 'magico')) {
    aplicarEfeito(estado, ctx, ator, construirEfeito('escudo', { valor: c.brasas * 2, duracaoMs: 3000 }),
      { id: ator.id, x: ator.x, y: ator.y, habilidadeId: c.habilidadeId }, null, saida);
  }
  delete ator.canal;
  return true;
}

const hostilVisivel = (estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, e: Entidade, afeta = podeFerir): boolean =>
  e !== ator && vivo(e) && afeta(ator, e, ctx.modo) && e.invisivelAteTick <= estado.tick;

/**
 * 21/11/2026 (D-194): a mesma skill do feixe pedida de novo num alvo diferente troca o alvo do feixe (no mesmo, ou sem
 * alvo, solta). Devolve se trocou.
 */
export function trocarAlvoDoFeixe(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvoId: string | null): boolean {
  const c = ator.canal;
  if (c?.tipo !== 'feixe' || !alvoId || alvoId === c.alvoId) return false;
  const novo = buscarEntidade(estado, alvoId);
  const hab = resolverHabilidade(ctx, c.chave);
  if (!novo || !hab || !hostilVisivel(estado, ctx, ator, novo) || chebyshev(celulaOcupada(ator), celulaOcupada(novo)) > hab.alcanceCelulas) return false;
  c.alvoId = novo.id;
  delete c.ponta;
  return true;
}

/** O hostil mais perto de onde o alvo do feixe caiu (até `saltoRaio`), dentro do alcance de quem canaliza. */
function proximoDoFeixe(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, c: CanalAtivo, alcance: number): Entidade | null {
  const onde = { x: c.miraX, y: c.miraY };
  const de = celulaOcupada(ator);
  const raio = ctx.balance.entrega.feixe.saltoRaio;
  let melhor: Entidade | null = null;
  let dMelhor = Infinity;
  for (const e of estado.entidades) {
    if (e.id === c.alvoId || !hostilVisivel(estado, ctx, ator, e)) continue;
    const k = celulaOcupada(e);
    const d = chebyshev(k, onde);
    if (d > raio || chebyshev(de, k) > alcance) continue;
    if (d < dMelhor || (d === dMelhor && melhor && e.id < melhor.id)) [melhor, dMelhor] = [e, d];
  }
  return melhor;
}

/**
 * O alvo do canal neste tick: no feixe, o escolhido pelo jogador (se mudou e está no alcance) e, se o alvo caiu, o
 * mais perto de onde ele caiu. Devolve null quando o canal deve acabar.
 */
function alvoDoCanal(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, c: CanalAtivo, hab: Habilidade): Entidade | null | 'chao' {
  if (!c.alvoId) return 'chao';
  // Troca só quando o jogador escolhe outro alvo durante o feixe (não pela escolha automática que já havia).
  if (c.escolhido === undefined) c.escolhido = ator.alvoSelecionado;
  if (c.tipo === 'feixe' && ator.alvoSelecionado !== c.escolhido) {
    c.escolhido = ator.alvoSelecionado;
    trocarAlvoDoFeixe(estado, ctx, ator, ator.alvoSelecionado);
  }
  const alvo = buscarEntidade(estado, c.alvoId);
  if (alvo && vivo(alvo)) return hostilVisivel(estado, ctx, ator, alvo) ? alvo : null;
  if (c.tipo !== 'feixe') return null;
  const proximo = proximoDoFeixe(estado, ctx, ator, c, hab.alcanceCelulas);
  if (proximo) c.alvoId = proximo.id;
  return proximo;
}

/** Começa a rajada ou o feixe; o primeiro pulso sai neste tick. */
export function iniciarCanal(estado: EstadoJogo, ator: Entidade, hab: Habilidade, fonte: FonteDeDano, acaoId: number, alvo: Entidade | null, mira: { x: number; y: number }): void {
  const e = hab.entrega;
  if (!e || (e.cadencia !== 'rajada' && e.cadencia !== 'feixe')) return;
  ator.canal = {
    chave: hab.chave,
    habilidadeId: hab.id,
    acaoId,
    tipo: e.cadencia,
    alvoId: alvo && alvo !== ator ? alvo.id : null,
    miraX: mira.x,
    miraY: mira.y,
    ateTick: estado.tick + ticksDe(e.duracaoMs),
    proximoTick: estado.tick,
    pulsos: 0,
    ...(fonte.varianteEstilo && { varianteEstilo: fonte.varianteEstilo }), ...(fonte.poderesEstilo && { poderesEstilo: fonte.poderesEstilo }),
    bonusAtributo: fonte.bonusAtributo,
    carisma: fonte.carisma,
    multRolagem: fonte.multRolagem,
    potencia: fonte.potencia,
    multDano: fonte.multDano,
    multCura: fonte.multCura,
    exposicao: {},
    alcance: hab.alcanceCelulas,
    ...(hab.efeitosDoCombo && { efeitosDoCombo: hab.efeitosDoCombo }),
    ...(fonte.d20Minimo && { d20Minimo: fonte.d20Minimo }),
    ultimoX: ator.px,
    ultimoY: ator.py,
  };
}

function fonteDoCanal(ator: Entidade, c: CanalAtivo, mult: number): FonteDeDano {
  return { id: ator.id, equipe: ator.equipe, ...(c.varianteEstilo && { varianteEstilo: c.varianteEstilo }), ...(c.poderesEstilo && { poderesEstilo: c.poderesEstilo }), bonusAtributo: c.bonusAtributo, carisma: c.carisma, multRolagem: c.multRolagem, potencia: c.potencia, multDano: c.multDano * mult, multCura: c.multCura, ...(c.d20Minimo && { d20Minimo: c.d20Minimo }) };
}

/** Os hostis na linha do feixe, do mais perto ao mais longe (o primeiro, ou todos se a skill atravessa). */
function naLinha(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, destino: { x: number; y: number }): { alvos: Entidade[]; ponta: NonNullable<CanalAtivo['ponta']> } {
  const de = celulaOcupada(ator);
  const comprimento = hab.id === 'feixe_raio' ? hab.alcanceCelulas : Math.max(1, chebyshev(de, destino));
  const linha = celulasDaLinha(de, destino, comprimento, ctx.fase);
  const achados: Entidade[] = [];
  let ponta: NonNullable<CanalAtivo['ponta']> = de;
  for (const c of linha) {
    if (muralhaEm(estado, c.x, c.y)) break;
    const aqui = estado.entidades
      .filter((e) => hostilVisivel(estado, ctx, ator, e, podeAtingir))
      .filter((e) => {
        const k = celulaOcupada(e);
        return k.x === c.x && k.y === c.y;
      })
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    ponta = { x: c.x, y: c.y, ...(aqui[0] && { alvoId: aqui[0].id }) };
    achados.push(...aqui);
    if (achados.length > 0 && !hab.perfura) break;
  }
  return { alvos: achados, ponta };
}

/** Um pulso do canal: a rajada solta um projétil; o feixe fere quem está na linha, com a exposição. */
function pulsar(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, c: CanalAtivo, hab: Habilidade, destino: { x: number; y: number }, saida: EventoSimulacao[]): void {
  const r = ctx.balance.entrega;
  if (c.tipo === 'rajada') {
    const e = hab.entrega;
    const pct = ritmoDoCanal(hab, r)?.partes?.[c.pulsos - 1] ?? r.rajada.pulsoPct;
    const fonte = fonteDoCanal(ator, c, pct / 100);
    const tiro = criarProjetil(estado, ctx, ator, hab, c.acaoId, fonte, { de: celulaOcupada(ator), para: destino, tipo: e?.trajetoria ?? 'reta', lado: c.pulsos % 2 === 0 ? 1 : -1, desvio: 0, mult: 1, saiEmMs: 0 }, saida);
    tiro.pulso = c.pulsos;
    if (hab.id === 'fragmentos_gelo' && c.alvoId) tiro.perseguirId = c.alvoId;
    return;
  }
  const { alvos, ponta } = naLinha(estado, ctx, ator, hab, destino);
  c.ponta = ponta;
  const de = celulaOcupada(ator);
  if (hab.formulaDano && chebyshev(de, ponta) > 0) {
    if (elementoDoCenario(ctx, hab) === 'terra') moldarTerra(estado, ctx, ator, hab.id, c.acaoId, ponta);
    quebrarEm(estado, ctx, celulasDaLinha(de, ponta, chebyshev(de, ponta), ctx.fase), ator, saida, elementoDoCenario(ctx, hab));
  }
  const gelo = hab.id === 'feixe_gelo';
  const parado = ator.px === c.ultimoX && ator.py === c.ultimoY;
  [c.ultimoX, c.ultimoY] = [ator.px, ator.py];
  // Romper a linha desfaz a concentração. Mover-se ainda permite frear a presa.
  if (gelo || hab.id === 'feixe_raio') {
    c.exposicao = gelo && !parado ? {} : Object.fromEntries(
      Object.entries(c.exposicao).filter(([id]) => alvos.some(a => a.id === id)),
    );
  }
  alvos.forEach((alvo, indice) => {
    const exp = c.exposicao[alvo.id] ?? 0;
    const volta = hab.entrega?.sentido === 'volta';
    const fonte = fonteDoCanal(ator, c, (r.feixe.pulsoPct / 100) * (1 + exp / 100) * (volta ? r.volta.danoPct / 100 : 1));
    const antes = alvo.hp;
    aplicarImpacto(estado, ctx, alvo, { acaoId: c.acaoId, fonte, hab, indice, secundario: indice > 0 }, saida);
    // Marco 58 (D-212): o feixe que volta (o dreno) traz a cada pulso parte do que tirou, como a volta do golpe.
    const tirou = Math.max(0, antes - alvo.hp);
    if (tirou > 0 && vivo(ator)) {
      const origem = { id: ator.id, x: ator.x, y: ator.y, habilidadeId: hab.id };
      if (volta) {
        // A cura fixa de Drenar vida continua única. Os pulsos devolvem
        // 70% da perda efetiva, sem repetir marcas, passivas ou combos.
        const pct = hab.id === 'dreno_trevas' ? 70 : r.volta.trazPct;
        const valor = Math.round(tirou * pct / 100);
        if (valor > 0) aplicarEfeito(estado, ctx, ator, construirEfeito('cura', { valor }), origem, null, saida);
        if (hab.id === 'fio_fogo' && indice === 0) c.brasas = (c.brasas ?? 0) + 1;
      }
      // Um pulso de luz só paga uma vez, mesmo atravessando uma fileira.
      // A consagração continua curando os ataques independentes do grupo.
      if (hab.id === 'feixe_sagrado' && indice === 0) {
        const cura = construirEfeito('cura', { valor: 1 });
        for (const aliado of [ator, ...aliadosEmVolta(estado, ctx, ator)]) {
          if (aliado.hp < aliado.hpMax) aplicarEfeito(estado, ctx, aliado, cura, origem, null, saida);
        }
      }
    }
    if (gelo && (tirou === 0 || !parado)) {
      c.exposicao[alvo.id] = 0;
      return;
    }
    const carga = Math.min(r.feixe.exposicaoMaxPct, exp + r.feixe.exposicaoPorPulsoPct);
    c.exposicao[alvo.id] = carga;
    if (gelo && carga >= 4 * r.feixe.exposicaoPorPulsoPct && !c.congelou && vivo(alvo)) {
      c.congelou = true;
      aplicarEfeito(estado, ctx, alvo, construirEfeito('congelado', { duracaoMs: 850 }), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: hab.id }, null, saida);
    }
    registrarExposicao(ator, c.habilidadeId, c.exposicao[alvo.id] ?? 0);
  });
}

/** Por tick, depois das ações: cada canal pulsa na hora, paga a mana e acaba quando deve. */
export function processarCanais(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const r = ctx.balance.entrega;
  for (const ator of estado.entidades) {
    const c = ator.canal;
    if (!c) continue;
    const original = resolverHabilidade(ctx, c.chave);
    const base = original && c.efeitosDoCombo ? { ...original, efeitos: c.efeitosDoCombo, efeitosDoCombo: c.efeitosDoCombo } : original;
    const hab = base && c.alcance !== undefined && c.alcance !== base.alcanceCelulas ? { ...base, alcanceCelulas: c.alcance } : base;
    const alvo = hab && vivo(ator) ? alvoDoCanal(estado, ctx, ator, c, hab) : null;
    const destino = alvo && alvo !== 'chao' ? celulaOcupada(alvo) : { x: c.miraX, y: c.miraY };
    const longe = !!hab && chebyshev(celulaOcupada(ator), destino) > hab.alcanceCelulas + (hab.id.startsWith('feixe_') || hab.id === 'fragmentos_gelo' ? 0 : 2);
    if (!hab || !alvo || estado.tick >= c.ateTick || !!ator.acao || acaoBloqueada(ator, estado.tick, hab.tipoAtaque) || longe) {
      delete ator.canal;
      continue;
    }
    // Onde o alvo está agora (para o salto, se ele cair).
    [c.miraX, c.miraY] = [destino.x, destino.y];
    if (estado.tick < c.proximoTick) continue;
    const ritmo = ritmoDoCanal(hab, r);
    if (!ritmo || c.pulsos >= ritmo.quantidade) { delete ator.canal; continue; }
    // O primeiro pulso já foi pago no lançamento; os seguintes custam parte da mana da skill.
    if (c.pulsos > 0) {
      const custo = ritmo.custo;
      if (ator.mana < custo) {
        delete ator.canal;
        continue;
      }
      ator.mana -= custo;
    }
    c.pulsos++;
    c.proximoTick = estado.tick + ritmo.intervalo;
    pulsar(estado, ctx, ator, c, hab, destino, saida);
  }
}

/** Quanto o canal deixa andar (o feixe freia quem canaliza); 1 = livre. */
export function andarNoCanal(ctx: ContextoSimulacao, e: Entidade): number {
  return e.canal?.tipo === 'feixe' ? ctx.balance.entrega.feixe.andarPct / 100 : 1;
}
