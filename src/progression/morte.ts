import { fatorCuraTerreno } from '../combat/selo-do-ocaso';
import { sobrevidaNatural, sortearSelo } from './sobrevida';
import { complementoDeOuro } from './precos';
import { catalogoLoot, equipamentoDoEncontro, livroDe } from './origens-loot';
import { ehPergaminho } from './passiva-aventureiro';
import { morteTecnica } from '../combat/tecnicas';
import { limparProtecoesDeControle } from '../combat/controle-jogador';
import { registrarEncontro } from './diario';
import { especieInspecionavel } from '../combat/segredos-especie';
import { arvoreNatural } from '../entities/arvore';
import { tesouroDaArvore } from './presente-arvore';
import { dropsDaForja } from './moldes';
import { voltarAHumano } from '../combat/druida/formas';
import { desmontar } from '../combat/druida/montaria';
import { lootPctEm, perigoEm } from '../modos/regras-por-zona';
import { ninhoDe } from '../world/ninhos';
import { idDoInimigo, opcoesDoPosicionado } from '../world/populacao';
import { formaDeChefe } from '../entities/criaturas/generais';
import { aplicaAntifarmDeFase, xpDeCriatura, xpDoChefeDaDungeon } from './xp-antifarm';
import { morteSemTumulo, PREFIXO_NOITE, recompensaDaNoite } from '../mundo/noite';
import { PREFIXO_FOCO } from '../mundo/focos';
import { criarTumulo } from '../mundo/objetos-mundo';
import { acampamentoBarra } from '../mundo/selos';
import { novaMemoria } from '../combat/estado-tatico';
import { largarPontas } from '../combat/flechas';
import { colherMorto } from '../combat/necromancia';
import { aoAbaterComEncarnacao } from '../combat/encarnacao-efeitos';
import { multiplicadorFuria, temFuria } from '../combat/furia';
import { fatorDeCura } from '../combat/basico';
import { morteNaHorda } from '../combat/dominio-mortos';
import { aoAbaterComArmas } from '../combat/emprestimos';
import { aplicarAoAbater } from '../combat/ao-abater';
import { marcosNaMorte } from '../combat/marcos-abate';
import { sorteDePergaminhoPct } from './passiva-aventureiro';
// Mortes, XP, revivescência e respawn (§2.7 "Morte", §2.12) — etapa 8 do tick.
// HP 0 é morte direta. Entidades de IA saem do mundo e voltam pelo respawn agendado, com o mesmo
// id e a geração incrementada; jogadores reaparecem pelas regras do modo (§2.13).
// Marco 6 (13/10/2026): XP sobe de nível e inimigos soltam itens. A perda de XP e ouro na morte
// da campanha entra no 10A. Marco 9A (14/10/2026): ouro nos drops; morrer fecha baú e loja.

import { abateDe, sortearOrigensRaras, type Abate } from './missoes';
import { dispararGanchosDe, passivosDe } from './ganchos-do-portador';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { posicionar, vivo, type Entidade } from '../entities/entidade';
import { criarInimigo } from '../entities/fabrica';
import { aleatorio, inteiro, proximoU32, criarRng, hashTexto } from '../core/rng';
import { abateDeNpc, ajudaNoAbate, npcDaReputacao } from '../entities/npc-aliado';
import { definicaoDe } from '../combat/compilar-habilidade';
import type { Elemento } from '../combat/elementos';
import { idGerada } from '../combat/chave-habilidade';
import { fatoresDoMundo, ladoDoJogador } from '../modos/dificuldade';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { chebyshev } from '../combat/geometria';
import { cargaDaClasse, cargaPorMomento } from '../combat/carga-ultimate';
import { QUALQUER_PRESET } from '../modos/modo';
import { atrasoDeRespawnTicks, localDeRespawn, penalidadeDeMorte, podeRespawnar, protecaoDeRespawnTicks } from '../modos/regras';
import { celulaLivrePara } from '../world/colisao';
import { passavel } from '../world/fase';
import { ehCelulaDePorta } from '../world/portas';
import { tentarDominar } from '../combat/efeitos-fluxo';
import { explodirSeIsca } from '../combat/invocacoes';
import { esquecerPerseguidores } from './recursos';
import { sortearEfeitoDeOrbe } from '../combat/registro-efeitos';
import { encerrarInteracao } from '../world/interacao';
import { aoMorrerBoss } from '../world/portas';
import { largarItem, largarObjeto, largarOrbeEfeito, largarOuro, largarPerto } from '../world/objetos';
import { concederXpDeProgressao, perderXp } from './nivel';
import { ID_LIVRO_RARO } from './itens';
import { assinaturaDoLivro, assinaturasNaBolsa } from './livros-equivalentes';
import { familiasDeEssencia } from './itens-progressao';
import { sortearItem, sortearReceita } from './sorteio';
import { pecasDoAbate } from './loot-pecas';
import { antesDeCair, aoCair } from '../entities/criaturas/morte';
import { largarOrbeXp, xpVaiAoChao } from './orbe-xp';
import { espalharAoMorrer } from '../combat/elementos-ferem';

function zerarMovimento(estado: EstadoJogo, e: Entidade): void {
  e.acao = null;
  e.direcao = 'parado';
  largarPontas(estado, e);
  if (e.miraChuva) e.miraChuva = null;
  if (e.miraPrecisao) e.miraPrecisao = null;
  e.caminho = [];
  e.waypoints = [];
  posicionar(e, e.x, e.y);
}

/** Marco 22: o morto do Necromante credita ao dono. */
function creditado(estado: EstadoJogo, e: Entidade | undefined): Entidade | undefined {
  return e?.invocacao?.necromancia ? buscarEntidade(estado, e.invocacao.donoId) : e;
}

/**
 * Marco 24 (24/10/2026, D-097): com a partilha do modo, quem abate leva tudo e cada aliado vivo perto dele (ou que
 * lutou na janela) leva `aliadoPct`. Devolve a parte de cada um; null quando a partilha não vale (sem regra no modo ou
 * quem abateu não é jogador): fica a divisão de antes.
 */
function partilhaDeGrupo(estado: EstadoJogo, ctx: ContextoSimulacao, morto: Entidade, matador: Entidade | undefined, lutaram: readonly Entidade[]): Map<Entidade, number> | null {
  const regra = ctx.modo.partilhaXp;
  if (!regra || !matador?.bolsa || !podeFerir(matador, morto, ctx.modo)) return null;
  const partes = new Map<Entidade, number>([[matador, 1]]);
  for (const e of estado.entidades) {
    if (e === matador || !e.bolsa || !vivo(e) || !podeAjudar(matador, e, ctx.modo) || !podeFerir(e, morto, ctx.modo)) continue;
    // Marco 30 (D-129): no Mundo, quem só estava perto leva a parte se for do grupo de quem abateu; quem lutou, sempre.
    if (regra.exigeGrupo && (!matador.grupo || e.grupo !== matador.grupo) && !lutaram.includes(e)) continue;
    if (chebyshev(e, matador) <= regra.raio || lutaram.includes(e)) partes.set(e, regra.aliadoPct / 100);
  }
  return partes;
}

/** XP a quem abateu e a quem participou na janela (§2.7), com antifarm (§2.12). */
function concederXp(estado: EstadoJogo, ctx: ContextoSimulacao, morto: Entidade, saida: EventoSimulacao[], quemAbateu?: Entidade): void {
  if (morto.xpBase <= 0) return;
  if (morto.abatidoPorSelo && !morto.id.startsWith('sino-')) {
    largarOrbeXp(estado, null, Math.max(1, Math.round(morto.xpBase * ctx.balance.xp.decaimentoAntifarm ** morto.abates)), morto.x, morto.y, saida);
    return;
  }
  const janela = ticksDe(ctx.balance.combate.janelaParticipacaoS * 1000);
  const lutaram = morto.participacao
    .filter((p) => estado.tick - p.tick <= janela)
    .map((p) => creditado(estado, buscarEntidade(estado, p.id)))
    .filter((e): e is Entidade => e !== undefined && podeFerir(e, morto, ctx.modo))
    .filter((e, i, todos) => todos.findIndex((x) => x.id === e.id) === i)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const grupo = morto.id.startsWith('sino-') ? null : partilhaDeGrupo(estado, ctx, morto, creditado(estado, quemAbateu), lutaram);
  const participantes = grupo ? [...grupo.keys()].sort((a, b) => (a.id < b.id ? -1 : 1)) : lutaram;
  if (participantes.length === 0) return;
  const parte = (p: Entidade) => grupo?.get(p) ?? 1 / participantes.length;
  // Marco 15: a recompensa da dificuldade e do grupo vale para quem derruba o mundo (não entre jogadores).
  // Marco 44 (D-178): e a noite paga mais.
  const recompensa = ladoDoJogador(estado, morto) ? 1 : fatoresDoMundo(estado, ctx).recompensa * recompensaDaNoite(ctx);
  const total = Math.max(1, Math.round(morto.xpBase * ctx.balance.xp.decaimentoAntifarm ** morto.abates * recompensa));
  const cota = (p: Entidade) => Math.max(1, Math.round(total * parte(p)));
  for (const p of participantes) {
    // Onde se progride, o desgaste é o da fase e o da diferença de nível, não o antigo decaimento por respawn.
    // 23/12/2026 (D-235): saiu a faixa avançada (D-075), que cortava o XP para 10% a partir do nível 20.
    const bruto = aplicaAntifarmDeFase(ctx, p, morto) ? morto.xpBase * recompensa * parte(p) : cota(p);
    // D-138: o chefe da masmorra do Mundo rende menos a cada repetição.
    const xp = xpDoChefeDaDungeon(ctx, p, morto, xpDeCriatura(estado, ctx, p, morto, bruto));
    // 16/11/2026 (D-184): onde o modo manda, o XP fica no chão como a luz do dono.
    if (xpVaiAoChao(ctx, morto) && p.controlador !== 'ia') {
      largarOrbeXp(estado, p, xp, morto.x, morto.y, saida);
    } else concederXpDeProgressao(p, ctx, xp, estado.tick, saida);
  }
}

export function processarMortes(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): Abate[] {
  const abates: Abate[] = [];
  const removidos = new Set<string>();
  for (const e of estado.entidades) {
    if (e.morto || e.hp > 0) continue;
    // Marco 18 (D-069): o item que renasce (uma vez por fase) devolve a vida em vez de deixar cair.
    if (e.bolsa && e.renascerFase !== estado.faseId) {
      const pct = passivosDe(ctx, e).renascerPct;
      if (pct > 0) {
        e.renascerFase = estado.faseId;
        e.hp = Math.max(1, Math.round((e.hpMax * pct) / 100));
        saida.push({ t: 'renasceu', tick: estado.tick, id: e.id, hp: e.hp });
        continue;
      }
    }
    // Marco 45 (16/11/2026, D-182): o Arqueiro de Osso desmonta em vez de cair (uma vez).
    if (antesDeCair(estado, ctx, e, saida)) { delete e.abatidoPorSelo; continue; }
    const porId = e.participacao.reduce<{ id: string; tick: number } | null>(
      // A participação é inserida na ordem dos golpes: o último do mesmo tick dá o abate.
      (ultimo, p) => (!ultimo || p.tick >= ultimo.tick ? p : ultimo),
      null,
    );
    morteTecnica(estado, ctx, e, porId?.id, saida);
    desmontar(estado, e);
    e.morto = true;
    delete e.recursoEstilo;
    delete e.tecnica;
    delete e.paralelo;
    delete e.marcasEstilo;
    delete e.brasasAte;
    voltarAHumano(e); // Marco 61 (D-223): o Druida morre (e renasce) em humano.
    const abate = ctx.modo.id === 'mundo' && e.equipe === 'inimigos' && !e.invocacao && !e.bolsa;
    const ajuda = abate ? ajudaNoAbate(estado, ctx, e) : undefined;
    // 09/11/2026 (D-144): a morte limpa sempre a perseguição (antes ela seguia depois do renascimento).
    esquecerPerseguidores(estado, e);
    delete e.concentracaoArcana;
    if (e.tatica) e.tatica = novaMemoria();
    zerarMovimento(estado, e);
    // Baú ou loja abertos se fecham: libera o congelamento e arma a recarga da loja (§2.12).
    encerrarInteracao(estado, ctx, e, saida);
    // 16/12/2026. A criatura e a invocação que deu o último golpe podem sair da lista neste mesmo tick.
    const origem = porId && buscarEntidade(estado, porId.id);
    // Só após resolver renascimento e outras defesas. Ambos podem sair da sala neste tick.
    if (e.bolsa && origem) registrarEncontro(estado, ctx, e, origem, saida, true);
    const autor = origem?.invocacao?.donoId ?? origem?.criatura?.donoId ?? porId?.id;
    if (autor && !e.bolsa && !e.invocacao) {
      const jogador = buscarEntidade(estado, autor);
      if (jogador?.bolsa) registrarEncontro(estado, ctx, jogador, e, saida);
    }
    // Capture o NPC e o responsável antes de remover as entidades. A escolta pode sumir no mesmo tick.
    const npc = ctx.modo.id === 'mundo' && !e.abatidoPorSelo && autor && npcDaReputacao(estado, e) &&
      buscarEntidade(estado, autor)?.bolsa ? { autor, x: e.x, y: e.y } : undefined;
    // O diário também precisa da espécie depois da remoção na campanha e nos
    // encontros de árvores. As coordenadas continuam exclusivas dos desafios do Mundo.
    const registrar = abate || ((e.equipe === 'inimigos' || e.arvore) && especieInspecionavel(ctx, e));
    saida.push({ t: 'morreu', tick: estado.tick, id: e.id, porId: porId?.id ?? null,
      ...(npc && { npc }),
      ...(ajuda && { ajuda }),
      ...(registrar && { preset: e.preset, ...(e.arquetipo === 'boss' && { chefe: true }), ...(autor && { creditado: autor }) }),
      ...(abate && { x: e.x, y: e.y }) });
    // Marco 48 (20/11/2026, D-193): quem morre queimando passa o fogo aos vizinhos.
    espalharAoMorrer(estado, ctx, e, saida);
    // Marco 18: os ganchos "ao abater" de quem derrubou (com a habilidade do último golpe, se foi dele).
    const selo = e.abatidoPorSelo;
    const quemAbateu = porId ? buscarEntidade(estado, porId.id) : undefined;
    morteNaHorda(estado, e, quemAbateu, ctx);
    // 06/12/2026 (D-218): onde o modo filtra o loot, o drop do abate fica pouco no chão (menos ainda o de NPC).
    const porNpc = ctx.modo.loot.filtro && abateDeNpc(estado, ctx, e, quemAbateu);
    const prazoDrop = ctx.modo.loot.filtro ? ctx.balance.economia.prazoNoChao[porNpc ? 'abateNpcMs' : 'abateMs'] : undefined;
    const entregar: EntregarDrop = (itemId, qtd = 1, ref = null) => {
      if (selo) saida.push({ t: 'itemDoSelo', tick: estado.tick, objetoId: selo, x: e.x, y: e.y, itemId, qtd, ref });
      else largarPerto(ctx, e.x, e.y, (x, y) => largarItem(estado, itemId, x, y, saida, qtd, undefined, ref, prazoDrop, false, autor));
    };
    if (e.controlador !== 'ia' || e.invocacao) colherMorto(estado, ctx, e, quemAbateu, saida);
    // Marco 28 (D-127): os marcos do atributo de classe que agem na morte (Legião, Faro do falcão).
    marcosNaMorte(estado, ctx, e, quemAbateu, saida);
    // Marco 24 (D-095): as duplas do Mago que agem no abate (Túmulo, Pestilência, Inverno sombrio, Miasma ardente).
    aoAbaterComEncarnacao(estado, ctx, quemAbateu, e, saida);
    if (quemAbateu) {
      // D-071 (17/10/2026): metade da vida que falta, uma vez por morte confirmada.
      // Aliados do jogador não ganham a cura de inimigo; mortes simultâneas não ressuscitam o matador.
      // Ajuste de 21/10/2026: derrubar invocações (pergaminhos, criaturas do Necromante) não cura.
      if (quemAbateu.controlador === 'ia' && !e.invocacao && !ladoDoJogador(estado, quemAbateu) && vivo(quemAbateu) && podeFerir(quemAbateu, e, ctx.modo)) {
        const cura = Math.min(quemAbateu.hpMax - quemAbateu.hp, Math.round((quemAbateu.hpMax - quemAbateu.hp) * ctx.balance.recursos.curaNpcAoAbaterPct / 100));
        quemAbateu.hp = Math.min(quemAbateu.hpMax, quemAbateu.hp + cura);
        if (cura > 0) saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: quemAbateu.id, origemId: quemAbateu.id, tipo: 'cura', dano: 0, cura, mana: 0 });
      } else if (temFuria(quemAbateu) && !e.invocacao && vivo(quemAbateu) && podeFerir(quemAbateu, e, ctx.modo)) {
        // Marco 21 (23/10/2026, D-088): o Guerreiro também se cura ao derrubar um hostil, como os inimigos (metade da
        // vida que falta); com a fúria cheia, dobra. Invocações derrubadas não curam.
        const pct = ctx.balance.ajustesClasses.guerreiro.curaAoAbaterPct * multiplicadorFuria(ctx, quemAbateu, estado.tick) * fatorDeCura(ctx, quemAbateu);
        const cura = Math.min(quemAbateu.hpMax - quemAbateu.hp, Math.round((quemAbateu.hpMax - quemAbateu.hp) * pct / 100 * fatorCuraTerreno(quemAbateu, estado.tick)));
        quemAbateu.hp += cura;
        if (cura > 0) saida.push({ t: 'efeitoResultado', tick: estado.tick, alvoId: quemAbateu.id, origemId: quemAbateu.id, tipo: 'cura', dano: 0, cura, mana: 0 });
      }
      // Marco 27 (D-126): a lâmina e o cajado de outra classe (cura ao abater, o abatido se ergue como aliado).
      aoAbaterComArmas(estado, ctx, quemAbateu, e, saida);
      // Marco 24 (D-094): abater um hostil (não invocação) enche o medidor da ultimate de quem abateu (ou do dono).
      const dono = creditado(estado, quemAbateu);
      if (dono && !e.invocacao && podeFerir(dono, e, ctx.modo)) cargaPorMomento(ctx, dono, 'abate', estado.tick, saida);
      // O morto do Necromante que cai lutando contra um hostil enche a ultimate do dono (uma vez a cada 2 s).
      const donoDoMorto = e.invocacao?.necromancia ? buscarEntidade(estado, e.invocacao.donoId) : undefined;
      if (donoDoMorto && vivo(donoDoMorto) && podeFerir(quemAbateu, e, ctx.modo)) cargaDaClasse(ctx, donoDoMorto, 'servoCaiu', estado.tick, saida);
      const abate = abateDe(ctx, quemAbateu, e);
      abates.push(abate);
      dispararGanchosDe(estado, ctx, quemAbateu, 'aoMatar', { outro: e, hab: abate.golpe ?? null }, saida);
      // Marco 40 (13/11/2026, D-161): o que a skill do golpe faz ao abater (as leituras de estilo).
      aplicarAoAbater(estado, ctx, quemAbateu, e, abate.golpe, saida);
      // Marco 40 (D-163): a skill que abateu conta para o Fôlego (combos de papel).
      if (quemAbateu.ultimaDePapel && abate.golpe?.id === quemAbateu.ultimaDePapel.id) quemAbateu.ultimaDePapel.abateu = true;
      // Marco 18 (D-070): os drops que só existem nesta situação.
      sortearOrigensRaras(estado, ctx, abate, saida, entregar);
    }

    if (e.controlador === 'ia') {
      // Marco 10A-3: abate de invocação conta na rampa dela; a isca explosiva explode ao cair.
      const matador = porId ? buscarEntidade(estado, porId.id) : undefined;
      if (matador?.invocacao && !e.invocacao) matador.invocacao.abates++;
      explodirSeIsca(estado, ctx, e, saida);
      // Marco 45 (D-182): o estilhaço, a fome dos Famintos e os objetos de arena dos chefes.
      aoCair(estado, ctx, e, saida);
      concederXp(estado, ctx, e, saida, quemAbateu);
      delete e.abatidoPorSelo;
      if (e.arvore && !e.invocacao) {
        if (arvoreNatural(e)) tesouroDaArvore(estado, ctx, e, saida);
        removidos.add(e.id);
        continue;
      }
      // Boss morto abre a passagem (§2.1, marco 10A-1).
      // O Último Sino entrega XP individual e premia a expedição na sua própria frente.
      // Abrir passagens, espalhar itens e converter inimigos vazaria efeitos para outros grupos.
      if (e.criatura?.reforcoDoChefe || e.criatura?.vinculo || e.id.startsWith('sino-')) {
        removidos.add(e.id);
        continue;
      }
      aoMorrerBoss(estado, ctx, e, saida);
      // Invocações não soltam nada nem voltam (§2.9). Marco 39 (12/11/2026, D-145): onde o modo manda (o Mundo), o
      // renascido também solta, com o ouro e os itens reduzidos pelo desgaste do XP.
      // D-218: o abate de NPC solta loot com `npcAliado.lootChancePct` da chance (um sorteio à parte, sem mexer no RNG).
      const npcSolta = !porNpc || aleatorio(criarRng(hashTexto(`${estado.faseId}/${e.id}/${String(e.geracao)}/npc`))) * 100 < ctx.balance.npcAliado.lootChancePct;
      if (!e.invocacao && !e.criatura?.donoId && (e.abates === 0 || ctx.modo.dropsDeRenascido) && npcSolta) largarDrops(estado, ctx, e, saida, entregar, quemAbateu);
      // Dominação (§2.9, marco 8A-2): volta do lado de quem a marcou, em vez de sair do mundo.
      if (tentarDominar(estado, ctx, e, saida)) {
        e.morto = false;
        continue;
      }
      // Dominação já transforma o original: a passiva não cria uma segunda cópia da mesma morte.
      if (!e.invocacao) colherMorto(estado, ctx, e, quemAbateu, saida);
      removidos.add(e.id);
      // Os encontros temporários só voltam pelo sorteio da noite ou do próprio foco.
      if (e.preset && !e.invocacao && !e.arvore && !ctx.fase.eventos.includes('enxame') && !e.id.startsWith(PREFIXO_NOITE) && !e.id.startsWith(PREFIXO_FOCO)) {
        const segundos = e.arquetipo === 'boss' ? ctx.balance.respawn.bossS : ctx.balance.respawn.inimigoS;
        estado.respawns.push({
          id: e.id,
          preset: e.preset,
          x: e.origemX,
          y: e.origemY,
          nivel: e.nivel,
          ...(e.elite && { elite: true }),
          ...(e.semConjuracaoZona && { semConjuracaoZona: true }),
          geracao: e.geracao + 1,
          abates: e.abates + 1,
          noTick: estado.tick + ticksDe(segundos * 1000),
          // Marco 14: as habilidades geradas da instância voltam com ela.
          habilidades: e.habilidades.filter((h) => !ctx.conteudo.presets.get(e.preset)?.habilidades.includes(h)),
        });
      }
    } else {
      // Marco 10A-2: a morte do jogador custa XP e ouro onde o modo manda (§2.12).
      penalizar(estado, ctx, e, saida);
      // Marco 29 (D-128): no Mundo, fora das dungeons, a mochila e o equipado ficam num túmulo.
      // Na noite fechada os itens ficam espalhados no chão.
      if (ctx.modo.tumuloNaMorte) criarTumulo(estado, ctx, e, saida, morteSemTumulo(ctx));
      // Marco 17 (D-063): onde o modo recompensa abater jogadores (a arena com a ficha inteira), quem derrubou ganha XP
      // (com o decaimento por abates, contra o farm) e, na primeira queda, o drop.
      if (ctx.modo.recompensaJogador && e.xpBase > 0) {
        concederXp(estado, ctx, e, saida, quemAbateu);
        if (e.abates === 0) largarDrops(estado, ctx, e, saida, entregar);
      }
    }
    if (e.controlador !== 'ia' && podeRespawnar(ctx.modo)) {
      // Jogador: reaparece pelas regras do modo (§2.13), sem penalidade de campanha na arena.
      e.reviverEmTick = estado.tick + Math.max(1, atrasoDeRespawnTicks(ctx.modo, e.abates));
      e.abates++;
    }
  }
  if (removidos.size > 0) estado.entidades = estado.entidades.filter((e) => !removidos.has(e.id));

  reviverJogadores(estado, ctx, saida);
  processarRespawns(estado, ctx, saida);
  return abates;
}

/** Penalidade de morte do modo: XP (com ou sem perder nível) e uma fração sorteada do ouro. */
function penalizar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  const p = penalidadeDeMorte(ctx.modo);
  if (!p || !e.bolsa) return;
  const xpAntes = e.xp;
  const niveis = perderXp(e, ctx, p.xp, p.perdeNivel);
  const pct = inteiro(estado.rng, p.ouroPctMin, p.ouroPctMax);
  const ouro = Math.floor((Math.max(0, e.bolsa.ouro) * pct) / 100);
  e.bolsa.ouro -= ouro;
  saida.push({ t: 'penalidadeMorte', tick: estado.tick, id: e.id, xp: niveis > 0 ? p.xp : xpAntes - e.xp, ouro, niveis });
}

/**
 * Drops só na primeira morte (§2.10), sorteados pelo PRNG do estado: orbe de HP ou de recurso e,
 * num sorteio independente, um item (marco 6, só onde o modo solta itens).
 */
function largarDrops(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[], entregar: EntregarDrop, quem?: Entidade): void {
  if (!ctx.modo.objetosDeFase) return;
  const d = ctx.balance.drops;
  if (aleatorio(estado.rng) < d.chanceOrbeHp) {
    largarObjeto(estado, 'orbe_hp', e.x, e.y, d.orbeHpPct, 'pct', saida);
  } else if (aleatorio(estado.rng) < d.chanceOrbeRecurso) {
    largarObjeto(estado, 'orbe_recurso', e.x, e.y, d.orbeRecursoPct, 'pct', saida);
  }
  // Orbe de efeito (§2.10, marco 8A): sorteio independente; o efeito vem do registro, por peso.
  if (aleatorio(estado.rng) < d.chanceOrbeEfeito) {
    const efeito = sortearEfeitoDeOrbe(estado.rng, undefined, ctx.modo.sobrevivencia.revelarArmadilhas);
    if (efeito) largarPerto(ctx, e.x, e.y, (x, y) => largarOrbeEfeito(estado, efeito, x, y, saida));
  }
  if (!ctx.modo.loot.itens) return;
  // Ouro (marco 9A): só onde o modo solta itens, proporcional ao XP do inimigo.
  // Marco 30 (D-129): o loot do lugar (no Mundo, pelo perigo da região).
  const renascido = Math.max(d.pisoRenascidoPct / 100, ctx.balance.xp.decaimentoAntifarm ** e.abates);
  const lootMult = (lootPctEm(ctx.modo, e.x, e.y) / 100) * renascido * recompensaDaNoite(ctx);
  const progressao = ctx.modo.sobrevivencia.estudoAvanca && !e.bolsa && e.xpBase>0 && d.ouroPorXp>0;
  const ameaca = e.arquetipo==='boss' ? (ctx.modo.chefeMaior ? 15 : 8) : e.elite ? 3 : 1;
  const base = e.xpBase*d.ouroPorXp + (progressao ? complementoDeOuro(e.nivel)*ameaca : 0);
  const variacao = progressao ? 0.75+0.5*aleatorio(estado.rng) : 0.5+aleatorio(estado.rng);
  const ouro = Math.round(base*variacao*fatoresDoMundo(estado,ctx).recompensa*Math.min(2.5*renascido,lootMult));
  if (ouro > 0) largarPerto(ctx, e.x, e.y, (x, y) => largarOuro(estado, ouro, x, y, saida));
  sortearItensDoAbate(estado, ctx, e, entregar, lootMult, renascido, quem);
}

type EntregarDrop = (itemId: string, qtd?: number, ref?: string | null) => void;

// Um só pacote para a sala, mesmo se o golpe final vier de um servo.
function grupoDoLoot(estado: EstadoJogo, ctx: ContextoSimulacao, morto: Entidade, autor?: Entidade) {
  if (ctx.modo.id !== 'cooperativo' || !autor?.bolsa || morto.bolsa) return;
  const janela = ticksDe(ctx.balance.combate.janelaParticipacaoS * 1000);
  const lutaram = morto.participacao.filter(p=>estado.tick-p.tick<=janela)
    .map(p=>creditado(estado,buscarEntidade(estado,p.id)))
    .filter((e): e is Entidade => !!e?.bolsa && podeFerir(e,morto,ctx.modo));
  const grupo = partilhaDeGrupo(estado,ctx,morto,autor,lutaram);
  const lista = [...(grupo?.keys() ?? new Set([autor,...lutaram]))].sort((a,b)=>a.id<b.id?-1:1);
  const b = autor.bolsa;
  const contadores = estado.lootGrupo ??= {turno:0,semArma:b.semArma ?? 0,semLivro:b.semLivro ?? 0,
    semPeca:b.azarDePeca?.semPeca ?? 0,semRara:b.azarDePeca?.semRara ?? 0};
  const escolhido = lista[contadores.turno++ % lista.length] ?? autor;
  if (escolhido.bolsa) {
    escolhido.bolsa.semArma=contadores.semArma;
    escolhido.bolsa.semLivro=contadores.semLivro;
    escolhido.bolsa.azarDePeca={semPeca:contadores.semPeca,semRara:contadores.semRara};
  }
  return { lista, escolhido, contadores };
}

export function sortearItensDoAbate(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, entregar: EntregarDrop, lootMult: number, renascido: number, quem?: Entidade): void {
  const d = ctx.balance.drops;
  const boss = e.arquetipo === 'boss';
  const maior = boss && ctx.modo.chefeMaior;
  const autor = creditado(estado,quem);
  const grupo = grupoDoLoot(estado,ctx,e,autor);
  const dono = grupo?.escolhido ?? autor;
  const bolsa = dono?.bolsa ?? undefined;
  const limite = Math.min(2.5 * renascido,lootMult);
  const extra = boss ? 1 : (limite+renascido)/2;
  const taxa = (normal:number, elite:number, chefe:number, final:number) => boss ? (maior ? final : chefe) : e.elite ? elite : normal;
  const origem = [estado.faseId,e.id,e.geracao,e.abates,estado.tick,bolsa?.personagemId,bolsa?.abatesLoot].join('/');
  const sorte = (canal:string) => criarRng(hashTexto(origem+'/'+canal));
  const gerada = sorte('gerada');
  // Marco 14: livro raro, com uma habilidade gerada pela semente no nível do inimigo (D-057).
  const livro = ctx.conteudo.itens.get(ID_LIVRO_RARO);
  if (livro && aleatorio(gerada) < taxa(ctx.balance.geracao.chanceLivroRaro,0.06,0.10,0.15)*extra) {
    const presentes = bolsa && assinaturasNaBolsa(ctx, bolsa, true);
    for (let tentativa = 0; tentativa < 16; tentativa++) {
      const ref = idGerada(proximoU32(gerada), e.nivel);
      if (presentes?.size && presentes.has(assinaturaDoLivro(ctx, ref) ?? '')) continue;
      entregar(livro.id, 1, ref);
      break;
    }
  }
  const receita = sortearReceita(ctx, sorte('receita'), boss, extra * (e.elite && !boss ? 1.5 : 1));
  if (receita) entregar(receita.id);
  // D-075: essências temáticas têm sorteio independente, sem deslocar o RNG do combate e do loot existente.
  const rngEssencia = sorte('essencia');
  const chance = boss ? ctx.balance.progressaoItens.runaTransmutacaoBossChancePct : (e.elite ? 5 : ctx.balance.progressaoItens.essenciaChancePct) * extra;
  if (ctx.modo.sobrevivencia.estudoAvanca && aleatorio(rngEssencia) * 100 < chance) {
    // 22/12/2026. A runa de transmutação herda o sorteio da antiga essência de fusão.
    if (boss) entregar('runa_de_transmutacao');
    else {
      const familias = [...new Set([e.ataqueBasico, ...e.habilidades].flatMap(h => familiasDeEssencia(ctx, h)))];
      const familia = familias[inteiro(rngEssencia, 0, Math.max(0, familias.length - 1))] ?? 'arcana';
      const essencia = ctx.conteudo.itens.get(`essencia_${familia}`);
      if (essencia) entregar(essencia.id);
    }
  }
  largarMateriais(estado, ctx, e, entregar);
  largarRunaElemental(ctx,e,entregar,sorte('runa'),extra);
  largarDaForja(ctx,e,entregar,sorte('forja'),extra);
  const permiteSelo = ctx.modo.sobrevivencia.estudoAvanca && !e.bolsa && !e.invocacao && !e.criatura?.donoId;
  const natural = sorte('sobrevida');
  const equipamento = (id: string) => {
    const ref = permiteSelo && sobrevidaNatural(ctx.conteudo.itens.get(id), natural);
    if (ref) entregar(id, 1, ref);
    else entregar(id);
  };
  if (permiteSelo) {
    const selo = sortearSelo(sorte('selo'), extra * taxa(1, 2, 5, 8));
    if (selo) entregar(selo);
  }
  for (const id of pecasDoAbate(estado,ctx,e,dono,limite,renascido)) equipamento(id);
  if (!ctx.modo.sobrevivencia.estudoAvanca || e.bolsa) {
    if (aleatorio(estado.rng)<(boss?d.chanceItemBoss:d.chanceItemLivre)*lootMult) {
      const item = sortearItem(estado,ctx,boss,e.nivel,sorteDePergaminhoPct(ctx,dono));
      if (item) entregar(item.id);
    }
    return;
  }
  const bonus = ctx.conteudo.sorteio.loot.raridadePorDificuldadePct[estado.dificuldade];
  if (boss && e.preset==='necromante_ancestral' && autor?.bolsa) {
    const b=autor.bolsa;
    if (!b.vitorias?.[e.preset]) entregar('breu_liquido');
    if (!b.desafiosCovil?.includes(e.preset) && !estado.entidades.some(x=>vivo(x) && x.invocacao?.donoId===e.id && x.invocacao.exercitoBoss)) {
      (b.desafiosCovil ??= []).push(e.preset);
      entregar('receita_cajado_do_ossuario');
    }
  }
  const passo = Math.min(1,renascido);
  const semArma = (bolsa?.semArma ?? 0)+passo;
  const semLivro = (bolsa?.semLivro ?? 0)+passo;
  const arma = sorte('arma');
  const livroFixo = sorte('livro');
  const acessorio = sorte('acessorio');
  const alvo = boss || semArma>=20 || aleatorio(arma)<taxa(d.chanceItem,0.12,1,1)*limite
    ? equipamentoDoEncontro(ctx,arma,e,bonus,true,bolsa) : null;
  if (alvo) equipamento(alvo);
  if (aleatorio(acessorio)<taxa(0.02,0.06,0.25,0.4)*(boss?1:limite)) {
    const id = equipamentoDoEncontro(ctx,acessorio,e,bonus,false,bolsa);
    if (id) equipamento(id);
  }
  const fixo = semLivro>=80 || aleatorio(livroFixo)<taxa(0.02,0.06,0.25,0.4)*(boss?1:limite)
    ? livroDe(ctx,livroFixo,e.preset) : null;
  if (fixo) entregar(fixo.id);
  if (bolsa) {
    const protecao = {semArma:alvo ? 0 : semArma,semLivro:fixo ? 0 : semLivro};
    if (grupo) Object.assign(grupo.contadores,protecao,bolsa.azarDePeca);
    for (const participante of grupo?.lista ?? [dono]) {
      const b=participante?.bolsa;
      if (!b) continue;
      b.abatesLoot=(b.abatesLoot ?? 0)+passo;
      Object.assign(b,protecao);
      if (bolsa.azarDePeca && grupo) b.azarDePeca={...bolsa.azarDePeca};
    }
  }
  const consumo = sorte('consumo');
  if (aleatorio(consumo)<taxa(0.05,0.08,0.15,0.2)*(boss?1:limite)) {
    const lista = catalogoLoot(ctx).consumiveis.filter(i=>i.nivelMinimo<=e.nivel);
    const peso = (i:typeof lista[number])=>ehPergaminho(i)?1+sorteDePergaminhoPct(ctx,dono)/100:1;
    let n = aleatorio(consumo)*lista.reduce((s,i)=>s+peso(i),0);
    for(const i of lista) if((n-=peso(i))<0){ entregar(i.id); break; }
  }
}

/**
 * Marco 30 (30/10/2026, D-129): os materiais que o preset deixa (no Mundo, a tabela do reino), com um RNG próprio pela
 * instância (não desloca o RNG do combate nem o do loot).
 */
function largarMateriais(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, entregar: EntregarDrop): void {
  // 09/11/2026 (D-143): a lista do preset e a de todos (`*`, o fragmento de portal do Mundo).
  const lista = [...(ctx.modo.materiaisDeInimigos?.[e.preset] ?? []), ...(ctx.modo.materiaisDeInimigos?.[QUALQUER_PRESET] ?? [])];
  if (ctx.modo.acampamento && ctx.fase.exterior && !e.bolsa && !e.invocacao && !e.criatura?.donoId) {
    const perigo = perigoEm(ctx.modo, e.x, e.y);
    const sorte = criarRng(hashTexto(`${estado.faseId}/${e.id}/${e.geracao}/suprimentos`));
    if (aleatorio(sorte) < { seguro: 0.75, normal: 0.42, perigoso: 0.22 }[perigo]) {
      const materiais = ['lenha', 'madeira_antiga', 'minerio_ferro', 'erva_lunar', 'cristal_arcano'];
      const item = materiais[inteiro(sorte, 0, materiais.length - 1)];
      if (item) entregar(item, item === 'lenha' ? 3 : 1);
    }
  }
  if (lista.length === 0) return;
  const rng = criarRng(hashTexto(`${estado.faseId}/${e.id}/${String(e.geracao)}/material`));
  for (const m of lista) {
    if (aleatorio(rng) * 100 < m.chancePct) entregar(m.itemId);
  }
}

/**
 * Marco 50 (21/11/2026, D-196): a runa elemental cai da criatura do elemento (o de uma das skills dela, sorteado), com
 * um RNG próprio pela instância. Só onde o estudo avança (as runas são da alquimia).
 */
function largarRunaElemental(ctx: ContextoSimulacao, e: Entidade, entregar: EntregarDrop, rng: ReturnType<typeof criarRng>, mult:number): void {
  if (!ctx.modo.sobrevivencia.estudoAvanca || e.bolsa) return;
  const elementos = [...new Set([e.ataqueBasico, ...e.habilidades].map((h) => definicaoDe(ctx, h)?.base.elemento).filter((x): x is Elemento => !!x))];
  if (elementos.length === 0) return;
  const r = ctx.balance.alquimia.dropRuna;
  if (aleatorio(rng) * 100 >= (e.arquetipo === 'boss' ? r.chefePct : (e.elite ? 8 : r.chancePct)*mult)) return;
  const item = ctx.conteudo.itens.get(`runa_${elementos[inteiro(rng, 0, elementos.length - 1)] ?? ''}`);
  if (item) entregar(item.id);
}

/** Marco 51 (21/11/2026, D-197): a receita da forja e o material da dimensão, onde o estudo avança. */
function largarDaForja(ctx: ContextoSimulacao, e: Entidade, entregar: EntregarDrop, rng: ReturnType<typeof criarRng>, mult:number): void {
  if (!ctx.modo.sobrevivencia.estudoAvanca || e.bolsa) return;
  const noNinho = ninhoDe(ctx.fase.ninhos, e.preset, e.x, e.y) !== null; // Marco 53 (D-203)
  for (const id of dropsDaForja(ctx, e.preset, e.arquetipo === 'boss', rng, noNinho, ctx.fase.dimensaoDominante, mult*(e.elite?2:1))) entregar(id);
}

function celulaLivreParaRenascer(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, c: { x: number; y: number }): { x: number; y: number } {
  const outras = estado.entidades.filter((x) => x !== e && !x.morto);
  for (let r = 0; r <= 4; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = c.x + dx;
        const y = c.y + dy;
        // Marco 26 (29/10/2026, D-123): nunca numa porta de fase (a de retorno fica no primeiro spawn).
        if (passavel(ctx.fase, x, y) && !ehCelulaDePorta(estado, ctx, x, y) && celulaLivrePara(e, x, y, outras, ctx.balance.colisao)) return { x, y };
      }
    }
  }
  return c;
}

function reviverJogadores(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const e of estado.entidades) {
    if (!e.morto || e.reviverEmTick === 0 || estado.tick < e.reviverEmTick) continue;
    const preferido = localDeRespawn(estado, ctx.fase, ctx.modo, e, estado.rng);
    e.morto = false;
    // Ajuste de 16/10/2026: renascer numa célula que alguém ocupa ou está entrando juntava os dois; a mais próxima
    // livre (até 4 células, em anéis) resolve.
    e.reviverEmTick = 0;
    e.hp = e.hpMax;
    const local = celulaLivreParaRenascer(estado, ctx, e, preferido);
    e.efeitos = [];
    e.participacao = [];
    e.x = local.x;
    e.y = local.y;
    zerarMovimento(estado, e);
    // Invisível para inimigos por alguns segundos, para se reposicionar (§2.12; duração do modo).
    e.invisivelAteTick = estado.tick + protecaoDeRespawnTicks(ctx.modo);
    // O patch de rede transmite o zero. Remover o campo deixaria o prazo anterior no cliente.
    if (e.imuneTeiaAteTick !== undefined) e.imuneTeiaAteTick = 0;
    limparProtecoesDeControle(e);
    saida.push({ t: 'reviveu', tick: estado.tick, id: e.id });
  }
}

function processarRespawns(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  // Inclui agendamentos de saves anteriores: enxames têm uma população finita.
  if (ctx.fase.eventos.includes('enxame')) {
    estado.respawns = [];
    return;
  }
  if (estado.respawns.length === 0) return;
  const pendentes = [];
  for (const r of estado.respawns) {
    const base = ctx.conteudo.presets.get(r.preset);
    const indice = ctx.fase.portaSaida?.bossIndice;
    const preset = base && indice !== undefined && r.id === idDoInimigo(indice) ? formaDeChefe(base) : base;
    if (estado.tick < r.noTick || !preset) {
      if (preset) pendentes.push(r);
      continue;
    }
    const pos = indice !== undefined && r.id === idDoInimigo(indice) ? ctx.fase.inimigos[indice] : undefined;
    const opcoes = pos ? opcoesDoPosicionado(ctx, preset, pos) : { habilidadesExtras: r.habilidades };
    const e = criarInimigo(preset, r.id, r.x, r.y, ctx.balance, { ...opcoes, nivel: r.nivel });
    // Origem ocupada por quem bloqueia: o respawn espera a célula liberar. 23/12/2026 (D-234): ou debaixo de um
    // acampamento cuja defesa barra quem volta.
    if (!celulaLivrePara(e, r.x, r.y, estado.entidades, ctx.balance.colisao) || (ctx.modo.acampamento && acampamentoBarra(estado, e, r.x, r.y))) {
      pendentes.push(r);
      continue;
    }
    if (r.elite) e.elite = true;
    if (r.semConjuracaoZona) e.semConjuracaoZona = true;
    e.geracao = r.geracao;
    e.abates = r.abates;
    estado.entidades.push(e);
    saida.push({ t: 'surgiu', tick: estado.tick, id: e.id });
  }
  estado.respawns = pendentes;
}
