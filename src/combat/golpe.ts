import { sobZona, ZONA } from './influencia-zona';
import { fatorCuraTerreno } from './selo-do-ocaso';
import { acertoDoEquipamento } from './acerto-equipamento';
import { servoDaHorda } from '../entities/dados-invocacao';
import { provocarSemDano } from '../entities/ia';
import { perfuraNoGolpe } from './perfuracao-placas';
import { protegidoPorObjetivos, totalPlacas } from '../entities/criaturas/placas-vida';
import { aprenderComAcerto, type RespostaDefensiva } from '../entities/criaturas/leitura';
import { acertoLegivel, defesaNoImpacto, type DefesaDeNivel } from './penetracao-defesa';
import { encurralado, guardaDoGolpe, premiarGuarda } from './ordens-horda';
import { defenderComSentinela } from './vigia-forja';
import { impactoDaForja } from './impacto-forja';
import { desviarDano } from './artifice/defesa';
import { aoAcertarTecnomagia, forcaNoAlvo } from './artifice/golpes';
import { acertoDoMago } from './mago';
import { aoAcertarComManopla } from './emprestimos';
import { reagirAoAcerto } from './alquimista/corpo';
import { CIRCULO_RUNICO, ecoRunico, POTENCIA_RUNICA, PULSOS_RUNICOS } from './circulo-runico';
import { ajustarGolpe } from './equilibrio-vias';
import { poderDoMorto, registrarGolpeDaHorda } from './dominio-mortos';
import { especialidadePve } from './especialidades-pve';
import { protegerLinha, registrarPressao, veterano } from '../entities/criaturas/postura';
import { observarDano } from '../entities/criaturas/ameacas';
import { defenderTecnica, impactoTecnica } from './tecnicas';
import { reducaoNoCirculoPct, sustentoAoSofrer } from './circulos';
import { ehRetorno } from './buffs-de-leitura';
import { aoSerAtingido, noAr } from './movimento-classe';
import { danoRecebidoDaForma, defesaDaForma, ehGolpeDeForma } from './druida/formas';
import { danoDoGigante, fatoresDoPrimordial, golpeDoGigante } from './druida/gigante';
import { arvoreNatural, limiteDaArvore } from '../entities/arvore';
import { agradecerCuidado } from '../progression/presente-arvore';
import { curarAoBater } from './druida/garras';
import { respingarDaFera } from './druida/respingo';
import { dispararRessonancias } from './ressonancias';
import { parcelaAbsorvida } from './guerreiro/estado';
import { acertouMarcial } from './guerreiro/habilidades';
import { retirarVida } from './reserva-necromante';
import { alimentarPacto } from './fusao/vinculos-extraordinarios';
import { dispararSinapse } from './fusao/raiz-ritual';
import { multiplicadorDardo, registrarDardo } from './concentracao-arcana';
import { encherFuria } from './frenesi';
import { entregaRemota, extraGuerreiro, multiplicadorDireto, protecaoInicial, pulsarAura } from './ajustes-classes';
import { comboDoImpacto, confirmarImpactoTatico } from './sequencias';
import { defenderGolpe, fluxoRestaurador } from './tatica';
import { comCombo } from './combos';
import { reagirAoGolpe } from './encarnacao';
import { curarPelaDescarga, descargaEntrePersonagens } from './sobrecarga';
import { acumularFuria, multiplicadorFuria } from './furia';
import { ticksDe } from '../core/tempo';
// Aplicação de um impacto num alvo (§2.7, passo 10): dano com HP mínimo 0, cura limitada ao
// máximo, efeitos só quando acerta, e registro de participação para dividir XP.
// Marco 14 (14/10/2026), D-059: o elemento consulta as sinergias com os estados do alvo (dano extra, remoção e
// efeitos, só quando acerta); resistência do preset, exposto e escudo; a cura passa pelo veneno e pelo rank.

import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, Projetil } from '../core/estado';
import { absorverFortaleza } from './fusao/fortaleza';
import { armarSupernova } from './fusao/supernova';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { buscarEntidade } from '../core/estado';
import { vivo, type Entidade } from '../entities/entidade';
import { rolar } from './dados';
import { defenderEstilo, impactoEstilo } from './subclasses';
import { resolverGolpe, type FonteDeDano } from './dano';
import { efeitosDeMaestria } from './maestria-classe';
import { absorverEscudo, aplicarEfeito, imuneADano, multiplicadorCuraRecebida, multiplicadorDanoRecebido, REGISTRO_EFEITOS } from './efeitos';
import { ferirPeloElemento } from './elementos-ferem';
import { entreJogadores, escalarEstado, prepararDaReacao } from './estado-do-golpe';
import { construirEfeito, type EfeitoCanonico } from './registro-efeitos';
import { chebyshev } from './geometria';
import { mesmoGrupo, podeAjudar, podeFerir } from '../modos/relacao';
import { compreender } from '../progression/compreensao';
import { dispararGanchosDe, passivosDe } from '../progression/ganchos-do-portador';
import { resistenciaPct, sinergiasAtivas } from './elementos';
import { fatorDaMagia, tipoDeMagia } from './segredos-especie';
import { reagir } from './reacoes';
import { absorcaoPct } from './afinidade';
import { estenderNoClima, multiplicadorClima } from './clima';
import { aoLevarGolpe, ehBasico, fatorDeCura, multiplicadorArma } from './basico';
import { habilidadeDoAtor } from './perfil';
import { ehDeAlgumaClasse } from '../progression/habilidades-classe';
import { fatorDeClasseEntrePersonagens } from '../modos/regras';
import { fatorDoGolpe } from '../modos/dificuldade';
import { fatorDoNpcAliado } from '../entities/npc-aliado';
import type { Habilidade } from './habilidades';
import { cegoErra, curaRecebidaPassivas, estadosAoAcertar, golpePelasCostas, multiplicadorMarco24, reforcarEstado, resistenciaIgnorada } from './modificadores-golpe';
import { registrarParticipacao } from './participacao';
import { cargaDaClasse, cargaPorMomento } from './carga-ultimate';
import { furiaDaGeral, gastarCostas, reforcoDaGeral } from './sintonia-guerreiro';
import { miraDaGeral } from './sintonia-arqueiro';
import { aoGolpeDoMorto, curaGeralNosMortos, mortoEsquivou } from './sintonia-necromante';
import { aoAcertarDoDruida, criticoDaFera, feraGuardiaAbsorve } from './druida/sintonia';
import { aoAcertarMagia, multiplicadorDaEncarnacao } from './encarnacao-efeitos';
import { aoSerAtingidoDasPecas, resistenciaFisicaDasPecas } from './efeitos-de-peca';
import { aoFecharSequencia, efeitoDaSinergia } from './sinergias-passivas';
import { curaDoBasico, vinculoDosMortos } from './necromancia';
import { penetracaoPct } from '../progression/vinculo';
import { ESTADOS_DE_CONTROLE } from './eixos';
import { aposEfeitosDaCriatura, aposGolpeDaCriatura, fatorCausadoDaCriatura, fatorRecebidoDaCriatura } from '../entities/criaturas/golpes';
import { imuneATeia, protegerDeTeia } from './controle-teia';
import { forcaDoChefe } from '../entities/criaturas/chefes';
import { barreiraBarraTiro } from '../mundo/selos';

export interface Impacto {
  /** Só a colisão direta carrega o tiro. Saltos, explosões e marcas não gastam placas. */
  projetil?: Projetil;
  saltoDeId?: string;
  /** Participação e abate podem caber ao portador sem trocar os atributos de quem lançou. */
  creditoId?: string;
  acaoId: number;
  fonte: FonteDeDano;
  hab: Habilidade;
  /** Ordem do alvo num impacto em área. */
  indice: number;
  secundario?: boolean;
  deEncanto?: boolean;
  /** O pulso do campo usa as defesas de um impacto, mas não é um golpe direto para o Pacto. */
  deCampo?: boolean;
  /** Célula mirada (teleporte e avanço usam). */
  mira?: { x: number; y: number };
  /** Bônus do ataque básico (`ab_dano`), somado à rolagem. */
  danoExtra?: number;
}

/**
 * Marco 18 (17/10/2026, D-068): a Inteligência de quem lança (`potencia`) fortalece o efeito — a duração dos status e
 * o valor de quem é número de verdade (periódico, escudo, cura e dano instantâneos). Fluxos (armadilha, invocação,
 * atrasado) e deslocamentos ficam como são; o `pct` também (lentidão e afins não passam do que o efeito descreve).
 */
export function comPotencia(ef: EfeitoCanonico, potencia: number): EfeitoCanonico {
  if (potencia === 1) return ef;
  const def = REGISTRO_EFEITOS[ef.tipo];
  if (def.fluxo !== null) return ef;
  const numerico = def.periodico !== null || def.escudo || def.instantaneo === 'cura' || def.instantaneo === 'dano' || def.instantaneo === 'campo_cura' || def.instantaneo === 'campo_veneno';
  return {
    ...ef,
    duracaoMs: ef.duracaoMs > 0 ? Math.round(ef.duracaoMs * potencia) : 0,
    valor: numerico ? Math.max(1, Math.round(ef.valor * potencia)) : ef.valor,
  };
}

/** Multiplicador do dano recebido: exposto, resistência ao elemento e as sinergias. 0 = imune ao elemento. */
/**
 * Marco 39 (12/11/2026, D-150): a penetração do especialista fura a resistência do alvo ao próprio elemento e, além de
 * 100%, a absorção: o multiplicador `1 − r` anda `pen` do caminho até 1 (a absorção de 50% com penetração de 60% vira
 * 40% de dano).
 */
export function comPenetracao(resistencia: number, penPct: number): number {
  // A imunidade exata (os Primordiais, 100%) não é furada: só cai pelo oposto.
  if (penPct <= 0 || resistencia <= 0 || resistencia === 100) return resistencia;
  const m = 1 - resistencia / 100;
  return (1 - (m + (penPct / 100) * (1 - m))) * 100;
}

function multiplicadorRecebido(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade, hab: Habilidade, tick: number, sinergiaPct: number, ignorarPct = 0, penPct = 0): number {
  // Marco 24 (D-095): o Zelo ignora parte da resistência (só a positiva).
  const passa = (bruta: number): number => {
    const resistencia = bruta > 0 && bruta < 100 ? bruta * (1 - ignorarPct / 100) : bruta;
    return Math.max(0, 1 - resistencia / 100);
  };
  const elemental = passa(comPenetracao(resistenciaPct(ctx, alvo, hab.elemento, tick), penPct));
  const m = partesDoGolpe(ctx, alvo, hab, tick, elemental, passa);
  if (m <= 0) return 0;
  const magia = fatorDaMagia(estado, ctx, alvo, tipoDeMagia(hab));
  return multiplicadorDanoRecebido(alvo, tick) * m * magia * (1 + sinergiaPct / 100) * (1 - auraDeDefesaPct(estado, ctx, alvo) / 100) * (1 - reducaoNoCirculoPct(estado, ctx, alvo) / 100);
}

/**
 * Marco 39 (12/11/2026, D-151): a skill com runa tem duas partes. A neutra sente só a resistência física; a elemental,
 * a do elemento (com a penetração) e a absorção do afim, que a anula (a parte neutra ainda fere). Sem runa, tudo é do
 * elemento, como antes.
 */
function partesDoGolpe(ctx: ContextoSimulacao, alvo: Entidade, hab: Habilidade, tick: number, elemental: number, passa: (r: number) => number): number {
  const f = hab.fracaoElemental;
  if (f === undefined || hab.elemento === null) return elemental;
  const absorvido = hab.elemento === 'fogo' && sobZona(alvo, ZONA.absorve) ? 100 : absorcaoPct(ctx, alvo, hab.elemento);
  const doElemento = absorvido > 0 ? 0 : elemental;
  return (1 - f) * passa(resistenciaPct(ctx, alvo, null, tick)) + f * doElemento;
}

/** Marco 18 (ressonância Bastião): o maior "aliados perto levam menos dano" entre os aliados a até 3 células. */
function auraDeDefesaPct(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade): number {
  let melhor = 0;
  for (const outro of estado.entidades) {
    if (outro === alvo || !outro.bolsa || !vivo(outro) || chebyshev(outro, alvo) > 3 || !podeAjudar(outro, alvo, ctx.modo)) continue;
    melhor = Math.max(melhor, passivosDe(ctx, outro).auraDefesaPct);
  }
  return Math.min(50, melhor);
}

export function aplicarImpacto(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  alvo: Entidade,
  impacto: Impacto,
  saida: EventoSimulacao[],
): { interceptadoPor: string; defesa: string } | undefined {
  if (!vivo(alvo)) return;
  // Marco 61 (12/12/2026, D-223): o Druida em forma leva o dano pelo corpo dela (o urso e o tatu menos, a quimera mais).
  if (impacto.hab.formulaDano !== null && alvo.formaCorpo) impacto = { ...impacto, fonte: { ...impacto.fonte, multDano: impacto.fonte.multDano * danoRecebidoDaForma(ctx, alvo) } };
  const { hab } = impacto;
  const atacante = buscarEntidade(estado, impacto.fonte.id);
  if (hab.formulaDano !== null && atacante && atacante !== alvo && mesmoGrupo(atacante, alvo)) return;
  // D-223: a fera primordial (a ultimate do Druida) bate mais.
  if (atacante?.giganteAteTick && hab.formulaDano !== null) impacto = { ...impacto, fonte: { ...impacto.fonte, multDano: impacto.fonte.multDano * danoDoGigante(ctx, atacante, estado.tick) * fatoresDoPrimordial(ctx, atacante, hab).dano } };
  // Marco 40 (13/11/2026, D-164): o golpe de perto, do chão, não alcança quem voa.
  if (hab.formulaDano !== null && hab.politicaImpacto === 'contato' && noAr(alvo) && atacante && atacante !== alvo && !noAr(atacante)) {
    saida.push({ t: 'esquivou', tick: estado.tick, acaoId: impacto.acaoId, atorId: impacto.fonte.id, alvoId: alvo.id });
    return;
  }
  // 13/12/2026: quem está dentro da barreira do acampamento não leva golpe de quem está fora (a área, o feixe, o tiro).
  if (hab.formulaDano !== null && ctx.modo.acampamento && atacante && atacante !== alvo && estado.objetos.some((o) => o.protecao) && barreiraBarraTiro(estado, atacante, alvo.px, alvo.py)) return;
  const combo = atacante ? comboDoImpacto(estado, ctx, atacante, hab, impacto.acaoId, alvo) : null;
  let fonte = comCombo(impacto.fonte, combo ? { danoPct: combo.danoPct, d20Minimo: combo.d20Minimo } : null);
  const aparo = atacante?.tatica?.aparou;
  const resposta = !atacante?.tatica?.respostaConsumida && !!aparo && estado.tick - aparo.tick <= ticksDe(ctx.balance.tatica.respostaMs) && hab.tipoAtaque === 'fisico' && hab.politicaImpacto === 'contato';
  if (resposta && combo?.recompensa !== 'sangramento_forte' && combo?.recompensa !== 'consumir_sangramento') {
    fonte = { ...fonte, multDano: fonte.multDano * (1 + ctx.balance.tatica.respostaPct / 100) };
  }
  const tick = estado.tick;
  // Marco 24 (D-095): a sintonia da sombra do Aventureiro deixa crítico o primeiro golpe do falcão.
  fonte = forcaNoAlvo(estado, ctx, atacante, alvo, hab, criticoDaFera(ctx, atacante, hab, fonte, tick)); // D-239: a marca da Lente
  const hpAntes = alvo.hp;
  let dano = 0;
  let absorvidoEscudo = 0;
  let cura = 0;
  let d20 = 0;
  let mult = 1;
  let falha = false;
  let critico = false;
  let imune = false;
  let perfura = false;
  const conjurador = buscarEntidade(estado, fonte.id);
  // O corpo ataca do seu lugar, mas a queimadura e o crédito persistem após a invocação expirar.
  const mago = conjurador?.invocacao?.golem || conjurador?.invocacao?.tecno ? buscarEntidade(estado,conjurador.invocacao.donoId) : undefined;
  const deServoNecromante = servoDaHorda(conjurador) || fonte.origemInvocacao === 'horda' || impacto.projetil?.origemInvocacao === 'horda';
  const origem = { ...(deServoNecromante && { deServoNecromante }), ...(impacto.deEncanto && { perfuraPlaca: true }), habilidadeId: hab.id, acaoId: impacto.acaoId, id: mago?.id ?? fonte.id, x: conjurador?.x ?? alvo.x, y: conjurador?.y ?? alvo.y };
  const mira = impacto.mira ?? { x: alvo.x, y: alvo.y };
  // Marco 40 (13/11/2026, D-162): o golpe físico sem elemento reage como Físico (o mágico sem elemento não reage).
  const ponta = hab.elemento ?? (hab.tipoAtaque === 'fisico' ? 'fisico' : null);
  // A defesa, colisão e rolagem são por parcela. Marcas, passivas e estados são
  // por lançamento e vítima. Não gastar o benefício em um tiro perdido.
  const entrega = hab.entrega;
  const parcelada = hab.id === 'telecinese_arremesso' || (!!hab.papel && !hab.fenomeno && !!entrega &&
    (entrega.cadencia !== 'golpe' || entrega.corpo === 'graos' || entrega.circulos > 1 || entrega.trajetoria === 'convergente'));
  const repetida = parcelada && alvo.parcelasRecebidas?.includes(impacto.acaoId);
  const sinergias = !repetida && hab.formulaDano !== null && ponta ? sinergiasAtivas(alvo, ponta, ctx.conteudo.interacoes.sinergias, tick) : [];
  const piso = Math.max(0, ...sinergias.map((s) => s.d20Minimo));
  if (piso > (fonte.d20Minimo ?? 0)) fonte = { ...fonte, d20Minimo: piso };
  // Marco 18: os estados do alvo antes do golpe (os ganchos "se o alvo estava…" olham estes).
  const estadosAntes = alvo.efeitos.filter((f) => f.ateTick > tick).map((f) => f.tipo);
  // Marco 48 (20/11/2026, D-193): quem marcou o alvo (o marcado sai no golpe; o dreno das trevas vai para ele) e o
  // golpe antes da resistência do alvo (o que os estados guardam).
  const marcadorId = alvo.efeitos.find((f) => f.tipo === 'marcado' && f.ateTick > tick)?.origemId ?? null;
  let reforco: DefesaDeNivel | undefined;
  let respostaDefensiva: RespostaDefensiva | undefined;
  let golpeBruto = 0;
  let saldoRunico = 0;

  let absorveu = false;
  // Marco 24 (D-097): pelas costas pelo olhar do alvo; a marca vai no evento para o número na tela.
  // Marco 24 (D-095): ou a sintonia da sombra do Guerreiro armou o golpe.
  const costas = gastarCostas(atacante, alvo, hab, ctx) || golpePelasCostas(ctx, atacante, alvo, hab);
  if (hab.formulaDano !== null) {
    // Marco 15: a dificuldade e o tamanho do grupo pesam pelo lado de quem bate e de quem apanha.
    // Marco 18: o dano extra das sinergias cresce com a potência (Inteligência) de quem lança.
    // Marco 48 (D-193): entre personagens, a reação soma só parte do bônus (o PvP segue no ritmo de metas.pvpLivre).
    const reacaoEntrePersonagens = entreJogadores(estado, atacante, alvo) ? ctx.balance.elementosFerem.entrePersonagensReacaoPct / 100 : 1;
    const extraPct = sinergias.reduce((s, x) => s + x.danoExtraPct, 0) * fonte.potencia * reacaoEntrePersonagens;
    // Marco 23 (D-092): o inimigo afim absorve o próprio elemento — o golpe rola igual, mas cura em vez de ferir.
    // Marco 39 (D-150): a penetração do especialista no próprio elemento fura parte da absorção.
    const pen = penetracaoPct(ctx, atacante, hab.elemento, tick);
    const absorvido = hab.elemento === 'fogo' && sobZona(alvo, ZONA.absorve) ? 100 : absorcaoPct(ctx, alvo, hab.elemento);
    // Marco 39 (D-151): na skill com runa, a absorção só anula a parte elemental (multiplicadorRecebido).
    const absorve = absorvido > 0 && hab.fracaoElemental === undefined ? Math.max(0, comPenetracao(100 + absorvido, pen) - 100) : 0;
    // Marco 25 (25/10/2026, D-102): entre personagens, as skills de classe batem menos no modo que pede (arena).
    const pvp = ((mago ?? atacante)?.bolsa && alvo.bolsa && ehDeAlgumaClasse(ctx, hab.id) ? fatorDeClasseEntrePersonagens(ctx.modo) : 1) * descargaEntrePersonagens(ctx, atacante, alvo, hab); // D-225
    // Marco 45 (16/11/2026, D-182): os traços das criaturas de Filo e as mecânicas dos chefes, nos dois lados.
    const criatura = fatorRecebidoDaCriatura(estado, ctx, alvo, atacante, hab, costas) * (atacante ? fatorCausadoDaCriatura(estado, ctx, atacante, alvo) * forcaDoChefe(estado, ctx, atacante) : 1);
    const recebido = (absorve > 0 ? absorve / 100 : multiplicadorRecebido(estado, ctx, alvo, hab, tick, extraPct, resistenciaIgnorada(ctx, atacante), pen) * multiplicadorMarco24(ctx, atacante, alvo, hab, costas, tick)) * fatorDoGolpe(estado, ctx, fonte, alvo) * fatorDoNpcAliado(estado, ctx, atacante, alvo) * protecaoInicial(estado, ctx, alvo, atacante) * pvp * criatura * (1 - resistenciaFisicaDasPecas(ctx, alvo, hab) / 100);
    const cerco = (atacante?.bolsa || atacante?.invocacao) && encurralado(estado,alvo);
    const cercoMult = cerco ? 0.85 : 1;
    // Absorção elemental dá vida. Uma manobra ofensiva nunca pode aumentar essa cura.
    if (!absorve) reforco = defesaNoImpacto(estado,ctx,atacante,alvo,impacto,costas,resposta,!!cerco);
    if (reforco) reforco.pontos *= cercoMult;
    const r = resolverGolpe(
      estado.rng,
      hab.formulaDano,
      { ...fonte, bonusAtributo: fonte.bonusAtributo + (impacto.danoExtra ?? 0) },
      { defesa: alvo.defesa * defesaDaForma(ctx, alvo) * cercoMult, reforco, imune: absorve === 0 && (imuneADano(alvo, tick) || recebido === 0), multRecebido: recebido },
      ctx.balance.combate,
      fonte.multDano * multiplicadorClima(ctx, hab.elemento) * (atacante ? multiplicadorArma(ctx, atacante, hab) * extraGuerreiro(ctx, atacante, alvo) * multiplicadorDireto(ctx, atacante, hab, impacto.secundario ?? false, alvo) * multiplicadorDardo(ctx, atacante, alvo, hab, tick) * multiplicadorDaEncarnacao(ctx, atacante, alvo, hab, tick) : 1),
    );
    ({ d20, mult, falha, critico, imune } = r);
    if (atacante && !alvo.criatura?.arena && protegidoPorObjetivos(alvo)) {
      provocarSemDano(estado, ctx, atacante, alvo, saida);
    }
    // Entre personagens o estado guarda menos do golpe (o duelo não vira uma troca de queimaduras).
    const entrePersonagens = entreJogadores(estado, atacante, alvo) ? ctx.balance.elementosFerem.entrePersonagensPct / 100 : 1;
    if (absorve === 0) {
      const autor = mago ?? atacante;
      const especialidade = atacante && r.dano > 0 ? especialidadePve(estado,ctx,atacante,alvo,hab,impacto.secundario ?? false) : 1;
      r.dano = ajustarGolpe(ctx, autor, alvo, tick, r.dano * especialidade * (cerco && hab.daHorda ? 1.15 : 1) * (atacante?.invocacao ? poderDoMorto(estado, atacante) : 1));
      if (alvo.ia?.linha && autor && (autor.bolsa || autor.invocacao) && veterano(ctx,alvo)
        && (hab.politicaImpacto === 'area' || hab.raioArea > 0)) {
        r.dano = protegerLinha(ctx, alvo, autor, tick, r.dano);
      }
    }
    if (reforco?.leitura === 'defendeu' && r.dano > 0) {
      const leitura = ctx.balance.veteranos.leitura;
      const pct = alvo.arquetipo === 'boss' ? leitura.chefePct : leitura.comumPct;
      r.dano = Math.max(1, Math.round(r.dano * (1 - pct / 100)));
    }
    golpeBruto = recebido > 0 && !r.falha ? (r.dano / recebido) * entrePersonagens : 0;
    absorveu = absorve > 0 && !r.falha;
    if (absorveu) {
      const antes = alvo.hp;
      alvo.hp = Math.min(alvo.hpMax, alvo.hp + Math.round(r.dano * fatorCuraTerreno(alvo, tick)));
      cura += alvo.hp - antes;
    }
    // Marco 14: o escudo absorve antes da vida.
    // Marco 24: o cego erra como quem esquiva (antes das defesas do alvo).
    // Marco 24 (D-095): o morto do Necromante com a sintonia da sombra também esquiva.
    const cegou = absorve === 0 && !r.falha && !r.imune && (cegoErra(estado, ctx, atacante) || mortoEsquivou(estado, ctx, alvo) || feraGuardiaAbsorve(ctx, alvo, atacante, hab, tick));
    const defesa = cegou ? { esquivou: true, fator: 1 } : absorve === 0 && !r.falha && !r.imune && atacante ? defenderGolpe(estado, ctx, alvo, atacante, hab.tipoAtaque === 'fisico', saida) : { esquivou: false, fator: 1 };
    if (defesa.esquivou) { falha = true; saida.push({ t: 'esquivou', tick, acaoId: impacto.acaoId, atorId: fonte.id, alvoId: alvo.id }); }
    let antesDoEscudo = defesa.esquivou || absorve > 0 ? 0 : Math.round(r.dano * defesa.fator);
    if (hab.id === CIRCULO_RUNICO && antesDoEscudo > 0) {
      const entrada = Math.max(1, Math.round(antesDoEscudo / 4));
      const ecos = hab.efeitos.reduce((soma, ef) => soma + ecoRunico(ef), 0);
      saldoRunico = antesDoEscudo - entrada + Math.round(ecos * POTENCIA_RUNICA * recebido * defesa.fator);
      antesDoEscudo = entrada;
    }
    if (antesDoEscudo>0 && alvo.guardia?.sentinelas && defenderComSentinela(estado,ctx,alvo,saida)) return { interceptadoPor: alvo.id, defesa: 'obra_f39' };
    const recebidoPelasPlacas = antesDoEscudo;
    if (antesDoEscudo > 0 && alvo.fortaleza && impacto.projetil && hab.politicaImpacto === 'projetil') {
      const habilidadeId = alvo.fortaleza.habilidadeId;
      antesDoEscudo = absorverFortaleza(estado, ctx, alvo, impacto.projetil, antesDoEscudo, saida);
      if (antesDoEscudo === 0) return { interceptadoPor: alvo.id, defesa: habilidadeId };
      golpeBruto *= antesDoEscudo / recebidoPelasPlacas;
    }
    dano = absorverEscudo(alvo, antesDoEscudo, tick);
    absorvidoEscudo = recebidoPelasPlacas - dano;
    if (atacante && atacante !== alvo && (antesDoEscudo || defesa.esquivou || defesa.fator < 1)) {
      dano = defenderTecnica({ estado, ctx, e: alvo, acaoId: impacto.acaoId, saida }, atacante, dano, absorvidoEscudo, defesa.fator < 1);
    }
    if (atacante && arvoreNatural(atacante) && alvo.controlador !== 'ia') {
      dano = Math.min(dano, Math.max(0, alvo.hp - limiteDaArvore(alvo)));
    }
    // Marco 63 (23/12/2026, D-239): a peça vestida e a máquina do Artífice levam a parte delas; a barreira para o tiro.
    const desvio = desviarDano(estado, ctx, alvo, dano, impacto.projetil, atacante, saida);
    if (desvio.bloqueado) return { interceptadoPor: alvo.id, defesa: 'tecnomagia' };
    ({ dano } = desvio);
    const conversao = atacante && podeFerir(atacante,alvo,ctx.modo) ? parcelaAbsorvida(alvo,hab,dano,tick) : 0;
    if (conversao > 0) {
      dano -= conversao;
      const ganho = Math.min(alvo.hpMax - alvo.hp + dano, Math.round(conversao * fatorCuraTerreno(alvo, tick)));
      alvo.hp += ganho;
      saida.push({ t:'efeitoResultado', tick, alvoId:alvo.id, origemId:alvo.id, tipo:'cura', dano:0, cura:ganho, mana:0 });
    }
    // O Front assume o golpe que de fato passaria pelas defesas. Não rola o dano de novo.
    const frente = dano > 0 && atacante && !impacto.secundario && !impacto.deCampo && !impacto.deEncanto &&
      (hab.politicaImpacto === 'contato' || hab.politicaImpacto === 'projetil') && hab.raioArea <= 0 &&
      guardaDoGolpe(estado,ctx,alvo,atacante);
    if (frente) {
      const tomado = retirarVida(frente,dano,tick,estado.rng);
      observarDano(frente,atacante,tick,tomado,hab.elemento);
      if (tomado > 0) registrarParticipacao(frente, atacante.id, tick, ctx);
      registrarGolpeDaHorda(estado,ctx,atacante,frente);
      premiarGuarda(estado,frente,alvo,dano >= alvo.hp);
      saida.push({ t:'impacto', tick, acaoId:impacto.acaoId, fonteId:fonte.id, alvoId:frente.id,
        habilidadeId:hab.id, chave:hab.chave, dano:tomado, danoEfetivo:tomado, absorvidoEscudo, cura:0,
        d20, mult, falha, critico, imune, indice:impacto.indice, sinergias:[] });
      return { interceptadoPor: frente.id, defesa: 'front' };
    }
    perfura = dano > 0 && perfuraNoGolpe(estado, atacante, alvo, impacto);
    const efetivo = retirarVida(alvo, dano, tick, estado.rng, perfura, deServoNecromante);
    if (dano > efetivo && totalPlacas(alvo) > 1) dano = efetivo;
    observarDano(alvo, atacante, tick, efetivo, hab.elemento);
    if (veterano(ctx, alvo)) registrarPressao(alvo, mago ?? atacante, tick, efetivo);
    if (efetivo > 0 && reforco && atacante && acertoLegivel(atacante, impacto)) {
      respostaDefensiva = aprenderComAcerto(ctx, alvo, atacante, impacto.acaoId, tick,
        reforco.penetracao > 0, reforco.leitura);
    }
    if (hab.extraordinaria === 'supernova' && impacto.projetil && atacante) {
      armarSupernova(estado, ctx, atacante, impacto.projetil, efetivo, saida);
    }
    if ((estado.pactosDeSangue || estado.fases) && atacante && efetivo > 0 && !impacto.deCampo && !impacto.deEncanto
      && !hab.daHorda && !hab.circulo && hab.entrega?.cadencia !== 'feixe') {
      alimentarPacto(estado, ctx, atacante, alvo, efetivo, saida);
      if (estado.fases) dispararSinapse(estado, ctx, atacante, alvo, impacto.acaoId, efetivo, saida);
    }
    if (atacante && hab.id.startsWith('descarga_')) curarPelaDescarga(estado, ctx, atacante, alvo, hab, efetivo, saida);
    if (atacante && (antesDoEscudo > 0 || defesa.esquivou)) {
      defenderEstilo(estado, ctx, alvo, atacante, impacto.acaoId, defesa.esquivou || defesa.fator < 1, antesDoEscudo > 0, saida);
    }
    if (alvo.invocacao?.resistenciaRestante !== undefined) dano = efetivo;
    // 06/11/2026 (D-135): o Necromante se cura com o que os mortos dele causam e levam.
    if (efetivo > 0) registrarGolpeDaHorda(estado, ctx, atacante, alvo);
    vinculoDosMortos(estado, ctx, atacante, alvo, efetivo, saida);
    // 15/11/2026 (D-179): e com o que o próprio básico dele tira.
    curaDoBasico(estado, ctx, atacante, alvo, hab.id, efetivo, saida);
    sustentoAoSofrer(estado, ctx, alvo, efetivo, hab.elemento, saida); // Marco 60 (D-215): o Alquimista no próprio círculo.
    if (dano > 0) {
      const fonteId = impacto.creditoId ?? origem.id;
      registrarParticipacao(alvo, fonteId, tick, ctx);
      alvo.ultimoGolpe = { fonteId, chave: hab.chave };
      if (atacante) registrarDardo(ctx, atacante, alvo, hab, tick, Math.min(hpAntes, dano));
      // Marco 50 (21/11/2026, D-196): o acerto ensina a skill (a compreensão para a alquimia).
      if (!repetida) compreender(ctx, atacante, alvo, hab, impacto.indice);
      // Marco 22 (D-089): o Mago encarnado em gelo resfria quem o golpeia de perto.
      if (hab.politicaImpacto === 'contato') reagirAoGolpe(estado, ctx, alvo, atacante, saida);
      // Marco 27 (D-126): a Rapieira deixa a riposta pronta em quem levou o golpe.
      if (atacante && atacante !== alvo) aoLevarGolpe(estado, alvo, (id) => habilidadeDoAtor(ctx, alvo, id, tick));
      // D-164: ser atingido tira o bônus de viagem do movimento da classe.
      if (atacante && atacante !== alvo) aoSerAtingido(estado, alvo, saida);
      // D-173: as ressonâncias (o eixo do estilo com o elemento da sintonia).
      if (!repetida && atacante?.bolsa && atacante !== alvo && !impacto.secundario) dispararRessonancias(estado, ctx, atacante, alvo, hab, saida);
      // Marco 61 (D-223): as garras curam o Druida pelo golpe de perto.
      if (atacante && atacante !== alvo && hab.politicaImpacto === 'contato') curarAoBater(estado, ctx, atacante, Math.min(hpAntes, dano), saida);
      // D-247: o básico da quimera pega quem está em volta do primeiro alvo.
      if (atacante && atacante !== alvo && impacto.indice === 0 && !impacto.secundario && ehBasico(atacante, hab.id)) respingarDaFera(estado, ctx, atacante, alvo, dano, saida, !!fonte.perfuraPlaca);
      // D-223: o golpe do básico da fera primordial leva o efeito do corpo (o urso arremessa, o lobo faz sangrar).
      if (atacante?.giganteAteTick && ehBasico(atacante, hab.id)) golpeDoGigante(estado, ctx, atacante, alvo, saida);
    }
    // Marco 45 (D-182): a placa que cai, a fuga, a divisão, a cópia, a sangria e o golpe do terreno.
    aposGolpeDaCriatura(estado, ctx, alvo, atacante, hab, dano, saida);
  }
  if (hab.formulaCura !== null) {
    const bruta = rolar(estado.rng, hab.formulaCura).total;
    // Marco 24 (D-095): a sintonia do suporte do Guerreiro reforça as curas gerais no Frenesi.
    const pedida = Math.max(0, Math.round(bruta * fonte.multCura * reforcoDaGeral(ctx, conjurador, hab, tick) * multiplicadorCuraRecebida(alvo, tick) * curaRecebidaPassivas(ctx, alvo)));
    const antes = alvo.hp;
    alvo.hp = Math.min(alvo.hpMax, alvo.hp + pedida);
    cura += alvo.hp - antes;
    if (pedida > 0 && alvo.arvore) agradecerCuidado(estado, ctx, alvo, conjurador, saida);
  }

  const disparadas = falha || imune || absorveu ? [] : sinergias.map((s) => s.id);
  if (disparadas.length > 0) alvo.ultimaSinergia = disparadas[0] ?? null;
  saida.push({
    t: 'impacto',
    ...(hab.variacao?.giroACada && hab.politicaImpacto === 'area' ? { giroDaArma: true } : {}),
    tick,
    acaoId: impacto.acaoId,
    fonteId: fonte.id,
    ...(impacto.saltoDeId && { saltoDeId: impacto.saltoDeId }),
    alvoId: alvo.id,
    habilidadeId: hab.id,
    chave: hab.chave,
    dano,
    // Diagnóstico (18/10/2026): não altera dano nem RNG; separa excesso letal e escudo.
    danoEfetivo: Math.min(hpAntes, dano),
    absorvidoEscudo,
    cura,
    d20,
    mult,
    falha,
    critico,
    imune,
    indice: impacto.indice,
    sinergias: disparadas,
    ...(absorveu && { absorveu: true }),
    ...(costas && dano > 0 && { costas: true }),
    ...(respostaDefensiva && { respostaDefensiva }),
    ...(reforco && dano > 0 && { defesaExtra:reforco.pontos, penetracaoDefesa:reforco.penetracao, penetracaoClasse:reforco.classe }),
  });

  // Efeitos dependentes de acerto não se aplicam na falha crítica nem com imunidade (§2.7, passo 7). Marco 23: nem
  // no golpe absorvido (o estado do elemento não pega no afim).
  if (saldoRunico > 0) {
    const duracaoMs = PULSOS_RUNICOS * ctx.balance.efeitos.intervaloPeriodicoMs;
    const marca = construirEfeito('marca_runica', { valor: Math.ceil(saldoRunico / PULSOS_RUNICOS), duracaoMs });
    aplicarEfeito(estado, ctx, alvo, marca, { ...origem, marcaRunica: { chave: hab.chave, saldo: saldoRunico } }, null, saida);
  }
  if (falha || imune || absorveu || repetida) return;
  if (conjurador && !impacto.deEncanto && conjurador !== alvo && (hab.elemento || hab.elementosFusao || hab.runa)) {
    acertoDoMago(estado, ctx, conjurador, alvo, hab, impacto.acaoId, fonte, saida);
  }
  if (parcelada && hab.formulaDano !== null) {
    const ids = alvo.parcelasRecebidas ??= [];
    if (ids.length >= 24) ids.shift();
    ids.push(impacto.acaoId);
  }
  // A primeira colisão válida da nuvem planta um único foco de silêncio.
  // Os demais grãos continuam distribuindo o dano e o veneno normalmente.
  if (!hab.daHorda && hab.id === 'fragmentos_veneno' && dano > 0 && conjurador && !estado.camposTaticos?.some(
    c => c.acaoId === impacto.acaoId && c.donoId === conjurador.id && c.habilidadeId === hab.id,
  )) {
    const interno = construirEfeito('silenciar', { duracaoMs: 450 });
    const campo = { ...construirEfeito('campo_veneno', { valor: 1, duracaoMs: 3000 }), interno };
    aplicarEfeito(estado, ctx, conjurador, campo, origem, { x: alvo.x, y: alvo.y }, saida);
  }
  // Marco 58 (D-212): a maldição e a marca (sem dano) também ensinam a skill quando pegam no inimigo.
  if (hab.formulaDano === null && hab.politicaAlvo === 'hostil') compreender(ctx, atacante, alvo, hab, impacto.indice);
  // D-078 (17/10/2026): só o básico recupera vida, sobre dano efetivo após defesa/escudo e sem excesso letal.
  const curaBasicoPct = conjurador?.bolsa ? (ctx.balance.recursos.curaBasicoPorClassePct[conjurador.bolsa.classeId] ?? 0) : 0;
  const basicoQueFere = !!conjurador && vivo(conjurador) && conjurador !== alvo && ehBasico(conjurador, hab.id) && dano > 0 && podeFerir(conjurador, alvo, ctx.modo);
  // Marco 21 (D-088): o básico que fere enche a fúria do Guerreiro (antes da cura, que já dobra no golpe que a enche).
  if (conjurador && basicoQueFere && conjurador.bolsa) {
    impactoDaForja(estado, ctx, conjurador, alvo, hab.id, saida, Math.min(hpAntes,dano));
  }
  if (conjurador && basicoQueFere && acumularFuria(ctx, conjurador, estado.tick)) encherFuria(estado, ctx, conjurador, origem, saida);
  // Marco 24 (D-095): com a sintonia técnica, as gerais técnicas que ferem também enchem.
  const furiaGeral = conjurador && !basicoQueFere && dano > 0 && conjurador !== alvo && podeFerir(conjurador, alvo, ctx.modo) ? furiaDaGeral(ctx, conjurador, hab, estado.tick) : 0;
  if (conjurador && furiaGeral > 0 && acumularFuria(ctx, conjurador, estado.tick, furiaGeral)) encherFuria(estado, ctx, conjurador, origem, saida);
  // A do Arqueiro: as gerais técnicas que ferem enchem parte da Mira.
  if (conjurador && !basicoQueFere && dano > 0 && conjurador !== alvo && podeFerir(conjurador, alvo, ctx.modo)) miraDaGeral(ctx, conjurador, hab, estado.tick);
  if (conjurador && basicoQueFere && curaBasicoPct > 0) {
    // Marco 27 (D-126): sem a lâmina, o Guerreiro perde parte da cura.
    const valor = Math.min(hpAntes, dano) * curaBasicoPct / 100 * multiplicadorFuria(ctx, conjurador, estado.tick) * fatorDeCura(ctx, conjurador);
    aplicarEfeito(estado, ctx, conjurador, construirEfeito('cura', { valor }), origem, null, saida);
  }
  if (conjurador && dano > 0 && podeFerir(conjurador,alvo,ctx.modo)) {
    acertouMarcial(estado,ctx,conjurador,alvo,hab,impacto.fonte.marcial ?? impacto.projetil?.marcial,basicoQueFere,dano,impacto.indice,saida);
  }
  if (conjurador) pulsarAura(estado, ctx, conjurador, alvo, Math.min(hpAntes, dano), saida, entregaRemota(hab), perfura);
  // Marco 24 (D-094): o primeiro alvo de cada ação enche o medidor da ultimate (a própria ultimate não enche).
  // Marco 24 (D-095): a sintonia do Aventureiro (o falcão golpeia junto, aplica estados, cura em volta).
  if (conjurador) aoAcertarTecnomagia(estado, ctx, conjurador, alvo, hab, { indice: impacto.indice, dano, basico: ehBasico(conjurador, hab.id) }, saida); // D-239
  if (conjurador) aoAcertarDoDruida(estado, ctx, conjurador, alvo, hab, Math.min(hpAntes, dano), saida);
  // Marco 24 (D-096): a sinergia de sequência no primeiro atingido (Avalanche humana).
  if (conjurador && impacto.indice === 0 && dano > 0 && conjurador.habilidadeAnterior) aoFecharSequencia(estado, ctx, conjurador, alvo, hab, conjurador.habilidadeAnterior.id, conjurador.habilidadeAnterior.tick, saida);
  // A do Mago: as encarnações novas e as duplas nas magias que acertam.
  if (conjurador && dano > 0 && !hab.tags.includes('reacao_retorta')) {
    aoAcertarComManopla(estado, ctx, conjurador, alvo, hab, saida);
    reagirAoAcerto(estado, ctx, conjurador, alvo, hab, impacto.acaoId, saida);
  }
  if (conjurador && dano > 0) impactoTecnica({ estado, ctx, e: conjurador, acaoId: impacto.acaoId, saida }, alvo, hab, Math.min(hpAntes, dano), costas, fonte.varianteEstilo);
  if (conjurador && dano > 0) impactoEstilo(estado, ctx, conjurador, alvo, hab, impacto.acaoId, critico, costas, Math.min(hpAntes, dano), fonte.poderesEstilo, saida);
  if (conjurador) aoAcertarMagia(estado, ctx, conjurador, alvo, hab, Math.min(hpAntes, dano), cura, impacto.indice === 0, saida);
  // Marco 24 (D-095): a sintonia do suporte do Necromante leva as curas e os escudos gerais aos mortos.
  if (conjurador && impacto.indice === 0 && conjurador.bolsa) curaGeralNosMortos(estado, ctx, conjurador, alvo, hab, cura, saida);
  if (conjurador && impacto.indice === 0 && !hab.tags.includes('ultimate')) {
    if (dano > 0 && conjurador !== alvo) cargaPorMomento(ctx, conjurador, basicoQueFere ? 'basico' : 'habilidade', estado.tick, saida);
    // D-223: o golpe de fera e a entrada de forma enchem do jeito do Druida (no máximo uma vez por intervalo).
    if (dano > 0 && conjurador !== alvo && (hab.tags.includes('forma') || ehGolpeDeForma(ctx, hab.id))) cargaDaClasse(ctx, conjurador, 'fera', estado.tick, saida);
    if (cura > 0) cargaPorMomento(ctx, conjurador, 'cura', estado.tick, saida);
  }
  // Marco 40 (13/11/2026, D-163): o que a skill atingiu conta para os combos de papel; o golpe carregado (o Cerco) pega.
  const dePapel = conjurador?.ultimaDePapel;
  if (dePapel && dePapel.id === hab.id && dano > 0 && conjurador !== alvo && !dePapel.alvos.includes(alvo.id)) {
    dePapel.atingidos += 1;
    if (dePapel.alvos.length < 10) dePapel.alvos.push(alvo.id);
  }
  for (const f of conjurador?.efeitos ?? []) {
    if (f.tipo === 'acerto_carregado' && f.ateTick > tick && f.interno && dano > 0) aplicarEfeito(estado, ctx, alvo, f.interno, origem, null, saida);
  }
  // Sinergias (marco 14): as reações do golpe (combat/reacoes.ts), antes dos efeitos da habilidade.
  // Marco 48 (D-193): o que a reação aplica sai do golpe (o dano direto e os estados), não de números fixos.
  const daReacao = (ef: EfeitoCanonico, potencia: number) => prepararDaReacao(ctx, comPotencia(ef, potencia), golpeBruto);
  reagir(estado, ctx, { alvo, conjurador, fonte, origem, danoEfetivo: Math.min(hpAntes, dano), comPotencia: daReacao }, sinergias, saida);
  // Marco 18: o marcado sai no golpe; o consagrado cura quem acerta.
  if (dano > 0) {
    const consagrado = alvo.efeitos.find((f) => f.ateTick > tick && REGISTRO_EFEITOS[f.tipo].curaQuemAcerta);
    if (consagrado && conjurador && vivo(conjurador) && conjurador !== alvo) {
      aplicarEfeito(estado, ctx, conjurador, construirEfeito('cura', { valor: consagrado.valor }), origem, null, saida);
    }
    alvo.efeitos = alvo.efeitos.filter((f) => !REGISTRO_EFEITOS[f.tipo].someAoLevarGolpe);
    // Marco 24: o reflexo do alvo cai em quem golpeou de perto.
    if (conjurador && conjurador !== alvo && hab.politicaImpacto === 'contato') {
      for (const f of alvo.efeitos) if (f.ateTick > tick && f.interno && REGISTRO_EFEITOS[f.tipo].reflexo) aplicarEfeito(estado, ctx, conjurador, f.interno, { id: alvo.id, x: alvo.x, y: alvo.y, ...(f.habilidadeId && { habilidadeId: f.habilidadeId }) }, null, saida);
    }
    // Marco 24 (D-095): as passivas de quem bate que aplicam estado por chance.
    if (conjurador && conjurador !== alvo) for (const ef of estadosAoAcertar(estado, ctx, conjurador)) aplicarEfeito(estado, ctx, alvo, ef, origem, mira, saida);
    // A sintonia do Necromante nos golpes dos mortos.
    if (conjurador && conjurador !== alvo) aoGolpeDoMorto(estado, ctx, conjurador, alvo, saida);
  }
  // Dispatcher único (§2.8); `em: 'conjurador'` cai sobre quem lançou (ex.: avanço, roubo de vida).
  const apoio = conjurador?.bolsa && hab.papel && hab.formulaDano === null && (hab.formulaCura || hab.efeitos.some(e => REGISTRO_EFEITOS[e.tipo].escudo));
  const escudoAntes = apoio ? escudoAtivo(alvo, tick) : 0;
  const protegidoDaTeia = hab.id === 'teia' && imuneATeia(alvo, tick);
  for (const efeito of hab.efeitos) {
    if (hab.id === CIRCULO_RUNICO && ecoRunico(efeito) > 0) continue;
    if (protegidoDaTeia && (efeito.tipo === 'sem_movimento' || efeito.tipo === 'puxao')) continue;
    // Armadilha e invocação saem uma vez no lançamento (acao.ts), não por alvo atingido.
    // Marco 26 (D-125): nem o avanço e o teleporte de quem conjura (saem uma vez, no lançamento).
    if (REGISTRO_EFEITOS[efeito.tipo].aoLancar || (efeito.em === 'conjurador' && REGISTRO_EFEITOS[efeito.tipo].deslocaConjurador) || ehRetorno(efeito)) continue;
    // Marco 23 (D-092): no clima do elemento, o estado dele dura mais.
    const reforco = efeito.tipo === 'escudo' || efeito.tipo === 'escudo_acumulado' ? reforcoDaGeral(ctx, conjurador, hab, tick) : 1;
    // Marco 24 (D-096): a sinergia passiva alonga o estado (Disciplina férrea).
    const final = efeitoDaSinergia(ctx, conjurador, hab, reforco > 1 ? { ...efeito, valor: Math.round(efeito.valor * reforco) } : efeito);
    // Marco 48 (D-193): o estado elemental guarda uma fração deste golpe.
    const pronto = escalarEstado(ctx, estenderNoClima(ctx, hab, reforcarEstado(ctx, conjurador, comPotencia(final, fonte.potencia))), golpeBruto);
    // Marco 40 (12/11/2026, D-157): `aliados` cai em cada aliado em volta de quem conjurou (pela relação, nunca pelo tipo).
    if (efeito.em === 'aliados') {
      const fonteDaCura = hab.tags.includes('ultimate') && efeito.tipo === 'cura' ? { ...origem, presaDoDreno: alvo.id } : origem;
      for (const a of aliadosEmVolta(estado, ctx, conjurador ?? null)) aplicarEfeito(estado, ctx, a, { ...pronto, em: 'alvo' }, fonteDaCura, mira, saida);
      continue;
    }
    const sobre = efeito.em === 'conjurador' ? conjurador : alvo;
    if (sobre) {
      const drena = efeito.tipo === 'cura' && efeito.em === 'conjurador' && sobre !== alvo && (hab.politicaAlvo === 'hostil' || hab.tags.includes('ultimate'));
      if (drena && (hab.id === 'cura_trevas' || hab.id === 'dreno_trevas') && dano <= 0) continue;
      const emergencia = drena && hab.id === 'cura_trevas' && sobre.hp * 5 <= sobre.hpMax * 2;
      const entregue = emergencia ? { ...pronto, valor: pronto.valor * 3 } : pronto;
      aplicarEfeito(estado, ctx, sobre, entregue, drena ? { ...origem, presaDoDreno: alvo.id } : origem, mira, saida);
      if (emergencia) {
        aplicarEfeito(estado, ctx, sobre, construirEfeito('purificar', {}), origem, null, saida);
      }
    }
  }
  if (apoio && (cura > 0 || escudoAtivo(alvo, tick) > escudoAntes)) {
    dispararRessonancias(estado, ctx, conjurador, alvo, hab, saida, 'apoio');
  }
  if (!protegidoDaTeia) {
    aposEfeitosDaCriatura(estado, ctx, alvo, atacante, hab);
    if (hab.id === 'teia') protegerDeTeia(alvo, origem.id, tick);
  }
  // Marco 48 (D-193): o que cada elemento faz com o estado que já estava no alvo, e a natureza dele reagindo.
  if (hab.formulaDano !== null && conjurador && conjurador !== alvo) {
    ferirPeloElemento(estado, ctx, { alvo, conjurador, hab, golpe: golpeBruto, dano, critico, estadosAntes, marcadorId, origem, entrePersonagens: entreJogadores(estado, conjurador, alvo) }, saida);
  }
  // Marco 40 (D-157): a forma de controle passa os estados de controle ao vizinho hostil mais perto do alvo.
  if (hab.controleVizinho && conjurador && conjurador !== alvo) controleNoVizinho(estado, ctx, conjurador, alvo, hab, origem, mira, saida);
  if (conjurador) {
    if (resposta && conjurador.tatica) { conjurador.tatica.respostaConsumida = true; conjurador.efeitos = conjurador.efeitos.filter((f) => f.tipo !== 'resposta_aparo'); }
    if (dano > 0 && conjurador.bolsa) efeitosDeMaestria(estado, ctx, conjurador, hab.id, saida, alvo);
    fluxoRestaurador(estado, ctx, conjurador, alvo, cura, saida, hab);
    confirmarImpactoTatico(estado, ctx, conjurador, alvo, hab, impacto.acaoId, cura, disparadas, saida);
  }
  // Marco 18 (D-069): ganchos de quem acerta (no acerto e no crítico) e de quem leva o golpe.
  if (hab.formulaDano !== null && conjurador && conjurador !== alvo) {
    dispararGanchosDe(estado, ctx, conjurador, 'aoAcertar', { outro: alvo, hab, estadosDoOutro: estadosAntes }, saida);
    if (critico) dispararGanchosDe(estado, ctx, conjurador, 'aoCritico', { outro: alvo, hab, estadosDoOutro: estadosAntes }, saida);
    if (dano > 0) dispararGanchosDe(estado, ctx, alvo, 'aoReceberGolpe', { outro: conjurador, hab }, saida);
    if (dano > 0 && conjurador.bolsa && !impacto.deEncanto && !impacto.deCampo && !impacto.secundario) {
      acertoDoEquipamento(estado, ctx, conjurador, alvo, hab.id, impacto.acaoId, saida,
        basicoQueFere, critico, hab.politicaImpacto === 'projetil', fonte.maoSecundaria);
    }
    // Marco 46 (16/11/2026, D-189): as peças de quem levou o golpe (botas, peitoral e manto).
    if (dano > 0) aoSerAtingidoDasPecas(estado, ctx, alvo, conjurador, hab, dano, saida);
  }
  return undefined;
}

function escudoAtivo(e: Entidade, tick: number): number {
  return e.efeitos.reduce((s, f) => s + (f.ateTick > tick && REGISTRO_EFEITOS[f.tipo].escudo ? f.valor : 0), 0);
}

/** Marco 40 (12/11/2026, D-157): os aliados vivos em volta de quem conjurou (sem ele), no raio da forma de grupo. */
export function aliadosEmVolta(estado: EstadoJogo, ctx: ContextoSimulacao, conjurador: Entidade | null): Entidade[] {
  if (!conjurador) return [];
  const raio = ctx.balance.habilidades.eixos.grupo.raio;
  return estado.entidades.filter((e) => e !== conjurador && vivo(e) && chebyshev(e, conjurador) <= raio && podeAjudar(conjurador, e, ctx.modo));
}

/** D-157: os estados de controle da skill pegam também no vizinho hostil mais perto do alvo, com parte da duração. */
function controleNoVizinho(estado: EstadoJogo, ctx: ContextoSimulacao, conjurador: Entidade, alvo: Entidade, hab: Habilidade, origem: Parameters<typeof aplicarEfeito>[4], mira: Parameters<typeof aplicarEfeito>[5], saida: EventoSimulacao[]): void {
  const v = hab.controleVizinho;
  if (!v) return;
  let melhor: Entidade | null = null;
  for (const e of estado.entidades) {
    if (e === alvo || e === conjurador || !vivo(e) || chebyshev(e, alvo) > v.raio || !podeFerir(conjurador, e, ctx.modo)) continue;
    if (!melhor || chebyshev(e, alvo) < chebyshev(melhor, alvo) || (chebyshev(e, alvo) === chebyshev(melhor, alvo) && e.id < melhor.id)) melhor = e;
  }
  if (!melhor) return;
  for (const ef of hab.efeitos) {
    if (ef.em !== 'alvo' || !ESTADOS_DE_CONTROLE.includes(ef.tipo)) continue;
    aplicarEfeito(estado, ctx, melhor, { ...ef, duracaoMs: Math.round((ef.duracaoMs * v.duracaoPct) / 100) }, origem, mira, saida);
  }
}
