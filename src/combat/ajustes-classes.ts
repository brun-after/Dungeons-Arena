import { defesaNoImpacto } from './penetracao-defesa';
import { retirarVida } from './reserva-necromante';
import { danoAposDefesa } from './dano';
// Ajustes de produção (18/10/2026). A aura resolve dano sem voltar ao dispatcher de acertos.
import { ehGolpeDeForma } from './druida/formas';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { vivo, type Entidade } from '../entities/entidade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { aleatorio } from '../core/rng';
import { marcoDe, fatorDeDominio } from '../progression/dominio';
import { ehElemento } from './elementos';
import { absorverEscudo, aplicarEfeito, imuneADano, multiplicadorCuraRecebida, multiplicadorDanoRecebido } from './efeitos';
import { celulaOcupada, chebyshev } from './geometria';
import type { Habilidade } from './habilidades';
import { multiplicadorEncarnacao, protecaoEncarnacao } from './encarnacao';
import { emFrenesi, multiplicadorFuria } from './furia';
import { ehBasico, fatorDeCura } from './basico';
import { registrarParticipacao } from './participacao';
import { curarAliadosDaAura, efeitosDoPulso, pesoDoHostil, prolongarFrenesi, raioExtraDaAura } from './sintonia-guerreiro';

export const classeDe = (e: Entidade): string => e.bolsa?.classeId ?? e.classeId ?? '';

/** 14/11/2026 (D-171): o multiplicador da conjuração das skills da classe (o Arqueiro conjura mais rápido). */
export function conjuracaoDaClasse(ctx: ContextoSimulacao, e: Entidade): number {
  return classeDe(e) === 'arqueiro' && !e.invocacao ? ctx.balance.ajustesClasses.arqueiro.conjuracaoMult : 1;
}

/**
 * 13/12/2026: o teto da preparação de uma skill (ms; sem teto, Infinity). O Guerreiro solta quase na hora as skills que
 * não são da classe (as comuns e as de transmutação, que herdavam a preparação mais longa das partes: a Passagem do aço
 * esperava demais). As da classe já são curtas e ficam no tempo delas (no duelo, encurtá-las desequilibrava os estilos).
 */
export function tetoDeConjuracao(ctx: ContextoSimulacao, e: Entidade, habilidadeId: string): number {
  if (classeDe(e) !== 'guerreiro' || e.invocacao || ctx.conteudo.classes.get('guerreiro')?.exclusivas.includes(habilidadeId)) return Infinity;
  return ctx.balance.ajustesClasses.guerreiro.conjuracaoMaxMs;
}

/** 18/10/2026: 20% do reforço no 16, chegando a 100% no 20. */
export function progressoReforcosGuerreiro(ctx: ContextoSimulacao, nivel: number): number {
  const r = ctx.balance.ajustesClasses.guerreiro;
  return Math.max(0, Math.min(1, (nivel - r.reforcosInicioNivel + 1) / (r.reforcosPlenosNivel - r.reforcosInicioNivel + 1)));
}

export function extraGuerreiro(ctx: ContextoSimulacao, fonte: Entidade, alvo: Entidade): number {
  if (classeDe(fonte) !== 'guerreiro' || fonte.invocacao || fonte === alvo || !podeFerir(fonte, alvo, ctx.modo)) return 1;
  const r = ctx.balance.ajustesClasses.guerreiro;
  return 1 + r.extraMaxPct / 100 * Math.max(0, Math.min(ctx.balance.xp.nivelPlenoDasClasses, fonte.nivel) - r.extraInicioNivel) / (ctx.balance.xp.nivelPlenoDasClasses - r.extraInicioNivel);
}

/** Um encontro começa na primeira agressão e só termina na troca de fase. Ondas e respawn não renovam a janela. */
export function protecaoInicial(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade, fonte?: Entidade): number {
  if (!fonte || fonte === alvo || !podeFerir(fonte, alvo, ctx.modo)) return 1;
  for (const e of [fonte, alvo]) {
    if (!e.encontro || e.encontro.faseId !== estado.faseId) e.encontro = { faseId: estado.faseId, inicioTick: estado.tick };
  }
  if (classeDe(alvo) === 'guerreiro' && !alvo.invocacao) {
    // Marco 24 (D-094): no Frenesi, a resistência contra grupos vai a zero.
    if (emFrenesi(alvo, estado.tick)) return 1;
    const g = ctx.balance.ajustesClasses.guerreiro;
    // Marco 24 (D-095): a sintonia do veneno faz o hostil envenenado contar em dobro.
    const hostis = estado.entidades.filter(e => vivo(e) && podeFerir(e, alvo, ctx.modo) && chebyshev(celulaOcupada(e), celulaOcupada(alvo)) <= g.grupoRaio).reduce((s, e) => s + pesoDoHostil(ctx, alvo, e, estado.tick), 0);
    const faixa = Math.min(1, Math.max(0, (alvo.nivel - 1) / (g.grupoNivelPleno - 1)));
    const progresso = 1 - (1 - faixa) ** g.contatoExpoente;
    return hostis >= 2 ? 1 - g.grupoReducaoMaxPct / 100 * progresso : 1;
  }
  // Marco 22 (D-089): o Mago encarnado em gelo recebe menos dano.
  if (classeDe(alvo) === 'mago' && !alvo.invocacao) return protecaoEncarnacao(ctx, alvo);
  if (classeDe(alvo) !== 'necromante' || alvo.invocacao) return 1;
  const r = ctx.balance.ajustesClasses.necromante;
  if (estado.tick - (alvo.encontro?.inicioTick ?? estado.tick) >= ticksDe(r.protecaoMs)) return 1;
  const n = estado.entidades.filter(e => vivo(e) && podeFerir(e, alvo, ctx.modo)).length;
  return 1 - (n >= 3 ? r.grupoPct : n === 2 ? r.doisPct : 0) / 100;
}

/** Entrega remota explícita: projétil ou quadrado na mira. Cones, linhas e redemoinhos são locais. */
export function entregaRemota(hab: Habilidade): boolean {
  return hab.politicaImpacto === 'projetil' || (hab.politicaImpacto === 'area' && hab.tipoArea === 'quadrado');
}

/**
 * 25/12/2026 (D-247): vestir a fera aumenta todo o dano do Druida. A quimera ganha mais que a forma de um animal só, e
 * o básico dela, mais ainda. Na Forma Primordial fica só o da quimera (o gigante já tem o dele).
 */
function danoDaForma(ctx: ContextoSimulacao, e: Entidade, hab: Habilidade): number {
  if (!e.formaCorpo) return 1;
  const d = ctx.balance.ajustesClasses.aventureiro.druida;
  const primordial = !!e.giganteAteTick;
  if (!e.formaDoador) return primordial ? 1 : 1 + d.formaDanoPct / 100;
  const doBasico = !primordial && (ehBasico(e, hab.id) || ehGolpeDeForma(ctx, hab.id));
  return (1 + d.quimera.danoPct / 100) * (doBasico ? 1 + d.quimera.basicoDanoPct / 100 : 1);
}

export function multiplicadorDireto(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, secundario: boolean, alvo?: Entidade): number {
  const classe = classeDe(ator);
  // Marco 22 (D-089): o Mago encarnado em fogo.
  if (classe === 'mago') {
    const direto = !secundario && ctx.conteudo.classes.get('mago')?.exclusivas.includes(hab.id);
    return multiplicadorEncarnacao(ctx, ator, hab) * (direto ? ctx.balance.mago.danoDiretoPct / 100 : 1);
  }
  if (classe === 'aventureiro' && !ator.invocacao) {
    // Marco 61 (D-223): o Druida bate com o próprio corpo (sem feras); as entradas e os golpes de fera ainda crescem
    // com os estilos (a chave `feras`).
    const d = ctx.balance.ajustesClasses.aventureiro.druida;
    // O bônus próprio é inteiro até `nivelPleno` e cai até `danoProprioAltoPct` em `nivelAlto` (o equipamento do nível
    // passa a fazer a parte dele).
    const queda = Math.min(1, Math.max(0, (ator.nivel - d.nivelPleno) / Math.max(1, d.nivelAlto - d.nivelPleno)));
    const pct = d.danoProprioPct + (d.danoProprioAltoPct - d.danoProprioPct) * queda;
    const proprio = 1 + (pct / 100) * (alvo?.arquetipo === 'jogador' ? d.danoProprioPvpPct / 100 : 1);
    // O golpe de entrada (a skill de forma) sai com `danoEntradaPct` do dano dele, sem o bônus próprio: a entrada abre a
    // luta com o controle e o avanço; o dano do Druida vem dos golpes que ele sustenta na forma.
    const forma = danoDaForma(ctx, ator, hab);
    if (hab.tags.includes('forma')) return forma * (d.danoEntradaPct / 100) * fatorDeDominio(ctx, ator, 'feras');
    return forma * proprio * (ehGolpeDeForma(ctx, hab.id) ? fatorDeDominio(ctx, ator, 'feras') : 1);
  }
  if (classe === 'arqueiro' && !ator.invocacao) {
    const a = ctx.balance.ajustesClasses.arqueiro;
    // D-251: a perfurante e a herdeira causam dano tanto no tiro quanto na ponta do básico seguinte.
    const forma = hab.precisao?.forma;
    const tiro = forma === 'arremesso' || forma === 'heranca' ? a.precisao.danoPorImpactoPct / 100 : 1;
    const area = secundario && ['chuva_de_flechas', 'tiro_em_leque'].includes(hab.id) ? a.secundariosMult : 1;
    return tiro * area * (alvo?.arquetipo === 'boss' ? a.precisao.danoChefePct / 100 : 1);
  }
  // 06/11/2026 (D-135): o Necromante bate mais com as próprias mãos (os mortos dele não entram aqui).
  if (classe === 'necromante' && !ator.invocacao) return 1 + ctx.balance.ajustesClasses.necromante.danoProprioPct / 100;
  return 1;
}

/** Marco 21 (23/10/2026, D-088): progresso linear do nível 1 (0) ao nível máximo (1), para as curvas da aura. */
function progressoDoNivel(ctx: ContextoSimulacao, nivel: number): number {
  // Marco 28 (D-127): as curvas chegam ao máximo no nível pleno (30), não no teto de nível (100).
  return (Math.min(ctx.balance.xp.nivelPlenoDasClasses, Math.max(1, nivel)) - 1) / (ctx.balance.xp.nivelPlenoDasClasses - 1);
}

/** Dano da aura (% do dano efetivo do golpe) e cura (% do que a aura causou) no nível. */
export function curvaDaAura(ctx: ContextoSimulacao, nivel: number): { danoPct: number; curaPct: number } {
  const r = ctx.balance.ajustesClasses.guerreiro;
  const p = progressoDoNivel(ctx, nivel);
  return { danoPct: r.auraMinPct + (r.auraMaxPct - r.auraMinPct) * p, curaPct: r.auraCuraMinPct + (r.auraCuraMaxPct - r.auraCuraMinPct) * p };
}

// Marco 21 (23/10/2026, D-088): a aura vale com força desde o nível 1 (de 3% a 15% de dano e de 20% a 50% de cura), desconta
// só metade da defesa e o pulso dos golpes à distância deixa de esperar o nível 16. Com a fúria cheia, a cura dobra.
export function pulsarAura(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: Entidade, danoEfetivo: number, saida: EventoSimulacao[], remoto = false, perfura = false): void {
  if (danoEfetivo <= 0 || !vivo(ator) || !extraElegivel(ator, alvo, ctx)) return;
  const r = ctx.balance.ajustesClasses.guerreiro;
  const curva = curvaDaAura(ctx, ator.nivel);
  // Marco 28 (D-127): a Bravura fortalece o dano e a cura da aura e, nos marcos, aumenta o raio.
  const bravura = fatorDeDominio(ctx, ator, 'aura');
  const pct = curva.danoPct * bravura;
  const curaPct = curva.curaPct * bravura;
  // Um impacto remoto gera somente o pulso centrado no atingido.
  const centro = celulaOcupada(remoto ? alvo : ator);
  let soma = 0;
  // Frações pertencem à vida atual do destinatário (não atravessam respawns).
  const presentes = new Set(estado.entidades.filter(vivo).map(e => `${e.id}/${e.geracao}`));
  const fracoes = ator.auraFracoes = Object.fromEntries(Object.entries(ator.auraFracoes ?? {}).filter(([id]) => presentes.has(id)));
  // Marco 24 (D-095): a sintonia arcana aumenta o raio; a do fogo e a psíquica aplicam estados em quem o pulso atinge.
  const raio = raioDaAura(ctx, ator, estado.tick);
  const atingidos: Entidade[] = [];
  for (const e of estado.entidades) {
    if (!vivo(e) || !podeFerir(ator, e, ctx.modo) || chebyshev(centro, celulaOcupada(e)) > raio || imuneADano(e, estado.tick)) continue;
    atingidos.push(e);
    const id = `${e.id}/${e.geracao}`;
    const defesa = e.defesa * r.auraDefesaPct / 100;
    const reforco = defesaNoImpacto(estado,ctx,ator,e);
    if (reforco) reforco.pontos *= r.auraDefesaPct / 100;
    const bruto = danoAposDefesa(danoEfetivo * pct / 100, defesa, ctx.balance.combate, reforco)
      * multiplicadorDanoRecebido(e, estado.tick) * protecaoInicial(estado, ctx, e, ator);
    const total = bruto + (fracoes[id] ?? 0);
    const inteiro = Math.floor(total + 1e-9);
    fracoes[id] = Math.max(0, total - inteiro);
    const dano = retirarVida(e, absorverEscudo(e, inteiro, estado.tick), estado.tick, estado.rng, perfura || (ator.perfuracao?.janelaAte ?? 0) > estado.tick);
    soma += dano;
    if (dano > 0) {
      registrarParticipacao(e, ator.id, estado.tick, ctx);
      // Nenhuma habilidade é creditada à aura: ganchos de acerto e crítico não são chamados.
      e.ultimoGolpe = null;
      saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: e.id, origemId: ator.id, tipo: 'dano_direto', dano, cura: 0, mana: 0 });
    }
  }
  // 08/11/2026 (D-138): o pulso à vista (a energia dos atingidos converge para o Guerreiro).
  if (atingidos.length > 0) saida.push({ t: 'auraPulsou', tick: estado.tick, id: ator.id, x: centro.x, y: centro.y, raio, atingidos: atingidos.map((e) => e.id) });
  efeitosDoPulso(estado, ctx, ator, atingidos, saida);
  auraElemental(estado, ctx, ator, atingidos, saida);
  prolongarFrenesi(estado, ctx, ator, atingidos);
  // Marco 27 (D-126): sem a lâmina, o Guerreiro perde parte da cura.
  const curaDaAura = soma * curaPct / 100 * multiplicadorFuria(ctx, ator, estado.tick) * fatorDeCura(ctx, ator);
  curarAliadosDaAura(estado, ctx, ator, curaDaAura, saida);
  estandarte(estado, ctx, ator, raio, curaDaAura, saida);
  const curaTotal = (ator.auraCuraFracao ?? 0) + curaDaAura * multiplicadorCuraRecebida(ator, estado.tick);
  const curaInteira = Math.floor(curaTotal + 1e-9);
  ator.auraCuraFracao = Math.max(0, curaTotal - curaInteira);
  const cura = Math.min(ator.hpMax - ator.hp, curaInteira);
  ator.hp += cura;
  if (cura > 0) saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: ator.id, origemId: ator.id, tipo: 'cura', dano: 0, cura, mana: 0 });
}

function extraElegivel(ator: Entidade, alvo: Entidade, ctx: ContextoSimulacao): boolean {
  return classeDe(ator) === 'guerreiro' && !ator.invocacao && ator !== alvo && podeFerir(ator, alvo, ctx.modo);
}

/** O raio da aura agora: o do balance, o da sintonia e o dos marcos da Bravura (marco 28, D-127). */
export function raioDaAura(ctx: ContextoSimulacao, ator: Entidade, tick: number): number {
  return ctx.balance.ajustesClasses.guerreiro.auraRaio + raioExtraDaAura(ctx, ator, tick) + marcoDe(ctx, ator, 'auraRaio');
}

/** Marco 28 (D-127): no marco da aura elemental, cada pulso aplica, com chance, o estado do elemento da arma. */
function auraElemental(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, atingidos: readonly Entidade[], saida: EventoSimulacao[]): void {
  const chance = marcoDe(ctx, ator, 'auraElementalPct');
  const elemento = ator.aparencia?.elementoArma;
  const def = chance > 0 && ehElemento(elemento) ? ctx.conteudo.elementos.get(elemento) : undefined;
  if (!def) return;
  for (const e of atingidos) {
    if (!vivo(e) || aleatorio(estado.rng) * 100 >= chance) continue;
    aplicarEfeito(estado, ctx, e, def.estado, { id: ator.id, x: ator.x, y: ator.y }, { x: e.x, y: e.y }, saida);
  }
}

/** Marco 28 (D-127): o Estandarte: os aliados no raio da aura recebem parte da cura dela. */
function estandarte(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, raio: number, curaDaAura: number, saida: EventoSimulacao[]): void {
  const pct = marcoDe(ctx, ator, 'estandartePct');
  if (pct <= 0 || curaDaAura <= 0) return;
  for (const e of estado.entidades) {
    if (e === ator || !vivo(e) || !podeAjudar(ator, e, ctx.modo) || chebyshev(celulaOcupada(e), celulaOcupada(ator)) > raio) continue;
    const cura = Math.min(e.hpMax - e.hp, Math.round(((curaDaAura * pct) / 100) * multiplicadorCuraRecebida(e, estado.tick)));
    if (cura <= 0) continue;
    e.hp += cura;
    saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: e.id, origemId: ator.id, tipo: 'cura', dano: 0, cura, mana: 0 });
  }
}
