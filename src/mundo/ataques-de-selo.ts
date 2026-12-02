import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo, type ObjetoNoMundo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { inteiro } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { aplicarEfeito, imuneADano, sofrerDano } from '../combat/efeitos';
import { resistenciaPct } from '../combat/elementos';
import { vivo, type Entidade } from '../entities/entidade';
import { donoDoAcampamento } from './acampamento';
import { aliadoDoEscudo, protege, type ElementoDeSelo } from './selos';

type Ponto = { x: number; y: number };

export function invasor(e: Entidade): boolean {
  return e.controlador === 'ia' && !e.invocacao && !e.bolsa && !e.criatura?.donoId;
}

function acertar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, elemento: ElementoDeSelo, origem: Ponto,
  origemId: string, saida: EventoSimulacao[], aplicarEstado: boolean): void {
  if (imuneADano(e, estado.tick)) return;
  const fator = Math.max(0, 1 - resistenciaPct(ctx, e, elemento, estado.tick) / 100);
  sofrerDano(e, e.controlador === 'ia' ? 12 : 24, estado.tick, fator);
  const efeito = ctx.conteudo.elementos.get(elemento)?.estado;
  if (e.hp <= 0) {
    if (invasor(e)) e.abatidoPorSelo = origemId.slice(5);
  } else if (aplicarEstado && efeito && fator > 0) aplicarEfeito(estado, ctx, e, efeito, { id: origemId, x: origem.x, y: origem.y }, null, saida);
  saida.push({ t: 'pulsoDeSelo', efeito: elemento, tick: estado.tick, alvoId: e.id, x: e.px, y: e.py, origem: { x: origem.x, y: origem.y } });
}

export function atacarPeloSelo(estado: EstadoJogo, ctx: ContextoSimulacao, fogo: ObjetoNoMundo, e: Entidade, elemento: ElementoDeSelo, saida: EventoSimulacao[]): void {
  const origemId = 'selo:' + fogo.objetoId;
  if (elemento === 'terra') {
    acertar(estado, ctx, e, elemento, fogo, origemId, saida, true);
    return;
  }
  const viagemMs = Math.max(100, Math.round(Math.hypot(fogo.x - e.px, fogo.y - e.py) * 65));
  (estado.orbesDeSelo ??= []).push({ elemento, origemId, x: fogo.x, y: fogo.y, alvoId: e.id, geracao: e.geracao, impacto: estado.tick + ticksDe(viagemMs) });
  saida.push({ t: 'orbeDeSelo', tick: estado.tick, elemento, origem: { x: fogo.x, y: fogo.y }, x: e.px, y: e.py, alvoId: e.id, viagemMs });
}

export function resolverOrbesDeSelo(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  estado.orbesDeSelo = (estado.orbesDeSelo ?? []).filter(o => {
    if (o.impacto > estado.tick) return true;
    const e = buscarEntidade(estado, o.alvoId);
    const fogo = e && e.controlador !== 'ia' ? estado.objetos.find(f => 'selo:' + f.objetoId === o.origemId) : undefined;
    if (e && vivo(e) && (invasor(e) || (fogo && !aliadoDoEscudo(estado, fogo, e))) && e.geracao === o.geracao) acertar(estado, ctx, e, o.elemento, o, o.origemId, saida, true);
    return false;
  });
  if (!estado.orbesDeSelo.length) delete estado.orbesDeSelo;
}

export function descarregarNosAtaques(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[], inicio: number): void {
  for (let i = inicio, fim = saida.length; i < fim; i++) {
    const ev = saida[i];
    if (ev?.t !== 'impacto' || ev.falha || ev.imune || ev.dano <= 0) continue;
    const fonte = buscarEntidade(estado, ev.fonteId), alvo = buscarEntidade(estado, ev.alvoId);
    if (!fonte || !alvo || !invasor(alvo) || !protege('tempestade', alvo.nivel)) continue;
    const donoId = fonte.invocacao?.donoId ?? fonte.criatura?.donoId;
    const jogador = donoId ? buscarEntidade(estado, donoId) : fonte;
    if (!jogador || jogador.controlador === 'ia') continue;
    const fogo = estado.objetos.find(o => o.protecao?.selos.includes('tempestade') && Math.hypot(o.x - fonte.px, o.y - fonte.py) <= 6
      && (donoDoAcampamento(o) === (jogador.bolsa?.personagemId || jogador.id) || (jogador.grupo && jogador.grupo === o.protecao.grupo)));
    if (!fogo || inteiro(estado.rng, 1, 100) > 25) continue;
    const atingidos = new Set<string>();
    let em: Entidade | undefined = alvo;
    let de = { x: fonte.px, y: fonte.py };
    const regras = ctx.balance.elementosFerem.descarga;
    for (let salto = 0; em && salto <= regras.alvos; salto++) {
      atingidos.add(em.id);
      if (vivo(em)) acertar(estado, ctx, em, 'raio', de, 'selo:' + fogo.objetoId, saida, false);
      de = { x: em.px, y: em.py };
      const distancia = (e: Entidade) => Math.hypot(e.px - de.x, e.py - de.y);
      em = estado.entidades.filter(e => vivo(e) && invasor(e) && protege('tempestade', e.nivel) && !atingidos.has(e.id) && distancia(e) <= regras.raio)
        .sort((a, b) => distancia(a) - distancia(b) || a.id.localeCompare(b.id))[0];
    }
  }
}
