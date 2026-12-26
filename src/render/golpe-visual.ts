// O golpe que o token anima (marco 24, 25/10/2026, D-098). Puro: pela habilidade da ação e pela arma desenhada na mão
// (a `aparencia` pública, ou a arma da classe com a mão vazia), decide a pose — corte, machadada, esmagar, estocar,
// disparar — ou o giro das habilidades com `animacao: 'giro'`. Magias e habilidades de longe ficam com o empurrão
// genérico. Só apresentação: nada aqui entra na simulação.

import { resolverHabilidade } from '../combat/compilar-habilidade';
import { ehElemento, type Elemento } from '../combat/elementos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import type { GolpeDeArma } from '../progression/armas';
import type { Golpe } from './caminhada';
import { ARMA_DE_CLASSE, ehClasseJogavel } from './classes-jogaveis';

/** Até onde (células) uma habilidade física ainda é golpe de arma, e não ataque de longe. */
const ALCANCE_CORPO_A_CORPO = 2;

/** A arma na mão: a do equipamento, ou a da classe do modelo com a mão vazia (null: criatura sem arma de classe). */
export function armaNaMao(e: Entidade, modelo: string): string | null {
  return e.aparencia?.arma ?? (ehClasseJogavel(modelo) ? ARMA_DE_CLASSE[modelo].arma : null);
}

/** A natureza do golpe da arma na mão (null: sem arma conhecida). */
export function golpeDaArmaNaMao(ctx: Pick<ContextoSimulacao, 'conteudo'>, e: Entidade, modelo: string): GolpeDeArma | null {
  const arma = armaNaMao(e, modelo);
  return arma ? (ctx.conteudo.armas.golpes.get(arma) ?? null) : null;
}

/** O golpe que a ação (pela chave da habilidade) anima no token. */
export function golpeDaAcao(ctx: ContextoSimulacao, e: Entidade, chave: string, modelo: string): Golpe | null {
  const h = resolverHabilidade(ctx, chave);
  if (!h) return null;
  // A guarda ainda espera o ataque, e os dentes da armadilha atingem de dentro do piso.
  if (h.id === 'contragolpe') return null;
  if (h.id.startsWith('recuo_') || h.id === 'nova_fisico' || h.id === 'grito_fisico' || h.id === 'grito_sagrado') return null;
  if (h.visual?.assinatura === 'brado' || h.visual?.assinatura === 'onda_de_brado') return null;
  // Marco 59 (06/12/2026, D-214): a ultimate e as etapas dela têm o próprio espetáculo (o círculo e o roteiro).
  if (h.tags.includes('ultimate')) return null;
  if (h.visual?.animacao === 'giro' || (e.acao?.chave === chave && e.acao.preparaGiro)) return 'giro';
  const principal = armaNaMao(e,modelo);
  const secundaria = e.aparencia?.secundaria;
  const regras = ctx.conteudo.armas;
  const outra = secundaria ? regras.armas.get(secundaria) : undefined;
  const doGolpe = h.arremesso?.de ?? h.id;
  const arma = outra?.basico === doGolpe ? outra : principal ? regras.armas.get(principal) : undefined;
  const golpe = arma?.golpe ?? golpeDaArmaNaMao(ctx, e, modelo);
  // D-251 (26/12/2026): o Arqueiro estoca o ar com a lâmina e a aura dela segue de ponta até o alvo; as garras rasgam.
  if (h.arremesso?.voo === 'aura' && arma && h.tipoAtaque === 'fisico') return arma.familia === 'lamina' ? 'estocada' : golpe;
  if (arma?.basico === doGolpe && arma.familia === 'lamina' && h.tipoAtaque === 'fisico') return golpe;
  // Marco 27 (D-126): o tomo lê a magia (o dardo e as de longe); de perto, bate com o livro.
  if (golpe === 'leitura') return h.tipoAtaque === 'magico' || h.alcanceCelulas > ALCANCE_CORPO_A_CORPO ? 'leitura' : 'contundente_leve';
  if (h.tipoAtaque !== 'fisico') return null;
  if (!golpe) return null;
  if (golpe === 'disparo' || golpe === 'arremesso') return h.politicaImpacto === 'projetil' ? golpe : h.alcanceCelulas <= ALCANCE_CORPO_A_CORPO ? 'contundente_leve' : null;
  return h.politicaImpacto === 'projetil' || h.alcanceCelulas > ALCANCE_CORPO_A_CORPO ? null : golpe;
}

/**
 * Marco 32 (31/10/2026, D-131): o elemento que a ação lança (o da habilidade, senão o da arma), para a runa do tomo;
 * null: sem elemento (o arcano).
 */
export function elementoDaAcao(ctx: ContextoSimulacao, e: Entidade, chave: string): Elemento | null {
  const h = resolverHabilidade(ctx, chave);
  const daArma = e.aparencia?.elementoArma ?? null;
  return h?.elemento ?? (daArma && ehElemento(daArma) ? daArma : null);
}

/**
 * Marco 37 (05/11/2026): a ação é golpe físico (a criatura sem arma de classe prepara o golpe dela, não a pose de magia)?
 */
export function acaoFisica(ctx: ContextoSimulacao, chave: string): boolean {
  return resolverHabilidade(ctx, chave)?.tipoAtaque === 'fisico';
}

/** 12/12/2026: a ação é golpe de perto (físico, sem projétil, no alcance do corpo a corpo): o arco do golpe na cena 2D. */
export function acaoDePerto(ctx: ContextoSimulacao, chave: string): boolean {
  const h = resolverHabilidade(ctx, chave);
  return !!h && h.tipoAtaque === 'fisico' && h.politicaImpacto !== 'projetil' && h.alcanceCelulas <= ALCANCE_CORPO_A_CORPO && !h.tags.includes('ultimate');
}
