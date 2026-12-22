// Cada runa da Raiz Vampira conserva o dano e o dreno centrais. O pulso guarda
// o que aconteceu de fato, sem rolar novamente o ataque para calcular um bônus.
import type { Celula } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { msDe, ticksDe } from '../../core/tempo';
import { vivo, type Entidade } from '../../entities/entidade';
import { vizinhosDe } from '../../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../../modos/relacao';
import { passavel } from '../../world/fase';
import { refugioProtege } from '../../world/refugio';
import { aplicarEfeito, lentidaoPct } from '../efeitos';
import type { Elemento } from '../elementos';
import { entreJogadores, fatorDoTique } from '../estado-do-golpe';
import { bresenham } from '../formas';
import { celulaOcupada, chebyshev } from '../geometria';
import { tiroLivre } from '../linha-de-tiro';
import { construirEfeito } from '../registro-efeitos';
import { aplicarDanoDerivado } from './dano-derivado';
import type { PulsoAlquimico } from './pulsar';
import { sinalRitual, type Ritual } from './rituais';

export interface RastroDaRaiz extends Celula {
  atorId: string;
  acaoId: number;
  geracao: number;
  ritual: Ritual;
  origemX: number;
  origemY: number;
  ateTick: number;
  atingidos: string[];
  dano: number;
  vitimaId?: string;
  geracaoVitima?: number;
  inicioVeneno?: number;
  fimVeneno?: number;
  parcelas?: number;
}

function segundos(ms: number): string {
  return String(ms / 1000).replace('.', ',') + ' s';
}

export function descricaoDaRaiz(ctx: ContextoSimulacao, runa: Elemento): string {
  const r = ctx.balance.alquimia.raizes;
  switch (runa) {
    case 'terra': return `Ao terceiro pulso, dois dentes de basalto prendem a vítima por mais ${segundos(r.terra.criaturaMs)} ou ${segundos(r.terra.pvpMs)} em PvP. Respeita imunidades.`;
    case 'fogo': return `O último pulso deixa três carvões. Após ${segundos(r.fogo.avisoMs)}, explodem num raio de ${r.fogo.raio} célula e atingem até ${r.fogo.alvos} inimigos com ${r.fogo.danoPct}% do dano total da raiz.`;
    case 'gelo': return `No fim do dreno, uma faixa de seiva cristalizada liga as duas pontas por ${segundos(r.gelo.duracaoMs)}. Cada inimigo que a cruza perde ${r.gelo.lentidaoPct}% de velocidade por ${segundos(r.gelo.lentidaoMs)}, uma única vez.`;
    case 'raio': return `Durante o vínculo, outro golpe direto seu na presa lança um único arco a um vizinho. O arco causa ${r.raio.golpePct}% do golpe, até ${r.raio.tetoPct}% do dano já causado pela raiz.`;
    case 'veneno': return `O primeiro pulso planta uma vagem. Se a presa romper o vínculo antes do fim, sofre ${r.veneno.danoPct}% do dano previsto da raiz ao longo de ${segundos(r.veneno.duracaoMs)}. Purificar o veneno remove a vagem.`;
    case 'sagrado': return `No fim do dreno, uma folha leva ${r.sagrado.curaPct}% da vida que você recuperou ao aliado ferido mais próximo em até ${r.sagrado.raio} células. Cura até ${r.sagrado.tetoPct}% da vida máxima dele.`;
    case 'psiquico': return `Após o segundo pulso, um olho de ametista marca a última célula vista da presa por ${segundos(r.psiquico.duracaoMs)}. O olho fica no chão e preserva as regras de mira e visão.`;
    case 'vento': return `Depois de prender a vítima, você pode recuar até ${r.vento.tolerancia} células além do alcance inicial enquanto mantiver a linha de visão.`;
    case 'trevas': {
      const f = ctx.balance.alquimia.extraordinarias.floresta;
      return `Até ${f.alvos} ramos ferem inimigos a ${f.raio} células, cada um com ${f.danoPct}% do pulso. Só a raiz central devolve vida.`;
    }
  }
}

export function alcanceDaRaiz(ctx: ContextoSimulacao, ritual: Ritual, p: PulsoAlquimico): number {
  return p.alcance + (ritual.runa === 'vento' && p.indice > 0 && p.ventoPreso ? ctx.balance.alquimia.raizes.vento.tolerancia : 0);
}

function hostil(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, e: Entidade): boolean {
  return vivo(e) && podeFerir(ator, e, ctx.modo) && !refugioProtege(st, ctx, ator, e);
}

function proximos(st: EstadoJogo, ctx: ContextoSimulacao, de: Celula, raio: number, aceita: (e: Entidade) => boolean): Entidade[] {
  return vizinhosDe(st, de.x, de.y, raio)
    .filter(e => chebyshev(de, e) <= raio && aceita(e) && tiroLivre(st, ctx, de, e))
    .sort((a, b) => chebyshev(de, a) - chebyshev(de, b) || (a.id < b.id ? -1 : 1));
}

function rastro(st: EstadoJogo, ator: Entidade, presa: Entidade, ritual: Ritual, acaoId: number, ms: number, dano: number): RastroDaRaiz {
  const r: RastroDaRaiz = {
    atorId: ator.id, acaoId, geracao: ator.geracao, ritual, x: presa.x, y: presa.y, origemX: ator.x, origemY: ator.y,
    ateTick: st.tick + ticksDe(ms), atingidos: [], dano,
  };
  (st.raizesRituais ??= []).push(r);
  return r;
}

/** Enquanto faltarem pulsos, a própria fase agendada guarda o nó de cobre. */
export function dispararSinapse(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, presa: Entidade, acaoId: number, dano: number, saida: EventoSimulacao[]): void {
  if (!st.fases || !vivo(ator) || ator.invocacao) return;
  for (const f of st.fases) {
    const p = f.pulso;
    if (!p?.sinapse || f.atorId !== ator.id || f.alvoId !== presa.id || f.acaoId === acaoId
      || p.geracao !== ator.geracao || p.geracaoPresa !== presa.geracao || !p.danoRaiz
      || chebyshev(ator, presa) > p.alcance || !tiroLivre(st, ctx, ator, presa)
      || refugioProtege(st, ctx, ator, presa) || !podeFerir(ator, presa, ctx.modo)) continue;
    const r = ctx.balance.alquimia.raizes.raio;
    const alvo = proximos(st, ctx, presa, r.raio, e => e !== presa && hostil(st, ctx, ator, e))[0];
    if (!alvo) continue;
    const arco = Math.min(dano * r.golpePct, p.danoRaiz * r.tetoPct) / 100;
    aplicarDanoDerivado(st, ctx, ator, alvo, arco, saida);
    sinalRitual(saida, st.tick, ator, p.sinapse, 'impacto', presa, alvo, ctx.balance.alquimia.fenomeno.pulsoMs, 0, f.acaoId);
    delete p.sinapse;
  }
}

function venenoAtivo(st: EstadoJogo, presa: Entidade) {
  return presa.efeitos.find(e => e.tipo === 'envenenado' && !e.marcaRunica && e.ateTick > st.tick);
}

/** A retirada do conjurador não pode detonar de propósito a vagem da vítima. */
export function romperRaiz(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, presa: Entidade, ritual: Ritual, acaoId: number, p: PulsoAlquimico, saida: EventoSimulacao[]): void {
  const ms = ctx.balance.alquimia.fenomeno.pulsoMs;
  if (ritual.runa === 'veneno' && p.vagem !== undefined) {
    const veneno = venenoAtivo(st, presa);
    if (veneno?.inicioTick === p.vagem && p.danoRaiz && hostil(st, ctx, ator, presa)
      && (p.presaX !== presa.x || p.presaY !== presa.y)) {
      // A projeção usa só as batidas que já aconteceram, sem avançar o gerador de números aleatórios.
      const r = ctx.balance.alquimia.raizes.veneno;
      const previsto = p.danoRaiz * p.total / p.indice;
      const nuvem = rastro(st, ator, presa, ritual, acaoId, r.duracaoMs, Math.round(previsto * r.danoPct / 100));
      nuvem.vitimaId = presa.id;
      nuvem.geracaoVitima = presa.geracao;
      nuvem.inicioVeneno = veneno.inicioTick;
      nuvem.fimVeneno = veneno.ateTick;
      sinalRitual(saida, st.tick, ator, ritual, 'impacto', presa, presa, ms, 0, acaoId);
      return;
    }
  }
  if (p.sinapse || p.vagem !== undefined || p.ventoPreso) {
    sinalRitual(saida, st.tick, ator, ritual, 'fim', ator, presa, ms, 0, acaoId);
  }
}

/** Depois da cura central. Os campos nascem da célula real no instante em que o dreno acaba. */
export function acompanharRaiz(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, presa: Entidade, ritual: Ritual, acaoId: number, p: PulsoAlquimico, dano: number, saida: EventoSimulacao[]): void {
  const r = ctx.balance.alquimia.raizes;
  const ms = ctx.balance.alquimia.fenomeno.pulsoMs;
  const ultimo = p.indice + 1 === p.total;
  const ponto = celulaOcupada(presa);
  p.danoRaiz = (p.danoRaiz ?? 0) + dano;
  const prisao = presa.efeitos.find(e => e.tipo === 'enraizado' && e.origemId === ator.id && e.ateTick > st.tick);
  if (p.indice === 0 && vivo(presa)) {
    const janela = msDe((p.total - 1) * p.intervalo);
    if (ritual.runa === 'raio' && dano > 0) {
      p.sinapse = ritual;
      sinalRitual(saida, st.tick, ator, ritual, 'inicio', presa, presa, janela, 0, acaoId);
    }
    if (ritual.runa === 'veneno' && dano > 0) {
      const veneno = venenoAtivo(st, presa);
      if (veneno) {
        p.vagem = veneno.inicioTick;
        sinalRitual(saida, st.tick, ator, ritual, 'inicio', presa, presa, janela, 0, acaoId);
      }
    }
    if (ritual.runa === 'vento' && prisao) {
      p.ventoPreso = true;
      sinalRitual(saida, st.tick, ator, ritual, 'inicio', ator, presa, janela, 0, acaoId);
    }
  }
  if (p.vagem !== undefined) {
    // A cura do primeiro veneno também desarma a vagem se a segunda batida aplicar uma nova dose.
    if (venenoAtivo(st, presa)?.inicioTick !== p.vagem) {
      delete p.vagem;
      sinalRitual(saida, st.tick, ator, ritual, 'fim', presa, presa, ms, 0, acaoId);
    } else {
      p.presaX = presa.x;
      p.presaY = presa.y;
    }
  }
  if (ritual.runa === 'psiquico') {
    if (presa.invisivelAteTick <= st.tick) {
      p.presaX = presa.x;
      p.presaY = presa.y;
    }
    if (p.indice === 1 && p.presaX !== undefined && p.presaY !== undefined) {
      const vista = { x: p.presaX, y: p.presaY };
      sinalRitual(saida, st.tick, ator, ritual, 'inicio', vista, vista, r.psiquico.duracaoMs, 0, acaoId);
    }
  }
  if (!ultimo) return;
  if (p.sinapse || p.vagem !== undefined || p.ventoPreso) {
    sinalRitual(saida, st.tick, ator, ritual, 'fim', ator, presa, ms, 0, acaoId);
  }
  if (ritual.runa === 'terra' && prisao && vivo(presa) && prisao.inicioTick >= p.inicio) {
    // Enraizado ignora reaplicações. A prisão iniciada na primeira batida ainda pode estar ativa.
    // Prolonga a expiração dessa prisão, sem renovar o tempo inicial nem alongar um controle anterior.
    const extra = entreJogadores(st, ator, presa) ? r.terra.pvpMs : r.terra.criaturaMs;
    prisao.ateTick += ticksDe(extra);
    sinalRitual(saida, st.tick, ator, ritual, 'impacto', presa, presa, extra, 0, acaoId);
  }
  if (ritual.runa === 'fogo' && p.danoRaiz) {
    rastro(st, ator, presa, ritual, acaoId, r.fogo.avisoMs, p.danoRaiz * r.fogo.danoPct / 100);
    sinalRitual(saida, st.tick, ator, ritual, 'inicio', ponto, ponto, r.fogo.avisoMs, r.fogo.raio, acaoId);
  }
  if (ritual.runa === 'gelo' && p.danoRaiz) {
    rastro(st, ator, presa, ritual, acaoId, r.gelo.duracaoMs, 0);
    sinalRitual(saida, st.tick, ator, ritual, 'inicio', celulaOcupada(ator), ponto, r.gelo.duracaoMs, 0, acaoId);
  }
  if (ritual.runa === 'sagrado' && p.curaRaiz && vivo(ator)) {
    const aliado = proximos(st, ctx, ator, r.sagrado.raio,
      e => e !== ator && vivo(e) && e.hp < e.hpMax && podeAjudar(ator, e, ctx.modo))[0];
    if (!aliado) return;
    const valor = Math.min(Math.round(p.curaRaiz * r.sagrado.curaPct / 100), Math.floor(aliado.hpMax * r.sagrado.tetoPct / 100));
    if (valor <= 0) return;
    aplicarEfeito(st, ctx, aliado, construirEfeito('cura', { valor }), ator, null, saida);
    sinalRitual(saida, st.tick, ator, ritual, 'impacto', ator, aliado, ms, 0, acaoId);
  }
}

function parasita(st: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, r: RastroDaRaiz): Entidade | undefined {
  const presa = r.vitimaId && buscarEntidade(st, r.vitimaId);
  if (!presa || presa.geracao !== r.geracaoVitima || !hostil(st, ctx, ator, presa)) return;
  // Limpar o veneno plantado pela runa também limpa uma vagem que já estourou.
  // A expiração normal do estado inicial não encurta os três segundos de dano.
  if (r.fimVeneno !== undefined && st.tick < r.fimVeneno && venenoAtivo(st, presa)?.inicioTick !== r.inicioVeneno) return;
  return presa;
}

function manterRastro(st: EstadoJogo, ctx: ContextoSimulacao, r: RastroDaRaiz, saida: EventoSimulacao[]): boolean {
  const ator = buscarEntidade(st, r.atorId);
  const regras = ctx.balance.alquimia.raizes;
  const ms = ctx.balance.alquimia.fenomeno.pulsoMs;
  if (!ator || ator.geracao !== r.geracao || !vivo(ator)) {
    if (r.ritual.runa !== 'veneno') sinalRitual(saida, st.tick, { id: r.atorId }, r.ritual, 'fim', r, r, ms, 0, r.acaoId);
    return false;
  }
  if (r.ritual.runa === 'fogo') {
    if (st.tick < r.ateTick) return true;
    const fogo = regras.fogo;
    const alvos = proximos(st, ctx, r, fogo.raio, e => hostil(st, ctx, ator, e));
    for (const e of alvos.slice(0, fogo.alvos)) aplicarDanoDerivado(st, ctx, ator, e, r.dano, saida);
    sinalRitual(saida, st.tick, ator, r.ritual, 'impacto', r, r, ms, fogo.raio, r.acaoId);
    return false;
  }
  if (r.ritual.runa === 'veneno') {
    const presa = parasita(st, ctx, ator, r);
    if (!presa) return false;
    const duracao = ticksDe(regras.veneno.duracaoMs);
    const total = Math.max(1, Math.ceil(duracao / ticksDe(ctx.balance.efeitos.intervaloPeriodicoMs)));
    const n = Math.min(total, Math.floor((st.tick - r.ateTick + duracao) * total / duracao));
    const antes = r.parcelas ?? 0;
    if (n > antes) {
      const parcela = Math.round(r.dano * n / total) - Math.round(r.dano * antes / total);
      aplicarDanoDerivado(st, ctx, ator, presa, parcela * fatorDoTique(ctx, presa, 'envenenado', st.tick), saida);
      r.parcelas = n;
    }
    return st.tick < r.ateTick && vivo(presa);
  }
  if (st.tick >= r.ateTick) return false;
  const inicio = { x: r.origemX, y: r.origemY };
  const faixa = [inicio, ...bresenham(inicio, r)];
  const gelo = regras.gelo;
  for (const e of vizinhosDe(st, r.x, r.y, chebyshev(inicio, r))) {
    if (r.atingidos.includes(e.id) || !faixa.some(c => c.x === e.x && c.y === e.y) || !passavel(ctx.fase, e.x, e.y)
      || !hostil(st, ctx, ator, e)) continue;
    r.atingidos.push(e.id);
    if (lentidaoPct(e, st.tick) < gelo.lentidaoPct) {
      aplicarEfeito(st, ctx, e, construirEfeito('resfriado', { duracaoMs: gelo.lentidaoMs, pct: gelo.lentidaoPct }), ator, null, saida);
    }
    const rachadura = celulaOcupada(e);
    sinalRitual(saida, st.tick, ator, r.ritual, 'impacto', rachadura, rachadura, ms, 0, r.acaoId);
  }
  return true;
}

export function atualizarRaizesRituais(st: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (!st.raizesRituais) return;
  st.raizesRituais = st.raizesRituais.filter(r => manterRastro(st, ctx, r, saida));
  if (!st.raizesRituais.length) delete st.raizesRituais;
}
