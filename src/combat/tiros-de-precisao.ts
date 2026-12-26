// Os tiros de precisão do Arqueiro (26/12/2026, D-251): o que a flecha da própria skill faz de único no voo, em quem
// acerta e onde para. Cada forma é a mesma ideia que a skill deixa na corda para os básicos (combat/flechas-impacto.ts):
// o corpo arremessado, o leque que se abre, o olho que solta ondas, o pavio, a corrente e a linha do elemento herdado.
// O que o tiro absorveu da corda chega também a quem a forma dele alcança. projeteis.ts chama estes ganchos.

import type { Celula } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo, type Projetil } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { podeAtingir, podeFerir, type Lado } from '../modos/relacao';
import { atravessavelPorTiro } from '../world/fase';
import type { FonteDeDano } from './dano';
import { efeitosProprios, pontaDe, type Ponta, type PontaArqueiro } from './flechas';
import { abrirLeque, arremessarComClarao, atingir, comForca, efeitosDaCorrente, espalhar, grudar, habilidadeDaPonta, onda, ondaElemental, vizinhosDaPresa } from './flechas-impacto';
import { celulaOcupada } from './geometria';
import type { Habilidade } from './habilidades';
import { temMira } from './mira';

const regras = (ctx: ContextoSimulacao) => ctx.balance.ajustesClasses.arqueiro.precisao;

/** O tiro da skill com a forma dela e o que absorveu da corda; sem `mistura`, é um projétil comum. */
export interface TiroPronto {
  hab: Habilidade;
  mistura?: PontaArqueiro;
}

/**
 * Monta o tiro no lançamento. Nas mãos de quem não é Arqueiro só o leque se abre (é o que a skill é); o eco repete o
 * dano, e das formas só as que são o próprio alcance do golpe (o leque e a linha).
 */
export function prepararTiro(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, acaoId: number, fonte: FonteDeDano,
  absorvida: PontaArqueiro | undefined, pleno: boolean, daFase: boolean, saida: EventoSimulacao[]): TiroPronto {
  const forma = hab.precisao?.forma;
  if (!forma) return { hab };
  const doAlcance = forma === 'leque' || forma === 'heranca';
  if (temMira(e) ? daFase && !doAlcance : forma !== 'leque') return { hab };
  let daFlecha = hab;
  if (forma === 'olho') {
    efeitosProprios(estado, ctx, e, hab, acaoId, fonte, saida);
    const efeitos = (hab.efeitosDoCombo ?? hab.efeitos).filter(ef => ef.em !== 'conjurador');
    daFlecha = { ...hab, efeitos, efeitosDoCombo: efeitos };
  }
  const tiro = pontaDe(ctx, e, daFlecha, forma, acaoId, fonte, estado.tick);
  if (forma === 'leque' && pleno) tiro.raioArea += 1;
  return { hab: daFlecha, mistura: { ...(absorvida ?? { ...celulaOcupada(e), pontas: [], espalhou: [] }), cheia: pleno, tiro } };
}

/** A flecha segue pela linha toda (a herdeira, no tiro ou absorvida)? */
export const seguePelaLinha = (p: PontaArqueiro): boolean => p.tiro?.forma === 'heranca' || p.pontas.some(x => x.forma === 'heranca');

/** A skill no acerto direto: o pavio guarda a fórmula inteira para a explosão. */
export const habDoTiro = (h: Habilidade | undefined, p: Projetil): Habilidade | undefined =>
  h?.precisao?.toque && p.pontaArqueiro?.tiro ? { ...h, formulaDano: h.precisao.toque } : h;

/** D-253 (26/12/2026): a árvore quieta em que ninguém mirou não segura a flecha com ponta de skill. */
export const troncoNoCaminho = (ctx: ContextoSimulacao, p: Projetil, dono: Lado, e: Entidade): boolean =>
  !!p.pontaArqueiro && !!e.arvore && p.pontaArqueiro.presa !== e.id && !podeFerir(dono, e, ctx.modo);

/** O primeiro na largura da linha, pela posição do corpo (o que a tela mostra). */
export function alvoNaLinha(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil): Entidade | null {
  const dono = buscarEntidade(estado, p.donoId) ?? { id: p.donoId, equipe: p.equipeDono };
  const largura = regras(ctx).largura;
  let melhor: Entidade | null = null;
  let menor = Infinity;
  for (const e of vizinhosDe(estado, Math.round(p.x), Math.round(p.y), 2)) {
    if (e.id === p.donoId || !vivo(e) || p.atingidos.includes(e.id)) continue;
    const d = Math.hypot(e.px - p.x, e.py - p.y);
    if (d > largura || d > menor || (d === menor && melhor && melhor.id <= e.id) || !podeAtingir(dono, e, ctx.modo) || troncoNoCaminho(ctx, p, dono, e)) continue;
    melhor = e;
    menor = d;
  }
  return melhor;
}

/** O olho voa devagar e solta uma onda pequena a cada duas células. */
export function noVooDoTiro(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, saida: EventoSimulacao[]): void {
  const m = p.pontaArqueiro;
  if (m?.tiro?.forma !== 'olho') return;
  const cada = regras(ctx).ondaACada;
  m.ondaEm ??= p.restante - cada;
  if (p.restante > m.ondaEm) return;
  m.ondaEm -= cada;
  const dono = buscarEntidade(estado, p.donoId);
  if (dono) ondaElemental(estado, ctx, dono, { x: Math.round(p.x), y: Math.round(p.y) }, comForca(m.tiro, regras(ctx).ondaPct / 100), 1, false, saida);
}

/** O que o tiro faz em quem acertou, depois do dano dele. Só o primeiro da linha recebe a forma inteira. */
export function aoAcertarTiro(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, m: PontaArqueiro, indice: number, saida: EventoSimulacao[]): void {
  const t = m.tiro;
  const h = t && habilidadeDaPonta(ctx, t);
  if (!t || !h) return;
  const centro = celulaOcupada(alvo);
  const primeiro = indice === 0;
  switch (t.forma) {
    case 'leque':
      if (primeiro) espalhar(estado, ctx, e, abrirLeque(estado, ctx, e, centro, { x: centro.x - m.x, y: centro.y - m.y }, t, m, saida, alvo), m, saida);
      return;
    case 'olho':
      if (primeiro) espalhar(estado, ctx, e, ondaElemental(estado, ctx, e, centro, t, m.cheia ? 3 : 2, m.cheia, saida), m, saida);
      return;
    case 'arremesso':
      if (primeiro) espalhar(estado, ctx, e, arremessarComClarao(estado, ctx, e, alvo, m, t, h, 1, saida), m, saida);
      return;
    case 'pavio':
      grudar(estado, e, alvo, t, primeiro ? Math.max(1, t.raioArea) : 0, m.cheia, primeiro ? m : undefined);
      return;
    case 'corrente':
      prender(estado, ctx, e, alvo, m, t, h, primeiro, saida);
      return;
    case 'heranca':
      onda(estado, e, centro, t, 0, m.cheia);
  }
}

/** A corrente prende a presa e puxa um elo até os vizinhos dela. */
function prender(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, alvo: Entidade, m: PontaArqueiro, t: Ponta, h: Habilidade, primeiro: boolean, saida: EventoSimulacao[]): void {
  const centro = celulaOcupada(alvo);
  // A marca já veio com o dano da flecha: aqui entra só o que prende.
  const raiz = efeitosDaCorrente(h, m.cheia, false).slice(-1);
  atingir(estado, ctx, e, alvo, t, { ...h, formulaDano: null, efeitos: raiz }, 1, saida);
  onda(estado, e, centro, t, 0, m.cheia);
  if (!primeiro) return;
  const fracao = regras(ctx).absorvidoPct / 100;
  const presos = vizinhosDaPresa(estado, ctx, e, alvo, m.cheia ? 3 : 2);
  presos.forEach((o, i) => {
    onda(estado, e, centro, t, 0, m.cheia, { para: celulaOcupada(o) });
    atingir(estado, ctx, e, o, comForca(t, fracao), { ...h, efeitos: efeitosDaCorrente(h, m.cheia, false, fracao) }, i + 1, saida);
  });
  espalhar(estado, ctx, e, presos, m, saida);
}

/** O tiro que não acertou ninguém ainda faz a parte dele onde parou: o leque se abre, o olho estoura, o pavio gruda. */
export function aoFimDoTiro(estado: EstadoJogo, ctx: ContextoSimulacao, p: Projetil, saida: EventoSimulacao[]): void {
  const m = p.pontaArqueiro;
  const e = m?.tiro && !p.atingidos.length ? buscarEntidade(estado, p.donoId) : undefined;
  if (!m?.tiro || !e) return;
  const fim: Celula = { x: Math.round(p.x), y: Math.round(p.y) };
  // Na parede, o tiro para na célula livre logo antes dela.
  const onde = atravessavelPorTiro(ctx.fase, fim.x, fim.y) ? fim : { x: Math.round(p.x - p.dirX * 0.75), y: Math.round(p.y - p.dirY * 0.75) };
  const rumo = { x: p.dirX, y: p.dirY };
  if (m.tiro.forma === 'leque') espalhar(estado, ctx, e, abrirLeque(estado, ctx, e, onde, rumo, m.tiro, m, saida), m, saida);
  else if (m.tiro.forma === 'olho') espalhar(estado, ctx, e, ondaElemental(estado, ctx, e, onde, m.tiro, m.cheia ? 3 : 2, m.cheia, saida), m, saida);
  else if (m.tiro.forma === 'pavio') grudar(estado, e, onde, m.tiro, Math.max(1, m.tiro.raioArea), m.cheia, m);
}
