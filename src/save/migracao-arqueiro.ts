// 26/12/2026 (D-251): o Arqueiro que já existia passa ao kit novo, uma vez só. Ele aprende a Flecha herdeira (no rank do
// nível dele) e o Feixe polar; na barra, a Flecha herdeira entra na tecla da Chuva de flechas, e o Feixe polar, na da
// Armadilha. As duas antigas continuam aprendidas, com o rank e os caminhos. Quem já tinha tirado uma delas da barra não
// perde a escolha: a nova só ocupa uma tecla vazia do tipo dela. O golpe da arma também é refeito (toda arma dele é
// arremessada), e o X antigo (a camuflagem) dá lugar à Linha do Espelho. Puro.

import type { ContextoSimulacao } from '../core/contexto';
import { ehObjeto, type Objeto } from '../core/validar';
import { SLOTS_BARRA, SLOTS_CLASSE, type Entidade } from '../entities/entidade';
import { basicoDoPersonagem, basicoSecundario } from '../progression/armas';
import { rankDeClassePeloNivel } from '../progression/habilidades-classe';

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

/** O que saiu da barra e o que entrou no lugar, com as teclas de cada tipo. */
const TROCAS = [
  { antiga: 'chuva_de_flechas', nova: 'flecha_herdeira', de: 0, ate: SLOTS_CLASSE },
  { antiga: 'armadilha_fisico', nova: 'explosao_gelo', de: SLOTS_CLASSE, ate: SLOTS_BARRA },
] as const;

/** A bolsa crua do Arqueiro com o kit novo (a de outra classe volta igual). */
export function reequiparArqueiro(bolsa: Objeto, nivel: number, ctx: Ctx): Objeto {
  if (bolsa.classeId !== 'arqueiro' || !Array.isArray(bolsa.conhecidas) || !Array.isArray(bolsa.barra)) return bolsa;
  const conhecidas: unknown[] = [...(bolsa.conhecidas as unknown[])];
  const barra: unknown[] = [...(bolsa.barra as unknown[])];
  for (const { antiga, nova, de, ate } of TROCAS) {
    if (!conhecidas.some((c) => ehObjeto(c) && c.id === nova)) {
      const rank = nova === 'flecha_herdeira' ? Math.max(1, rankDeClassePeloNivel(ctx, nova, nivel, [])) : 1;
      conhecidas.push({ id: nova, rank, caminhos: [] });
    }
    if (barra.includes(nova)) continue;
    const teclas = barra.slice(de, ate);
    const lugar = teclas.includes(antiga) ? teclas.indexOf(antiga) : teclas.indexOf(null);
    if (lugar >= 0) barra[de + lugar] = nova;
  }
  // Quem estudava o Feixe polar já o sabe agora.
  const estudo = ehObjeto(bolsa.estudo) && bolsa.estudo.id === 'explosao_gelo' ? null : bolsa.estudo;
  return { ...bolsa, conhecidas, barra, ...(bolsa.estudo !== undefined && { estudo }) };
}

/** O X antigo vira o novo; a recarga dele não passa adiante. */
function semCamuflagem(mc: unknown): unknown {
  if (!ehObjeto(mc)) return mc;
  const { modo, ...resto } = mc;
  const cargas = ehObjeto(mc.cargas) ? Object.fromEntries(Object.entries(mc.cargas).filter(([id]) => id !== 'camuflagem')) : {};
  const doXAntigo = ehObjeto(modo) && modo.id === 'camuflagem';
  return { ...resto, ...(modo !== undefined && !doXAntigo && { modo }), cargas, ativo: mc.ativo === 'camuflagem' ? 'linha_do_espelho' : mc.ativo };
}

function reequiparEntidade(e: unknown, ctx: Ctx): unknown {
  if (!ehObjeto(e) || !ehObjeto(e.bolsa) || e.bolsa.classeId !== 'arqueiro') return e;
  const novo: Objeto = { ...e, bolsa: reequiparArqueiro(e.bolsa, typeof e.nivel === 'number' ? e.nivel : 1, ctx) };
  if (e.movimentoClasse !== undefined) novo.movimentoClasse = semCamuflagem(e.movimentoClasse);
  if (!ehObjeto(e.bolsa.equipamento)) return novo;
  const lido = novo as unknown as Entidade;
  const secundario = basicoSecundario(ctx, lido);
  novo.ataqueBasico = basicoDoPersonagem(ctx, lido);
  if (secundario) novo.armas = { contador: 0, golpes: 0, secundario };
  else delete novo.armas;
  return novo;
}

/** Campanha da versão 37 para a 38. */
export function migrarKitDoArqueiro(r: Objeto, ctx: Ctx): Objeto {
  const estado = (v: unknown): unknown => (ehObjeto(v) && Array.isArray(v.entidades)
    ? { ...v, entidades: v.entidades.map((e: unknown) => reequiparEntidade(e, ctx)) } : v);
  const fasesVisitadas = ehObjeto(r.fasesVisitadas)
    ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id, v]) => [id, estado(v)])) : r.fasesVisitadas;
  return { ...r, estado: estado(r.estado), fasesVisitadas };
}
