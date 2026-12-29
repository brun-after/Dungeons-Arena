// Subida de nível (§2.12). Marco 6 (13/10/2026). Em laço, preservando o XP excedente: cada nível
// dá pontos de atributo e o aumento automático de HP base; a ficha é recalculada no fim.

import type { Balance, ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { SISTEMA_DO_PERSONAGEM, type Bolsa, type Entidade } from '../entities/entidade';
import { recalcularFicha } from './derivados';
import { sincronizarRanksDeClasse } from './habilidades-classe';
import { NOMES_ATRIBUTOS } from './itens';
import { curvaDeXp, xpParaProximo } from './curva-xp';

export { curvaDeXp, xpParaProximo };

/** Pontos ao alcançar o nível. A regra atual dá 3 do nível 2 ao 100. */
export function pontosDoNivel(nivel: number, xp: Balance['xp']): number {
  let pontos = xp.pontosPorNivel;
  for (const f of xp.pontosPorFaixa) if (nivel >= f.aPartirDe) pontos = f.pontos;
  return pontos;
}

/**
 * Marco 28 (D-127): o teto do atributo-base pelos pontos gastos, até o máximo. Marco 39 (D-147): `10 + 2 × nível`, o
 * que permite seguir um estilo ponto a ponto desde o nível 2 sem fechar o caminho do outro.
 */
export function tetoDoAtributo(nivel: number, b: Balance, inicial = 0): number {
  // Marco 39 (12/11/2026, D-153): também `inicial + porNivel × (nível − 1)`, o valor da classe no atributo. Os principais
  // das classes começam em 14 ou 15, acima de `10 + 2 × 2`: sem isso, o primeiro ponto não podia ir para o rumo escolhido.
  const pelaClasse = inicial > 0 ? inicial + b.atributos.teto.porNivel * Math.max(0, nivel - 1) : 0;
  return Math.min(b.atributos.maximo, Math.max(b.atributos.teto.base + b.atributos.teto.porNivel * nivel, pelaClasse));
}

/** Marco 28 (D-127): todos os pontos de atributo do nível 2 até `nivel`. */
export function pontosAteONivel(nivel: number, xp: Balance['xp']): number {
  let soma = 0;
  for (let n = 2; n <= nivel; n++) soma += pontosDoNivel(n, xp);
  return soma;
}

/** A faixa antiga pagou 2 em vez de 3 a partir do 31. O saldo mais os pontos
 * investidos identifica inclusive uma ficha já compensada em outro modo. */
export function creditoDeAtributos(bolsa: Bolsa, nivel: number, ctx: Pick<ContextoSimulacao, 'balance' | 'conteudo'>): number {
  if (bolsa.sistema !== SISTEMA_DO_PERSONAGEM || !Number.isInteger(nivel) || nivel <= 30 || nivel > ctx.balance.xp.nivelMax) return 0;
  const base = ctx.conteudo.classes.get(bolsa.classeId)?.atributos;
  if (!base || !Number.isSafeInteger(bolsa.pontosAtributo) || bolsa.pontosAtributo < 0) return 0;
  const recebidos = NOMES_ATRIBUTOS.reduce((s, a) => s + (bolsa.atributosBase[a] - base[a]), bolsa.pontosAtributo);
  const falta = pontosAteONivel(nivel, ctx.balance.xp) - recebidos;
  // Não converter outros déficits de fichas incompletas em créditos repetidos.
  return Number.isSafeInteger(falta) && falta > 0 && falta <= nivel - 30 ? falta : 0;
}

/** D-075: acumula frações para que penalidade e antifarm não virem sempre 1 XP por abate. */
export function concederXpDeProgressao(e: Entidade, ctx: ContextoSimulacao, valor: number, tick: number, saida: EventoSimulacao[]): void {
  const total = Math.max(0, valor) + (e.bolsa?.xpFracao ?? 0);
  const inteiro = Math.floor(total + 1e-9);
  if (e.bolsa) e.bolsa.xpFracao = Math.max(0, total - inteiro);
  if (inteiro > 0) {
    e.xp += inteiro;
    saida.push({ t: 'xpGanho', tick, id: e.id, xp: inteiro });
    aplicarSubidas(e, ctx, tick, saida);
  }
}

export function aplicarSubidas(e: Entidade, ctx: ContextoSimulacao, tick: number, saida: EventoSimulacao[]): void {
  if (!e.bolsa) return;
  const regras = ctx.balance.xp;
  const curva = curvaDeXp(ctx);
  let subiu = false;
  while (e.nivel < regras.nivelMax && e.xp >= xpParaProximo(e.nivel, curva)) {
    e.xp -= xpParaProximo(e.nivel, curva);
    e.nivel++;
    e.bolsa.pontosAtributo += pontosDoNivel(e.nivel, regras);
    // Marco 14: cada nível dá pontos de habilidade (ranks e aprender).
    e.bolsa.pontosHabilidade += ctx.balance.habilidades.pontosPorNivel;
    subiu = true;
    saida.push({ t: 'subiuNivel', tick, id: e.id, nivel: e.nivel });
  }
  // Marco 24 (D-094): as skills de classe sobem de rank com o nível.
  if (subiu) sincronizarRanksDeClasse(e, ctx, tick, saida);
  if (subiu) recalcularFicha(e, ctx);
}

/**
 * Perda de XP na morte (§2.12, marco 10A-2). Sem `perdeNivel`, o XP para em 0. Com ele, o que faltar
 * desce níveis em laço: cada nível perdido devolve o XP daquele nível e revoga os pontos que ele deu
 * (primeiro os não distribuídos, depois dos atributos-base acima do neutro, na ordem da ficha).
 * Devolve quantos níveis foram perdidos.
 */
export function perderXp(e: Entidade, ctx: ContextoSimulacao, quanto: number, perdeNivel: boolean): number {
  if (!e.bolsa || quanto <= 0) return 0;
  const regras = ctx.balance.xp;
  e.xp -= quanto;
  let niveis = 0;
  while (perdeNivel && e.xp < 0 && e.nivel > 1) {
    const revogados = pontosDoNivel(e.nivel, regras);
    e.nivel--;
    e.xp += xpParaProximo(e.nivel, curvaDeXp(ctx));
    niveis++;
    // Marco 14: só os pontos de habilidade não gastos voltam (ranks e caminhos ficam).
    e.bolsa.pontosHabilidade = Math.max(0, e.bolsa.pontosHabilidade - ctx.balance.habilidades.pontosPorNivel);
    let revogar = revogados;
    const livres = Math.min(revogar, e.bolsa.pontosAtributo);
    e.bolsa.pontosAtributo -= livres;
    revogar -= livres;
    for (const nome of NOMES_ATRIBUTOS) {
      while (revogar > 0 && e.bolsa.atributosBase[nome] > 10) {
        e.bolsa.atributosBase[nome]--;
        revogar--;
      }
    }
  }
  e.xp = Math.max(0, e.xp);
  if (niveis > 0) recalcularFicha(e, ctx);
  return niveis;
}
