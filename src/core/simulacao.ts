import { atenderServico } from '../progression/servicos-loja';
import { anotar } from '../progression/caderno-oficios';
import { priorizarItem } from '../progression/ativas-equipamento';
import { processarPulsos } from '../combat/pulsos-forja';
import { reacoesDasVestes } from '../combat/vestes';
import { ativarItem } from '../combat/ativar-item';
import { processarFlechasCravadas } from '../combat/flechas-impacto';
import { processarUltimatesAlquimicas } from '../combat/alquimista/ultimates';
import { processarCargasEmprestadas } from '../combat/emprestimos';
import { processarBombas } from '../combat/alquimista/bombas';
import { processarCampos as processarResiduos } from '../combat/alquimista/campos';
import { processarCorpo } from '../combat/alquimista/corpo';
import { pedirFormula, movimentoRetorta } from '../combat/alquimista/comandos';
import { processarAmbientes } from '../world/ambientes';
import { resolverOrbesDeSelo, descarregarNosAtaques } from '../mundo/ataques-de-selo';
import { processarAcampamentos } from '../mundo/acampamento';
import { processarPassagens } from '../world/passagem';
import { trocarPostura } from '../combat/guerreiro/estado';
import { processarMarciais } from '../combat/guerreiro/campos';
import { processarTerrenosVivos } from '../world/terrenos-vivos';
import { processarEnxame } from '../world/enxame';
import { processarPantanos } from '../combat/sequencias';
import { processarEncantos } from '../combat/mago';
import { processarTelecineses } from '../combat/telecinese';
import { processarCampos } from '../combat/tatica';
// `simular(dt)`: um tick da simulação (§2.2). Não toca DOM nem a camada gráfica e não sabe
// se está em rede. Recebe o contexto (fase, conteúdo, modo e balanceamento) e os comandos do
// tick, e grava eventos numa lista de saída.
//
// Ordem por tick (§2.2). Marco 9A (14/10/2026): congelamentos de baú e loja (5) e, no 9A-2, o
// spawner dinâmico (9).
//   1. aplicar comandos        2. IA                 3. combate
//   4. efeitos e regeneração   5. congelamentos      6. movimento
//   7. gatilhos por célula     8. mortes e respawns  9. periódicos de 1 Hz e spawner

import { atualizarAparencias, processarBuffsArmados, usarRefugio } from '../progression/buffs';
import { sustentarFrenesi } from '../combat/frenesi';
import { direcionarHorda, mudarFormacao } from '../combat/dominio-mortos';
import { processarMovimentoClasse, rumoDoMovimento, trocarMovimento, usarMovimento } from '../combat/movimento-classe';
import { desembarcar, saiDaNuvem, viajarNasTrevas } from '../combat/viagem-nevoa';
import { controlarCorda } from '../combat/balanco';
import { guiarDeslize } from '../combat/deslize-prata';
import { processarTirosDoBalanco } from '../combat/movimento-tiros';
import { alvoOfensivoValido, iniciarAcao, processarAcoes, processarAutoAtaque, usarUltimate } from '../combat/acao';
import { dispararArmadilhaEm, processarEfeitos, processarGatilhosDeEfeito } from '../combat/efeitos';
import { processarCarcereiros } from '../combat/sintonia-guerreiro';
import { processarMiras } from '../combat/sintonia-arqueiro';
import { processarSinergiasPassivas } from '../combat/sinergias-passivas';
import { dispararGanchosDosEventos } from '../progression/ganchos-do-portador';
import { acompanharPosse, atorDaPosse, basicoDaPosse, invocacaoPossuida, proximaPosse, trocarPosse } from '../combat/posse';
import { dispensarInvocacoes } from '../combat/invocacoes';
import { configurarFavorita, escolherComposicao, fixarMorto, ordenarFuncao } from '../combat/composicao-horda';
import { moverProjeteis } from '../combat/projeteis';
import { processarSupernovas } from '../combat/fusao/supernova';
import { resolverRituais } from '../combat/fusao/ritual-combate';
import { atualizarRaizesRituais } from '../combat/fusao/raiz-ritual';
import { atualizarVinculosExtraordinarios } from '../combat/fusao/vinculos-extraordinarios';
import { processarSolos } from '../combat/solos';
import { alvoDaUltimate, aoUsarUltimateAlquimica, processarCirculosAlquimicos, selecionarCirculo } from '../combat/circulos';
import { processarRiosDePrata } from '../combat/movimento-alquimista';
import { processarCanais } from '../combat/entrega/canal';
import { montadoNoDruida, renovarSeguimento, vivo } from '../entities/entidade';
import { ehBasico } from '../combat/basico';
import { alternarAltura } from '../combat/movimento-artifice';
import { pisarNosConstrutos } from '../combat/artifice/construtos';
import { interagirTecnomagia, saltoDoPiloto } from '../combat/artifice/maquina';
import { processarTecnomagia } from '../combat/artifice/tick';
import { acompanharDruida, desmontar, interagirMontaria } from '../combat/druida/montaria';
import { skinValida } from '../entities/skins';
import { alertarNinhos, criarEstadoIa, filtroDeAtivacao, processarIa } from '../entities/ia';
import { processarTracos } from '../entities/criaturas/tracos';
import { processarZonas, removerZonasEncerradas } from '../entities/criaturas/zonas-controle';
import { processarChefes } from '../entities/criaturas/chefes';
import { desequipar, distribuirPonto, distribuirPontos, equipar, moverItem, usarItem } from '../progression/inventario';
import { escolherFormas } from '../progression/escolha-druida';
import { aplicarAtualizacao } from '../progression/atualizacao-39';
import { ehDificuldade } from '../modos/dificuldade';
import { escolherMaestria } from '../progression/escolher-maestria';
import { acelerarEstudo, avancarEstudos, equiparHabilidade, subirRank } from '../progression/habilidades-personagem';
import { atualizarVariedade } from '../combat/mana';
import { definirPassiva } from '../progression/passivas-gerais';
import { comprar, desfazerVenda, vender } from '../progression/loja';
import { mochilaFechada, soltarItem } from '../progression/soltar-item';
import { definirFiltroDeLoot, pegarLoot } from '../progression/filtro-loot';
import { processarMortes } from '../progression/morte';
import { regenerarRecursos } from '../progression/recursos';
import { definirDirecao, moverEntidades, pararMovimento, planejarIrPara, rumoDe } from '../world/movimento';
import { apontarNaMira, guiarMira, moverNaMira, rumoDoComando } from '../combat/mira-de-precisao';
import { aoMovimentoManual, processarSeguirAlvo } from '../combat/seguir-alvo';
import { aoMoverAMaoNoCirculo, processarRumoAoCirculo } from '../combat/circulos/rumo';
import { processarElixires } from '../progression/usar-elixir';
import { acordar } from '../progression/descanso';
import { fecharLoja, interagir, processarInteracoes } from '../world/interacao';
import { revelarArmadilhas } from '../world/armadilhas-ocultas';
import { atualizarEstilosDespertos } from '../progression/estilos-despertos';
import { chamarBancada, conferirBancadas } from '../progression/bancadas';
import { forjar } from '../progression/forja';
import { trabalharMetal } from '../progression/bigorna';
import { engastar, extrair, forjarMolde } from '../progression/moldes';
import { processarServosNecromantes } from '../combat/necromancia';
import { processarEncarnacoes } from '../combat/encarnacao';
import { processarSobrecarga } from '../combat/sobrecarga';
import { processarGigantes } from '../combat/druida/gigante';
import { processarFormas } from '../combat/druida/formas';
import { processarClima } from '../combat/clima';
import { pecasNosEventos, processarPecas } from '../combat/efeitos-de-peca';
import { processarMissoes } from '../progression/missoes';
import { registrarDescobertas } from '../progression/diario';
import { coletarObjetos, expirarDrops } from '../world/objetos';
import { processarPortas } from '../world/portas';
import { processarSpawner } from '../world/spawner';
import { processarTecnicas, usarTecnica } from '../combat/tecnicas';
import { escolherRuna } from '../combat/runas';
import { criarPortais, prepararPocao } from '../progression/preparo-pocao';
import { publicar } from '../progression/escrita';
import { fundir } from '../progression/alquimia';
import type { ComandoDoTick } from './comandos';
import type { ContextoSimulacao } from './contexto';
import { buscarEntidade, limparRecargasVencidas, type EstadoJogo } from './estado';
import type { EventoSimulacao } from './eventos-simulacao';

export type { EventoSimulacao } from './eventos-simulacao';

export function simular(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  comandos: readonly ComandoDoTick[],
  saida: EventoSimulacao[],
  dtMs: number,
  ensaio = false,
): void {
  // Marco 18: o que este tick emitir (missões e diário leem só os eventos dele).
  const inicio = saida.length;
  processarElixires(estado,ctx);
  processarServosNecromantes(estado, ctx, saida);
  // Marco 41 (14/11/2026, D-169): a trégua de quem está numa passagem entre as regiões do Mundo.
  processarPassagens(estado, ctx);
  aplicarComandos(estado, ctx, comandos, saida);
  for (const e of estado.entidades) if (e.posseId) acompanharPosse(estado, ctx, e);
  // Na sala de demonstração só a ação solicitada pelo leitor deve disparar.
  if (!ensaio) {
    processarIa(estado, ctx, saida);
    const acordada = filtroDeAtivacao(estado, ctx.modo.iaRaioAtivacao);
    processarTracos(estado, ctx, acordada, saida);
    processarChefes(estado, ctx, acordada, saida);
    if (estado.zonasControle) processarZonas(estado, ctx, saida);
  }
  processarAcoes(estado, ctx, saida);
  processarTelecineses(estado, ctx, saida);
  processarEncantos(estado, ctx, saida);
  // Marco 49 (21/11/2026, D-194): a rajada e o feixe pulsam.
  processarCanais(estado, ctx, saida);
  if (estado.pulsosForja) processarPulsos(estado, ctx, saida);
  if (estado.supernovas) processarSupernovas(estado, ctx, saida);
  moverProjeteis(estado, ctx, saida, dtMs);
  if (estado.flechasCravadas) processarFlechasCravadas(estado, ctx, saida);
  // Marco 27 (D-126): o solo amaldiçoado e a runa pulsam.
  processarSolos(estado, ctx, saida);
  processarUltimatesAlquimicas(estado, ctx, saida);
  processarBombas(estado, ctx, saida);
  processarResiduos(estado, ctx, saida);
  processarCorpo(estado, ctx, saida);
  processarCargasEmprestadas(estado, ctx, saida);
  // Marco 60 (05/12/2026, D-215): os círculos do Alquimista (alimentações que chegam, o tempo, o espelho).
  processarCirculosAlquimicos(estado, ctx, saida);
  processarRiosDePrata(estado, ctx, saida);
  processarTecnicas(estado, ctx, saida, (e, id) => iniciarAcao(estado, ctx, e, id, undefined, saida, false, undefined, undefined, false));
  processarAutoAtaque(estado, ctx, saida);
  // Marco 26 (D-121): o personagem anda atrás do alvo selecionado (opção seguir alvo).
  processarSeguirAlvo(estado, ctx, saida);
  // 06/12/2026 (D-215): com o círculo do Alquimista como alvo, anda até ter o centro no alcance do básico.
  processarRumoAoCirculo(estado, ctx, saida);
  processarEfeitos(estado, ctx, saida);
  // Marco 22 (D-089): o Mago encarnado em fogo queima quem está perto.
  processarEncarnacoes(estado, ctx, saida);
  // Marco 62 (13/12/2026, D-225): o toque elemental do Mago e a descarga instável.
  processarSobrecarga(estado, ctx, saida);
  // Marco 61 (D-223): os pulsos da Forma Primordial do Druida e o fim dela.
  processarGigantes(estado, ctx, saida);
  processarFormas(estado, ctx, saida);
  // Marco 24 (D-095): a vertente Carcereiro enraíza os desafiados que chegam perto.
  processarCarcereiros(estado, ctx, saida);
  // A do Arqueiro: a Mira invisível e o escudo da Sentinela.
  processarMiras(estado, ctx, saida);
  // Marco 24 (D-096): as sinergias passivas por tempo (Bastião de pedra).
  processarSinergiasPassivas(estado, ctx, saida);
  processarCampos(estado, ctx, saida);
  processarMovimentoClasse(estado, ctx, saida);
  // D-168: o Arqueiro balançando na corda da Chegada atira no inimigo mais perto.
  processarTirosDoBalanco(estado, ctx, saida);
  processarPantanos(estado, ctx, saida);
  regenerarRecursos(estado, ctx);
  processarInteracoes(estado, ctx, saida, (a, alvo) => { dispararArmadilhaEm(estado, ctx, a, alvo, saida); });
  // Marco 18 (D-068): a Sabedoria procura armadilhas; o estudo de habilidades anda com o jogo.
  revelarArmadilhas(estado, ctx, saida);
  avancarEstudos(estado, ctx, saida);
  moverEntidades(estado, ctx, saida, dtMs);
  processarMarciais(estado,ctx,saida,(e,id,alvo) => iniciarAcao(estado,ctx,e,id,alvo,saida));
  acompanharDruida(estado, ctx);
  // Marco 63 (23/12/2026, D-239): pisar no construto plantado veste de novo.
  pisarNosConstrutos(estado, ctx, saida);
  if (estado.pactosDeSangue || estado.coroasDoInverno) atualizarVinculosExtraordinarios(estado, ctx, saida);
  if (estado.rituaisAtivos) resolverRituais(estado, ctx, saida);
  if (estado.raizesRituais) atualizarRaizesRituais(estado, ctx, saida);
  // Gatilhos por célula alcançada (§2.3): portas antes da coleta e das armadilhas.
  processarPortas(estado, ctx, saida);
  coletarObjetos(estado, ctx, saida);
  expirarDrops(estado, ctx);
  limparRecargasVencidas(estado);
  // Ajuste de 16/10/2026 (D-067): buffs armados começam em combate; a aparência segue o equipamento.
  processarBuffsArmados(estado, ctx, saida);
  // 13/12/2026 (D-224): a aura de ira (o Frenesi) não acaba enquanto o Guerreiro está em combate.
  sustentarFrenesi(estado, ctx);
  atualizarAparencias(estado, ctx);
  atualizarEstilosDespertos(estado, ctx, saida);
  // 08/11/2026 (D-138): os terrenos vivos reagem aos golpes do tick antes de as áreas valerem.
  processarTerrenosVivos(estado, ctx, saida, inicio);
  // Marco 44 (D-178): a skill de fogo acende a fogueira de acampamento.
  processarAcampamentos(estado, ctx, saida, inicio);
  if (estado.orbesDeSelo) resolverOrbesDeSelo(estado, ctx, saida);
  if (ctx.modo.acampamento) descarregarNosAtaques(estado, ctx, saida, inicio);
  processarAmbientes(estado, ctx, saida, inicio);
  // Marco 23 (D-092): o pulso do clima da fase de tema elemental.
  processarClima(estado, ctx, saida);
  // Marco 46 (16/11/2026, D-189): as botas que leem o chão do elemento.
  processarPecas(estado, ctx, saida);
  processarGatilhosDeEfeito(estado, ctx, saida);
  alertarNinhos(estado, ctx, saida, inicio);
  // Marco 63 (D-239): os construtos e as máquinas; antes das mortes, porque o corpo sem vida quebra em vez de morrer.
  processarTecnomagia(estado, ctx, saida);
  const abates = processarMortes(estado, ctx, saida);
  if (estado.zonasControle) removerZonasEncerradas(estado, ctx);
  for (const e of estado.entidades) if (e.posseId && !invocacaoPossuida(estado, e)) trocarPosse(estado, e, null);
  // Marco 18 (D-070): missões e o diário de descobertas.
  processarMissoes(estado, ctx, saida.slice(inicio), abates, saida);
  registrarDescobertas(estado, ctx, saida.slice(inicio), saida);
  // Marco 24 (D-096): os ganchos da ultimate e do combo (ressonâncias Gladiador, Maestro, Eco ancestral…).
  dispararGanchosDosEventos(estado, ctx, saida.slice(inicio), saida);
  // Marco 46 (D-189): o rastro e a chegada das perneiras, pelos eventos do movimento da classe.
  pecasNosEventos(estado, ctx, saida.slice(inicio), saida);
  reacoesDasVestes(estado, ctx, saida, inicio);
  processarEnxame(estado, ctx);
  processarSpawner(estado, ctx, saida);
  conferirBancadas(estado, saida, inicio);
  estado.tick++;
  atualizarVariedade(estado);
}

function aplicarComandos(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  comandos: readonly ComandoDoTick[],
  saida: EventoSimulacao[],
): void {
  for (const { entidadeId, cmd: recebido } of comandos) {
    const dono = buscarEntidade(estado, entidadeId);
    if (!dono || !vivo(dono)) continue;
    // Durante a posse, Shift alterna e V devolve o controle ao corpo, como no menu da Horda.
    let cmd = recebido;
    if (dono.posseId && cmd.t === 'movimentoClasse' && !cmd.alternarAltura && cmd.postura === undefined) {
      if (cmd.botao === 0) {
        const proxima = proximaPosse(estado, dono);
        if (!proxima) continue;
        cmd = { t: 'possuir', alvo: proxima.id };
      } else if (cmd.botao === 1) cmd = { t: 'possuir', alvo: null };
    }
    // Sair da loja independe de controle do corpo, sono ou transformação.
    if (cmd.t === 'fecharLoja') {
      if (cmd.janela === undefined || cmd.janela === (dono.interacao?.janela ?? 0)) fecharLoja(estado, ctx, dono, saida);
      continue;
    }
    if (cmd.t === 'bancada') {
      chamarBancada(estado, ctx, dono, cmd.oficio);
      continue;
    }
    if (cmd.t === 'fecharMochila') chamarBancada(estado, ctx, dono, null);
    const ator = atorDaPosse(estado, ctx, dono, cmd);
    if (!ator || !vivo(ator) || ator.bonecoAte || ator.quedaPortal) continue;
    if (ator.sono) {
      if (cmd.t === 'interagir' && !cmd.objetoId && !cmd.montaria) acordar(ator, estado.tick);
      continue;
    }
    if (ator.movimentoClasse?.passageiroDe && saiDaNuvem(cmd)) desembarcar(ator);
    if (ator.montariaDruida && cmd.t === 'interagir' && !cmd.montaria) desmontar(estado, ator);
    if (montadoNoDruida(ator)) {
      // O cliente renova o direcional mantido. Só a escolha de outro destino ou viagem desmonta.
      if (cmd.t === 'mover') continue;
      if (cmd.t === 'irPara' || (cmd.t === 'movimentoClasse' && cmd.postura === undefined) || cmd.t === 'viajarNasTrevas') desmontar(estado, ator);
    }
    switch (cmd.t) {
      case 'viajarNasTrevas':
        viajarNasTrevas(estado, ctx, ator, cmd.alvo, saida);
        break;
      case 'mover':
        // 26/12/2026 (D-251): com a linha esticada, o direcional move a linha e o corpo segue como estava.
        if (ator.miraPrecisao && moverNaMira(ctx, ator, ...rumoDoComando(cmd))) break;
        // Marco 26 (D-121): o direcional diante do seguir alvo (contrário cancela, o resto pausa).
        if (cmd.dir !== 'parado') aoMoverAMaoNoCirculo(ator);
        if (cmd.dir !== 'parado') aoMovimentoManual(estado, ator, cmd.dx !== undefined && cmd.dy !== undefined ? { dx: cmd.dx, dy: cmd.dy } : rumoDe(cmd.dir), ctx.balance.seguirAlvo.anguloCancelaGraus);
        definirDirecao(ator, cmd.dir, cmd.dx, cmd.dy);
        break;
      case 'irPara':
        if (apontarNaMira(ator, cmd)) break;
        aoMovimentoManual(estado, ator, null, ctx.balance.seguirAlvo.anguloCancelaGraus);
        aoMoverAMaoNoCirculo(ator);
        planejarIrPara(ator, { x: cmd.x, y: cmd.y }, ctx, estado.tick, saida);
        break;
      case 'ataqueBasico':
        iniciarAcao(estado, ctx, ator, ator === dono ? ator.ataqueBasico : basicoDaPosse(estado, ctx, ator), cmd.alvo, saida);
        break;
      case 'usarHabilidade': {
        if (pedirFormula(estado, ctx, ator, cmd.id, cmd.alvo, saida)) break;
        const iniciou = iniciarAcao(estado, ctx, ator, cmd.id, cmd.alvo, saida, false, cmd.pressao);
        if (iniciou && cmd.pressao !== 'iniciar' && !ehBasico(ator, cmd.id)) renovarSeguimento(ator);
        break;
      }
      case 'selecionarAlvo': {
        // Marco 60 (D-215): o círculo do Alquimista como alvo; escolher outra coisa larga o círculo.
        if (cmd.circulo !== undefined) {
          selecionarCirculo(estado, ctx, ator, cmd.circulo);
          break;
        }
        if (ator.alquimia) delete ator.alquimia.alvoCirculo;
        const alvo = cmd.alvo === null ? undefined : buscarEntidade(estado, cmd.alvo);
        const anterior = ator.alvoSelecionado;
        ator.alvoSelecionado = alvo && alvoOfensivoValido(estado, ctx, ator, alvo) ? alvo.id : null;
        if (cmd.proximo && alvo && ator.alvoSelecionado && anterior !== alvo.id) direcionarHorda(estado, ctx, dono, ator, alvo);
        // Marco 26 (D-121): escolher um alvo de propósito desfaz o cancelamento do seguir alvo.
        delete ator.seguirCanceladoDe;
        ator.alvoTravado = ator.alvoSelecionado !== null && cmd.travar !== false;
        // D-205 (25/11/2026): escolher alvo não religa mais o básico desligado (D-097 religava); só o botão, a tecla
        // ou entrar de novo no jogo.
        break;
      }
      case 'autoAtaque':
        ator.autoAtaque = cmd.ligado;
        break;
      // Marco 40 (13/11/2026, D-164): o movimento da classe.
      case 'movimentoClasse':
        if (cmd.alternarAltura) { alternarAltura(estado, ctx, ator, saida); break; }
        if (cmd.postura !== undefined) {
          if (cmd.botao === 0 && trocarPostura(ctx, ator, cmd.postura, estado.tick))
            saida.push({ t: 'movimentoClasse', tick: estado.tick, id: ator.id, mov: 'posturas', fase: 'inicio' });
          break;
        }
        // D-239: quem está na máquina do Artífice usa os três saltos dela.
        if (ator.tecno?.maquina) saltoDoPiloto(estado, ctx, ator, cmd.botao, rumoDoMovimento(ator, cmd.dx, cmd.dy, cmd.alvo), saida);
        else if (!movimentoRetorta(estado, ctx, ator, cmd.botao, saida)) usarMovimento(estado, ctx, ator, saida, cmd.dx, cmd.dy, cmd.alvo, cmd.botao);
        break;
      case 'controlarCorda':
        controlarCorda(ator, estado.tick, cmd);
        break;
      case 'guiarDeslize':
        guiarDeslize(ator, cmd.dx, cmd.dy);
        break;
      case 'guiarMira':
        guiarMira(ator, cmd.dx, cmd.dy);
        break;
      case 'trocarMovimento':
        trocarMovimento(estado, ctx, ator, saida);
        break;
      case 'seguirAlvo':
        ator.seguirAlvo = cmd.ligado;
        if (!cmd.ligado) {
          if (ator.seguindo?.andando) pararMovimento(ator);
          delete ator.seguindo;
        }
        break;
      case 'skin': {
        // 06/11/2026: só visual. A skin precisa existir e ser da classe do personagem; senão volta ao equipamento.
        const classe = ator.classeId ?? ator.bolsa?.classeId ?? '';
        if (cmd.id !== null && skinValida(classe, cmd.id)) ator.skin = cmd.id;
        else delete ator.skin;
        break;
      }
      case 'ativarPassiva':
      case 'desativarPassiva':
        definirPassiva(estado, ctx, ator, cmd.id, cmd.t === 'ativarPassiva', saida);
        break;
      case 'usarUltimate':
        // 06/12/2026: com um círculo escolhido, a ultimate do Alquimista vai a ele (combat/circulos/ultimate.ts).
        if (usarUltimate(estado, ctx, ator, alvoDaUltimate(estado, ctx, ator, cmd.alvo), saida)) {
          renovarSeguimento(ator);
          aoUsarUltimateAlquimica(estado, ctx, ator);
        }
        break;
      // Marco 6 (13/10/2026): mochila, equipamento e pontos de atributo.
      case 'equipar':
        equipar(ator, ctx, cmd.invId, cmd.slot, estado.tick, saida);
        break;
      case 'desequipar':
        desequipar(ator, ctx, cmd.slot, estado.tick, saida);
        break;
      case 'usarItem':
        usarItem(estado, ator, ctx, cmd.invId, saida, cmd.alvo, cmd.estudar);
        break;
      case 'criarPortais':
        criarPortais(estado, ator, ctx, cmd.qtd, saida);
        break;
      case 'prepararPocao':
        prepararPocao(estado, ator, ctx, cmd.itemId, saida, cmd.qtd, cmd.mistura);
        break;
      case 'soltarItem':
        soltarItem(estado, ctx, ator, cmd.invId, cmd.qtd, saida);
        break;
      case 'filtroLoot': definirFiltroDeLoot(ctx, ator, cmd.filtro); break; // D-218
      case 'pegarLoot': pegarLoot(estado, ctx, ator, cmd.objetoId, saida); break;
      case 'escolherFormas':
        escolherFormas(ator, ctx, cmd.primeira, cmd.segunda, estado.tick, saida);
        break;
      case 'atualizarSistema':
        aplicarAtualizacao(ator, ctx, cmd.pontos, estado.tick, saida);
        break;
      case 'tecnicaEstilo':
        usarTecnica(estado, ctx, ator, saida, cmd.acao, cmd.habilidade);
        break;
      case 'escolherRuna':
        escolherRuna(ctx, ator, cmd.habilidade, cmd.runa, estado.tick);
        break;
      case 'publicar':
        publicar(estado, ator, ctx, cmd.id, cmd.edicao, saida);
        break;
      case 'fundir':
        fundir(estado, ator, ctx, cmd, saida);
        break;
      case 'exibirFerraria':
        if (ator.bolsa?.profissoes?.ferraria) {
          if (cmd.exibir) ator.bolsa.exibirFerraria = true;
          else delete ator.bolsa.exibirFerraria;
        }
        break;
      case 'caderno':
        anotar(estado,ctx,ator,cmd,saida);
        break;
      case 'priorizarItem':
        priorizarItem(ator,ctx,cmd.poder);
        break;
      case 'ativarItem':
        ativarItem(estado, ctx, ator, cmd.poder, saida);
        break;
      case 'trabalharMetal':
        trabalharMetal(estado, ctx, ator, cmd, saida);
        break;
      case 'forjarMolde':
        forjarMolde(estado, ctx, ator, cmd.receita, cmd.base, cmd.segunda, saida);
        break;
      case 'engastar':
        engastar(estado, ctx, ator, cmd.peca, cmd.material, saida);
        break;
      case 'extrair':
        extrair(estado, ctx, ator, cmd.peca, cmd.indice, saida);
        break;
      case 'distribuirPontos':
        distribuirPontos(ator, ctx, cmd.pontos, estado.tick, saida);
        break;
      case 'distribuirPonto':
        distribuirPonto(ator, ctx, cmd.atributo, estado.tick, saida);
        break;
      // Marco 9A (14/10/2026): baú, loja e ordenação da mochila.
      case 'apagarTocha': {
        const tocha = ator.efeitos.find(f => f.tipo === 'tocha');
        if (tocha && cmd.soMagia) tocha.ref = null;
        else if (tocha) ator.efeitos = ator.efeitos.filter(f => f !== tocha);
        break;
      }
      case 'abrirMenu':
        usarRefugio(estado, ctx, ator, saida);
        break;
      case 'fecharMochila':
        mochilaFechada(estado, ctx, ator.id);
        break;
      case 'interagir':
        if (cmd.montaria) interagirMontaria(estado, ctx, ator, cmd);
        else if (cmd.tecno) interagirTecnomagia(estado, ctx, ator, cmd, saida); // Marco 63 (D-239)
        else interagir(estado, ctx, ator, saida, cmd.objetoId);
        break;
      case 'servicoLoja':
        atenderServico(estado,ctx,ator,cmd.servico,cmd.alvo,saida,cmd.insumos);
        break;
      case 'comprar':
        comprar(estado, ctx, ator, cmd.itemId, saida);
        break;
      case 'vender':
        vender(estado, ctx, ator, cmd.invId, saida, cmd.qtd);
        break;
      case 'desfazerVenda':
        desfazerVenda(estado, ctx, ator, cmd.indice, saida);
        break;
      case 'moverItem':
        moverItem(ator, cmd.invId, cmd.posicao, estado.tick, saida);
        break;
      // Marco 10A-3: dispensa das invocações (§2.9).
      case 'dispensar':
        dispensarInvocacoes(estado, ator, saida, cmd.alvo);
        break;
      case 'possuir': {
        trocarPosse(estado, ator, cmd.alvo);
        const possuida = invocacaoPossuida(estado, ator);
        if (possuida) possuida.ia ??= criarEstadoIa(estado, possuida, ctx.balance.ia);
        break;
      }
      case 'formacaoHorda':
        mudarFormacao(estado, ctx, ator, cmd.modo, saida);
        break;
      case 'composicaoHorda':
        escolherComposicao(ator, cmd.indice);
        break;
      case 'favoritaHorda':
        configurarFavorita(ator, cmd.indice, cmd.fronts);
        break;
      case 'fixarMorto':
      case 'modoInvocacao': {
        const morto = buscarEntidade(estado, cmd.alvo);
        if (morto && cmd.t === 'fixarMorto') fixarMorto(ator, morto, cmd.fixa);
        else if (morto && cmd.t === 'modoInvocacao') ordenarFuncao(estado, ator, morto, cmd.modo);
        break;
      }
      // Marco 14: ranks, caminhos e a barra de habilidades.
      case 'escolherMaestria':
        escolherMaestria(estado, ctx, ator, cmd.id, cmd.marco, cmd.opcao, saida);
        break;
      case 'subirRank':
        subirRank(ator, ctx, cmd.id, cmd.caminho, estado.tick, saida, cmd.invId, cmd.rankEsperado);
        break;
      case 'acelerarEstudo':
        acelerarEstudo(ator, ctx, estado.tick, saida);
        break;
      case 'forjar':
        forjar(estado, ctx, ator, cmd.receita, cmd.invId ?? null, saida);
        break;
      case 'equiparHabilidade':
        equiparHabilidade(ator, ctx, cmd.id, cmd.slot, estado.tick, saida);
        break;
      // Marco 15: dificuldade (só quem tem ficha de campanha; a arena nem decodifica o comando).
      case 'definirDificuldade':
        if (ator.bolsa && ehDificuldade(cmd.nivel) && estado.dificuldade !== cmd.nivel) {
          estado.dificuldade = cmd.nivel;
          saida.push({ t: 'dificuldadeMudou', tick: estado.tick, nivel: cmd.nivel });
        }
        break;
    }
  }
}
