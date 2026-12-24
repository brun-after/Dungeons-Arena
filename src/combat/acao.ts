import { alcanceDaTecnomagia, fonteDaTecnomagia } from './artifice/golpes';
import { aoIniciarGolpeDaMaquina, descerAntesDaUltimate, teclaDaUltimate } from './artifice/maquina';
import { basicoDeAgora, golpeNaZona, lancarTecnomagia, teclaDaTecnomagia } from './artifice/teclas';
import { processarFortaleza } from './fusao/fortaleza';
import { iniciarRitual } from './fusao/ritual-combate';
import { expirarRetorno, retornoDisponivel, voltarAoEco } from './fusao/retorno';
import { emViagem } from './posto-dos-mortos';
import { modificadorDoArqueiro, armarFlecha, limparPreparo, prepararPonta, impactoDaPonta, alcanceDaFlecha } from './flechas';
import { iniciarUltimateAlquimica } from './alquimista/ultimates';
import { comboFormula } from './alquimista/oficio';
import { lancarFormula } from './alquimista/lancar';
import { idFormula, type Uso } from './alquimista/tipos';
import { comandarLanca, lancamentoDoMago } from './mago';
import { lancarDestrocos, recolherDestrocos, type OrigemDeDestrocos } from './telecinese';
import { TELECINESE } from './telecinese-catalogo';
import { moldarTerra } from './relevo-temporario';
import { dentroDoAcampamento } from '../mundo/selos';
import { lancarTecnica, reter, simultaneo, miraDaVariante } from './tecnicas';
import { aliadoMaisFerido, alvoOfensivoValido, alvoValido, arvoreNaMira, autoAlvo, alvoAtual } from './selecao-de-alvos';
export { alvoDeSuporteValido, alvoOfensivoValido, autoAlvo, prioridadeDeAlvo, alvoAtual, proximoHostil } from './selecao-de-alvos';
import { iniciarFenomeno, pulsarFenomeno } from './fusao/pulsar';
import { tipoEm } from '../world/fase';
import { consumirAtaque } from './reserva-necromante';
import { lancarEstilo } from './subclasses';
import { tempoDePreparo } from './preparo';
import { classeDe } from './ajustes-classes';
import { andarCabeNoDeslize } from './deslize';
import { velocidadeFrenesiPct } from './furia';
import { prepararSequencia, participaDeCombo } from './sequencias';
// §2.7. O início da conjuração reserva custo e recarga. O impacto verifica novamente a geometria.
import { atributosDeFormula, multiplicadorDeRolagem, perfilDestreza, potenciaDeEfeito, reducaoRecargaBasicoPct } from '../progression/efeitos-atributo';
import { estilosNaFonte, poderBase } from './poder-base';
import { efeitosDeEstiloDe } from '../progression/estilos';
import { compreenderPorUso } from '../progression/compreensao';
import { registrarUsoDaSkill } from '../progression/vinculo';
import type { Celula, EntidadeId } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import { buscarEntidade, novoId, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao, MotivoCancelamento, MotivoRecusa } from '../core/eventos-simulacao';
import { ticksDe } from '../core/tempo';
import { clonarEntidade, vivo, type Entidade } from '../entities/entidade';
import { fatoresDoMundo, ladoDoJogador } from '../modos/dificuldade';
import { bonusDeAtributo } from '../progression/ficha';
import { ordemRotativa } from '../world/colisao';
import { resolverHabilidade } from './compilar-habilidade';
import type { FonteDeDano } from './dano';
import { acaoBloqueada, aplicarEfeito, bonusAtaqueBasico, multiplicadorDanoCausado, REGISTRO_EFEITOS } from './efeitos';
import { excedeLimite } from './efeitos-fluxo';
import { alvosDaForma, celulasDaLinha, deSuporte } from './formas';
import { elementoDoCenario, quebrarEm } from './quebraveis';
import { celulaOcupada, chebyshev } from './geometria';
import { aplicarImpacto } from './golpe';
import { construirEfeito } from './registro-efeitos';
import type { Habilidade } from './habilidades';
import { rampaDeInvocacao } from './invocacoes';
import { habilidadeDisponivel, poderDaHorda } from './magias-horda';
import { chaveDoAtor, habilidadeDoAtor, perfilPara } from './perfil';
import { lancarProjetil } from './projeteis';
import { alcanceSemArma, aoUsarSkill, basicoComVariacao, basicoDaVez, chaveDoBasico, consumirRiposta, contarBasico, ehBasico, fatorDaVelocidade, multiplosDaVez, preparaGiro, recargaDoBasicoPct } from './basico';
import { lancarSolo } from './solos';
import { animalDaSkill, aplicarForma, formaNada, transicaoDe } from './druida/formas';
import { comumNoPrimordial, emPrimordial, fatoresDoPrimordial } from './druida/gigante';
import { aoAgirEncarnado, encarnar } from './encarnacao';
import { aoAgirComSobrecarga } from './sobrecarga';
import { adiantarMiraPorSkill, consumirMira, miraCheia, temMira } from './mira';
import { prepararTiroCheio } from './sintonia-arqueiro';
import { comBuffsDeLeitura, ehRetorno } from './buffs-de-leitura';
import { papelDe } from './combos-papel';
import { custoDaHabilidade, registrarMana } from './mana';
export { custoDaHabilidade } from './mana';
import { comCombosDoLancamento, fatorDeConjuracaoDoCombo } from './combos-assinados';
import { aoAgir, motivoDoMovimento, naTirolesa, noAr } from './movimento-classe';
import { basicoElemental } from './movimento-extras';
import { quantidadeDeSaltos, saltar } from './saltos';
import { dispararGanchosDe, passivosDe } from '../progression/ganchos-do-portador';
import { aoUsarHabilidadeDasPecas } from './efeitos-de-peca';
import { comCombo, fazerCombo } from './combos';
import { dizimoErgue, podeErguerNoDizimo } from './necromancia';
import { agendarFase, fasesVencidas } from './fases';
import { aplicarRecuoDeDistancia } from '../world/movimento';
import { virarPara } from './orientacao';
import { cargaDaClasse, medidorCheio, ultimateDe } from './carga-ultimate';
import { fatorDeDominio, fatorDeSkillDeClasse } from '../progression/dominio';
import { alcanceDoTiroCarregado } from './marcos-arqueiro';
import { ressonanciaArcana } from './marcos-mago';
import { semLinha } from './linha-de-tiro';
import { registrarRecarga } from './cargas';
import { lancasDosMortos, temMortos } from './lanca-de-ossos';
import { impactoEmArea } from './impacto-area';
import { contraSi } from './mente';
import { chegaDepois, lancarEntrega } from './entrega/lancar';
import { soltarCanal, trocarAlvoDoFeixe } from './entrega/canal';
import { forcaDaChuva, pontoDaChuva } from './mira-da-chuva';
import { aoLancarNoCirculo, celulaDoCirculoMirado, fatorDaUltimateDireta, habDaFaseDoCirculo, herdarDoCirculo, pedidoDeCirculo, rearmarCirculo } from './circulos'; // Marco 60 (D-215)
export function chaveRecarga(entidadeId: EntidadeId, habilidadeId: string): string {
  return `${entidadeId}_${habilidadeId}`;
}
/** Custo em vida (marco 14): nunca mata quem conjura. */
export const podePagar = (ator: Entidade, custoMana: number, custoVida: number): boolean => ator.mana >= custoMana && !(custoVida > 0 && ator.hp <= custoVida);
/** Ticks até a habilidade sair de recarga (0 = pronta). */
export function recargaRestante(estado: EstadoJogo, entidadeId: EntidadeId, habilidadeId: string): number {
  return Math.max(0, (estado.recargas[chaveRecarga(entidadeId, habilidadeId)] ?? 0) - estado.tick);
}
export function fonteDe(e: Entidade, ctx: ContextoSimulacao, tick: number, hab: Habilidade): FonteDeDano {
  // inimigos, invocações e mortos seguem a fórmula de atributos (D-068), com o estilo de invocação do dono.
  const estilos = estilosNaFonte(ctx, e, hab);
  const poder = e.bolsa ? poderBase(e.nivel, ctx.balance, ctx.conteudo.classes.get(e.bolsa.classeId)?.poderPct) : null;
  return {
    id: e.id,
    equipe: e.equipe,
    bonusAtributo: poder ? poder.bonus : bonusDeAtributo(atributosDeFormula(e, ctx.balance), hab.escalaCom, ctx.balance.combate.multiplicadorAtributoPadrao),
    multRolagem: poder ? poder.multRolagem : multiplicadorDeRolagem(atributosDeFormula(e, ctx.balance), ctx.balance, hab.escalaCom, hab.escalaRolagem),
    potencia: (poder ? poder.potencia * estilos.potencia : potenciaDeEfeito(e.atributos, ctx.balance)) * (1 + passivosDe(ctx, e).potenciaPct / 100),
    carisma: e.atributos.carisma,
    // Marco 10A-3: a rampa da invocação multiplica junto com os efeitos (§2.9).
    multDano: multiplicadorDanoCausado(e, tick) * rampaDeInvocacao(e, tick, ctx, hab.daHorda) * (1 + (e.danoItensPct ?? 0) / 100) * estilos.multDano,
    multCura: estilos.multCura,
  };
}
/** Marco 14: a fonte de uma habilidade: o rank e os caminhos (na compilação) e o perfil da classe e passivas. */
export function fonteDaHabilidade(e: Entidade, ctx: ContextoSimulacao, tick: number, hab: Habilidade): FonteDeDano {
  const f = fonteDe(e, ctx, tick, hab);
  const p = perfilPara(ctx, e, hab);
  const classe = fatorDeSkillDeClasse(ctx, e, hab.id);
  const direta = fatorDaUltimateDireta(ctx, e, hab); // 06/12/2026 (D-215): a ultimate do Alquimista fora dos círculos.
  return { ...f, potencia: f.potencia * classe, multDano: f.multDano * hab.multDano * (1 + p.danoPct / 100) * classe * direta, multCura: f.multCura * hab.multCura * (1 + p.curaPct / 100) * classe * direta };
}
/** Alcance com o perfil (marco 14) e o `ab_alcance` quando é o ataque básico (§2.8, marco 8A). */
function alcanceInteiro(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, tick: number): number {
  const basico = ehBasico(ator, hab.id) ? bonusAtaqueBasico(ator, tick).alcance : 0;
  // Marco 27 (D-126): sem o arco, o básico do Arqueiro perde o alcance característico.
  return Math.max(0, hab.alcanceCelulas + perfilPara(ctx, ator, hab).alcance + basico + alcanceSemArma(ctx, ator, hab) + alcanceDaTecnomagia(ctx, ator, hab.id, ehBasico(ator, hab.id)));
}
export function alcanceDe(ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade, tick: number): number {
  if (hab.id === 'chuva_de_flechas' && temMira(ator)) {
    const basico = habilidadeDoAtor(ctx, ator, ator.ataqueBasico, tick);
    if (basico) {
      const cheio = alcanceCarregado(ctx, ator, alcanceInteiro(ctx, ator, basico, tick));
      return basico.politicaImpacto === 'projetil' ? cheio : Math.round(cheio * ctx.balance.armas.carregadoAlcanceMult);
    }
  }
  const normal = alcanceInteiro(ctx, ator, hab, tick);
  const alcance = ator.flechasProntas && ehBasico(ator, hab.id) ? alcanceDaFlecha(ctx, ator, hab, normal) : normal;
  // 05/11/2026 (D-132): o Arqueiro andando alcança menos (parado, o alcance inteiro).
  // 14/11/2026 (D-171): sem a Mira cheia, alcança 30% menos; cheia (o tiro carregado), o alcance inteiro, andando ou não.
  if (deSuporte(hab) || !temMira(ator) || miraCheia(ctx, ator, tick)) return alcance;
  const a = ctx.balance.ajustesClasses.arqueiro;
  return (alcance * a.alcanceSemMiraPct * (emMovimento(ator) ? a.alcanceAndandoPct : 100)) / 10000;
}
/** 05/11/2026 (D-132): anda agora (direção mantida ou um caminho a seguir). */
export function emMovimento(e: Entidade): boolean {
  return e.direcao !== 'parado' || e.waypoints.length > 0 || e.caminho.length > 0;
}
/** Valida e inicia a ação em entidade ou célula. Sem pedido, usa a seleção ou a mira automática. */
export function iniciarAcao(
  estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade,
  habilidadeId: string,
  alvoPedido: EntidadeId | Celula | undefined,
  saida: EventoSimulacao[],
  /** Marco 24 (D-094): a ultimate não fica na barra; quem chama já conferiu o par e o medidor. */
  ultimate = false,
  pressao?: 'iniciar' | 'soltar' | 'cancelar',
  uso?: Uso,
  voluntario = true,
): boolean {
  if (ator.bonecoAte || ator.quedaPortal || ator.sono || ator.bolsa?.feridas?.[habilidadeId]) return false;
  if (ehBasico(ator, habilidadeId) && ator.paralelo) return false;
  if (ator.acao && simultaneo(ator, estado.tick) && ehBasico(ator, habilidadeId)) {
    const magia = ator.acao;
    ator.acao = null;
    const iniciou = iniciarAcao(estado, ctx, ator, habilidadeId, alvoPedido, saida, ultimate, pressao);
    guardarParalelo(ator);
    ator.acao = magia;
    return iniciou;
  }
  if (habilidadeId === 'lanca_errante' && !pressao && vivo(ator) && comandarLanca(estado, ctx, ator, alvoPedido)) return true;
  const miraChuva = ator.miraChuva;
  if (pressao && habilidadeId !== 'chuva_de_flechas') return false;
  if (pressao === 'iniciar' && miraChuva) return false;
  if ((pressao === 'soltar' || pressao === 'cancelar') && miraChuva) ator.miraChuva = null;
  if (pressao === 'cancelar' || (pressao === 'soltar' && !miraChuva)) return false;
  const recusar = (motivo: MotivoRecusa) => {
    saida.push({ t: 'acaoRecusada', tick: estado.tick, atorId: ator.id, habilidadeId, motivo });
    return false;
  };
  if (!vivo(ator)) return false;
  // Marco 63 (23/12/2026, D-236): a tecla do construto (vestir, plantar, desmontar) e os golpes da máquina.
  const tecla = ultimate ? null : teclaDaTecnomagia(estado, ctx, ator, habilidadeId, alvoPedido, saida, (id) => recargaRestante(estado, ator.id, id));
  if (typeof tecla === 'boolean') return tecla;
  if (tecla) ({ id: habilidadeId, alvo: alvoPedido } = tecla);
  // D-194. Repetir o comando solta a rajada ou o feixe. Um novo alvo redireciona o feixe.
  if (ator.canal?.habilidadeId === habilidadeId) return trocarAlvoDoFeixe(estado, ctx, ator, typeof alvoPedido === 'string' ? alvoPedido : null) || soltarCanal(estado, ctx, ator, saida);
  // Marco 27 (D-126): o 3º básico sai pela arma da mão secundária (quando o alvo está no alcance dela).
  if (!ultimate) {
    const pedido = habilidadeId;
    habilidadeId = basicoDaVez(estado, ctx, ator, pedido, alvoPedido, (id) => {
      const h = habilidadeDoAtor(ctx, ator, id, estado.tick);
      return h ? alcanceDe(ctx, ator, h, estado.tick) : null;
    });
  }
  const hab = ultimate || habilidadeDisponivel(estado, ctx, ator, habilidadeId) ? habilidadeDoAtor(ctx, ator, habilidadeId, estado.tick) : undefined;
  // Passiva não se conjura (marco 14): vale enquanto conhecida.
  if (!hab || hab.passiva) return recusar('sem_habilidade');
  // D-223. Sair da forma ou tirar uma parte da quimera inicia a recarga na hora. Entrar usa o golpe de entrada.
  // A ultimate fixa a forma desde a conjuração para evitar dois despertares sobrepostos.
  const conjurandoUltimate = !!ator.acao && ctx.conteudo.ultimates.has(ator.acao.habilidadeId);
  const animal = ultimate || conjurandoUltimate || emPrimordial(ator) ? null : animalDaSkill(ctx, hab.id);
  const transicao = animal ? transicaoDe(ator, animal) : null;
  if (animal && (transicao === 'sair' || transicao === 'tirar')) {
    if (acaoBloqueada(ator, estado.tick, hab.tipoAtaque)) return recusar('bloqueado');
    aplicarForma(estado, ctx, ator, animal, saida);
    return true;
  }
  if (nadando(ctx, ator) && !deSuporte(hab)) return recusar('nadando');
  // D-020. Uma habilidade substitui o básico automático em conjuração.
  const substituiBasico = !!ator.acao && ehBasico(ator, ator.acao.habilidadeId) && !ehBasico(ator, habilidadeId);
  if (ator.acao && !substituiBasico) return recusar('ocupado');
  if (acaoBloqueada(ator, estado.tick, hab.tipoAtaque)) return recusar('bloqueado');
  // Marco 40 (D-164): no meio do salto e esperando a âncora não se ataca.
  if (motivoDoMovimento(ator)) return recusar('movimento');
  if (hab.extraordinaria === 'retorno' && retornoDisponivel(ator, hab.id, estado.tick)) {
    if (!voltarAoEco(estado, ctx, ator, saida)) return recusar('bloqueado');
    if (substituiBasico) cancelar(ator, estado, 'substituido', saida);
    return true;
  }
  if (recargaRestante(estado, ator.id, chaveDoBasico(ator, hab.id)) > 0) return recusar('recarga');
  const preparar = !ultimate && modificadorDoArqueiro(ator, hab.id);
  if (preparar && (ator.flechasProntas?.some(f => f.id === hab.id) || ator.miraChuva)) return recusar('ocupado');
  const circ = ultimate ? undefined : pedidoDeCirculo(estado, ctx, ator, hab, alvoPedido, saida); if (circ === true) return true; if (circ) alvoPedido = circ; // D-215: liberar, ou o golpe no círculo
  const perfil = perfilPara(ctx, ator, hab);
  const principal = custoDaHabilidade(ctx, ator, hab);
  const { custoVida, semMana } = principal;
  const segunda = uso?.b && habilidadeDoAtor(ctx, ator, idFormula(uso.b), estado.tick);
  const adicional = segunda && custoDaHabilidade(ctx, ator, segunda);
  const custoMana = principal.custoMana + (adicional?.custoMana ?? 0);
  if (!podePagar(ator, custoMana, custoVida)) return recusar('recurso');
  // Limites de invocação e armadilha do modo: recusa antes de cobrar (§5.6, marco 8A-2).
  if (excedeLimite(estado, ctx, ator, hab.efeitos)) return recusar('limite');
  if (animal) aplicarForma(estado, ctx, ator, animal, saida);
  const origem = celulaOcupada(ator);
  const alcance = tecla?.longe ? Infinity : alcanceDe(ctx, ator, hab, estado.tick);
  if (pressao === 'iniciar') {
    if (substituiBasico) cancelar(ator, estado, 'substituido', saida);
    ator.miraChuva = {
      desdeTick: estado.tick, ticksAteMaximo: Math.max(1, ticksDe(tempoDePreparo(ctx, ator, hab, 1, false, estado.tick))),
      alcance: Math.floor(alcance),
      raio: (hab.tipoArea === 'quadrado' ? hab.raioArea : 0) + ctx.balance.entrega.ceu.raioExtra,
    };
    return true;
  }
  if (pressao === 'soltar' && miraChuva) alvoPedido = pontoDaChuva(estado, ctx, ator, { ...miraChuva, alcance: Math.floor(alcance) });
  alvoPedido = miraDaVariante(estado, ctx, ator, hab, alvoPedido);
  let alvo: Entidade | null = null;
  let celula: Celula | null = null;
  // Em volta de quem conjura (ao redor, aliados) não precisa de alvo: a área sai de onde ele está.
  if (preparar || hab.politicaAlvo === 'proprio' || hab.politicaAlvo === 'aliados' || hab.tipoArea === 'ao_redor') {
    alvo = ator;
  } else if (typeof alvoPedido === 'object') {
    celula = alvoPedido;
  } else {
    alvo = escolherAlvo(estado, ctx, ator, hab, alvoPedido, origem);
  }
  const tele = TELECINESE.get(hab.id);
  const destino = celula ?? alvo;
  if (tele && (!destino || chebyshev(origem,destino) > alcance)) { alvo = null; celula = origem; }
  if (!alvo && !celula) return animal ? true : recusar('sem_alvo');
  // Marco 24: a regra do ritual é do Dízimo; a ultimate que drena sai mesmo com a vida cheia.
  if (!ultimate && hab.efeitos.some((ef) => ef.tipo === 'drenar_invocacao')) {
    // Marco 22 (D-090): sem morto ao alcance, o Dízimo ergue um (se houver vaga) em vez de drenar.
    if (dizimoErgue(estado, ctx, ator)) {
      if (!podeErguerNoDizimo(estado, ctx, ator)) return recusar('sem_invocacao');
    } else if (ator.hp >= ator.hpMax) return recusar('vida_cheia');
  }
  // 07/11/2026 (D-136): sem morto, a Lanças da escuridão não tem de onde sair.
  if (hab.lanca && !hab.lanca.junto && !temMortos(estado, ator)) return recusar('sem_invocacao');
  // Em volta de quem conjura (ao redor, aliados): a mira é a própria célula.
  let mira = hab.tipoArea === 'ao_redor' ? origem : (celula ?? celulaOcupada(alvo as Entidade));
  if (chebyshev(origem, mira) > alcance) {
    // Marco 26 (28/10/2026, D-119): o alvo longe demais dá lugar ao mais próximo no alcance (hostil ou, no suporte,
    // o aliado mais ferido); só a mira numa célula continua sendo recusada.
    const perto = !celula && alvo && alvo !== ator && ator.controlador !== 'ia' ? (deSuporte(hab) ? aliadoMaisFerido(estado, ctx, ator, alcance, origem) : autoAlvo(estado, ctx, ator, alcance, undefined, origem)) : null;
    if (!perto) return animal ? true : recusar('fora_de_alcance');
    alvo = perto;
    mira = celulaOcupada(perto);
    if (!deSuporte(hab)) ator.alvoSelecionado = perto.id;
  }
  // 06/11/2026 (D-135): o básico de projétil contra quem está atrás da parede conta como fora do alcance.
  if (alvo && alvo !== ator && semLinha(estado, ctx, ator, hab, alvo, origem)) {
    const visivel = ator.controlador !== 'ia' ? autoAlvo(estado, ctx, ator, alcance, (e) => !semLinha(estado, ctx, ator, hab, e, origem), origem) : null;
    if (!visivel) return animal ? true : recusar('fora_de_alcance');
    alvo = visivel;
    mira = celulaOcupada(visivel);
    ator.alvoSelecionado = visivel.id;
  }
  // 14/11/2026 (D-171): no meio do deslize próprio, o básico contra o rumo dele espera (viraria o corpo para o alvo e
  // cortaria a animação do salto para trás). No mesmo rumo (o dash até o alvo) e as skills saem na hora: segurar tudo
  // deixava o guerreiro forte demais nas metas.
  if (ehBasico(ator, hab.id) && !andarCabeNoDeslize(ctx, ator, estado.tick, mira.x - origem.x, mira.y - origem.y)) return recusar('movimento');
  const destrocos = tele && recolherDestrocos(estado, ctx, origem, mira, hab.id, tele);
  if (tele && !destrocos) return recusar('sem_destrocos');
  if (ator.miraChuva) ator.miraChuva = null;
  if (substituiBasico && !preparar) cancelar(ator, estado, 'substituido', saida);
  // Marco 24 (D-097): quem ataca olha para o alvo (decide o "pelas costas" de quem bate nele).
  if (mira.x !== origem.x || mira.y !== origem.y) virarPara(ator, mira);
  // Conjuração (§2.7, etapa 3): custo e recarga descontados aqui, com recarga monotônica.
  ator.mana -= custoMana;
  if (!ultimate && ator.bolsa?.barra.includes(hab.id) && !ehBasico(ator, hab.id)) {
    registrarMana(estado, ator, adicional ? [principal, adicional] : [principal], voluntario);
  }
  ator.hp -= custoVida;
  if (semMana) delete ator.classeSemMana;
  // D-223: a recarga da skill de forma começa quando o animal sai (combat/druida/formas.ts).
  if (hab.recargaMs > 0 && !animal) {
    // Marco 27 (D-126): o básico das duas mãos divide a recarga do automático.
    const chave = chaveRecarga(ator.id, chaveDoBasico(ator, hab.id));
    // `ab_recarga` encurta a recarga do ataque básico (até 75%); o perfil, a de qualquer habilidade.
    // Marco 17: a Destreza acima de 10 também encurta o básico (somada ao `ab_recarga`, dentro do mesmo teto).
    // Marco 27 (D-126): sem o arco, o Arqueiro perde parte da cadência da Destreza; o arco de outra classe é lento.
    const reducao = ehBasico(ator, hab.id) ? Math.min(75, bonusAtaqueBasico(ator, estado.tick).recargaPct + reducaoRecargaBasicoPct(ator.atributos, ctx.balance, perfilDestreza(ctx, ator)) * fatorDaVelocidade(ctx, ator) + velocidadeFrenesiPct(ctx, ator, estado.tick)) : 0;
    const cadencia = ehBasico(ator, hab.id) ? 1 + efeitosDeEstiloDe(ctx, ator).cadencia : 1;
    const ms = (hab.recargaMs * (1 - reducao / 100) * (1 + perfil.recargaPct / 100) * (1 + recargaDoBasicoPct(ctx, ator, hab) / 100) * fatoresDoPrimordial(ctx, ator, hab).recarga) / cadencia;
    // 07/11/2026 (D-136): a skill com cargas acumula usos (combat/cargas.ts).
    registrarRecarga(estado, chave, ms, hab);
    if (hab.circulo) rearmarCirculo(estado, ctx, chave); // Marco 60 (D-215): o segundo aperto libera; a recarga cheia vem depois.
  }
  if (preparar) return armarFlecha(estado, ator, hab, custoMana, custoVida, saida);
  // Marco 15: na dificuldade fácil, os golpes de quem não é do lado do jogador avisam mais cedo.
  const avisoExtra = ladoDoJogador(estado, ator) ? 0 : fatoresDoMundo(estado, ctx).avisoExtraMs;
  // 08/11/2026 (D-141): a skill do guerreiro logo depois do básico carrega (e chega, fora o voo do projétil) mais rápido.
  const pressa = encadeioDoGuerreiro(estado, ctx, ator, hab);
  // Marco 40 (13/11/2026, D-163): o combo assinado que sai sem conjuração.
  // 14/11/2026 (D-171): o Arqueiro conjura as skills mais rápido (menos que o encadeio do guerreiro).
  // Marco 59 (06/12/2026, D-214): a ultimate conjura no tempo dela (o espetáculo tem no mínimo 2 s; nada o encurta).
  // 13/12/2026: na Forma Primordial, as skills comuns saem na hora.
  const suprema = ultimate || hab.tags.includes('ultimate');
  const instantanea = pressao === 'soltar' || comumNoPrimordial(ctx, ator, hab) ||
    (!suprema && !ehBasico(ator, hab.id) && fatorDeConjuracaoDoCombo(estado, ctx, ator, hab) === 0);
  const preparo = tempoDePreparo(ctx, ator, hab, pressa, suprema, estado.tick) * (uso && (ator.retorta?.pressao ?? 0) >= 31 ? 0.8 : 1);
  const lancamentoTick = estado.tick + (instantanea ? 0 : ticksDe(preparo + avisoExtra / (suprema ? 1 : pressa)));
  // D-171: a skill fora da classe enche a Mira firme.
  if (!ultimate) adiantarMiraPorSkill(ctx, ator, hab.id, ehBasico(ator, hab.id), estado.tick);
  // D-164: atacar tira o bônus de viagem do movimento da classe.
  aoAgir(estado, ctx, ator, hab, saida);
  const viagem =
    hab.politicaImpacto === 'projetil' ? ticksDe((Math.hypot(mira.x - origem.x, mira.y - origem.y) / hab.velocidadeProjetil) * 1000) : 0;
  if (ehBasico(ator, hab.id)) ator.ultimoBasicoTick = estado.tick;
  // Áreas fixam a mira. Canais dirigidos mantêm o alvo para recalcular cada pulso.
  const canal = hab.entrega?.cadencia === 'feixe' || hab.entrega?.cadencia === 'rajada';
  const fixa = hab.id === 'fragmentos_fogo' || (hab.politicaImpacto === 'area' && !(canal && hab.politicaAlvo === 'hostil'));
  const alvoId = fixa ? null : (alvo?.id ?? null);
  ator.acao = {
    ...(uso && { uso }),
    ...(destrocos && { destrocos }),
    ...(preparaGiro(ator, hab) && { preparaGiro: true }),
    acaoId: novoId(estado),
    ...(hab.id === ator.armas?.secundario && (hab.id !== ator.ataqueBasico || (ator.armas.contador+1) % ctx.balance.armas.secundariaACada === 0) && { maoSecundaria: true }),
    habilidadeId: hab.id,
    chave: hab.chave,
    alvoId,
    alvoX: mira.x,
    alvoY: mira.y,
    inicioTick: estado.tick,
    lancamentoTick,
    impactoPrevistoTick: lancamentoTick + viagem,
  };
  if (!hab.daHorda && !ehBasico(ator, hab.id) && participaDeCombo(ctx, ator, hab.id)) {
    const previa = prepararSequencia(estado, ctx, clonarEntidade(ator), hab, ator.acao.acaoId, alvo, mira);
    if (previa.raioArea !== hab.raioArea) ator.acao.raioCombo = previa.raioArea;
  }
  // Diagnóstico (18/10/2026): registra o custo real, inclusive de ações canceladas depois da cobrança.
  if (ator.tecno?.maquina) aoIniciarGolpeDaMaquina(estado, ctx, ator, hab.id);
  saida.push({ t: 'acaoIniciada', tick: estado.tick, atorId: ator.id, ...ator.acao, custoMana, custoVida, ...(hab.variacao?.multiplosACada && multiplosDaVez(ator, hab)?.quantidade === 3 && { preparaOrbital: true }) });
  return true;
}
/**
 * 08/11/2026 (D-141): quanto mais rápido a skill do guerreiro sai (1 = normal): a que começa até `encadeioMs` depois do
 * início do básico tem a preparação e o golpe `encadeioVelocidade` vezes mais rápidos.
 */
export function encadeioDoGuerreiro(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade): number {
  const r = ctx.balance.ajustesClasses.guerreiro;
  if (ator.invocacao || classeDe(ator) !== 'guerreiro' || ehBasico(ator, hab.id) || ator.ultimoBasicoTick === undefined) return 1;
  return estado.tick - ator.ultimoBasicoTick <= ticksDe(r.encadeioMs) ? Math.max(1, r.encadeioVelocidade) : 1;
}
function escolherAlvo(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  ator: Entidade,
  hab: Habilidade,
  pedido: EntidadeId | undefined,
  origem: Celula,
): Entidade | null {
  const alcance = alcanceDe(ctx, ator, hab, estado.tick);
  if (pedido) {
    // O pedido explícito vale mesmo fora do alcance (a validação recusa).
    const e = buscarEntidade(estado, pedido);
    if (e && alvoValido(estado, ctx, ator, e, hab)) return e;
  }
  // 09/11/2026 (D-144): sem pedido, o suporte de alvo único do jogador vai nele mesmo (o aliado vem pedido pela
  // interface: Shift ou o aliado tocado antes); a IA segue no aliado mais ferido.
  if (deSuporte(hab)) return ator.controlador === 'ia' ? aliadoMaisFerido(estado, ctx, ator, alcance, origem) : ator;
  // Ajuste de 15/10/2026 (D-065): travado, a habilidade vai no travado mesmo fora do alcance (a validação recusa),
  // nunca em outro; destravado, o hostil escolhido pelo auto-alvo passa a ser o selecionado (o anel acompanha).
  const atual = alvoAtual(estado, ctx, ator);
  if (atual && (ator.alvoTravado || chebyshev(origem, celulaOcupada(atual)) <= alcance)) return atual;
  if (ator.alvoTravado && ator.alvoSelecionado) return null;
  const novo = autoAlvo(estado, ctx, ator, alcance, undefined, origem);
  if (novo) ator.alvoSelecionado = novo.id;
  return novo;
}
function cancelar(ator: Entidade, estado: EstadoJogo, motivo: MotivoCancelamento, saida: EventoSimulacao[]): void {
  if (!ator.acao) return;
  saida.push({ t: 'acaoCancelada', tick: estado.tick, acaoId: ator.acao.acaoId, atorId: ator.id, motivo });
  ator.acao = null;
}
/** D-094. Fases vencidas saem antes das conjurações no alvo ou célula guardada, sem novo custo, recarga, combo ou ganchos de uso. */
function processarFases(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  for (const f of fasesVencidas(estado)) {
    const ator = buscarEntidade(estado, f.atorId);
    const lida = ator && vivo(ator) ? resolverHabilidade(ctx, f.chave) : undefined;
    if (!ator || !lida) continue;
    const hab = habDaFaseDoCirculo(lida, f), antes = estado.fases?.length ?? 0; // D-215: a ultimate solta de um círculo.
    if (f.pulso) {
      pulsarFenomeno(estado, ctx, ator, hab, f, f.pulso, saida);
      continue;
    }
    const alvo = f.alvoId === null ? null : buscarEntidade(estado, f.alvoId);
    const valido = alvo && vivo(alvo) ? alvo : null;
    const mira = valido && hab.politicaImpacto !== 'area' ? celulaOcupada(valido) : { x: f.x, y: f.y };
    // Marco 25 (D-102): o golpe do falcão que chegou ao alvo é o lançamento completo da ação (só adiado).
    const origem = f.origemX !== undefined && f.origemY !== undefined ? { x: f.origemX, y: f.origemY } : undefined;
    if (f.acaoId !== undefined) lancar(estado, ctx, ator, hab, f.acaoId, mira, valido, saida, false, true, origem);
    else lancar(estado, ctx, ator, hab, novoId(estado), mira, valido, saida, true, false, origem);
    herdarDoCirculo(estado, ator, antes, f);
  }
}
/** Etapa 3 do tick: conjurações em curso — interrupção e lançamento. */
export function processarAcoes(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  processarFases(estado, ctx, saida);
  for (const ator of ordemRotativa(estado.entidades, estado.tick)) {
    if (ator.retornoCelestial) expirarRetorno(ator, estado.tick, saida);
    if (ator.fortaleza) processarFortaleza(estado, ator, saida);
    if (ator.flechasProntas) limparPreparo(ator);
    if (ator.miraChuva) {
      const hab = habilidadeDoAtor(ctx, ator, 'chuva_de_flechas', estado.tick);
      if (!hab || !vivo(ator) || acaoBloqueada(ator, estado.tick, hab.tipoAtaque)) ator.miraChuva = null;
      else {
        const alcance = Math.floor(alcanceDe(ctx, ator, hab, estado.tick));
        if (alcance !== ator.miraChuva.alcance) ator.miraChuva = { ...ator.miraChuva, alcance };
      }
    }
    if (ator.paralelo) {
      const magia = ator.acao;
      ator.acao = ator.paralelo;
      processarUma(estado, ctx, ator, saida);
      guardarParalelo(ator);
      ator.acao = magia;
    }
    processarUma(estado, ctx, ator, saida);
  }
}
function guardarParalelo(ator: Entidade) {
  if (ator.acao) ator.paralelo = ator.acao;
  else delete ator.paralelo;
}
function processarUma(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, saida: EventoSimulacao[]) {
  const a = ator.acao;
  if (!a) return;
  const hab = resolverHabilidade(ctx, a.chave);
  if (!hab || !vivo(ator)) {
    cancelar(ator, estado, 'morte', saida);
    return;
  }
  if (hab.interrupcao === 'interrompivel' && acaoBloqueada(ator, estado.tick, hab.tipoAtaque)) {
    cancelar(ator, estado, 'interrompido', saida);
    return;
  }
  const alvo = a.alvoId === null ? null : buscarEntidade(estado, a.alvoId);
  if (a.alvoId !== null && a.alvoId !== ator.id && (!alvo || !alvoValido(estado, ctx, ator, alvo, hab))) {
    cancelar(ator, estado, 'alvo_invalido', saida);
    return;
  }
  if (estado.tick < a.lancamentoTick || reter(ator, hab, estado.tick)) return;
  ator.acao = null;
  // Marco 25 (D-102): o golpe do falcão sai quando ele chega ao alvo; o dono já fica livre.
  if (hab.politicaImpacto === 'contato' && a.impactoPrevistoTick > a.lancamentoTick) {
    (estado.fases ??= []).push({ atorId: ator.id, chave: a.chave, alvoId: a.alvoId, x: a.alvoX, y: a.alvoY, tick: a.impactoPrevistoTick, acaoId: a.acaoId });
    return;
  }
  lancar(estado, ctx, ator, hab, a.acaoId, { x: a.alvoX, y: a.alvoY }, alvo ?? null, saida, false, false, undefined, a.destrocos, a.uso);
}
/** 14/11/2026 (D-164): nada quem está na água e não está no ar (voo, salto) nem na tirolesa. D-223: o Druida-sapo luta nadando. */
const nadando = (ctx: ContextoSimulacao, e: Entidade): boolean => tipoEm(ctx.fase, e.x, e.y) === 'agua' && !noAr(e) && !naTirolesa(e) && !formaNada(ctx, e);
// A ponta e o básico compartilham as regras de estilo, progressão e combos. Só o básico cria o projétil.
function prepararLancamento(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, habilidadeBase: Habilidade,
  acaoId: number, mira: Celula, alvo: Entidade | null, saida: EventoSimulacao[], daFase: boolean, falcaoChegou: boolean, uso?: Uso) {
  // Marco 40 (13/11/2026, D-161): a área ampliada e o eco (os estados das leituras de estilo) mudam a magia de agora.
  if (nadando(ctx, ator) && !deSuporte(habilidadeBase)) return;
  if (habilidadeBase.formulaDano) ator.efeitos = ator.efeitos.filter((f) => f.tipo !== 'veu_noturno');
  if (habilidadeBase.daHorda) {
    const dono = ator.invocacao && buscarEntidade(estado, ator.invocacao.donoId);
    if (!dono || !vivo(dono) || !consumirAtaque(ator, acaoId)) return;
    const { atributos, fator, adicional } = poderDaHorda(ctx, ator, dono);
    const fonte = fonteDaHabilidade({ ...ator, atributos }, ctx, estado.tick, habilidadeBase);
    fonte.bonusAtributo += adicional;
    fonte.multDano *= fator;
    return { hab: habilidadeBase, fonte, tecnica: undefined, combo: null, multiplos: undefined };
  }
  const poderes = daFase ? undefined : lancarEstilo(estado, ctx, ator, habilidadeBase, acaoId, saida);
  const lida = comBuffsDeLeitura(ator, daFase ? habilidadeBase : basicoElemental(estado, ctx, ator, basicoComVariacao(estado, ator, prepararSequencia(estado, ctx, ator, habilidadeBase, acaoId, alvo, mira)), ehBasico(ator, habilidadeBase.id)), estado.tick);
  // Marco 40 (13/11/2026, D-163): o combo de papel (a skill anterior de um papel, esta de outro) muda esta.
  const semPapel = daFase || ehBasico(ator, lida.id) || !!(uso?.b || uso?.beber || uso?.aliado);
  const combo = uso && !semPapel ? comboFormula(estado, ctx, ator, lida.id) : null;
  if (uso && semPapel) delete ator.ultimaDePapel;
  const habLida = semPapel ? lida : comCombosDoLancamento(estado, ctx, ator, lida, alvo, mira, saida);
  const tecnica = poderes ? lancarTecnica({ estado, ctx, e: ator, acaoId, saida }, habLida, poderes, mira) : undefined;
  if (tecnica?.substitui) return;
  const hab = tecnica?.h ?? habLida;
  if (hab.formulaDano && !consumirAtaque(ator, acaoId)) return;
  // 04/11/2026 (D-132): atacar de longe deixa um pouco lento, mais quanto mais longe está o alvo.
  if (!daFase && !falcaoChegou && hab.formulaDano && hab.politicaAlvo === 'hostil') aplicarRecuoDeDistancia(ator, mira, estado.tick, ctx);
  const multiplos = multiplosDaVez(ator, hab);
  if (!daFase && hab.variacao?.giroACada && habilidadeBase.politicaImpacto !== 'area' && hab.politicaImpacto === 'area') {
    saida.push({ t: 'variacaoDeArma', tick: estado.tick, fonteId: ator.id, variacao: 'giro', ...celulaOcupada(ator) });
  }
  if (!daFase) contarBasico(ator, hab.id);
  let fonte = daFase ? fonteDaHabilidade(ator, ctx, estado.tick, hab) : comCombo(fonteDaHabilidade(ator, ctx, estado.tick, hab), fazerCombo(estado, ctx, ator, hab, alvo, mira, saida, false));
  fonte = fonteDaTecnomagia(estado, ctx, ator, hab, fonte, daFase, (quem) => fonteDaHabilidade(quem, ctx, estado.tick, hab)); // D-236
  if (tecnica?.variante) fonte.varianteEstilo = tecnica.variante;
  if (poderes?.length) fonte.poderesEstilo = poderes;
  // Marco 24 (D-095): o crítico garantido (Presságio) sai no próximo golpe; a sobrecarga sai na magia que fortaleceu.
  if (hab.formulaDano) {
    const tick = estado.tick;
    if (ator.efeitos.some((f) => f.ateTick > tick && REGISTRO_EFEITOS[f.tipo].criticoGarantido)) fonte = { ...fonte, d20Minimo: 20 };
    // Marco 27 (D-126): a riposta da Rapieira (levou um golpe há pouco) deixa o básico crítico.
    if (consumirRiposta(estado, ator, hab)) {
      fonte = { ...fonte, d20Minimo: 20 };
      saida.push({ t: 'variacaoDeArma', tick, fonteId: ator.id, variacao: 'riposta', ...celulaOcupada(ator) });
    }
    ator.efeitos = ator.efeitos.filter((f) => !(REGISTRO_EFEITOS[f.tipo].criticoGarantido || REGISTRO_EFEITOS[f.tipo].someAoLancar === hab.tipoAtaque));
  }
  if (!daFase) {
    dispararGanchosDe(estado, ctx, ator, 'aoUsarHabilidade', { outro: alvo, hab }, saida);
    if (ator.bolsa && !ehBasico(ator, hab.id)) { registrarUsoDaSkill(ctx, ator.bolsa, hab, estado.tick); compreenderPorUso(ctx, ator, hab); } // D-212
    // Marco 46 (D-189): as botas que aceleram ao usar o elemento (o básico não conta, como no vínculo).
    if (ator.bolsa && !ehBasico(ator, hab.id)) aoUsarHabilidadeDasPecas(estado, ctx, ator, hab, saida);
    // Marco 24 (D-096): a anterior fica para as sinergias de sequência.
    if (ator.ultimaHabilidade) ator.habilidadeAnterior = { id: ator.ultimaHabilidade.id, tick: ator.ultimaHabilidade.tick };
    ator.ultimaHabilidade = { id: hab.id, chave: hab.chave, tick: estado.tick, alvoId: alvo?.id ?? null };
    if (!semPapel) ator.ultimaDePapel = { id: hab.id, papel: papelDe(hab), tick: estado.tick, alvoId: alvo?.id ?? null, atingidos: 0, abateu: false, alvos: [], miraX: mira.x, miraY: mira.y };
    // Marco 27 (D-126): o tomo de outra classe deixa o próximo básico com o elemento da skill.
    aoUsarSkill(estado, ctx, ator, hab);
    // Marco 22 (D-089): a magia de fogo, gelo ou raio troca a encarnação do Mago.
    const encarnadoAntes = ator.encarnacao;
    const trocou = encarnar(ctx, ator, hab, estado.tick);
    if (trocou) {
      if (encarnadoAntes) ressonanciaArcana(estado, ctx, ator, encarnadoAntes, hab, fonte, acaoId, saida);
      saida.push({ t: 'encarnou', tick: estado.tick, id: ator.id, elemento: ator.encarnacao ?? 'fogo', ...(ator.encarnacaoDupla && { dupla: ator.encarnacaoDupla }) });
      // Marco 24 (D-094): trocar de encarnação enche a ultimate (no máximo uma vez a cada 4 s).
      cargaDaClasse(ctx, ator, 'encarnacao', estado.tick, saida);
    }
    // 09/11/2026 (D-143): a skill recomeça a carga elemental; o básico descarrega metade do que falta.
    // Marco 62 (13/12/2026, D-225): a magia do elemento enche a sobrecarga; cheia, o básico a descarrega no alvo.
    const descarregou = aoAgirComSobrecarga(estado, ctx, ator, hab, ehBasico(ator, hab.id), trocou, alvo ?? mira, saida);
    if (encarnadoAntes && !descarregou) aoAgirEncarnado(ctx, ator, ehBasico(ator, hab.id), estado.tick);
  }
  return { hab, fonte, tecnica, combo, multiplos };
}
function efeitosNoDisparo(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, hab: Habilidade,
  acaoId: number, partida: Celula, alvo: Entidade | null, mira: Celula, saida: EventoSimulacao[]) {
  // Efeitos de lançamento (armadilha, invocação): uma vez, sobre quem conjura, na célula mirada. D-125: o avanço e o
  // teleporte de quem conjura também (antes, só saíam a cada alvo atingido: sem ninguém na linha, nada de avanço).
  for (const ef of hab.efeitos) {
    const desloca = ef.em === 'conjurador' && REGISTRO_EFEITOS[ef.tipo].deslocaConjurador;
    if ((!REGISTRO_EFEITOS[ef.tipo].aoLancar || chegaDepois(hab, ef)) && !desloca && !ehRetorno(ef)) continue; // D-212: o portador solta na chegada
    // Marco 24: a fase guarda o alvo da ação (o resto do lançamento cai em quem conjura, na célula mirada).
    // `em: conjurador` guarda a célula de onde quem lançou saiu (o eco do Piscar); a fase herda as variantes de agora.
    if (REGISTRO_EFEITOS[ef.tipo].fluxo === 'fase' && ef.ref) agendarFase(estado, ator, chaveDoAtor(ctx, ator, ef.ref, estado.tick), ef.em === 'conjurador' ? celulaOcupada(ator) : (alvo ?? mira), ef.duracaoMs);
    // D-125: quem avança sobre um alvo vai até onde ele está agora (ele pode ter andado durante a conjuração).
    // Marco 40 (13/11/2026, D-161): o retorno de quem conjura guarda a célula de partida (a Investida do Duelista).
    else if (ehRetorno(ef)) aplicarEfeito(estado, ctx, ator, ef, { habilidadeId: hab.id, id: ator.id, x: partida.x, y: partida.y }, mira, saida);
    else aplicarEfeito(estado, ctx, ator, ef, { habilidadeId: hab.id, id: ator.id, x: ator.x, y: ator.y, ...(desloca && { acaoId }), ...(REGISTRO_EFEITOS[ef.tipo].fluxo === 'invocar' && { invocadora: hab }) }, desloca && alvo && alvo !== ator && vivo(alvo) ? celulaOcupada(alvo) : mira, saida);
  }
}
function lancar(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  ator: Entidade,
  habilidadeBase: Habilidade,
  acaoId: number,
  mira: Celula,
  alvo: Entidade | null,
  saida: EventoSimulacao[],
  /** Marco 24: lançada por uma fase (sem combo, ganchos de uso nem encarnação). */
  daFase = false,
  /** Marco 25 (D-102): o golpe do falcão que chegou ao alvo — o alcance já valeu na conjuração; o dono pode ter andado. */
  falcaoChegou = false,
  /** 07/11/2026 (D-136): de onde o tiro sai (o círculo no ar do Dardo funesto, parado onde foi conjurado). */
  origemFixa?: Celula,
  destrocos?: readonly OrigemDeDestrocos[],
  uso?: Uso,
): void {
  // D-136. O disparo adiado guarda a origem e o alcance da conjuração.
  if (!daFase && !falcaoChegou && (habilidadeBase.disparoMs ?? 0) > 0 && habilidadeBase.politicaImpacto === 'projetil') {
    agendarFase(estado, ator, habilidadeBase.chave, alvo ?? mira, habilidadeBase.disparoMs ?? 0);
    const f = estado.fases?.at(-1);
    if (f) Object.assign(f, { acaoId, origemX: ator.x, origemY: ator.y });
    return;
  }
  const naZona = daFase ? null : golpeNaZona(estado, ctx, ator, habilidadeBase); // D-236
  if (naZona) { ({ hab: habilidadeBase, mira } = naZona); alvo = null; }
  const usoAtual = prepararLancamento(estado, ctx, ator, habilidadeBase, acaoId, mira, alvo, saida, daFase, falcaoChegou, uso);
  if (!usoAtual) return;
  const { hab, fonte, tecnica, combo, multiplos } = usoAtual;
  if (!daFase) lancamentoDoMago(estado, ctx, ator, hab, acaoId, fonte, mira, saida);
  if (TELECINESE.has(hab.id)) {
    if (destrocos) lancarDestrocos(estado, ctx, ator, hab, acaoId, fonte, mira, destrocos, alcanceDe(ctx,ator,hab,estado.tick));
    return;
  }
  if (lancarTecnomagia(estado, ctx, ator, hab, mira, alvo, saida, daFase)) return; // D-236
  if (!daFase && iniciarUltimateAlquimica(estado, ctx, ator, hab, fonte, mira, saida)) return;
  if (!daFase && lancarFormula(estado, ctx, ator, hab, fonte, mira, saida, uso, combo)) return;
  if (!daFase && aoLancarNoCirculo(estado, ctx, ator, hab, fonte, mira, saida)) return; // Marco 60 (D-215): inscreve, ou alimenta o círculo.
  const basico = ehBasico(ator, hab.id) ? bonusAtaqueBasico(ator, estado.tick) : null;
  const alcance = alcanceDe(ctx, ator, hab, estado.tick);
  const pronta = basico && !daFase && !contraSi(ator, estado.tick) ? ator.flechasProntas : undefined;
  const ponta = pronta && prepararPonta(estado, ctx, ator, pronta, acaoId, fonte, alvo, mira, saida, emMovimento(ator),
    (h, id, primeira) => {
      if (!primeira) return { hab: h, fonte: fonteDaHabilidade(ator, ctx, estado.tick, h) };
      const ponto = alvo ? celulaOcupada(alvo) : mira;
      const usoFlecha = prepararLancamento(estado, ctx, ator, h, id, ponto, alvo, saida, false, true);
      if (usoFlecha) efeitosNoDisparo(estado, ctx, ator, usoFlecha.hab, id, celulaOcupada(ator), alvo, ponto, saida);
      return usoFlecha;
    });
  const base = { acaoId, fonte, hab, mira, ...(basico && basico.dano > 0 && { danoExtra: basico.dano }) };
  // Marco 26 (29/10/2026, D-125): a célula de onde a habilidade sai, antes de quem conjura avançar.
  const partida = origemFixa ?? celulaOcupada(ator);
  if (tecnica?.eco) aplicarImpacto(estado, ctx, tecnica.eco, { ...base, acaoId: novoId(estado), indice: 0, secundario: true,
    hab: { ...hab, efeitos: [] }, fonte: { ...fonte, multDano: fonte.multDano * 0.25 }, mira: celulaOcupada(tecnica.eco) }, saida);
  if (hab.politicaImpacto !== 'area' && (ctx.conteudo.definicoes.get(hab.id)?.interna || hab.tags.includes('ultimate'))) {
    saida.push({ t: 'faseLancada', tick: estado.tick, acaoId, fonteId: ator.id, habilidadeId: hab.id, chave: hab.chave, origem: partida, mira, celulas: hab.politicaImpacto === 'proprio' ? [partida] : [] });
  }
  if (hab.fenomeno) {
    if (contraSi(ator, estado.tick) && !deSuporte(hab)) aplicarImpacto(estado, ctx, ator, { ...base, indice: 0 }, saida);
    else iniciarFenomeno(estado, ctx, ator, hab, base, alvo, mira, alcance, saida);
  } else efeitosNoDisparo(estado, ctx, ator, hab, acaoId, partida, alvo, mira, saida);
  if (hab.ritual && !daFase && !contraSi(ator, estado.tick)) iniciarRitual(estado, ctx, ator, hab, fonte, acaoId, partida, mira, alcance, saida);
  if (hab.fenomeno) return;
  if (hab.id === 'lanca_errante') return; // O impacto só acontece quando a lança alcança a vítima.
  // Marco 27 (D-126): o solo amaldiçoado (Necromante) e a runa (Mago) caem sob o alvo e pulsam (combat/solos.ts).
  if (hab.variacao?.solo) {
    lancarSolo(estado, ator, hab, acaoId, fonte, alvo, mira, saida);
    return;
  }
  // Marco 27 (D-126): o tiro carregado do Arqueiro por uma arma corpo a corpo vira uma linha com o alcance multiplicado,
  // que atravessa todos com o crítico garantido (a passiva da classe vale em qualquer arma).
  if (basico && !daFase && alvo && alvo !== ator && hab.politicaImpacto !== 'projetil' && consumirMira(ctx, ator, estado.tick)) {
    saida.push({ t: 'tiroCarregado', tick: estado.tick, id: ator.id });
    cargaDaClasse(ctx, ator, 'miraFirme', estado.tick, saida);
    const cheia = { ...fonte, d20Minimo: Math.max(fonte.d20Minimo ?? 0, ctx.balance.ajustesClasses.arqueiro.mira.d20Minimo) };
    const linha = celulasDaLinha(partida, celulaOcupada(alvo), Math.round(alcanceCarregado(ctx, ator, alcance) * ctx.balance.armas.carregadoAlcanceMult), ctx.fase);
    alvosDaForma(estado, ctx, ator, hab, linha).forEach((e, indice) => {
      aplicarImpacto(estado, ctx, e, { ...base, fonte: cheia, indice, secundario: indice > 0 }, saida);
      if (ponta) impactoDaPonta(estado, ctx, ator, e, ponta, indice, saida);
    });
    return;
  }
  // 07/11/2026 (D-136): a Lanças da escuridão sai dos mortos do Necromante, não de quem conjura.
  if (hab.lanca) {
    lancasDosMortos(estado, ctx, ator, hab, base, saida);
    // 08/11/2026 (D-137): com `junto` (o Juízo das trevas), o impacto normal vem depois das lanças.
    if (!hab.lanca.junto) return;
  }
  // Marco 49 (D-195): o iludido mira em si mesmo — a skill ofensiva cai nele (o jogador também: seleciona a si mesmo).
  if (contraSi(ator, estado.tick) && !deSuporte(hab)) {
    aplicarImpacto(estado, ctx, ator, { ...base, indice: 0 }, saida);
    return;
  }
  // Marco 49 (21/11/2026, D-194): a entrega em sete eixos (combat/entrega/) assume o lançamento.
  if (hab.id === 'chuva_de_flechas') base.fonte = { ...fonte, multDano: fonte.multDano * forcaDaChuva(partida, mira, alcance) };
  if (hab.id === 'rastro_fogo') {
    aplicarEfeito(estado, ctx, ator, construirEfeito('rastro_dano', { valor: 3, duracaoMs: 3500 }), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: hab.id }, null, saida);
  }
  if (hab.entrega && lancarEntrega(estado, ctx, ator, hab, base, partida, alvo, mira, saida)) return;
  if (elementoDoCenario(ctx, hab) === 'terra' && (hab.politicaImpacto === 'proprio' || hab.politicaImpacto === 'contato') && !hab.efeitos.some(ef => ef.tipo === 'muralha_pedra')) {
    moldarTerra(estado, ctx, ator, hab.id, acaoId, mira);
  }
  switch (hab.politicaImpacto) {
    case 'proprio':
      aplicarImpacto(estado, ctx, ator, { ...base, indice: 0 }, saida);
      break;
    case 'contato': {
      if (!alvo && hab.politicaAlvo === 'hostil') alvo = arvoreNaMira(estado, ctx, ator, mira);
      if (!alvo) {
        quebrarEm(estado, ctx, [mira], ator, saida, elementoDoCenario(ctx, hab));
        break;
      }
      const origem = celulaOcupada(ator);
      if (!falcaoChegou && chebyshev(origem, celulaOcupada(alvo)) > alcance) {
        saida.push({ t: 'esquivou', tick: estado.tick, acaoId, atorId: ator.id, alvoId: alvo.id });
        break;
      }
      const saltos = quantidadeDeSaltos(hab, alvo, estado.tick, ator, ctx);
      aplicarImpacto(estado, ctx, alvo, { ...base, indice: 0 }, saida);
      if (ponta) impactoDaPonta(estado, ctx, ator, alvo, ponta, 0, saida);
      const principal = alvo.id;
      const atingidos = [principal];
      const extras = basico?.alvosExtras ?? 0;
      if (extras > 0) {
        const perto = (e: Entidade) => chebyshev(origem, celulaOcupada(e));
        estado.entidades
          .filter((e) => e.id !== principal && alvoOfensivoValido(estado, ctx, ator, e) && perto(e) <= alcance)
          .sort((a, b) => perto(a) - perto(b) || (a.id < b.id ? -1 : 1))
          .slice(0, extras)
          .forEach((e, i) => {
            aplicarImpacto(estado, ctx, e, { ...base, indice: i + 1 }, saida);
            atingidos.push(e.id);
          });
      }
      if (saltos > 0) saltar(estado, ctx, ator, hab, alvo, saltos, base, atingidos, saida);
      break;
    }
    case 'area':
      impactoEmArea(estado, ctx, ator, hab, base, partida, mira, saida).forEach((o, i) => {
        if (ponta) impactoDaPonta(estado, ctx, ator, o, ponta, i, saida);
      });
      break;
    case 'projetil': {
      // Mira na célula do alvo no lançamento; daí em diante segue em linha reta e pode ser esquivado.
      // Marco 22 (D-089): com a Mira firme cheia, o tiro sai carregado (crítico garantido, atravessa, alcance máximo).
      const carregado = consumirMira(ctx, ator, estado.tick);
      if (carregado) {
        saida.push({ t: 'tiroCarregado', tick: estado.tick, id: ator.id });
        cargaDaClasse(ctx, ator, 'miraFirme', estado.tick, saida);
      }
      const fonteTiro = carregado ? { ...fonte, d20Minimo: Math.max(fonte.d20Minimo ?? 0, ctx.balance.ajustesClasses.arqueiro.mira.d20Minimo) } : fonte;
      // Marco 27 (D-126): a variação pode lançar vários (leque, salva, imagem); cada um leva o que vale para o tiro.
      const tiros = lancarProjetil(estado, ator, hab, acaoId, fonteTiro, alvo ? celulaOcupada(alvo) : mira, saida, partida, carregado ? { alcance: alcanceCarregado(ctx, ator, alcance) } : null, multiplos);
      const principal = tiros[0];
      if (ponta && principal) {
        principal.pontaArqueiro = ponta;
        if (ponta.pontas.some(p => p.id === 'flecha_perfurante')) {
          principal.atravessa = true;
          principal.restante = Math.max(principal.restante, alcance + 0.5);
        }
      }
      if (ator.preset === 'bobinadora' && ator.criatura?.plantada && hab.id === 'raio_em_cadeia') {
        ator.criatura.repeticao = { origem: { x: partida.x, y: partida.y }, mira: celulaOcupada(alvo ?? mira), tick: estado.tick + ticksDe(1250) };
      }
      // Marco 24 (D-096): a ressonância Engenhoso faz o projétil mágico atravessar.
      const atravessa = hab.tipoAtaque === 'magico' && ator.bolsa ? passivosDe(ctx, ator).atravessaMagico : 0;
      for (const tiro of tiros) {
        // Marco 24 (D-095): a sintonia do Arqueiro marca o tiro cheio (mágico, ricochetes, invisível).
        if (carregado) prepararTiroCheio(ctx, ator, tiro, estado.tick);
        if (atravessa > 0) tiro.perfuraExtra = Math.max(tiro.perfuraExtra ?? 0, atravessa);
      }
      break;
    }
  }
}
/**
 * Básico automático (§2.7) a cada 250 ms contra o alvo selecionado no alcance ou o perseguidor mais próximo.
 * Ajuste de 15/10/2026 (D-065): o alvo escolhido fica selecionado (não troca a cada golpe); travado, só ele —
 * fora do alcance, o automático espera em vez de bater em outro.
 */
export function processarAutoAtaque(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  if (estado.tick % Math.max(1, ticksDe(ctx.balance.combate.autoAtaqueMs)) !== 0) return;
  for (const ator of ordemRotativa(estado.entidades, estado.tick)) {
    if (ator.bonecoAte || ator.quedaPortal || ator.sono || emViagem(ator, estado.tick) || ator.movimentoClasse?.modo?.astral || !ator.autoAtaque || !vivo(ator) || ator.paralelo || (ator.acao && !simultaneo(ator, estado.tick)) || ator.canal || ator.miraChuva || nadando(ctx, ator)) continue;
    if (ctx.modo.acampamento && dentroDoAcampamento(estado, ator)) continue;
    const hab = habilidadeDoAtor(ctx, ator, basicoDeAgora(ctx, ator));
    if (!hab || motivoDoMovimento(ator) || recargaRestante(estado, ator.id, ator.ataqueBasico) > 0 || acaoBloqueada(ator, estado.tick, hab.tipoAtaque)) {
      continue;
    }
    const alcance = alcanceDe(ctx, ator, hab, estado.tick);
    const circulo = celulaDoCirculoMirado(estado, ctx, ator); if (circulo) { if (chebyshev(celulaOcupada(ator), circulo) <= alcance) iniciarAcao(estado, ctx, ator, ator.ataqueBasico, circulo, saida); continue; } // D-215
    const atual = alvoAtual(estado, ctx, ator);
    // 06/11/2026 (D-135): atrás da parede, o alvo do básico de projétil está fora do alcance.
    const noAlcance = !!atual && chebyshev(celulaOcupada(ator), celulaOcupada(atual)) <= alcance && !semLinha(estado, ctx, ator, hab, atual);
    if (ator.alvoTravado && ator.alvoSelecionado) {
      if (atual && noAlcance) iniciarAcao(estado, ctx, ator, ator.ataqueBasico, atual.id, saida);
      continue;
    }
    const alvo = atual && noAlcance ? atual : autoAlvo(estado, ctx, ator, alcance, (e) => e.ia?.modo === 'perseguindo' && e.ia.alvoId === ator.id && !semLinha(estado, ctx, ator, hab, e));
    if (!alvo) continue;
    ator.alvoSelecionado = alvo.id;
    iniciarAcao(estado, ctx, ator, ator.ataqueBasico, alvo.id, saida);
  }
}
/**
 * Marco 24 (24/10/2026, D-094): a ultimate do par nas teclas 1 e 2. Recusada sem par ou com o medidor abaixo do
 * máximo; no mais, segue as regras de qualquer habilidade (alvo, alcance, ocupado). Começar zera o medidor.
 */
export function usarUltimate(estado: EstadoJogo, ctx: ContextoSimulacao, ator: Entidade, alvo: EntidadeId | Celula | undefined, saida: EventoSimulacao[]): boolean {
  if (teclaDaUltimate(estado, ctx, ator, saida)) return false; // D-236: a máquina que já existe (sair, chamar, desistir).
  const u = ultimateDe(ctx, ator);
  const recusa = !u ? 'sem_ultimate' : !medidorCheio(ctx, ator) ? 'sem_carga' : null;
  if (recusa || !u) {
    saida.push({ t: 'acaoRecusada', tick: estado.tick, atorId: ator.id, habilidadeId: u?.id ?? '', motivo: recusa ?? 'sem_ultimate' });
    return false;
  }
  descerAntesDaUltimate(estado, ctx, ator, saida);
  if (!iniciarAcao(estado, ctx, ator, u.id, alvo, saida, true) || !ator.acao) return false;
  ator.cargaUltimate = 0;
  // Marco 59 (05/12/2026, D-214): o círculo abre e quem conjura não leva dano no primeiro segundo da ultimate.
  aplicarEfeito(estado, ctx, ator, construirEfeito('imune_dano', { duracaoMs: ctx.balance.ultimate.imuneMs }), { id: ator.id, x: ator.x, y: ator.y, habilidadeId: u.id }, null, saida);
  saida.push({ t: 'ultimateUsada', tick: estado.tick, id: ator.id, ultimateId: u.id, acaoId: ator.acao.acaoId });
  return true;
}
/** Marco 28 (D-127): o alcance do tiro carregado com o Instinto (por ponto e a Tempestade de aço). */
function alcanceCarregado(ctx: ContextoSimulacao, ator: Entidade, alcance: number): number {
  return alcanceDoTiroCarregado(ctx, ator, alcance * fatorDeDominio(ctx, ator, 'alcanceCarregado'));
}
