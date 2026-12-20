// Skills de classe e gerais na barra (marco 24, 24/10/2026, D-094). As 8 skills exclusivas de cada classe ficam nas
// teclas 1 e 2 e sobem de rank com o nível, sem ponto (o rank de evolução espera a escolha do caminho, também sem
// ponto); as 6 que a classe não traz de início vêm de livros só dela, que ensinam na hora. As gerais ficam nas teclas
// 3 a 6: o livro libera, e aprender (rank 1, com estudo) e subir custam pontos.

import { definicaoDe } from '../combat/compilar-habilidade';
import { formulaDe } from '../combat/alquimista/tipos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { SLOTS_BARRA, SLOTS_CLASSE, type Bolsa, type Entidade } from '../entities/entidade';

type Ctx = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

/** A skill é uma das 8 exclusivas da classe do personagem. */
export function ehDaClasse(ctx: Pick<ContextoSimulacao, 'conteudo'>, bolsa: Pick<Bolsa, 'classeId'>, id: string): boolean {
  return ctx.conteudo.classes.get(bolsa.classeId)?.exclusivas.includes(id) ?? false;
}

/** A skill é exclusiva de alguma classe (de qualquer uma). Marco 40 (D-159): as que saíram do kit também contam. */
export function ehDeAlgumaClasse(ctx: Pick<ContextoSimulacao, 'conteudo'>, id: string): boolean {
  return [...ctx.conteudo.classes.values()].some((c) => c.exclusivas.includes(id) || c.saidas.includes(id));
}

/**
 * Marco 40 (13/11/2026, D-165): a skill fixa da classe (a Troca de companheiro do Aventureiro) é sempre conhecida e
 * fica na tecla 1; o que estava lá vai para a tecla 2, se ela estiver vazia.
 */
export function fixarSkillDaClasse(ctx: Ctx, bolsa: Bolsa): void {
  tirarSkillsQueSairam(ctx, bolsa);
  // Os círculos viraram fórmulas com novos caminhos. Mantém o par e os livros
  // aprendidos e devolve a escolha a partir do primeiro caminho que mudou.
  if (bolsa.classeId === 'alquimista') {
    for (const c of bolsa.conhecidas) {
      if (!formulaDe(c.id) || c.caminhos.length === 0) continue;
      const evolucoes = definicaoDe(ctx, c.id)?.evolucoes;
      if (!evolucoes) continue;
      for (const [i, r] of ctx.balance.habilidades.ranksEvolucao.entries()) {
        const caminho = c.caminhos[i];
        if (!caminho || evolucoes[r]?.includes(caminho)) continue;
        c.caminhos = c.caminhos.slice(0, i);
        c.rank = Math.min(c.rank, r - 1);
        break;
      }
    }
  }
  const fixa = ctx.conteudo.classes.get(bolsa.classeId)?.fixa ?? null;
  if (fixa === null || bolsa.barra.length === 0) return;
  if (!bolsa.conhecidas.some((c) => c.id === fixa)) bolsa.conhecidas.push({ id: fixa, rank: 1, caminhos: [] });
  if (bolsa.barra[0] === fixa) return;
  const antes = bolsa.barra[0] ?? null;
  bolsa.barra = bolsa.barra.map((id) => (id === fixa ? null : id));
  bolsa.barra[0] = fixa;
  if (antes !== null && bolsa.barra[1] === null) bolsa.barra[1] = antes;
}

/**
 * D-188 (19/11/2026): as skills de classe que saíram do kit (`classes.json`, campo `saidas`; a Troca de companheiro virou o
 * Shift) somem das conhecidas e da barra também nos saves já migrados, e a tecla de classe que ficou vazia recebe
 * outra skill de classe conhecida. Idempotente.
 */
function tirarSkillsQueSairam(ctx: Ctx, bolsa: Bolsa): void {
  const formas = ctx.conteudo.druida.porSkill;
  const antigas = ctx.conteudo.skillsRenomeadas;
  const permitirEscolha = bolsa.classeId === 'aventureiro' && !bolsa.formasProvisorias
    && (bolsa.conhecidas.some(c => antigas.has(c.id)) || bolsa.barra.some(id => id !== null && antigas.has(id))
      || bolsa.conhecidas.filter(c => formas.has(c.id)).length < SLOTS_CLASSE);
  // As duas iniciais antigas eram Mergulho e Grito do falcão. Todas as outras são conquistas.
  const conquistadas = permitirEscolha ? new Set(bolsa.conhecidas
    .filter(c => c.id !== 'mergulho' && c.id !== 'grito_do_falcao')
    .map(c => antigas.get(c.id) ?? c.id)) : null;
  trocarSkillsRenomeadas(ctx, bolsa);
  const sairam = ctx.conteudo.skillsQueSairam;
  if (bolsa.barra.some((id) => id !== null && sairam.has(id)) || bolsa.conhecidas.some((c) => sairam.has(c.id))) {
    bolsa.barra = bolsa.barra.map((id) => (id !== null && sairam.has(id) ? null : id));
    bolsa.conhecidas = bolsa.conhecidas.filter((c) => !sairam.has(c.id));
    preencherTeclasDeClasse(ctx, bolsa);
  }
  completarSkillsDeClasse(ctx, bolsa);
  if (conquistadas) {
    bolsa.formasProvisorias = bolsa.conhecidas.map(c => c.id).filter(id => formas.has(id) && !conquistadas.has(id));
  }
}

/**
 * Marco 61 (12/12/2026, D-223): a skill de classe trocada por outra (`classes.json`, campo `renomeadas`; as do falcão
 * viraram as formas do Druida) passa à nova nas conhecidas, na barra, nas liberadas e no estudo. O rank de classe vem
 * do nível (`sincronizarRanksDeClasse`), e quem já tinha a nova fica com uma só. Idempotente.
 */
function trocarSkillsRenomeadas(ctx: Ctx, bolsa: Bolsa): void {
  const mapa = ctx.conteudo.skillsRenomeadas;
  const nova = (id: string): string => mapa.get(id) ?? id;
  if (!bolsa.conhecidas.some((c) => mapa.has(c.id)) && !bolsa.barra.some((id) => id !== null && mapa.has(id))
    && !bolsa.liberadas?.some((id) => mapa.has(id)) && !(bolsa.estudo && mapa.has(bolsa.estudo.id))) return;
  const vistas = new Set<string>();
  bolsa.conhecidas = bolsa.conhecidas.flatMap((c) => {
    const id = nova(c.id);
    if (vistas.has(id)) return [];
    vistas.add(id);
    return [id === c.id ? c : { ...c, id, caminhos: [] }];
  });
  bolsa.barra = bolsa.barra.map((id) => (id === null ? null : nova(id))).map((id, i, todos) => (id !== null && todos.indexOf(id) !== i ? null : id));
  if (bolsa.liberadas) bolsa.liberadas = [...new Set(bolsa.liberadas.map(nova))];
  if (bolsa.estudo && mapa.has(bolsa.estudo.id)) bolsa.estudo = vistas.has(nova(bolsa.estudo.id)) ? null : { ...bolsa.estudo, id: nova(bolsa.estudo.id) };
}

/** Põe uma skill de classe conhecida e fora da barra em cada tecla de classe vazia. */
function preencherTeclasDeClasse(ctx: Ctx, bolsa: Bolsa): void {
  for (let slot = 0; slot < SLOTS_CLASSE; slot++) {
    if (bolsa.barra[slot] !== null && bolsa.barra[slot] !== undefined) continue;
    const livre = bolsa.conhecidas.find((c) => ehDaClasse(ctx, bolsa, c.id) && !bolsa.barra.includes(c.id) && !definicaoDe(ctx, c.id)?.base.passiva);
    if (livre) bolsa.barra[slot] = livre.id;
  }
}

/**
 * 20/11/2026 (D-188, adendo): toda classe conhece ao menos 2 skills de classe. Personagens que perderam skills no ajuste
 * do kit ficaram com 1 (ou 0): as iniciais que faltam entram nas conhecidas no rank 1 (o nível sobe o rank depois) e vão
 * para as teclas de classe vazias. Só age abaixo de 2 conhecidas: quem tem 2 e tirou uma da barra de propósito
 * (`equiparHabilidade` com `id: null`) fica como está. Idempotente.
 */
function completarSkillsDeClasse(ctx: Ctx, bolsa: Bolsa): void {
  if (bolsa.barra.length < SLOTS_CLASSE) return;
  const classe = ctx.conteudo.classes.get(bolsa.classeId);
  if (!classe) return;
  const deClasse = () => bolsa.conhecidas.filter((c) => ehDaClasse(ctx, bolsa, c.id) && !definicaoDe(ctx, c.id)?.base.passiva).length;
  if (deClasse() >= SLOTS_CLASSE) return;
  for (const id of classe.iniciais) {
    if (deClasse() >= SLOTS_CLASSE) break;
    if (!bolsa.conhecidas.some((c) => c.id === id)) bolsa.conhecidas.push({ id, rank: 1, caminhos: [] });
  }
  preencherTeclasDeClasse(ctx, bolsa);
}

/** Por que a tecla não aceita a skill (null = aceita): 1–2 só de classe, 3–6 só ativas gerais (ou fusões). */
export function teclaRecusa(ctx: Ctx, bolsa: Pick<Bolsa, 'classeId' | 'feridas'>, slot: number, id: string): 'tecla_invalida' | 'tecla_errada' | 'passiva' | 'habilidade_ferida' | null {
  if (bolsa.feridas?.[id]) return 'habilidade_ferida';
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS_BARRA) return 'tecla_invalida';
  if (definicaoDe(ctx, id)?.base.passiva) return 'passiva';
  // Marco 40 (13/11/2026, D-165): a skill fixa da classe só fica na tecla 1, e a tecla 1 só aceita ela.
  const fixa = ctx.conteudo.classes.get(bolsa.classeId)?.fixa ?? null;
  if (fixa !== null && (slot === 0) !== (id === fixa)) return 'tecla_errada';
  return ehDaClasse(ctx, bolsa, id) === slot < SLOTS_CLASSE ? null : 'tecla_errada';
}

/** O maior rank que o nível dá à skill de classe, parando no rank de evolução cujo caminho ainda não foi escolhido. */
export function rankDeClassePeloNivel(ctx: Ctx, id: string, nivel: number, caminhos: readonly string[]): number {
  const regras = ctx.balance.habilidades;
  const def = definicaoDe(ctx, id);
  let rank = 0;
  for (let r = 1; r <= regras.rankMax; r++) {
    const nivelDoRank = Math.max(regras.ranks[r - 1]?.nivelMinimo ?? Infinity, def?.base.nivelMinimo ?? 1);
    if (nivel < nivelDoRank) break;
    const evolucao = regras.ranksEvolucao.includes(r) && (def?.evolucoes[r]?.length ?? 0) > 0;
    if (evolucao && caminhos.length < regras.ranksEvolucao.filter((x) => x <= r && (def?.evolucoes[x]?.length ?? 0) > 0).length) break;
    rank = r;
  }
  return rank;
}

/**
 * Leva cada skill de classe conhecida ao rank do nível (só sobe; a evolução espera o caminho). Devolve as que mudaram,
 * para quem chama emitir `habilidadeMudou` e refazer a ficha.
 */
export function sincronizarRanksDeClasse(e: Entidade, ctx: Ctx, tick: number, saida: EventoSimulacao[] | null): boolean {
  const bolsa = e.bolsa;
  if (!bolsa) return false;
  let mudou = false;
  for (const c of bolsa.conhecidas) {
    if (!ehDaClasse(ctx, bolsa, c.id)) continue;
    const alvo = rankDeClassePeloNivel(ctx, c.id, e.nivel, c.caminhos);
    if (alvo <= c.rank) continue;
    c.rank = alvo;
    mudou = true;
    saida?.push({ t: 'habilidadeMudou', tick, id: e.id, habilidadeId: c.id, rank: c.rank, caminho: null });
  }
  return mudou;
}

/** Põe a skill na primeira tecla livre do tipo dela (1–2 de classe, 3–6 gerais); passivas não vão para a barra. */
export function ocuparTeclaLivre(ctx: Ctx, bolsa: Bolsa, id: string): void {
  if (bolsa.feridas?.[id] || definicaoDe(ctx, id)?.base.passiva || bolsa.barra.includes(id)) return;
  const deClasse = ehDaClasse(ctx, bolsa, id);
  for (let slot = deClasse ? 0 : SLOTS_CLASSE; slot < (deClasse ? SLOTS_CLASSE : SLOTS_BARRA); slot++) {
    if (bolsa.barra[slot] === null || bolsa.barra[slot] === undefined) {
      bolsa.barra[slot] = id;
      return;
    }
  }
}

/** A barra inicial de uma classe: as 2 iniciais nas teclas 1–2 e a geral inicial na 3. */
export function barraInicial(iniciais: readonly string[], geralInicial: string | null): (string | null)[] {
  return Array.from({ length: SLOTS_BARRA }, (_, i) => (i < SLOTS_CLASSE ? (iniciais[i] ?? null) : i === SLOTS_CLASSE ? geralInicial : null));
}
