import { lerDesafios } from '../progression/desafios-oficios';
import { lerCaderno } from '../progression/caderno-oficios';
// Marco 48 (20/11/2026, D-192): os campos da ficha que `conferirPersonagem` jogava fora e que, por isso, sumiam ao
// entrar no Mundo, no grupo ou na arena (e voltavam vazios para o slot): as runas escolhidas, o uso que sustenta o
// vínculo, o companheiro do Aventureiro, as missões, o diário e as vitórias sobre os chefes. Cada um é conferido
// contra o conteúdo (o save do aparelho não prova nada, §3.7) e só passa o que cabe. Puro.

import { TECNICAS } from '../progression/tecnicas';
import { ferir, ticksDeFerida } from '../progression/feridas';
import { fundivel } from '../progression/alquimia';
import { PRECISAO_MANA } from '../combat/mana';
import { receitasPocoes } from '../progression/receitas-pocao';
import { lerProfissoes } from '../progression/profissoes';
import { definicaoDe } from '../combat/compilar-habilidade';
import { levaRuna, idDoEncaixe } from '../combat/encaixe-runa';
import { ehPonta } from '../combat/runas';
import { especieDoMonstruario } from '../combat/segredos-especie';
import type { ContextoSimulacao } from '../core/contexto';
import { ehObjeto } from '../core/validar';
import type { Bolsa } from '../entities/entidade';
import { formulaDaFusao } from '../combat/fusao/receita';
import { PONTAS_ELEMENTAIS, usoAtual } from '../progression/vinculo';

const MAX_TEXTO = 120;
const MAX_DIARIO = 4000;

const inteiroEntre = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null;

/** As runas: só encaixes que existem (skill de classe ou ultimate, pelo id do encaixe) e só pontas do eneágono. */
export function conferirRunas(ctx: Pick<ContextoSimulacao, 'conteudo'>, v: unknown): Bolsa['runas'] {
  if (!ehObjeto(v)) return undefined;
  const runas: NonNullable<Bolsa['runas']> = {};
  for (const [k, r] of Object.entries(v)) {
    if (levaRuna(ctx, k) && idDoEncaixe(ctx, k) === k && ehPonta(r)) runas[k] = r;
  }
  return Object.keys(runas).length ? runas : undefined;
}

/**
 * O uso de cada elemento, reancorado no tick de quem recebe. O tick do registro é o da sala de origem, que não vale
 * na sala nova (lá ele zeraria o uso de uma vez ou o deixaria sem esfriar): o valor é lido já esfriado no último uso
 * registrado e passa a valer a partir de `tickDestino`.
 */
export function conferirVinculoUso(ctx: Pick<ContextoSimulacao, 'balance'>, v: unknown, tickDestino: number): Bolsa['vinculoUso'] {
  if (!ehObjeto(v)) return undefined;
  const r = ctx.balance.vinculo;
  const registros: { p: (typeof PONTAS_ELEMENTAIS)[number]; valor: number; tick: number }[] = [];
  for (const p of PONTAS_ELEMENTAIS) {
    const u = v[p];
    if (!ehObjeto(u) || typeof u.valor !== 'number' || typeof u.tick !== 'number' || !Number.isFinite(u.valor) || !Number.isFinite(u.tick)) continue;
    registros.push({ p, valor: Math.min(r.usoSaturacao, Math.max(0, u.valor)), tick: Math.max(0, Math.round(u.tick)) });
  }
  if (registros.length === 0) return undefined;
  const referencia = Math.max(...registros.map((x) => x.tick));
  const uso: NonNullable<Bolsa['vinculoUso']> = {};
  for (const x of registros) {
    const valor = usoAtual(r, { valor: x.valor, tick: x.tick }, referencia);
    if (valor > 0) uso[x.p] = { valor, tick: Math.max(0, Math.round(tickDestino)) };
  }
  return Object.keys(uso).length ? uso : undefined;
}

/** Reancora o uso de uma bolsa já conferida (a que volta do grupo ou da arena para o slot, com o tick do slot). */
export function reancorarVinculoUso(ctx: Pick<ContextoSimulacao, 'balance'>, bolsa: Bolsa, tickDestino: number): void {
  const uso = conferirVinculoUso(ctx, bolsa.vinculoUso, tickDestino);
  if (uso) bolsa.vinculoUso = uso;
  else delete bolsa.vinculoUso;
}

/** Missões: contagens só de missões que existem (`id` ou `id@fase`), abaixo da meta; concluídas só as que existem. */
function conferirMissoes(ctx: Pick<ContextoSimulacao, 'conteudo'>, v: unknown, concluidasPedidas: unknown, bolsa: Bolsa): void {
  const concluidas = Array.isArray(concluidasPedidas) ? concluidasPedidas : [];
  bolsa.missoesConcluidas = [...new Set(concluidas.filter((id): id is string => typeof id === 'string' && ctx.conteudo.missoes.has(id)))];
  bolsa.missoes = {};
  if (!ehObjeto(v)) return;
  for (const [k, n] of Object.entries(v)) {
    const m = ctx.conteudo.missoes.get(k.split('@')[0] ?? '');
    if (!m || bolsa.missoesConcluidas.includes(m.id) || k.length > MAX_TEXTO) continue;
    // A meta só se cumpre com um evento na sala (que dá a recompensa): a contagem trazida para logo antes dela.
    const c = inteiroEntre(n, 0, Math.max(0, m.meta - 1));
    if (c) bolsa.missoes[k] = c;
  }
}

/** Copia na bolsa conferida o que o pedido traz de runas, uso, companheiro, missões, diário e vitórias. */
export function conferirExtras(ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>, b: Record<string, unknown>, bolsa: Bolsa, tickDestino: number): void {
  const runas = conferirRunas(ctx, b.runas);
  if (runas) bolsa.runas = runas;
  const uso = conferirVinculoUso(ctx, b.vinculoUso, tickDestino);
  if (uso) bolsa.vinculoUso = uso;
  conferirMissoes(ctx, b.missoes, b.missoesConcluidas, bolsa);
  if (Array.isArray(b.diario)) {
    bolsa.diario = [...new Set(b.diario.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAX_TEXTO))].slice(0, MAX_DIARIO);
  }
  // Marco 50 (21/11/2026, D-196): a compreensão (0 a 100) e as acelerações, só das skills que a bolsa conhece.
  const conhece = (id: string) => bolsa.conhecidas.some((c) => c.id === id);
  if (ehObjeto(b.variantes)) {
    for (const [id, via] of Object.entries(b.variantes)) {
      if (conhece(id) && typeof via === 'string' && Object.hasOwn(TECNICAS, via)) (bolsa.variantes ??= {})[id] = via;
    }
  }
  if (typeof b.ajustePocao === 'string' && receitasPocoes.has(b.ajustePocao)) bolsa.ajustePocao = b.ajustePocao;
  if (typeof b.ajusteMetal === 'string' && /^[a-zA-Z0-9_:-]{1,480}$/.test(b.ajusteMetal)) bolsa.ajusteMetal = b.ajusteMetal;
  if (ehObjeto(b.caderno)) {
    for (const [f, r] of Object.entries(b.caderno)) {
      if (f.length > 320 || !ehObjeto(r) || formulaDaFusao(f) !== f || !definicaoDe(ctx, f)) continue;
      const propria = r.propria === 1 || r.propria === 2 || r.propria === 3 ? r.propria : undefined;
      if (propria || r.registrada === true || r.lida === true) (bolsa.caderno ??= {})[f] = {
        ...(propria && { propria }), ...(r.registrada === true && { registrada: true }), ...(r.lida === true && { lida: true }),
      };
    }
  }
  if (Array.isArray(b.paginas)) bolsa.paginas = b.paginas.filter((id): id is string => typeof id === 'string' && conhece(id)).slice(0, 3);
  if (ehObjeto(b.compreensao)) {
    const compreensao: Record<string, number> = {};
    for (const [k, n] of Object.entries(b.compreensao)) {
      const c = inteiroEntre(n, 0, 100);
      if (conhece(k) && c) compreensao[k] = c;
    }
    if (Object.keys(compreensao).length) bolsa.compreensao = compreensao;
  }
  if (ehObjeto(b.creditoMana)) {
    for (const [id, valor] of Object.entries(b.creditoMana)) {
      // O crédito anterior à escala 10× pode chegar a quase dez pontos até ser gasto.
      const credito = inteiroEntre(valor, 0, 10 * PRECISAO_MANA - 1);
      if (credito && conhece(id)) (bolsa.creditoMana ??= {})[id] = credito;
    }
  }
  if (ehObjeto(b.feridas)) {
    const total = ticksDeFerida(ctx);
    for (const [id, valor] of Object.entries(b.feridas)) {
      const restante = inteiroEntre(valor, 0, total);
      if (restante && conhece(id) && fundivel(ctx, id)) ferir(bolsa, id, restante);
    }
  }
  const trabalhos = lerProfissoes(b.profissoes);
  if (trabalhos) bolsa.profissoes = trabalhos;
  if (Array.isArray(b.prioridadeItens) && b.prioridadeItens.length<=3) {
    const ordem = b.prioridadeItens.filter((id): id is string => typeof id === 'string' && /^poder_[0-9]{1,3}$/.test(id));
    if (ordem.length) bolsa.prioridadeItens = [...new Set(ordem)];
  }
  if (trabalhos?.ferraria && b.exibirFerraria === true) bolsa.exibirFerraria = true;
  if (Array.isArray(b.receitasPocao)) {
    const ids = new Set(b.receitasPocao);
    const aprendidas = [...receitasPocoes.values()].filter((r) => !r.inicial && ids.has(r.itemId) && ctx.conteudo.itens.has(r.itemId));
    if (aprendidas.length) bolsa.receitasPocao = aprendidas.map((r) => r.itemId);
  }
  if (Array.isArray(b.compreensaoAcelerada)) {
    const aceleradas = [...new Set(b.compreensaoAcelerada.filter((x): x is string => typeof x === 'string' && conhece(x)))];
    if (aceleradas.length) bolsa.compreensaoAcelerada = aceleradas;
  }
  // Marco 52 (21/11/2026, D-198): as skills consumidas (das que existem) e as tentativas de cada fórmula.
  const contagem = (v: unknown, vale: (k: string) => boolean, minimo = 1): Record<string, number> | null => {
    if (!ehObjeto(v)) return null;
    const saida: Record<string, number> = {};
    for (const [k, n] of Object.entries(v)) {
      const c = inteiroEntre(n, minimo, 1000);
      if (c !== null && vale(k)) saida[k] = c;
    }
    return Object.keys(saida).length ? saida : null;
  };
  const consumidas = contagem(b.consumidas, (k) => !!definicaoDe(ctx, k), 0);
  if (consumidas) bolsa.consumidas = consumidas;
  const tentativas = contagem(b.tentativasFusao, (k) => formulaDaFusao(k) === k);
  if (tentativas) bolsa.tentativasFusao = tentativas;
  if (ehObjeto(b.encontros)) {
    for (const [id, r] of Object.entries(b.encontros)) {
      const p = ctx.conteudo.presets.get(id);
      if (!p || !especieDoMonstruario(p) || !ehObjeto(r) || !bolsa.diario.includes(`criatura:${id}`)) continue;
      const nivel = inteiroEntre(r.nivel, 0, 10_000);
      const general = inteiroEntre(r.general, 0, 10_000);
      const mortes = inteiroEntre(r.mortes, 0, 1_000_000);
      if (nivel === null || general === null || mortes === null || (!nivel && !general) || (general && !p.general)) continue;
      if (nivel !== r.nivel || general !== r.general || mortes !== r.mortes) continue;
      (bolsa.encontros ??= {})[id] = { nivel, general, mortes };
    }
  }
  if (Array.isArray(b.desafiosCovil)) {
    const validos = new Set([...ctx.conteudo.reinos.values()].flatMap(r=>r.covis.map(c=>c.id)));
    validos.add('necromante_ancestral');
    bolsa.desafiosCovil = [...new Set(b.desafiosCovil.filter((id):id is string=>typeof id==='string' && validos.has(id)))];
  }
  if (ehObjeto(b.trofeus)) {
    const trofeus:Record<string,number> = {};
    for(const reino of ctx.conteudo.reinos.values()) for (const c of reino.covis) {
      const n = inteiroEntre(b.trofeus[c.dropExclusivo],0,6);
      if(n) trofeus[c.dropExclusivo]=n;
    }
    if(Object.keys(trofeus).length) bolsa.trofeus=trofeus;
  }
  if (ehObjeto(b.vitorias)) {
    const vitorias: Record<string, number> = {};
    for (const [k, n] of Object.entries(b.vitorias)) {
      const c = inteiroEntre(n, 0, 1_000_000);
      if (ctx.conteudo.presets.has(k) && c) vitorias[k] = c;
    }
    if (Object.keys(vitorias).length) bolsa.vitorias = vitorias;
  }
  lerCaderno(ctx,bolsa,b.projetosOficio);
  lerDesafios(bolsa,b.desafiosForja);
}
