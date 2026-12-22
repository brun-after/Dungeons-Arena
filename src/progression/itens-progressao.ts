// D-075 (17/10/2026): consumíveis permanentes de progressão; família da definição original, nunca do caminho.
import { descontoDePergaminhoPct, ehPergaminho } from './passiva-aventureiro';
import { definicaoDe } from '../combat/compilar-habilidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { concluirEstudo } from './habilidades-personagem';
import type { Item } from './itens';
import { precoDeCompra } from './efeitos-atributo';
import { precoDaPeca } from './sorteio-pecas';

// 22/12/2026. A ponta física usa a essência marcial. O id histórico da essência de Trevas é "sombra".
const familiaDoElemento = (elemento: string) => elemento === 'trevas' ? 'sombra' : elemento === 'fisico' ? 'tecnica' : elemento;

/** As partes e as runas contam uma vez cada. O material e o nível da fusão não mudam esta lista. */
export function familiasDeEssencia(ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, id: string): string[] {
  const d = definicaoDe(ctx, id);
  if (!d) return [];
  if (d.base.elementosFusao?.length) return [...new Set(d.base.elementosFusao.map(familiaDoElemento))];
  // As quatro definições antigas de inimigos também traziam "fusao" como família.
  if (d.familiaEvolucao && d.familiaEvolucao !== 'fusao') return [familiaDoElemento(d.familiaEvolucao)];
  if (d.base.elemento) return [familiaDoElemento(d.base.elemento)];
  return [d.base.passiva || !d.base.formulaDano ? 'suporte' : d.base.tipoAtaque === 'fisico' ? 'tecnica' : 'arcana'];
}

export function familiaDaHabilidade(ctx: ContextoSimulacao, id: string): string {
  return familiasDeEssencia(ctx, id)[0] ?? '';
}

export function aplicarItemDeProgressao(e: Entidade, ctx: ContextoSimulacao, item: Item, tick: number, saida: EventoSimulacao[]): boolean {
  const b = e.bolsa;
  const p = item.progressao;
  if (!b || !p) return false;
  if (p.tipo === 'aceleracao') {
    if (!b.estudo) return false;
    // Marco 25 (25/10/2026, D-103): corta uma fatia do tempo total; se passar do que falta, conclui na hora.
    b.estudo.restanteTicks -= Math.ceil((b.estudo.totalTicks * p.cortePct) / 100);
    if (b.estudo.restanteTicks <= 0) concluirEstudo(e, ctx, tick, saida);
    return true;
  }
  if (p.tipo === 'ponto') {
    b.pontosHabilidade++;
    b.pontosPorItens = (b.pontosPorItens ?? 0) + 1;
    return true;
  }
  // Essências exigem seleção e passam pelo mesmo subirRank dos pontos.
  return false;
}

/** Marco 53 (22/11/2026, D-203): `fator`, a sobretaxa da loja (a da noite, mundo/vila-noite.ts); 1 sem ela. */
export function precoDoItem(item: Item, e: Entidade, ctx: ContextoSimulacao, fator = 1): number {
  const mortes = ctx.fase.id.startsWith('mundo_masmorra_') ? e.bolsa?.mortesNaDungeon ?? 0 : 0;
  if(item.id === 'pergaminho_retorno' && mortes >= ctx.balance.mundo.resgate.mortesGratis) return 0;
  const resgate = item.id === 'pergaminho_retorno' && mortes >= ctx.balance.mundo.resgate.mortesDesconto ? 0.5 : 1;
  const r = ctx.balance.progressaoItens;
  // Marco 47 (20/11/2026, D-190): a peça de armadura custa mais pela raridade, pelo grau e pelos efeitos.
  const base = item.progressao?.tipo === 'ponto' ? r.tomoPrecoBase : precoDaPeca(ctx.conteudo.sorteio, item);
  // Marco 27 (D-126): a passiva do Aventureiro (arremessável na principal) barateia os pergaminhos de invocação.
  const desconto = ehPergaminho(item) ? descontoDePergaminhoPct(ctx, e) : 0;
  return Math.max(1, Math.round(precoDeCompra(base, e.atributos, ctx.balance) * (1 - desconto / 100) * resgate * fator));
}
