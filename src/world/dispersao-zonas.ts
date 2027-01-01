import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { corpoDeInimigo } from '../entities/criaturas/placas-vida';
import { vigiaZona } from '../entities/criaturas/zona-formas';
import { vivo, type Entidade } from '../entities/entidade';

function candidato(ctx: ContextoSimulacao, e: Entidade): boolean {
  return vigiaZona(e) && corpoDeInimigo(e) && vivo(e) && !!ctx.conteudo.presets.get(e.preset)?.dimensao;
}

// A escolha é por nascimento. Matar um conjurador não promove o vizinho durante a luta.
export function distribuirConjuradores(estado: EstadoJogo, ctx: ContextoSimulacao): void {
  const candidatos = estado.entidades.filter(e => candidato(ctx, e));
  const escolhidos = candidatos.filter(e => e.arquetipo === 'boss');
  const limite2 = ctx.balance.populacao.distanciaConjuradores ** 2;
  for (const e of candidatos) {
    if (e.arquetipo === 'boss') continue;
    if (escolhidos.some(o => (o.origemX - e.origemX) ** 2 + (o.origemY - e.origemY) ** 2 < limite2)) {
      e.semConjuracaoZona = true;
    } else escolhidos.push(e);
  }
}

// Nas levas posteriores, quem já entrou na luta pode ter saído da origem.
export function adicionarNaLeva(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade): void {
  if (e.arquetipo !== 'boss' && candidato(ctx, e)) {
    const limite2 = ctx.balance.populacao.distanciaConjuradores ** 2;
    if (estado.entidades.some(o => o.expedicaoSino === e.expedicaoSino && candidato(ctx, o) &&
        (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < limite2)) e.semConjuracaoZona = true;
  }
  estado.entidades.push(e);
}
