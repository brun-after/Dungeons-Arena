import { iniciais as armasDeViagem } from '../progression/viagem';
import { maestrias, opcoesValidas } from '../progression/maestria-classe';
import { lerHistoricoXp, unirHistoricosXp } from '../progression/xp-antifarm';
// O personagem que cada um traz do próprio slot para a campanha cooperativa (marco 15, 15/10/2026, D-061). Puro.
// O save é do aparelho e não prova nada (§3.7): a sala recria o personagem pela classe e aceita do pedido só o que
// cabe no nível — atributos-base e pontos, habilidades, ranks e caminhos, itens e ouro. O que não cabe é cortado,
// e a lista do que mudou volta para o jogador. Vida, mana, defesa e atributos efetivos são sempre derivados.

import { definicaoDe } from '../combat/compilar-habilidade';
import { ehFusao } from '../combat/fusao/receita';
import type { ContextoSimulacao } from '../core/contexto';
import { hash53, serializarCanonico } from '../core/digest';
import { clonarEntidade, clonarEstado } from '../core/estado';
import { ehObjeto, type Objeto } from '../core/validar';
import { SISTEMA_DO_PERSONAGEM, SLOTS_BARRA, type Bolsa, type Entidade, type HabilidadeConhecida, type ItemNaMochila } from '../entities/entidade';
import { criarJogador } from '../entities/fabrica';
import type { Alteracao, PreviaDeFicha } from '../arena/ficha-sessao';
import { SLOTS_DE_EQUIPAMENTO } from '../modos/modo';
import { recalcularFicha } from '../progression/derivados';
import { caminhosDoRank, nivelParaRank, ticksDeEstudo } from '../progression/habilidades-personagem';
import { ehDaClasse, ehDeAlgumaClasse, teclaRecusa } from '../progression/habilidades-classe';
import { empilha } from '../progression/inventario';
import { familiasDeEssencia } from '../progression/itens-progressao';
import { cabeNoSlot, NOMES_ATRIBUTOS } from '../progression/itens';
import { ticksDe } from '../core/tempo';
import { jogadorDoSave, type RegistroProgresso } from '../save/esquema';
import { vontadeNoLugarDaForca } from '../save/migracao-39';
import { semSkillsDoLegado } from '../save/migracao-40';
import { prepararBolsaMago, SUCESSORAS } from '../save/migracao-mago';
import { prepararBolsaDruida } from '../save/migracao-61';
import { unificarBolsa } from '../save/magias-unificadas';
import { conferirExtras, reancorarVinculoUso } from './conferir-extras';
import { creditoDeAtributos, curvaDeXp, pontosAteONivel, tetoDoAtributo, xpParaProximo } from '../progression/nivel';

const MAX_NOME = 24;

/** O que o cliente manda ao entrar: só a progressão (o resto nasce na sala). */
export interface PedidoDePersonagem {
  nome: string;
  nivel: number;
  xp: number;
  bolsa: Bolsa;
}

export function pedidoDoPersonagem(e: Entidade): PedidoDePersonagem | null {
  if (!e.bolsa) return null;
  return { nome: e.nome, nivel: e.nivel, xp: e.xp, bolsa: clonarEntidade(e).bolsa ?? e.bolsa };
}

export interface PersonagemConferido {
  entidade: Entidade;
  alteracoes: Alteracao[];
}

const inteiro = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * Confere atributos-base e pontos livres contra o orçamento do nível: corta primeiro os livres, depois o atributo
 * que mais passou da base da classe (devolve o excesso de onde ele foi posto).
 */
function conferirAtributos(b: Objeto, bolsa: Bolsa, nivel: number, ctx: ContextoSimulacao, classeBase: Bolsa['atributosBase']): void {
  const { minimo, maximo } = ctx.balance.atributos;
  // Marco 39 (D-146): a ficha antiga (Mundo, grupo, certificado) traz `forca`, que agora é a Vontade.
  // D-155: e o atributo de classe, que saiu, é ignorado (a tela de atualização devolve os pontos).
  const atributos = vontadeNoLugarDaForca(b.atributosBase);
  const pedidos = ehObjeto(atributos) ? atributos : {};
  // Marco 28 (D-127): nenhum atributo-base acima de nível + folga (a base da classe sempre vale).
  const teto = (nome: (typeof NOMES_ATRIBUTOS)[number]) => Math.max(classeBase[nome], Math.min(maximo, tetoDoAtributo(nivel, ctx.balance, classeBase[nome])));
  for (const nome of NOMES_ATRIBUTOS) bolsa.atributosBase[nome] = limitar(inteiro(pedidos[nome]) ?? classeBase[nome], minimo, teto(nome));
  bolsa.pontosAtributo = Math.max(0, inteiro(b.pontosAtributo) ?? 0);
  const orcamento = NOMES_ATRIBUTOS.reduce((s, n) => s + classeBase[n], 0) + pontosAteONivel(nivel, ctx.balance.xp);
  let excesso = NOMES_ATRIBUTOS.reduce((s, n) => s + bolsa.atributosBase[n], 0) + bolsa.pontosAtributo - orcamento;
  const livres = Math.min(Math.max(0, excesso), bolsa.pontosAtributo);
  bolsa.pontosAtributo -= livres;
  excesso -= livres;
  for (let guarda = 0; excesso > 0 && guarda < 10_000; guarda++) {
    let alvo: (typeof NOMES_ATRIBUTOS)[number] | null = null;
    const acima = (n: (typeof NOMES_ATRIBUTOS)[number]) => bolsa.atributosBase[n] - classeBase[n];
    for (const n of NOMES_ATRIBUTOS) if (bolsa.atributosBase[n] > minimo && (alvo === null || acima(n) > acima(alvo))) alvo = n;
    if (alvo === null) break;
    bolsa.atributosBase[alvo]--;
    excesso--;
  }
}

/** Uma habilidade conhecida, no maior rank que o nível e os caminhos pedidos permitem (null = nenhuma). */
function conferirConhecida(v: unknown, nivel: number, ctx: ContextoSimulacao): HabilidadeConhecida | null {
  if (!ehObjeto(v) || typeof v.id !== 'string' || !definicaoDe(ctx, v.id)) return null;
  const id = v.id;
  let rank = limitar(inteiro(v.rank) ?? 1, 1, ctx.balance.habilidades.rankMax);
  while (rank > 0 && nivel < nivelParaRank(ctx, id, rank)) rank--;
  if (rank === 0) return null;
  const pedidos = lista(v.caminhos).filter((c): c is string => typeof c === 'string');
  const caminhos: string[] = [];
  for (const r of ctx.balance.habilidades.ranksEvolucao) {
    if (r > rank) break;
    const opcoes = caminhosDoRank(ctx, id, r);
    if (opcoes.length === 0) continue;
    const escolhido = pedidos[caminhos.length];
    if (escolhido === undefined || !opcoes.includes(escolhido)) {
      rank = r - 1;
      break;
    }
    caminhos.push(escolhido);
  }
  if (rank <= 0) return null;
  const conhecida: HabilidadeConhecida = { id, rank, caminhos };
  if (maestrias.has(id) && Array.isArray(v.maestria)) conhecida.maestria = opcoesValidas(ctx.balance.maestriaClasse, nivel, v.maestria);
  if (Array.isArray(v.essencias)) {
    const familias = familiasDeEssencia(ctx, id);
    for (const uso of lista(v.essencias).slice(0, rank - 1)) {
      if (!ehObjeto(uso) || typeof uso.itemId !== 'string') continue;
      const p = ctx.conteudo.itens.get(uso.itemId)?.progressao;
      const r = inteiro(uso.rank);
      if (p?.tipo !== 'rank' || !familias.includes(p.familia) || !r || r < 2 || r > rank || conhecida.essencias?.some(e => e.rank === r)) continue;
      const compreensao = limitar(inteiro(uso.compreensao) ?? 0, 0, ctx.balance.alquimia.compreensao.essenciaPct);
      (conhecida.essencias ??= []).push({ itemId: uso.itemId, rank: r, compreensao });
    }
  }
  return conhecida;
}

/** Habilidades: ids que existem, rank pelo nível, caminhos válidos e pontos dentro do que os níveis deram. */
function conferirHabilidades(b: Objeto, bolsa: Bolsa, nivel: number, ctx: ContextoSimulacao): void {
  const vistas = new Set<string>();
  const conhecidas: HabilidadeConhecida[] = [];
  for (const v of lista(b.conhecidas)) {
    const c = conferirConhecida(v, nivel, ctx);
    // Marco 24 (D-094): skill exclusiva de outra classe não entra.
    if (!c || vistas.has(c.id) || (ehDeAlgumaClasse(ctx, c.id) && !ehDaClasse(ctx, bolsa, c.id))) continue;
    if ((ehFusao(c.id) || (bolsa.classeId === 'mago' && SUCESSORAS.has(c.id))) && ehObjeto(v) && inteiro(v.rankHerdado)) {
      c.rankHerdado = limitar(inteiro(v.rankHerdado) ?? 1, 1, c.rank);
    }
    vistas.add(c.id);
    conhecidas.push(c);
  }
  bolsa.conhecidas = conhecidas;
  bolsa.pontosHabilidade = Math.max(0, inteiro(b.pontosHabilidade) ?? 0);
  // Cada rank acima do 1 de uma geral custou um ponto; o 1 pode ter vindo de livro (antes do marco 24) ou da classe.
  // Marco 24 (D-094): as skills de classe sobem com o nível e não entram na conta.
  const orcamento = (nivel - 1) * ctx.balance.habilidades.pontosPorNivel + (bolsa.pontosPorItens ?? 0) + (bolsa.ranksPorItens ?? 0);
  let excesso = conhecidas.reduce((s, c) => s + (ehDaClasse(ctx, bolsa, c.id) ? 0 : c.rank - (c.rankHerdado ?? 1)), 0) + bolsa.pontosHabilidade - orcamento;
  const livres = Math.min(Math.max(0, excesso), bolsa.pontosHabilidade);
  bolsa.pontosHabilidade -= livres;
  excesso -= livres;
  for (let guarda = 0; excesso > 0 && guarda < 10_000; guarda++) {
    const maior = conhecidas.reduce<HabilidadeConhecida | null>((m, c) => (c.rank > (c.rankHerdado ?? 1) && !ehDaClasse(ctx, bolsa, c.id) && (!m || c.rank > m.rank) ? c : m), null);
    if (!maior) break;
    maior.rank--;
    if (maior.essencias) maior.essencias = maior.essencias.filter(uso => uso.rank <= maior.rank);
    maior.caminhos = maior.caminhos.slice(0, ctx.balance.habilidades.ranksEvolucao.filter((r) => r <= maior.rank).length);
    excesso--;
  }
  const barra = lista(b.barra);
  bolsa.barra = Array.from({ length: SLOTS_BARRA }, (_, i) => {
    const id = barra[i];
    return typeof id === 'string' && vistas.has(id) && teclaRecusa(ctx, bolsa, i, id) === null ? id : null;
  });
  // Marco 24: as gerais liberadas (só ids que existem e não são de classe) e até 3 passivas gerais conhecidas ligadas.
  bolsa.liberadas = [...new Set(lista(b.liberadas).filter((id): id is string => typeof id === 'string' && !!definicaoDe(ctx, id) && !ehDeAlgumaClasse(ctx, id)))];
  bolsa.passivasAtivas = [...new Set(lista(b.passivasAtivas).filter((id): id is string => typeof id === 'string' && vistas.has(id) && !!definicaoDe(ctx, id)?.base.passiva))].slice(0, ctx.balance.passivasGerais.maxAtivas);
  bolsa.barra = bolsa.barra.map((id, i) => (id !== null && bolsa.barra.indexOf(id) !== i ? null : id));
}

/** Itens: só do catálogo, quantidades da pilha, equipamento no slot dele e no nível; invIds renumerados. */
function conferirItens(b: Objeto, bolsa: Bolsa, nivel: number, ctx: ContextoSimulacao): void {
  const { capacidade, pilhaMax } = ctx.balance.inventario;
  let proximo = 1;
  const entrada = (v: unknown): ItemNaMochila | null => {
    if (!ehObjeto(v) || typeof v.itemId !== 'string') return null;
    if (v.itemId.startsWith('viagem_')) return null;
    const item = ctx.conteudo.itens.get(v.itemId);
    if (!item) return null;
    const qtd = limitar(inteiro(v.qtd) ?? 1, 1, empilha(item) ? pilhaMax : 1);
    const ref = typeof v.ref === 'string' && definicaoDe(ctx, v.ref) ? v.ref : null;
    return { invId: `i${proximo++}`, itemId: item.id, qtd, ref };
  };
  const pedidoEquip = ehObjeto(b.equipamento) ? b.equipamento : {};
  for (const slot of SLOTS_DE_EQUIPAMENTO) {
    const e = entrada(pedidoEquip[slot]);
    const item = e ? ctx.conteudo.itens.get(e.itemId) : undefined;
    // Marco 27 (D-126): sem arma na mão principal, fica a de partida da classe (criarJogador já pôs).
    const atual = slot === 'arma_principal' && !e && !bolsa.viagem ? bolsa.equipamento.arma_principal : null;
    const inicial = atual ? { ...atual, invId: `i${String(proximo++)}` } : null;
    bolsa.equipamento[slot] = e && item && cabeNoSlot(item, slot) && item.nivelMinimo <= nivel ? e : inicial;
  }
  bolsa.mochila = lista(b.mochila)
    .map(entrada)
    .filter((e): e is ItemNaMochila => e !== null)
    .slice(0, capacidade);
  const reserva=bolsa.viagem;
  if (reserva && !bolsa.equipamento.arma_principal && bolsa.mochila.length<capacidade &&
    lista(b.mochila).some(v=>ehObjeto(v) && v.itemId==='viagem_'+reserva)) {
    bolsa.mochila.push({invId:'viagem',itemId:'viagem_'+reserva,qtd:1,ref:null});
  }
  bolsa.proximoInv = proximo;
  bolsa.ouro = limitar(inteiro(b.ouro) ?? 0, 0, ctx.balance.economia.ouroMax);
}

/**
 * Confere o pedido e devolve o personagem como a sala o aceita. null quando nem a classe existe (não há o que
 * aproveitar). A entidade nasce em (0, 0): quem chama põe no lugar. `tickDestino` é o tick da sala que recebe: o uso
 * do vínculo é reancorado nele (marco 48, D-192).
 */
export function conferirPersonagem(pedido: unknown, ctx: ContextoSimulacao, id: string, jogadorId: string, tickDestino = 0): PersonagemConferido | null {
  if (!ehObjeto(pedido) || !ehObjeto(pedido.bolsa)) return null;
  // Marco 40 (D-158): a ficha antiga (Mundo, grupo, certificado) troca as gerais antigas pelas skills de núcleo.
  const atual = prepararBolsaMago(prepararBolsaDruida(pedido.bolsa, ctx), ctx, limitar(inteiro(pedido.nivel) ?? 1, 1, ctx.balance.xp.nivelMax));
  const b = unificarBolsa(semSkillsDoLegado(atual, ctx.conteudo.legadoDeSkills, ctx.conteudo.skillsQueSairam), ctx);
  const classe = typeof b.classeId === 'string' ? ctx.conteudo.classes.get(b.classeId) : undefined;
  if (!classe) return null;
  const e = criarJogador(classe, id, 0, 0, ctx.balance, jogadorId);
  const bolsa = e.bolsa;
  if (!bolsa) return null;
  const nome = typeof pedido.nome === 'string' ? pedido.nome.trim().slice(0, MAX_NOME) : '';
  e.nome = nome || classe.nome;
  e.nivel = limitar(inteiro(pedido.nivel) ?? 1, 1, ctx.balance.xp.nivelMax);
  e.xp = limitar(inteiro(pedido.xp) ?? 0, 0, xpParaProximo(e.nivel, curvaDeXp(ctx)) - 1);
  conferirAtributos(b, bolsa, e.nivel, ctx, classe.atributos);
  for (const campo of ['tomosComprados', 'pontosPorItens', 'ranksPorItens', 'xpLegado'] as const) {
    if (b[campo] !== undefined) bolsa[campo] = limitar(inteiro(b[campo]) ?? 0, 0, 1_000_000);
  }
  if (bolsa.pontosPorItens !== undefined) bolsa.pontosPorItens = Math.min(bolsa.pontosPorItens, bolsa.tomosComprados ?? 0);
  if (b.xpFracao !== undefined) bolsa.xpFracao = typeof b.xpFracao === 'number' && Number.isFinite(b.xpFracao) && b.xpFracao >= 0 && b.xpFracao < 1 ? b.xpFracao : 0;
  if (b.xpPorFase !== undefined) bolsa.xpPorFase = lerHistoricoXp(b.xpPorFase);
  // Marco 47 (20/11/2026, D-190): a garantia contra azar do loot de armadura segue o personagem (nunca acima do teto).
  if (typeof b.viagem === 'string' && armasDeViagem.includes(b.viagem)) bolsa.viagem = b.viagem;
  for (const campo of ['semArma','semLivro','abatesLoot','encomendas','sucata'] as const) {
    const n = b[campo];
    if (typeof n === 'number' && Number.isFinite(n)) bolsa[campo] = limitar(campo==='sucata'?Math.floor(n):n,0,campo==='sucata'?99:campo === 'semArma' ? 20 : campo === 'semLivro' ? 80 : 1_000_000);
  }
  const azar = b.azarDePeca;
  if (ehObjeto(azar)) {
    const g = ctx.conteudo.sorteio.loot.garantia;
    const contador = (v: unknown, teto: number) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, 0, teto) : 0);
    bolsa.azarDePeca = { semPeca: contador(azar.semPeca, g.abatesSemPeca), semRara: contador(azar.semRara, g.abatesSemRara) };
  }
  conferirHabilidades(b, bolsa, e.nivel, ctx);
  if (classe.id === 'aventureiro' && Array.isArray(b.formasProvisorias)) {
    delete bolsa.formasDefinidas;
    bolsa.formasProvisorias = b.formasProvisorias.filter((id): id is string => bolsa.conhecidas.some(c => c.id === id));
  }
  conferirItens(b, bolsa, e.nivel, ctx);
  // Marco 48 (20/11/2026, D-192): runas, uso do vínculo, companheiro, missões, diário e vitórias passam a valer aqui.
  conferirExtras(ctx, b, bolsa, tickDestino);
  // Marco 17: a identidade do personagem passa adiante (o certificado se prende a ela).
  bolsa.personagemId = typeof b.personagemId === 'string' && /^[0-9a-zA-Z-]{8,64}$/.test(b.personagemId) ? b.personagemId : '';
  // Marco 39 (D-146): só o sistema atual vale; qualquer outro valor pede a tela de atualização de novo.
  if (b.sistema === SISTEMA_DO_PERSONAGEM) bolsa.sistema = SISTEMA_DO_PERSONAGEM;
  else delete bolsa.sistema;
  recalcularFicha(e, ctx);
  const estudoPedido = b.estudo;
  if (ehObjeto(estudoPedido) && typeof estudoPedido.id === 'string' && definicaoDe(ctx, estudoPedido.id) && !bolsa.conhecidas.some((c) => c.id === estudoPedido.id)) {
    const totalTicks = limitar(inteiro(estudoPedido.totalTicks) ?? ticksDeEstudo(ctx, e, estudoPedido.id), 1,
      ticksDe(Math.max(ctx.balance.habilidades.estudo.B, ctx.balance.habilidades.estudo.A, ctx.balance.habilidades.estudo.S)));
    bolsa.estudo = { id: estudoPedido.id, totalTicks, restanteTicks: limitar(inteiro(estudoPedido.restanteTicks) ?? totalTicks, 1, totalTicks), aceleracoes: 0,
      velocidade12: limitar(inteiro(estudoPedido.velocidade12) ?? 12, 12, 12_000_000), fracao12: limitar(inteiro(estudoPedido.fracao12) ?? 0, 0, 11) };
    // Marco 50 (D-196): o rank em que a fusão nasce (só fusão, até o máximo).
    const rank = inteiro(estudoPedido.rank);
    if (rank !== null && rank > 1 && ehFusao(estudoPedido.id)) bolsa.estudo.rank = limitar(rank, 1, ctx.balance.habilidades.rankMax);
  }
  e.hp = e.hpMax;
  e.mana = e.manaMax;

  const alteracoes: Alteracao[] = [];
  const registrar = (campo: string, pedidoValor: unknown, efetivo: unknown) => {
    const a = serializarCanonico(pedidoValor ?? null);
    const c = serializarCanonico(efetivo);
    if (a !== c) alteracoes.push({ campo, pedido: a, efetivo: c });
  };
  registrar('nivel', pedido.nivel, e.nivel);
  registrar('xp', pedido.xp, e.xp);
  registrar('atributosBase', b.atributosBase, bolsa.atributosBase);
  registrar('pontosAtributo', b.pontosAtributo, bolsa.pontosAtributo);
  registrar('conhecidas', b.conhecidas, bolsa.conhecidas);
  registrar('pontosHabilidade', b.pontosHabilidade, bolsa.pontosHabilidade);
  registrar('ouro', b.ouro, bolsa.ouro);
  registrar('runas', b.runas ?? null, bolsa.runas ?? null);
  registrar('missoesConcluidas', b.missoesConcluidas ?? [], bolsa.missoesConcluidas);
  for (const campo of ['tomosComprados', 'pontosPorItens', 'ranksPorItens', 'xpFracao', 'xpLegado'] as const) {
    if (b[campo] !== undefined) registrar(campo, b[campo], bolsa[campo] ?? 0);
  }
  // Itens: compara só o que importa (id e quantidade), não os invIds renumerados.
  const resumo = (v: unknown) => (ehObjeto(v) && typeof v.itemId === 'string' ? `${v.itemId}×${String(inteiro(v.qtd) ?? 1)}` : null);
  registrar('mochila', lista(b.mochila).map(resumo), bolsa.mochila.map(resumo));
  const pedidoEquip = ehObjeto(b.equipamento) ? b.equipamento : {};
  registrar('equipamento', SLOTS_DE_EQUIPAMENTO.map((s) => resumo(pedidoEquip[s])), SLOTS_DE_EQUIPAMENTO.map((s) => resumo(bolsa.equipamento[s])));
  // Crédito legítimo após conferir a ficha, sem acusar adulteração em um retrato antigo válido.
  bolsa.pontosAtributo += creditoDeAtributos(bolsa, e.nivel, ctx);
  return { entidade: e, alteracoes };
}

/**
 * Marco 17 (D-063): o personagem que voltou da arena, como o servidor o certificou, gravado no slot. A bolsa é a do
 * retrato (a mesma que a assinatura cobre), a ficha é derivada de novo e a fase do slot fica como estava.
 */
export function aplicarRetratoNoSave(r: RegistroProgresso, retrato: PedidoDePersonagem, ctx: ContextoSimulacao, agora: number): RegistroProgresso {
  const atual = jogadorDoSave(r.estado);
  if (!atual) return r;
  const estado = clonarEstado(r.estado);
  const j = estado.entidades.find((e) => e.id === atual.id);
  if (!j) return r;
  // Clone explícito da bolsa do retrato (pela cópia de entidade, que copia a bolsa campo a campo).
  const historico = unirHistoricosXp(j.bolsa?.xpPorFase, retrato.bolsa.xpPorFase);
  j.bolsa = clonarEntidade({ ...j, bolsa: retrato.bolsa }).bolsa;
  if (j.bolsa && Object.keys(historico).length) j.bolsa.xpPorFase = historico;
  if (j.bolsa) reancorarVinculoUso(ctx, j.bolsa, estado.tick);
  j.nivel = retrato.nivel;
  j.xp = retrato.xp;
  if (j.bolsa) j.bolsa.pontosAtributo += creditoDeAtributos(j.bolsa, j.nivel, ctx);
  recalcularFicha(j, ctx);
  j.hp = j.hpMax;
  j.mana = j.manaMax;
  return { ...r, estado, atualizadoEm: agora };
}

/** A prévia que a sala devolve no `bemVindo` para quem entrou com o personagem (marco 15; arena no 17). */
export function previaDoPersonagem(e: Entidade, alteracoes: Alteracao[], modoId: string, versaoBalance: number): PreviaDeFicha {
  return {
    ficha: {
      classeId: e.bolsa?.classeId ?? '',
      classe: e.classe,
      atributos: { ...e.atributos },
      habilidades: [...e.habilidades],
      ataqueBasico: e.ataqueBasico,
      nivel: e.nivel,
      hpMax: e.hpMax,
      manaMax: e.manaMax,
      defesa: e.defesa,
    },
    alteracoes,
    hashPolitica: hash53(serializarCanonico({ modo: modoId, balance: versaoBalance })),
  };
}

/**
 * O personagem que voltou do grupo, gravado no slot de quem jogou (marco 15): troca só a progressão (nível, XP e
 * bolsa) do jogador do save e mantém a fase do slot, a posição e o resto do mundo.
 */
export function atualizarPersonagemNoSave(r: RegistroProgresso, personagem: Entidade, ctx: ContextoSimulacao, agora: number): RegistroProgresso {
  const atual = jogadorDoSave(r.estado);
  if (!atual || !personagem.bolsa) return r;
  const estado = clonarEstado(r.estado);
  const j = estado.entidades.find((e) => e.id === atual.id);
  if (!j) return r;
  const copia = clonarEntidade(personagem);
  j.nivel = copia.nivel;
  j.xp = copia.xp;
  const historico = unirHistoricosXp(j.bolsa?.xpPorFase, copia.bolsa?.xpPorFase);
  j.bolsa = copia.bolsa;
  if (j.bolsa) j.bolsa.pontosAtributo += creditoDeAtributos(j.bolsa, j.nivel, ctx);
  if (j.bolsa && Object.keys(historico).length) j.bolsa.xpPorFase = historico;
  if (j.bolsa) reancorarVinculoUso(ctx, j.bolsa, estado.tick);
  recalcularFicha(j, ctx);
  j.hp = j.hpMax;
  j.mana = j.manaMax;
  return { ...r, estado, atualizadoEm: agora };
}
