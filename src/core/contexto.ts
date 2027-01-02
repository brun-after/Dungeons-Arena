// Contexto injetado em `simular()`: conteúdo imutável (fase e catálogos), modo de jogo e números
// de balanceamento. Fica fora do estado: não entra no digest nem no checkpoint (D-007).
import balanceJson from '../data/balance.json';
import type { RegrasHabilidades } from '../combat/compilar-habilidade';
import type { RegrasDoXp } from './regras-xp';
import type { RegrasDano } from '../combat/dano';
import type { RegrasElementosFerem } from '../combat/regras-elementos-ferem';
import type { RegrasEntrega } from '../combat/entrega/regras';
import type { RegrasAlquimia } from '../combat/fusao/regras';
import type { RegrasDeEngaste } from '../progression/engaste';
import type { RegrasOrcamento } from '../combat/orcamento';
import type { Dificuldade, RegrasDificuldade, RegrasGrupo } from '../modos/dificuldade';
import type { ModoDeJogo, Raridade } from '../modos/modo';
import type { RegrasColisao } from '../world/colisao';
import type { Fase } from '../world/fase';
import type { TipoTerrenoVivo } from '../world/ambiente-tipos';
import type { Elemento } from '../combat/elementos';
import type { RegrasDeEventos } from '../mundo/eventos-mundo';
import type { RegrasDoCiclo } from '../mundo/ciclo';
import type { RegrasDaNoite } from '../mundo/noite';
import type { RegrasRelevo } from '../world/relevo';
import type { Atributos } from '../entities/entidade';
import type { RegrasItensGerados } from '../progression/gerar-item';
import type { Conteudo } from './conteudo';
import type { RegrasEstilos } from '../progression/estilos';
import type { RegrasPoderBase } from '../combat/poder-base';
import type { RegrasVinculo } from '../progression/vinculo';
import type { RegrasDosAndares } from '../mundo/andares';
/** Marco 24 (24/10/2026, D-094): os momentos de cada classe que enchem o medidor da ultimate (balance.ultimate.classe). */
// Marco 61 (D-223): `fera` é o golpe de animal do Druida (no lugar do falcão).
export type MomentoCargaClasse = 'furiaCheia' | 'encarnacao' | 'miraFirme' | 'servoCaiu' | 'fera';

export interface Balance {
  veteranos: typeof balanceJson.veteranos;
  maestriaClasse: typeof balanceJson.maestriaClasse;
  mago: typeof balanceJson.mago;
  arremesso: typeof balanceJson.arremesso;
  coletaLoot: import('./regras-loot').RegrasDaColetaDeLoot; npcAliado: import('./regras-loot').RegrasDoNpcAliado; // D-218
  dragoes: { /** A altura que pede o anel de tamanho comum no chão. */ alturaDoAnel: number; alturaAtlas: number; larguraAtlas: number; alturaMin: number; alturaMax: number; nivelMax: number; folgaCorredor: number; salaMin: number; salaPorCorredor: number; salaExtra: number; areaPorSala: number };
  /** Ajustes de classes (18/10/2026): curvas e passivas de produção. */
  ajustesClasses: {
    /** Marco 63 (23/12/2026, D-239): os construtos e as máquinas do Artífice (combat/artifice/). */
    tecnoartifice: typeof balanceJson.ajustesClasses.tecnoartifice;
    alquimista: typeof balanceJson.ajustesClasses.alquimista;
    guerreiro: { contatoMaxPct: number; contatoNivel: number; contatoExpoente: number; grupoReducaoMaxPct: number; grupoNivelPleno: number; grupoRaio: number; extraInicioNivel: number; extraMaxPct: number; auraMinPct: number; auraMaxPct: number; auraRaio: number; auraCuraMinPct: number; auraCuraMaxPct: number;
      /** Marco 21 (D-088): fração da defesa do alvo descontada do pulso da aura (100 = inteira). */
      auraDefesaPct: number;
      /** Marco 21 (D-088): parte da vida que falta recuperada ao derrubar um hostil (não invocação). */
      curaAoAbaterPct: number;
      /** D-254: quanto dura o efeito da postura confirmada e a recarga dela, um valor a cada `niveisPorDegrau` níveis. */
      posturas: { duracaoMs: number; recargaMs: number[]; niveisPorDegrau: number };
      furia: { max: number; porBasico: number; carenciaMs: number; perdaPorS: number; curaMult: number; /** Marco 24 (D-094): a fúria cheia liga o Frenesi. */ frenesi: { duracaoMs: number; /** D-224: o Frenesi segue em combate e acaba tanto depois de sair dele. */ foraDeCombateMs: number; danoPct: number; velocidadeAtaquePct: number } }; reforcosInicioNivel: number; reforcosPlenosNivel: number; movimentoMult: number;
      /** 08/11/2026 (D-141): o guerreiro conjura andando (o `trava` vira `lenta`) e sofre só esta fração da lentidão. */
      conjuraAndando: boolean; lentidaoConjuracaoMult: number;
      /** 08/11/2026 (D-141): a skill logo depois do básico (até `encadeioMs`) carrega `encadeioVelocidade` vezes mais rápido. */
      encadeioMs: number; encadeioVelocidade: number;
      /** 13/12/2026: a preparação das skills do Guerreiro fora da classe fica quase nada (a fusão herdava a mais longa das partes). */
      conjuracaoMaxMs: number };
    mago: typeof balanceJson.ajustesClasses.mago;
    aventureiro: {
      /** D-165: o Rosnar e o Rugido (base, por nível de diferença e teto, em ms). */
      gritoDeFera: { baseMs: number; porNivelMs: number; maxMs: number };
      /** D-223. A quimera recebe doadorPct do segundo animal e leva mais dano.
       * O bônus de dano próprio cai entre nivelPleno e nivelAlto e só parte vale no PvP.
       * O golpe de entrada não recebe o bônus. D-247: `formaDanoPct` na forma de um animal, `quimera.danoPct` em tudo e
       * `basicoDanoPct` a mais no básico dela, `respingo` em volta do alvo e `rotacao` cheia. A Forma Primordial converte cura excedente em escudo
       * e permite skills comuns instantâneas e sem mana. A montaria só vale em quadrúpedes puros. */
      druida: typeof balanceJson.ajustesClasses.aventureiro.druida };
    arqueiro: { secundariosMult: number; /** 05/11/2026 (D-132): o alcance que sobra andando, em %. */ alcanceAndandoPct: number;
      /** 14/11/2026 (D-171): o alcance ofensivo sem a Mira cheia (%) e o multiplicador da conjuração das skills. */
      alcanceSemMiraPct: number; conjuracaoMult: number;
      /** Marco 22 (D-089): Mira firme. D-171: `porSkillPct`, quanto da barra cada skill fora da classe enche; D-247: o básico. */
      mira: { cargaMs: number; reducaoPorDestrezaPct: number; reducaoMaxPct: number; d20Minimo: number; porSkillPct: number; porBasicoPct: number };
      /** D-247: até quando soltar a Chuva de flechas conta como um toque, e a queda dela nesse caso. */
      chuva: { toqueMs: number; quedaNoToqueMs: number };
      /**
       * 26/12/2026 (D-251): a mira de precisão. `toqueMs` separa o toque do segurar; em `cargaMs` a linha chega ao alcance
       * inteiro (o tiro pleno); `soltarMs` é a preparação de quem já segurou e `lentidaoPct`, o freio dela. A linha gira a
       * `giroGrausPorS` na mão e segue o alvo a `seguirGrausPorS`; o direcional só a assume `toleranciaGraus` fora do rumo de
       * antes, e solto ela gruda no inimigo a até `grudeGraus`. `largura` (células) é o corpo do tiro, `absorvidoPct` o que
       * sobra da ponta absorvida em quem não é o alvo, `herancaMs` a memória do último elemento, `prazoEmRecargas` quantas recargas a ponta espera na corda, `correnteRaio` o da corrente.
       * O olho solta uma onda a cada `ondaACada` células, com `ondaPct` do dano; a corda cheia dá `alcanceDaCarga` células.
       */
      precisao: typeof balanceJson.ajustesClasses.arqueiro.precisao };
    /**
     * 06/11/2026 (D-135): o Necromante bate mais com as próprias mãos e se cura com uma parte do dano que os mortos
     * dele causam e levam.
     */
    necromante: { protecaoMs: number; doisPct: number; grupoPct: number; danoProprioPct: number; vinculoCausadoPct: number; vinculoLevadoPct: number; /** D-179. */ curaBasico: { pct: number; perdaPorServoPct: number }; /** D-247: anda mais rápido e é menos freado ao atacar. */ passo: { velocidadePct: number; freioPct: number }; lanca: { alcanceAlvo: number; perfuradoPct: number } };
  };
  /** D-247: os pares [no nível `de`, no nível `ate`] crescem em linha reta (combat/crescimento-necromante.ts). */
  necromancia: { crescimento: { de: number; ate: number }; front: { danoPct: number; vidaPct: number }; caster: { vidaPct: number; danoPct: [number, number]; bonusPorIntPct: number; bonusMaxPct: number; bonusCombinadoMaxPct: number; alvosMax: number; recargaMinMs: number }; ataquesPorInvocacao: [number, number]; resistenciaPorSabPct: number; resistenciaSabMaxPct: number; danoPct: [number, number]; vidaFrontPct: [number, number]; vidaCasterPct: [number, number]; servosExtras: number; /** O tamanho de horda a que se refere o poder do Caster. */ hordaCheia: number; retornoServoMs: number; duracaoMortoMs: number; raioColheita: number; ecoRecargaMs: number; vidaBase: number; vidaPorNivel: number; vidaServoPct: number; alcanceRitual: number; /** Marco 22 (D-090). */ distanciaRetorno: number; /** D-246: a força inicial do morto e quanto ele ganha da reta do dono. */ poderInicial: number; poderDaRetaPct: number; atributoPorInt: number; perdaPorQuantidade: number };
  tatica: { respostaPct: number; respostaMs: number; aparoJanelaMaxMs: number; veuJanelaMaxMs: number; muralhaMaxMs: number; campoMaxMs: number; janelaEtapaMs: number; janelaTotalMs: number; tetoCampos: number; escudoMaxHpPct: number; fluxoIntervaloMs: number; fluxoDuracaoMs: number; fluxoTeto: number; consumoTeto: number; consumoPct: number; colisaoDano: number; colisaoAtordoarMs: number; tenacidadeMaxPct: number; removiveis: string[] };
  progressaoItens: { tomoPrecoBase: number; aceleracaoIncomumChancePct: number; aceleracaoRaraChancePct: number; essenciaChancePct: number; runaTransmutacaoBossChancePct: number };
  versao: number;
  movimento: {
    /** Milissegundos por célula na destreza 10 (§2.3). */
    velocidadeBaseMs: number; nadoMult: number;
    /** Tamanho máximo da fila de waypoints do jogador (§2.3). */
    filaMaxWaypoints: number;
    /** Marco 26 (D-104): o raio do corpo redondo, em células (dois corpos que se bloqueiam ficam a 2 raios). */
    raioCorpo: number;
    /** Marco 44 (D-178): o raio do tronco da árvore (células), o único pedaço dela que barra o corpo. */
    raioTronco: number;
    /** Marco 26 (28/10/2026, D-120): o avanço e o teleporte passam por paredes dentro do alcance. */
    dashAtravessaParedes: boolean;
    /** Marco 28 (D-127): teto do multiplicador de velocidade pela Destreza (atributos até 100). */
    velocidadeMaxMult: number;
    /**
     * 04/11/2026 (D-132): a aceleração. Quem começa a andar sai com `inicialPct` da velocidade e chega ao pico em
     * `rampaMs` andando sem freio. Parar, travar ou ser atordoado zera o impulso; qualquer lentidão em curso (efeito,
     * conjuração lenta, recuo do ataque de longe) o consome a `perdaPorLentidaoPorS` × a fração da lentidão por segundo.
     */
    aceleracao: { inicialPct: number; rampaMs: number; perdaPorLentidaoPorS: number };
    /**
     * 04/11/2026 (D-132): quem ataca de longe fica um pouco lento: `porCelulaPct` por célula além de
     * `aPartirDeCelulas` até o alvo, no máximo `maxPct`, por `duracaoMs` a partir do lançamento.
     */
    recuoDistancia: { aPartirDeCelulas: number; porCelulaPct: number; maxPct: number; duracaoMs: number };
    /**
     * 14/11/2026 (D-171): quanto dura o deslize de quem se move sozinho (recuo, avanço, teleporte curto). Nesse tempo o
     * corpo não anda contra o rumo do deslize (`mesmoRumoCos`: o cosseno mínimo para seguir junto) nem começa golpe.
     */
    deslize: { recuoMs: number; avancoMinMs: number; avancoMsPorCelula: number; teleporteMs: number; mesmoRumoCos: number };
  };
  navegacao: {
    /** Limite da busca para toque no mapa (§2.3). */
    maxPassosToque: number;
  };
  colisao: RegrasColisao;
  combate: RegrasDano & {
    multiplicadorAtributoPadrao: number;
    autoAtaqueMs: number;
    /** Ajuste de 15/10/2026 (D-065): até quantas células a troca manual de alvo procura. */
    raioTrocaAlvo: number;
    janelaParticipacaoS: number;
    /** Marco 24 (D-097): abertura do cone de trás, em graus (135 = a célula de trás e as duas diagonais). */
    costasConeGraus: number;
  };
  /** Marco 24 (D-094): o medidor da ultimate e o ganho de cada classe. Marco 59 (D-214): rank pelo nível, 1 s imune, 2 s. */
  ultimate: { max: number; vidaBaixaPct: number; nivelPorRank: readonly number[]; imuneMs: number; duracaoMinMs: number; ganhos: { habilidade: number; basico: number; cura: number; abate: number; combo: number }; classe: Record<MomentoCargaClasse, { valor: number; intervaloMs: number }> };
  /** Marco 24 (24/10/2026, D-097): tetos e números dos estados novos. */
  estados: { esquivaMaxPct: number; cegoMaxPct: number; contragolpeAtordoarMs: number; contragolpeFuria: number };
  /** Marco 24 (D-095): quantas passivas gerais ficam ligadas ao mesmo tempo. */
  passivasGerais: { maxAtivas: number };
  /** Marco 24 (D-095): quantas gerais da mesma família nas teclas 3–6 fazem Domínio. */
  sintonia: { dominioMinimo: number };
  hp: { hpAtributoMult: number; dificuldadeMult: number; fallback: number };
  recursos: {
    /** D-078 (17/10/2026): cura proporcional ao HP retirado pelo básico, por classe. */
    curaBasicoPorClassePct: Record<string, number>;
    /** D-071 (17/10/2026): recuperação dos NPCs hostis e repouso dos chefes. */
    curaNpcAoAbaterPct: number;
    regenBossPorSegundoPct: number;
    regenBossEsperaMs: number;
    regenManaPorSegundo: number;
    /** D-247: a base das classes que regeneram mais que as outras. */
    regenManaPorClasse: Record<string, number>;
    /** Marco 10A-2: por célula caminhada (§2.12), onde o modo liga. */
    regenHpPorCelula: number;
    regenManaPorCelula: number;
  };
  respawn: {
    inimigoS: number;
    bossS: number;
  };
  /** Drops na primeira morte de um inimigo (§2.10). */
  drops: {
    chanceOrbeHp: number;
    /** Marco 39: piso do loot (ouro e itens) de um inimigo renascido, em % do original. */
    pisoRenascidoPct: number;
    chanceOrbeRecurso: number;
    orbeHpPct: number;
    orbeRecursoPct: number;
    /** Sorteio de item, independente do de orbe (§2.10); boss tem chance própria. */
    chanceItem: number;
    chanceItemLivre: number;
    chanceItemBoss: number;
    chanceReceita: { comum: number; boss: number };
    /** Orbe de efeito (§2.10, 8%), sorteado à parte; o efeito vem do registro, por peso. */
    chanceOrbeEfeito: number;
    /** Ouro derrubado (marco 9A): `round(xp × ouroPorXp × [0,5; 1,5))`, só onde o modo solta itens. */
    ouroPorXp: number;
    raridadeMinBoss: Raridade;
    pesoRaridade: Record<Raridade, number>;
  };
  /**
   * Marco 26 (28/10/2026, D-121): seguir alvo. À distância (o básico em projétil) segue
   * até o alcance × (1 + `folgaDistancia`) e troca, depois do abate, no alcance × `trocaDistancia`; corpo a corpo, com
   * `folgaCorpoACorpo` e `trocaCorpoACorpo`. O direcional a mais de `anguloCancelaGraus` do alvo cancela.
   */
  seguirAlvo: {
    raioMaximo: number;
    folgaDistancia: number;
    folgaCorpoACorpo: number;
    trocaDistancia: number;
    trocaCorpoACorpo: number;
    anguloCancelaGraus: number;
  };
  /**
   * Marco 26 (26/10/2026, D-113): os enfeites que quebram (tipos de world/decoracao.ts) e o peso de cada saque; o
   * ouro sai entre `ouroMin` e `ouroMax`, e os orbes usam as porcentagens de `drops`.
   */
  quebraveis: {
    tipos: string[];
    madeirasExtras: { chancePct: number; itens: string[] };
    saque: Record<'nada' | 'ouro' | 'orbe_hp' | 'orbe_recurso' | 'orbe_efeito', number>;
    ouroMin: number;
    ouroMax: number;
  };
  /** Progressão (§2.12): core/regras-xp.ts. */
  xp: RegrasDoXp;
  /** Efeitos (§2.8): dano, cura e recurso periódicos aplicam a cada intervalo. */
  /**
   * Marco 40 (13/11/2026, D-164): o movimento da classe. `viagemPct` é a velocidade a mais fora de combate (voo, montaria,
   * névoa, marcha); os pares [nível 1, nível 100] são as limitações em combate, que melhoram com o nível.
   */
  movimentoClasse: {
    trampolim: { verticalMs: number; desvioGraus: number };
    druida: { primeiro: number; proximo: number; minApoios: number; maxApoios: number; nivelMax: number; saltoMs: number; impulsoMs: number; apoioMs: number };
    viagemPct: number;
    jetpack: { baixoPct: number; altoPct: number };
    /** Marco 53 (D-203): o recuo foge do inimigo que persegue a até tantas células (senão, o "para trás" de sempre). */
    fugaRaio: number;
    /** D-172: a recarga dos movimentos que não são o principal, em combate (% da normal). */
    recargaEmCombatePct: number;
    viagemPesadaPct: number;
    /** Marco 40 (D-164): o salto do Guerreiro (células por segundo, o raio e o atordoamento da queda). */
    /**
     * 15/11/2026: parado, o salto cobre o alcance do nível; a corrida (a Marcha de Guerra) soma de 1 a `extensao`
     * células conforme o tempo correndo, e `corridaMetadePct` % da duração dela já dá a `extensao` inteira. Saltar até
     * `dashGracaMs` depois do fim da Arremetida também dá a `extensao` inteira. A velocidade do voo é a da corrida
     * (andar + `viagemPct`) vezes `velocidadeParadoPct` % parado e `velocidadeMaxPct` % com a extensão inteira (entre os dois, linear).
     */
    salto: { velocidadeParadoPct: number; velocidadeMaxPct: number; raio: number; atordoarMs: number; danoPorNivel: number; extensao: number; corridaMetadePct: number; dashGracaMs: number };
    /** D-168: os servos vão num anel em volta do Necromante (raio em células), no mínimo nesta velocidade. */
    nevoa: { servosRaio: number; anel: number; velocidadeMin: number; raioEmbarque: number };
    /** Marco 40 (14/11/2026, D-168): o eco do Piscar (vida, duração, quem provoca) e a invisibilidade do Mago. */
    eco: { hpPct: number; duracaoMs: number; provocarRaio: number; invisivelMs: number };
    /** D-251: a Linha do Espelho: a distância e o tamanho em células, a força (%) de cada um do par, o fundo da faixa e o afastamento. */
    espelho: { distancia: number; celulas: number; forcaPct: number; fundo: number; afastar: number };
    armadilhaRecuo: { valorPorNivel: number; duracaoMs: number };
    /** D-170: o círculo vai à frente do Mago (o centro a raio + `distanciaMin` células) e se forma em `formarMs`. */
    acelerar: { pulsoMs: number; elementoMs: number; curaPorNivel: number; distanciaMin: number; distanciaMax: number; aproximaPorNiveis: number; formarMs: number };
    /** D-170: o servo do Posto dos Mortos volta para perto do Necromante quando ele passa desta distância. */
    posto: { limite: number };
  };
  efeitos: {
    intervaloPeriodicoMs: number;
    /** Marco 40 (13/11/2026, D-162): a mesma reação só volta a disparar no mesmo alvo depois deste intervalo. */
    reacaoIntervaloMs: number;
    /** Quanto dura cada célula de rastro (§2.8). */
    rastroCelulaMs: number;
    /** Dominação (§2.9): duração e HP com que o dominado volta. */
    dominacaoMs: number;
    dominacaoHpPct: number;
    /** D-067: prazo para o buff ofensivo armado começar (em combate). */
    prazoArmadoMs: number;
    /** D-067: imunidade do refúgio ao abrir a mochila ou a loja. */
    refugioMs: number;
  };
  /** Marco 48 (20/11/2026, D-193): o que os elementos ferem (combat/elementos-ferem.ts). */
  elementosFerem: RegrasElementosFerem;
  /** Marco 49 (21/11/2026, D-194): a entrega em sete eixos (combat/entrega/). */
  entrega: RegrasEntrega;
  alquimia: RegrasAlquimia; // Marco 50 (D-196): as fusões abertas, a compreensão e as runas elementais (combat/fusao/).
  /** Marco 60 (05/12/2026, D-215): os círculos de transmutação do Alquimista (combat/circulos/). */
  circulosAlquimicos: import('../combat/circulos/tipos').RegrasCirculos;
  /** Marco 51 (21/11/2026, D-197): os engastes e as receitas da forja como loot (progression/engaste.ts, moldes.ts). */
  engaste: RegrasDeEngaste;
  /** Economia (§2.10, marco 9A): loja, baús e ouro. */
  economia: {
    /** Ouro de quem começa uma campanha. */
    ouroInicial: number;
    /** Marco 15: teto de ouro que a sala cooperativa aceita na ficha trazida do slot. */
    ouroMax: number;
    /** A loja compra por esta porcentagem do `valorBase` (arredondado para baixo). */
    vendaPct: number;
    /** Janela da loja (o jogador fica congelado) e a recarga armada ao fechar, por jogador e loja. */
    recargaLojaMs: number;
    /** Quanto o baú congela quem abre, e quanto ele fica no mundo depois de aberto. */
    bauCongelaMs: number;
    /**
     * Marco 26 (D-122): quanto o drop que ninguém pega fica no chão. Livros, essências e itens raros ou melhores
     * não somem.
     */
    prazoNoChao: { orbeMs: number; ouroMs: number; itemMs: number; abateMs: number; abateNpcMs: number };
    bauSomeMs: number;
    /** Distância Chebyshev máxima para interagir. */
    alcanceInteracao: number;
  };
  /** Spawner dinâmico (§2.1, marco 9A-2): a cada `intervaloS`, depois de `carenciaS`. */
  spawner: {
    carenciaS: number;
    intervaloS: number;
    /** Tentativas de célula por objeto, e a distância Chebyshev mínima de todo jogador. */
    tentativas: number;
    distanciaMinJogador: number;
    bau: CategoriaSpawner;
    loot: CategoriaSpawner;
    orbe: CategoriaSpawner;
    armadilha: CategoriaSpawner;
    /** D-067: o orbe de refúgio (um só por vez, contando o que o jogador carrega). */
    refugio: CategoriaSpawner;
    /** Chance relativa de cada orbe (§2.1: 40% vida, 30% recurso, 30% efeito). */
    pesoOrbe: { hp: number; recurso: number; efeito: number };
    /** Faixas fechadas [mínimo, máximo] do baú do spawner. */
    itensBau: [number, number];
    ouroBau: [number, number];
    danoArmadilha: number;
    armadilhaExpiraS: number;
  };
  /** Portas (§2.1, marco 10A-1): recarga da porta interna e janela de destaque da porta do boss. */
  /** Marco 25 (D-101): reforço de inimigos por fase avançada, proporcional à área passável da fase. */
  populacao: { reforcoPorFasePct: number; areaReferencia: number; tetoMult: number; tetoInimigos: number; distanciaConjuradores: number };
  portas: {
    recargaMs: number;
    janelaPortaBossMs: number; /** Marco 24 (D-099): parado na porta de fase até sair. */ esperaMs: number;
  };
  /** Invocações (§2.9, marco 10A-3): IA própria, rampa e cascata de dominação. */
  invocacoes: {
    passoMs: number;
    raioEngajamento: number;
    distanciaDono: number;
    raioProtetor: number;
    rampaPorMinutoPct: number;
    rampaPorAbatePct: number;
    rampaMaxPct: number;
    cascataDominacao: number;
  };
  /** Marco 39 (D-150): o vínculo elemental do personagem (progression/vinculo.ts). */
  vinculo: RegrasVinculo;
  /** Marco 39 (D-148): o poder base do golpe de quem tem ficha (combat/poder-base.ts). */
  poderBase: RegrasPoderBase;
  /** Marco 39 (D-147): o pentagrama de estilos (progression/estilos.ts) e o aviso de estilo desperto. */
  estilos: RegrasEstilos & { despertarPct: number };
  /** Limites do atributo efetivo (§2.10, equipamento derivado). */
  atributos: {
    minimo: number;
    maximo: number;
    /** Marco 39 (D-147): o ponto gasto não leva o atributo-base acima de `base + porNivel × nível` (era nível + 20). */
    teto: { base: number; porNivel: number };
    /** Marco 28 (D-127): acima de `aPartirDe`, cada ponto rende `pct`% nas fórmulas sem teto. */
    rendimentoAcima: { aPartirDe: number; pct: number };
    /** Marco 17 (D-063): o que cada ponto acima de 10 faz (progression/efeitos-atributo.ts). */
    efeitos: {
      regenManaPorSabedoriaPct: number;
      recargaBasicoPorDestrezaPct: number;
      recargaBasicoMaxPct: number;
      regenPorCelulaPorConstituicaoPct: number;
      /** Marco 40 (13/11/2026, D-161): cada ponto de Vontade acima de 10 encurta os controles recebidos (tenacidade). */
      tenacidadePorVontadePct: number;
      descontoPorCarismaPct: number;
      descontoMaxPct: number;
      /** Marco 18 (D-068): a rolagem escala com FOR e INT e a INT dá a potência dos efeitos. */
      rolagemPorPontoPct: number;
      /** 08/11/2026 (D-141): o peso da Força na rolagem das habilidades que somam FOR e INT (o resto é a INT). */
      rolagemPesoForcaPct: number;
      especializacaoInicio: number;
      especializacaoPorPonto: number;
      especializacaoMax: number;
      rolagemMin: number;
      efeitoPorIntPct: number;
      potenciaMin: number;
      potenciaMax: number;
    };
  };
  /** Marco 18 (D-068): a Sabedoria revela (raio e chance por teste) e desarma armadilhas. */
  ambiente: {
    intervaloMs: number; queimadura: number; veneno: number; duracaoMs: number;
    danoArmadilhaBase: number; danoArmadilhaPorNivel: number; danoArmadilhaMax: number; rearmeMs: number;
    sangramento: number; sangramentoMs: number; enxameReservaMax: number; enxamePorSala: number;
    enxameAtivos: number; enxameLeva: number; enxameInicio: number; enxameRaio: number; enxameDistanciaSegura: number;
    /** Marco 23 (D-092): as áreas novas (gelo fino, lama, névoa sombria, luz sagrada). */
    resfriadoPct: number; atoladoPct: number; definhandoPct: number; curaSagrada: number;
    /** Marco 25 (D-100): a área do próprio elemento cura o inimigo afim, por pulso. */
    curaAfim: number;
  };
  /**
   * 08/11/2026 (D-138): os terrenos vivos. A reação dura `duracaoMs` (o vapor, `vaporMs`, e cega por `cegoMs`); o raio
   * na água fere quem mais está nela com `conducaoPct` do golpe; no máximo `maxVivos` por fase.
   */
  terrenos: {
    duracaoMs: number; vaporMs: number; cegoMs: number; conducaoPct: number; maxVivos: number;
    reacoes: readonly { sobre: TipoTerrenoVivo; elemento: Elemento; vira: TipoTerrenoVivo; conduz?: boolean }[];
  };
  /** Marco 23 (24/10/2026, D-092): o clima da fase de tema elemental (combat/clima.ts). */
  clima: {
    /** O elemento do tema bate mais forte, e o estado que ele aplica dura mais… */
    reforcoPct: number;
    duracaoEstadoPct: number;
    /** …e o oposto dele bate mais fraco. */
    opressaoPct: number;
    /** A cada `pulsoMs`, o clima pesa nos personagens sem resistência de `resistenciaImunePct` ao elemento. */
    pulsoMs: number;
    resistenciaImunePct: number;
    pulsos: Partial<Record<string, { tipo: string; valor: number; pct: number; duracaoMs: number }>>;
  };
  /** Marco 23 (D-092): inimigos com afinidade elemental (absorvem o próprio elemento, fracos ao oposto). */
  afinidade: {
    absorcaoPct: number;
    fraquezaPct: number;
    extremaFraquezaPct: number;
    chanceExtrema: number;
    vidaExtremaPct: number;
    /** O afim vale mais XP (o extremo, mais ainda). */
    xpPct: number;
    xpExtremaPct: number;
  };
  /** Marco 27 (D-126): as armas de classe (progression/armas.ts e combat/basico.ts). */
  armas: {
    /** O n-ésimo básico sai pela arma da mão secundária. */
    secundariaACada: number;
    /** O que a classe perde sem a arma natural. */
    semFamiliaridade: { curaPct: number; alcance: number; velocidadePct: number; elementalPct: number; servosPct: number; circulosPct: number; /** D-223. */ garrasPct: number; /** D-239. */ consertoPct: number };
    /** A fração da passiva de outra classe que a arma dela dá. */
    emprestimo: {
      curaAoAbaterChancePct: number;
      curaAoAbaterPct: number;
      elementalChancePct: number;
      elementalMs: number;
      reanimarChancePct: number;
      reanimarMs: number;
      invocacaoDuracaoPct: number;
      arcoRecargaPct: number;
      /** Marco 61 (D-223): as garras na mão de outra classe curam um pouco do dano do golpe de perto. */
      curaAoBaterPct: number;
    };
    /** Marco 61 (D-223): a passiva das garras do Druida — cura pelo dano do golpe de perto e ao trocar de forma (% da vida). */
    garras: { curaAoBaterPct: number; curaAoTrocarPct: number };
    /** A passiva do Aventureiro, com o arremessável na mão principal. */
    aventureiro: { descontoPergaminhoPct: number; sortePergaminhoPct: number; duracaoInvocacaoPct: number; danoBasicoPct: number };
  };
  /**
   * Marco 28 (30/10/2026, D-127), refeito no marco 39 (12/11/2026, D-155): a classe que se manifesta nos estilos
   * (progression/dominio.ts). Cada `degrauPct` de uma ponta do radar é um degrau das melhorias de classe daquele estilo;
   * `tetos` limita a soma de cada chave entre os estilos.
   */
  dominio: {
    degrauPct: number;
    skillsPorDegrauPct: number;
    semFamiliaridadePct: number; necromanteSemCajadoPct: number;
    tetos: Readonly<Record<string, number>>;
    efeitos: {
      rastroIntervaloMs: number; rastroPct: number;
      ressonanciaRaio: number;
      orbeRaio: number; orbeIntervaloMs: number; orbePct: number;
      ancoraIntervaloMs: number; ancoraPct: number; ancoraAlcance: number;
      explosaoRaio: number;
      tempestadeCelulas: number;
      legiaoPulsos: number;
    };
  };
  /** Marco 29 (30/10/2026, D-128): o modo Mundo (túmulo, portais, coleta, covis e o checkpoint). */
  mundo: {
    sino: { prazoH:number; preparoH:number; ausencias:number; soloPct:number; bonus: number; reforcoPct: number; ouro: number; raio: number; nivel: number; horda: number; ondas: number };
    populacaoMax: number; resgate: { mortesDesconto: number; mortesGratis: number };
    hibernacao: { raioDormir: number; raioAcordar: number; bloco: number; aCadaTicks: number }; andares: RegrasDosAndares; // Marcos 54, 56 e 57 (D-207, D-209, D-210): mundo/hibernacao.ts, mundo/andares.ts.
    /**
     * 08/11/2026 (D-138): o XP do chefe da masmorra para quem repete: × `fatorPorVez` a cada vez já feita (até 1 XP). A
     * diferença de nível passou a valer igual para toda criatura (D-235, `xp.criaturasSuperiores`).
     */
    /** 08/11/2026 (D-138): quanto tempo depois do último golpe entre os dois o refúgio ainda não protege. */
    refugio: { combateS: number };
    repeticaoDungeon: { fatorPorVez: number };
    exercitoNecromante: { /** D-179. */ noNivelBase: number; nivelBase: number; maximo: number; niveisPorVaga: number; recargaMs: number; duracaoMs: number; presets: string[] };
    atencaoBatalha: { raio: number; bonus: number; memoriaMs: number };
    /**
     * Marco 44 (15/11/2026, D-178): a tocha que se leva. Atrai os monstros mais fortes (raio × `atraiMult`), afasta os
     * mais fracos (não chegam a menos de `afastaRaio` nem perseguem sem ser atacados) e os do mesmo nível avançam em
     * `iguaisAvancamPct`% das janelas de `janelaIguaisMs`. Quem está a até `raioDoFogo` de um poste ou fogueira acesa
     * conta como iluminado (é visto e vê como com tocha).
     */
    tocha: {
      atraiMult: number; afastaRaio: number; iguaisAvancamPct: number; janelaIguaisMs: number; raioDoFogo: number;
      /** 16/11/2026: o mais fraco ataca quem leva a tocha com esta chance, e então percebe a esta % do alcance do dia. */
      fracosAvancamPct: number; fracosAlcancePct: number;
      /** A visão do jogador na noite fechada (células): sem luz e com luz. */
      visaoSemTocha: number; visaoComTocha: number;
      /**
       * 24/12/2026 (D-242): a visão quando o escuro começa (células: a diagonal da área de interesse, para ninguém sumir
       * de uma vez) e a borda em que o inimigo se apaga. As duas encolhem com o escuro até as da noite (borda de 1).
       */
      visaoDeDia: number; bordaDeDia: number;
      /** Marco 44 (D-178): acabado o tempo, a tocha queima `manaPct`% da mana máxima (no mínimo `manaMin`) por segundo. */
      manaPct: number; manaMin: number;
    };
    /**
     * Marco 44 (15/11/2026, D-178): a fogueira de acampamento: quanto queima e quanto vale (min); o raio da skill de fogo
     * que a acende; o descanso à noite (raio, escuro mínimo, cura e mana %/s, tempo para o bônus, quanto dura a marca);
     * o bônus do amanhecer (dano %, min); a chance por minuto de chamar um monstro, a que distância; as vagas da caixa.
     */
    /** Marco 44 (D-178): a vila à noite: a partir de que noite as lojas `fecham` e o estoque do vendedor da noite. */
    /** Marco 44 (D-178): os elementos mais fortes à noite e de dia, e quanto (% no auge). */
    elementosPelaHora: { noite: readonly string[]; dia: readonly string[]; pct: number };
    /** Marco 53 (D-203): `sobretaxa`, o quanto a mais cobram à noite as lojas da lista (o vendedor da noite e o andarilho). */
    entradaVilas: { ouroInicial: number; descontoPorMissao: number };
    vilaNoite: { fechaDesde: number; fecham: readonly string[]; estoque: readonly string[]; sobretaxa: { lojas: readonly string[]; pct: number } };
    acampamento: {
      chamadoChancePct: number; lenhaPorNoite: number; duraMin: number; raioFogo: number; raioDescanso: number; noiteDesde: number; curaPctPorS: number;
      descansoMinS: number; marcaMin: number; bonusDanoPct: number; bonusMin: number; atraiChancePorMinPct: number;
      atraiDistancia: [number, number];
      magias: { raioRevelacao: number; fraquezaPct: number; raioAtracao: number; atracaoMult: number };
      /** D-217 (06/12/2026): a party no acampamento. */ party: { raioBase: number; raioPorBarraca: number; mesclaExpiraS: number };
      /** 14/12/2026: quantos selos (ou reforços) o totem inscreve de uma vez. */
      inscricaoMax: number;
    };
    ofertas: { periodoS: number; duracaoS: number; quantidade: number; centrais: string[]; avancadas: string[] };
    /**
     * O estoque renova a cada periodoDias do jogo. O fuso e o início da semana (domingo = 0) só se aplicam
     * à contagem de contas ativas. A dungeon leva itens da vila, incomuns e raros garantidos e tem chance
     * de um raro extra, um épico e um lendário, até o nível da dungeon mais nivelFolga.
     */
    lojaDungeon: { periodoDias: number; inicioSemanaAtivos: number; fusoHoras: number; basicos: number; incomuns: number; raros: number; raroExtraChancePct: number; epicoChancePct: number; lendarioChancePct: number; nivelFolga: number };
    /** Só o dono abre o túmulo por `donoExclusivoS` (fora das regiões com PvP); some em `duracaoS`. */
    tumulo: { donoExclusivoS: number; duracaoS: number };
    /** Custo do portal: base + por região de distância (Chebyshev na grade do reino). */
    portal: { ouroBase: number; ouroPorRegiao: number; recargaS: number };
    /** A coleta canaliza por `canalMs` (o dano interrompe) a até `raio` células; o nó volta em `renascerS`. */
    coleta: { canalMs: number; renascerS: number; raio: number };
    /** No covil, quem causou ao menos esta % do dano no boss leva o próprio sorteio. */
    covil: { contribuicaoMinPct: number };
    checkpointS: number;
    /** Marco 53 (D-203): a reserva da sessão de quem caiu no Mundo, em segundos. */
    reconexaoS: number;
    /** 23/12/2026 (D-231): quanto o corpo de quem caiu ainda fica no mundo, em segundos (depois, só a sessão espera). */
    corpoAusenteS: number;
    passagemProtecaoS: number; // imunidade breve nas chegadas comuns
    saidaDungeonProtecaoS: number; // ocultação até atacar ou esgotar o prazo
    /** Marco 38 (08/11/2026, D-142): o passo do mercador errante e a distância em que ele para perto de alguém. */
    errantes: { passoMs: number; pausaPertoCelulas: number };
    /** Marco 38: a escolta chega a `raioChegada` células da porta; o protegido dura `duracaoMin`. */
    escolta: { raioChegada: number; duracaoMin: number };
    /**
     * Marco 38: a Pedra de retorno conjura por `conjuracaoMs` num círculo de `raioCirculo` células. Sair antes de
     * `cancelaAteMs` cancela; sair depois leva a um lugar ao acaso do reino (e devolve a pedra).
     */
    retorno: { conjuracaoMs: number; cancelaAteMs: number; raioCirculo: number };
    /**
     * 09/11/2026 (D-143): o Portal temporário (aberto por `duracaoS`), a chance de cada monstro do Mundo deixar o
     * fragmento ou o portal inteiro, e quantos minutos a lápide de quem morreu fica marcada no mapa.
     */
    portalTemporario: { duracaoS: number; fragmentosAcampamento: number; fragmentoChancePct: number; inteiroChancePct: number; lapideMin: number };
    /** Marco 38: a fusão elemental: o efeito na arma e a resistência nas peças, por grau (1 a 3). */
    fusao: { chanceArmaPct: number[]; resistenciaPct: number[]; valorPct: number[] };
    /** Marco 30 (D-129): o baú do banco (por personagem, em qualquer vila). */
    cargueiro: { itemRecusado: string; ouro: number; taxa: number };
    banco: { mochilas: number }; entregador: { duracaoMs: number }; // D-217: banco de `mochilas` mochilas; o lobo entregador.
    /** Missões aceitas ao mesmo tempo e quantas o quadro oferece por dia. */
    /** Marco 44 (D-178): `ofertasDaNoite` são as missões a mais que o quadro mostra à noite. */
    missoes: { ativasMax: number; ofertasPorQuadro: number; ofertasDaNoite: number };
    /** Chat: o raio do canal local, o tamanho da mensagem, o limite por janela e o histórico do cliente. */
    chat: { raioLocal: number; maxTexto: number; porJanela: number; janelaS: number; historico: number };
    grupo: { max: number; conviteS: number };
    social: typeof balanceJson.mundo.social;
    desafios: typeof balanceJson.mundo.desafios;
    /** Troca direta: a distância entre os dois e as pilhas por lado. */
    troca: { raio: number; maxItens: number };
    /** Mercado do reino: as taxas que tiram ouro da economia, o limite de anúncios, a validade e a página. */
    mercado: { taxaAnuncioPct: number; taxaVendaPct: number; anunciosPorPersonagem: number; duracaoH: number; precoMax: number; pagina: number;
      /** 23/12/2026 (D-231): cada pedido ao mercado consulta o banco de dados; quantos cabem por janela, por pessoa. */
      pedidos: { porJanela: number; janelaS: number } };
    /** Marco 30 (D-129): os eventos por região, sorteados por janela de tempo (mundo/eventos-mundo.ts). */
    eventos: RegrasDeEventos;
    /** Marco 42 (15/11/2026, D-176): o dia e a noite do Mundo (mundo/ciclo.ts). */
    ciclo: RegrasDoCiclo;
    /** Marco 42 (D-176): os monstros da noite e das matas fechadas (mundo/noite.ts). */
    noite: RegrasDaNoite;
  };
  armadilhas: {
    revelarIntervaloMs: number;
    raioBase: number;
    /** +1 de raio a cada tantos pontos acima de 10. */
    raioPorPontos: number;
    chanceBasePct: number;
    chancePorPontoPct: number;
    chanceMaxPct: number;
    desarmeBasePct: number;
    desarmePorPontoPct: number;
    desarmeMaxPct: number;
    desarmeMs: number;
    xpDesarme: number;
    /**
     * 06/11/2026 (D-135): o disparo fere o valor da armadilha mais `vidaAtualPct` da vida atual (menos nos arquétipos
     * de `semPctArquetipos`) e puxa a vítima até `puxaoCelulas` na direção do hostil a ela mais perto (até
     * `puxaoRaio`). A de explosão ainda atordoa; `elementalPct` das de fase são elementais; no Mundo, cada sala de
     * masmorra tem `mundoPorSala`.
     */
    vidaAtualPct: number;
    semPctArquetipos: readonly string[];
    puxaoCelulas: number;
    puxaoRaio: number;
    explosaoAtordoarMs: number;
    elementalPct: number;
    mundoPorSala: number;
    /** 07/11/2026 (D-135): o raio em que a Vista de armadilha revela sem teste. */
    vistaRaio: number;
    /** D-170: quem pisa a armadilha e ela só dispara depois deste tempo (ms), por classe (o salto para trás a evita). */
    retardoPorClasse: Record<string, number>;
    semRetardoDepoisDoRecuoMs: number;
  };
  /** Marco 42 (15/11/2026, D-176): os limiares do relevo (world/relevo.ts). */
  relevo: RegrasRelevo & { vantagemAlcancePorNivel: number; vantagemAlcanceMax: number; /** Marco 43 (D-177): px de tela por nível no isométrico. */ pxPorNivel: number };
  inventario: {
    /** Entradas na mochila; consumíveis iguais empilham até `pilhaMax`. */
    capacidade: number;
    pilhaMax: number;
    soltarEsperaMs: number; soltarEsperaMaxMs: number; // Marco 53 (D-203): a espera de quem soltou (ms) e o teto.
  };
  /** Marco 14 (D-059): ranks, barra e pontos de habilidade; orçamento de poder; habilidades geradas. */
  habilidades: RegrasHabilidades;
  orcamento: RegrasOrcamento;
  geracao: {
    chanceInimigo: number;
    chancePorNivel: number;
    chanceMax: number;
    habilidadesBoss: number;
    chanceSecundario: number;
    /** Chance de um livro raro (habilidade gerada) entre os itens sorteados. */
    chanceLivroRaro: number;
  };
  /** Marco 15 (D-061): as alavancas de cada dificuldade e a escala pelo tamanho do grupo. */
  /**
   * Marco 31 (31/10/2026, D-130): o visual sombrio. Os raios de luz (em células) e o escuro do exterior, a mistura e a
   * oclusão do chão texturizado (render/solo/) e a parede alta do isométrico (altura em células, esmaecimento).
   */
  visual: {
    /**
     * 14/12/2026: o aviso da câmera afastada. Abaixo de `abaixoDe` de zoom a vista pega área demais e o jogo pode
     * travar; com `inimigosNaVista` hostis à vista o aviso vira alerta.
     */
    avisoZoom: { abaixoDe: number; inimigosNaVista: number };
    luz: { raioJogador: number; raioSemTocha: number; intensidadeTocha: number; intensidadeSemTocha: number; haloSemTocha: number[]; intensidadeFogo: number; intensidadeJanela: number; intensidadeVila: number; raioJanela: number; raioTocha: number; raioObjeto: number; raioMagia: number; resolucaoMapa: number; realceMinimo: number; escuridaoExterior: number; clareza: number };
    /** Ajuste de 31/10/2026 (D-130): até quanto ouro cada monte vai (o maior fica com o resto). */
    ouroMontes: number[];
    solo: { amostrasPorCelula: number; raioMistura: number; ruidoBorda: number; aoRaio: number; aoForca: number; macroForca: number; variacaoCobre: number };
    paredeIso: { altura: number; alcanceSala: number; alphaFade: number; telhadoPerto: number };
    /** Marco 42 (15/11/2026, D-176): a tinta do chão das regiões do Mundo sem tema, pelo bioma (#rrggbb). */
    gradacao: { tintaPadrao: string; biomas: Record<string, string> };
  };
  /** Marco 15 (D-061): as metas do ritmo, conferidas pelo simulador (tools/balanceamento) e pelo teste "ritmo". */
  metas: {
    /** Os presets que contam como "inimigo comum". */
    comuns: string[];
    comum: { golpesMin: number; golpesMax: number; tempoMinS: number; tempoMaxS: number; tempoMinSPorClasse?: Readonly<Record<string, number>> };
    aguenta: { golpesMin: number; golpesMax: number };
    /** 25/12/2026 (D-247): os campos `...PorClasse` trocam o limite geral só para a classe citada (aqui, quem derruba o chefe mais depressa). */
    chefe: { tempoMinS: number; tempoMaxS: number; nivelJogador: number; nivelChefe: number; tempoMinSPorClasse?: Readonly<Record<string, number>> };
    /** D-188, adendo (20/11/2026): `tempoMinSPorClasse` baixa o piso de uma classe (nenhuma desde o Druida, D-223; o Mago desde a D-225, a Descarga). */
    pvpLivre: { tempoMinS: number; tempoMaxS: number; nivel: number; tempoMinSPorClasse?: Readonly<Record<string, number>> };
    avisoUtilMinMs: number;
    grupo: { tempoMinPctDoSolo: number; tempoMaxPctDoSolo: number; tempoMinPctPorClasse?: Readonly<Record<string, number>> };
    invocacao: { fatiaMinPct: number; fatiaMaxPct: number };
    /** Marco 17: na arena com a ficha inteira, a build focada e o equipado vencem a maioria dos duelos. */
    /**
     * Marco 39 (D-148): o equipado vence o sem equipamento (`vitoriasMinPct`); a build focada e a dispersa ficam no mesmo
     * patamar (nenhuma vence sempre: `focadaMinPct` a `focadaMaxPct`), porque os estilos premiam os dois caminhos.
     */
    /** Marco 39 (D-153): `niveisDispersa`, os níveis em que a focada enfrenta a dispersa (o generalista não fica para trás). */
    build: { nivel: number; niveisDispersa: number[]; vitoriasMinPct: number; focadaMinPct: number; focadaMaxPct: number; focadaMaxPctPorClasse?: Readonly<Record<string, number>> };
    /** Marco 28 (D-127): a luta nos níveis altos e o tempo do 30 ao 100 (em vezes o do 1 ao 30). */
    nivelAlto: { niveis: number[]; vitoriasMinPct: number; tempoMinS: number; tempoMaxS: number; ritmoNiveis: number[]; razaoTempoMin: number; razaoTempoMax: number; tempoMinSPorClasse?: Readonly<Record<string, number>>; tempoMinSPorNivelEClasse?: Readonly<Record<number, Readonly<Record<string, number>>>> };
    /** Marco 30 (D-129): o ritmo das regiões do Mundo e o tempo dos covis de boss (tools/balanceamento/mundo.ts). */
    mundo: { regiaoVitoriasMinPct: number; covilGrupo: number; covilTempoMinS: number; covilTempoMaxS: number; covilSoloTempoMaxS: number };
  };
  dificuldades: Record<Dificuldade, RegrasDificuldade>;
  grupo: RegrasGrupo;
  /**
   * Marco 15 (§2.5, D-061): o inimigo cresce com o nível — cada atributo ganha `porNivel` a cada nível a partir de
   * `aPartirDoNivel` (vida pela Constituição, dano pelo atributo da classe); o XP cresce pela `xp.curva` (D-235).
   */
  /**
   * Marco 17 (D-063): tetos de crescimento entre dois certificados do personagem (por minuto de jogo, com folga) e
   * o nível até onde um personagem sem certificado anterior é aceito.
   */
  /** Marco 17 (D-063): equipamento gerado por semente (progression/gerar-item.ts). */
  itensGerados: RegrasItensGerados;
  integridade: {
    nivelSemHistorico: number;
    xpPorMinutoBase: number;
    xpPorMinutoPorNivelPct: number;
    folgaXp: number;
    ouroPorMinuto: number;
    folgaOuro: number;
    itensPorMinuto: number;
    folgaItens: number;
    minutosMaxPorCertificado: number;
  };
  inimigos: {
    /** `reto` (25/12/2026, D-246): conta todo nível até o 100, sem o `rendimentoAcima` dos atributos (a vida). */
    crescimento: { atributo: keyof Atributos; porNivel: number; aPartirDoNivel: number; ateNivel?: number; reto?: boolean }[];
    /** A vida de todo inimigo, em % da fórmula (§2.5): o ajuste fino do ritmo sem mexer em cada preset. */
    vidaPct: number;
  };
  ia: RegrasIa;
}

/** Quantos objetos de uma categoria o spawner mantém no mundo, e a chance por rodada. */
export interface CategoriaSpawner {
  max: number;
  chance: number;
}

/** Números da IA (§2.6). */
export interface RegrasIa {
  arvores: typeof balanceJson.ia.arvores;
  /** Marco 18: quem leva golpe persegue o agressor na hora (e troca para o último que bateu). */
  revide: boolean;
  /** Ajuste de 15/10/2026 (D-060): quanto o alvo pode ficar fora da zona durante o "?" antes do inimigo desistir. */
  gracaForaDaZonaMs: number;
  patrulhaAvaliacaoMs: number;
  patrulhaPassoMs: number;
  chanceAproximar: number;
  /** Marco 26 (D-122): a patrulha só se aproxima de quem está a até este raio (células, Manhattan). */
  raioAproximar: number;
  chanceManter: number;
  /** Opções mais curtas que a base, com a chance de cada uma (a base fica com o restante). */
  hesitacao: { s: number; chance: number }[];
  hesitacaoBaseS: number;
  /** Marco 26 (28/10/2026, D-118): o "?" nunca passa disto (depois do preset e da dificuldade). */
  hesitacaoMaxS: number;
  /** Cada ponto de Carisma acima do neutro multiplica as chances por este fator. */
  fatorCarisma: number;
  maxPassosPerseguicao: number;
  recalcularDistancia: number;
  maxFalhasCaminho: number;
  desistirAposMs: number;
  /** 09/11/2026 (D-144): mais longe que isso do alvo, a perseguição acaba (e não conta como perseguido). */
  perseguicaoMaxCelulas: number;
  checagemDesistenciaMs: number;
  chanceDesistir: number;
  distanciaMinAtirador: number;
  distanciaMaxAtirador: number;
  /**
   * 04/11/2026 (D-132): o fôlego de caça. O perseguidor corpo a corpo que segue fora do alcance por mais de
   * `carenciaMs` ganha velocidade até `maxPct` em `rampaMs`, mais `porNivelPct` por nível acima do alvo (até
   * `nivelMaxPct`). Zera ao chegar ao alcance, trocar de alvo ou largar a perseguição. Os chefes recebem só
   * `chefeMult` do bônus (bem menos que os outros).
   */
  caca: { carenciaMs: number; rampaMs: number; maxPct: number; porNivelPct: number; nivelMaxPct: number; chefeMult: number };
  /**
   * 08/11/2026 (D-139): a cadência pelo nível (entities/ia-cadencia.ts). O intervalo do preset encurta `porNivelPct`
   * por nível acima do 1 (até `maxPct` mais rápido, nunca abaixo de `intervaloMinMs`); a fração dos ataques que viram
   * skill parte de `habilidadeBasePct` e sobe `habilidadePorNivelPct` por nível (até `habilidadeMaxPct`). Os chefes
   * usam `intervaloChefeMult` do intervalo base e recebem `chefeMult` dos bônus de nível.
   */
  cadencia: {
    porNivelPct: number;
    maxPct: number;
    intervaloMinMs: number;
    habilidadeBasePct: number;
    habilidadePorNivelPct: number;
    habilidadeMaxPct: number;
    chefeMult: number;
    intervaloChefeMult: number; antecipacaoChefeCelulas: number;
  };
  /**
   * 09/11/2026 (D-143): onde há fogo amigo (as regiões PvP do Mundo), os monstros só se veem como alvo quando se
   * estranham. A cada `intervaloMs`, com outro monstro a até `raio` células, sorteia `foraPct` (sem perseguir jogador)
   * ou `perseguindoPct` (perseguindo um); quem sorteia briga com ele por `duracaoMs`.
   */
  estranhamento: { foraPct: number; perseguindoPct: number; intervaloMs: number; duracaoMs: number; raio: number };
  /**
   * Marco 25 (25/10/2026, D-100): quanto uma célula de perigo pesa no caminho de quem evita (em passos); o raio da
   * busca pela área do próprio elemento e a vida em que sai dela; o intervalo dos sorteios táticos (cura, foco); o
   * raio em que se vê uma armadilha disparar e quantos donos de armadilha a IA lembra.
   */
  custoPerigo: number;
  curaAfimRaio: number;
  curaAfimSaiPct: number;
  sorteioTaticoMs: number;
  armadilhaVistaRaio: number;
  armadilhasLembradas: number;
  /** Marco 25 (D-100): arquétipos que não largam a posição para se esquivar da telegrafia (o chefe segura o lugar). */
  arquetiposFirmes: string[];
  /**
   * 06/11/2026 (D-135): o saltador (entities/ia-especiais.ts) começa a corrida a partir de `distanciaMin` células e até
   * `folgaCorrida` além do alcance do salto; a corrida dura `corridaMs` com `corridaPct` de velocidade e acaba no salto.
   */
  saltador: { distanciaMin: number; folgaCorrida: number; corridaMs: number; corridaPct: number };
  /** O intervalo entre saltos vem da recarga de runa_do_medroso. */
  armadilheiro: { raioCerco: number; passoRad: number };
}

// O JSON importado tipa `raridadeMinBoss` como string e as tuplas como listas; o leitor de conteúdo e os testes conferem.
/** Marco 25 (D-102): um valor nos níveis 1, 20 e 30 (linear entre eles). */
export interface CurvaPorNivel {
  n1: number;
  n20: number;
  n30: number;
}

export const BALANCE_PADRAO: Balance = balanceJson as unknown as Balance;
export interface ContextoSimulacao {
  readonly fase: Fase;
  readonly balance: Balance;
  readonly conteudo: Conteudo;
  readonly modo: ModoDeJogo;
}
