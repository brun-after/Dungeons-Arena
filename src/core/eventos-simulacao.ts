// Eventos que a simulação grava a cada tick. O adaptador de apresentação os publica no
// barramento (events.ts) depois do tick; a simulação nunca chama a interface.
// Eventos visuais não são autoridade sobre HP: o estado basta para reconstruir a tela (§3.6).

import type { Animal } from '../combat/druida/dados';
import type { TipoTerrenoVivo } from '../world/ambiente-tipos';
import type { FaseDoCirculo, ParteDaMistura, TipoCirculo } from '../combat/circulos/tipos';
import type { Dificuldade } from '../modos/dificuldade';
import type { Celula, EntidadeId } from './comandos';
import type { TipoObjeto } from './estado';
import type { TipoEfeito } from '../combat/registro-efeitos';
import type { Elemento } from '../combat/elementos';
import type { Slot } from '../modos/modo';
import type { StatusCaminho } from '../world/navegacao';
import type { PontaElemental } from '../progression/vinculo';

/** Marco 26 (D-124): o que deslocou alguém (o evento `deslocado`). */
// Marco 40 (13/11/2026): o recuo (o Salto para trás) desliza com o pulo, não como o avanço.
export type CausaDeslocamento = 'puxao' | 'empurrao' | 'arremesso' | 'avanco' | 'teleporte' | 'troca' | 'recuo';

/** Marco 63 (23/12/2026, D-239): o que aconteceu com um construto ou com a máquina do Artífice. */
export type FaseDaTecnomagia =
  | 'vestiu' | 'plantou' | 'encaixou' | 'desmontou' | 'quebrou' | 'venceu' | 'guardou' | 'consertou' | 'bloqueou' | 'segurou' | 'triturou'
  | 'montou' | 'entrou' | 'saiu' | 'chamou' | 'pediu' | 'saltou' | 'desabou';
export type MotivoRecusa =
  /** D-253: a ponta da skill ainda está na corda do Arqueiro. */
  | 'na_corda'
  | 'nadando'
  /** D-188: o Aventureiro com as três feras cansadas não usa skill de classe. */
  | 'sem_companheiro'
  | 'sem_habilidade'
  | 'vida_cheia'
  | 'sem_destrocos'
  | 'sem_invocacao'
  | 'ocupado'
  | 'bloqueado'
  | 'recarga'
  | 'recurso'
  | 'sem_alvo'
  | 'fora_de_alcance'
  /** Marco 8A-2: limite de invocações ou armadilhas do modo, recusado antes de cobrar (§5.6). */
  | 'limite'
  /** Marco 24 (D-094): o par das teclas 1 e 2 não forma ultimate, ou o medidor não encheu. */
  | 'sem_ultimate'
  | 'sem_carga'
  /** Marco 40 (D-164): o movimento da classe não deixa (voando, no telhado, na tirolesa, decolando). */
  | 'movimento';

/** Recusas de mochila, equipamento e pontos (marco 6). */
export type MotivoItem =
  | 'sem_mochila'
  | 'nao_encontrado'
  | 'slot_invalido'
  | 'nivel_insuficiente'
  | 'mochila_cheia'
  | 'nao_consumivel'
  | 'sem_efeito'
  | 'alvo_pocao'
  | 'receita_desconhecida'
  | 'receita_conhecida'
  | 'preparo_em_combate'
  | 'sem_pontos'
  | 'atributo_no_maximo'
  /** Marco 28 (D-127): o ponto passaria do teto nível + folga; o pergaminho não acha lugar para a criatura. */
  | 'atributo_acima_do_nivel'
  | 'sem_espaco'
  /** Marco 9A: interação, loja e baú. */
  | 'nada_perto'
  | 'congelado'
  | 'em_recarga'
  | 'loja_fechada'
  | 'fora_do_estoque'
  | 'sem_ouro'
  | 'nao_vendavel'
  | 'trancado'
  /** Ajuste de 16/10/2026 (D-067): loja com hostil perseguindo (o descanso saiu do jogo). */
  | 'em_perigo'
  /** Marco 10A-3: pergaminho de invocação acima do limite do modo (recusado antes de gastar). */
  | 'limite'
  /** Marco 14: livro de uma habilidade que o personagem já conhece. */
  | 'ja_conhece'
  /** Marco 18 (D-068): já há um estudo em andamento (o livro não é gasto). */
  | 'estudando'
  /** Marco 24 (D-094): livro de skill de outra classe. */
  | 'outra_classe'
  /** Marco 18 (D-070): a forja pede material que falta. */
  | 'livro_ferida'
  | 'livro_ponto'
  | 'ajuste_metal'
  | 'ajuste_pocao'
  | 'mistura_invalida'
  | 'sem_material'
  /** Marco 29 (D-128): a coleta levou dano durante o canal. */
  | 'interrompido'
  | 'sem_espaco_no_chao'
  /** Marco 44 (D-178): a lenha só monta fogueira no ermo; a fogueira apagada pede a tocha acesa (ou uma skill de fogo). */
  | 'sem_acampamento'
  | 'tocha_dia'
  | 'fogo_apagado';

/** Marco 14: por que a habilidade não subiu de rank ou não foi para a barra. */
export type MotivoHabilidade =
  | 'usar_acelerador'
  | 'essencia_incompativel'
  | 'rank_desatualizado'
  | 'sem_ficha'
  | 'desconhecida'
  | 'nao_aprendivel'
  | 'rank_maximo'
  | 'sem_pontos'
  | 'nivel_baixo'
  | 'caminho_invalido'
  | 'tecla_invalida'
  | 'passiva'
  /** Marco 18 (D-068): já estuda outra habilidade; ou não há estudo para acelerar, ou acabaram as acelerações. */
  | 'estudando'
  | 'sem_estudo'
  | 'aceleracoes_esgotadas'
  /** Recusas da transmutação. A runa de transmutação é exigida só ao refazer uma fórmula conhecida. */
  | 'fusao_partes'
  | 'habilidade_ferida'
  | 'fusao_teto'
  | 'fusao_runa'
  | 'fusao_transmutacao'
  | 'fusao_material'
  /** Marco 52 (D-198): a fusão desta fórmula já está no 1º nível de raridade. */
  | 'fusao_maxima'
  /** Marco 24 (D-094): a tecla não aceita esse tipo (1–2 só de classe, 3–6 só gerais); a geral ainda não foi liberada
   *  por livro; a skill de classe não se aprende nem sobe com ponto (vem do livro e do nível). */
  | 'tecla_errada'
  | 'nao_liberada'
  | 'de_classe'
  /** Marco 24 (D-095): só passivas gerais se ligam; a troca é fora de combate e até o limite. */
  | 'nao_passiva'
  | 'em_combate'
  | 'limite_passivas';

export type MotivoCancelamento = 'morte' | 'interrompido' | 'alvo_invalido' | 'substituido';

export interface EventoExtraordinario {
  t: 'extraordinaria';
  tick: number;
  fonteId: EntidadeId;
  tipo: import('../combat/fusao/extraordinarias').Extraordinaria | 'procedural';
  ritual?: import('../combat/fusao/rituais').RitualVisual;
  acaoId?: number;
  fase: 'inicio' | 'impacto' | 'fim';
  x: number;
  y: number;
  destinoX: number;
  destinoY: number;
  origemId?: EntidadeId;
  destinoId?: EntidadeId;
  duracaoMs: number;
  raio: number;
}

export type EventoSimulacao =
  | EventoExtraordinario
  | { t: 'ritualAcampamento'; tick: number; id: EntidadeId; x: number; y: number; raio: number; barreira?: import('../mundo/selos').ElementoDeSelo | null; chama?: import('../mundo/magias-fogueira').MagiaDaFogueira | null }
  | { t: 'orbeDeSelo'; tick: number; x: number; y: number; alvoId: EntidadeId; origem: { x: number; y: number }; elemento: import('../mundo/selos').ElementoDeSelo; viagemMs: number }
  | { t: 'pulsoDeSelo'; tick: number; alvoId: EntidadeId; x: number; y: number; origem: { x: number; y: number }; efeito: import('../mundo/selos').ElementoDeSelo | 'cura' }
  | { t: 'moveu'; tick: number; id: EntidadeId; x: number; y: number }
  | { t: 'caminhoFalhou'; tick: number; id: EntidadeId; status: Exclude<StatusCaminho, 'alcancado'> }
  | {
      t: 'acaoIniciada';
      preparaOrbital?: boolean;
      preparaGiro?: boolean;
      raioCombo?: number;
      tick: number;
      acaoId: number;
      atorId: EntidadeId;
      habilidadeId: string;
      chave: string;
      /** Diagnóstico de balanceamento (18/10/2026): custos efetivamente cobrados, após afinidades. */
      custoMana?: number;
      custoVida?: number;
      alvoId: EntidadeId | null;
      alvoX: number;
      alvoY: number;
      inicioTick: number;
      lancamentoTick: number;
      impactoPrevistoTick: number;
    }
  | { t: 'seloMaestria'; tick: number; fonteId: EntidadeId; habilidadeId: string; classe: string; opcoes: number[]; lendaria: boolean; x: number; y: number }
  | { t: 'variacaoDeArma'; tick: number; fonteId: EntidadeId; variacao: 'giro' | 'riposta'; x: number; y: number }
  | { t: 'faseLancada'; tick: number; acaoId: number; fonteId: EntidadeId; habilidadeId: string; chave: string; origem: Celula; mira: Celula; celulas: Celula[]; origemVisual?: { x: number; y: number }; destinoConjurador?: Celula }
  | { t: 'obraSurgiu'; tick: number; fonteId: EntidadeId; x: number; y: number; preset: 'pedregulho' | 'estatua_de_gelo' }
  | { t: 'vidroRefletiu'; tick: number; fonteId: EntidadeId; x: number; y: number; dirX: number; dirY: number }
  | { t: 'anelDeGizFechado'; tick: number; fonteId: EntidadeId; alvoId: EntidadeId; celulas: Celula[] }
  | { t: 'acaoRecusada'; tick: number; atorId: EntidadeId; habilidadeId: string; motivo: MotivoRecusa }
  | { t: 'acaoCancelada'; tick: number; acaoId: number; atorId: EntidadeId; motivo: MotivoCancelamento }
  | { t: 'projetilLancado'; tick: number; projetilId: number; acaoId: number; donoId: EntidadeId; habilidadeId: string; chave: string }
  | { t: 'projetilFim'; interceptadoPor?: EntidadeId; defesa?: string; tick: number; projetilId: number; motivo: 'acertou' | 'parede' | 'expirou' }
  /** D-251 (26/12/2026): o projétil passou pela Linha do Espelho e virou dois. */
  | { t: 'projetilDobrado'; tick: number; projetilId: number; parId: number; donoId: EntidadeId; x: number; y: number }
  // Marco 27 (29/10/2026, D-126): o solo amaldiçoado e a runa (combat/solos.ts).
  | { t: 'soloCriado'; tick: number; soloId: number; acaoId: number; donoId: EntidadeId; habilidadeId: string; chave: string; x: number; y: number; raio: number; forma: 'quadrado' | 'cone'; dirX?: number; dirY?: number; atrasoMs: number }
  | { t: 'soloPulsou'; habilidadeId?: string; tick: number; soloId: number; x: number; y: number; raio: number; atingidos: number }
  /**
   * Marco 60 (05/12/2026, D-215): um círculo do Alquimista inscrito, alimentado (o frasco ou o golpe que passou), que
   * respondeu, bloqueou um tiro, foi liberado ou sumiu; `partes` é a mistura no liberar (do maior para o menor).
   */
  | { t: 'circulo'; tick: number; fase: FaseDoCirculo; circuloId: number; donoId: EntidadeId; habilidadeId: string; tipo: TipoCirculo; x: number; y: number; raio: number; peso?: number; deX?: number; deY?: number; chegaTick?: number; elemento?: Elemento | null; partes?: { parte: ParteDaMistura; pct: number }[]; alvos?: EntidadeId[]; chegaEm?: number[]; cheio?: number; ultimateId?: string; chave?: string; raioMais?: number }
  | { t: 'soloFim'; tick: number; soloId: number }
  /** 07/11/2026 (D-136): uma lança de osso saiu do peito de um morto (o render desenha da origem ao fim). */
  | { t: 'lancaDeOsso'; tick: number; acaoId: number; chave: string; donoId: EntidadeId; mortoId: EntidadeId; deX: number; deY: number; paraX: number; paraY: number }
  /** Marco 28 (D-127): um marco do atributo de classe disparou (o render desenha pelas células). */
  | { t: 'marcoDeClasse'; tick: number; id: EntidadeId; marco: string; celulas: { x: number; y: number }[]; itemId?: string }
  | {
      t: 'impacto';
      /** Reforço em pontos e porcentagem ignorada pelo impacto, já incluindo a parcela da classe. */
      defesaExtra?: number;
      penetracaoDefesa?: number;
      penetracaoClasse?: number;
      respostaDefensiva?: import('../entities/criaturas/leitura').RespostaDefensiva;
      giroDaArma?: boolean;
      saltoDeId?: EntidadeId;
      tick: number;
      acaoId: number;
      fonteId: EntidadeId;
      alvoId: EntidadeId;
      habilidadeId: string;
      /** Marco 14: a chave compilada (o visual escala com o rank). */
      chave: string;
      dano: number;
      /** HP efetivamente retirado, sem excesso letal; dano mantém o valor histórico. */
      danoEfetivo?: number;
      /** Marco 24 (D-097): o golpe pegou pelas costas. */
      costas?: boolean;
      /** Absorção de escudo neste impacto, após esquiva/aparo. */
      absorvidoEscudo?: number;
      cura: number;
      d20: number;
      mult: number;
      falha: boolean;
      critico: boolean;
      imune: boolean;
      /** Ordem do alvo no impacto em área, para escalonar os números (§2.7). */
      indice: number;
      /** Marco 14: sinergias de elemento disparadas neste golpe (ids de interacoes.json). */
      sinergias: string[];
      /** Marco 23 (D-092): o alvo afim absorveu o elemento (a `cura` veio do golpe). */
      absorveu?: boolean;
    }
  | { t: 'esquivou'; tick: number; acaoId: number; atorId: EntidadeId; alvoId: EntidadeId }
  /** Marco 14: habilidade aprendida ou com rank novo (e o caminho escolhido, nos ranks de evolução). */
  | { t: 'habilidadeMudou'; tick: number; id: EntidadeId; habilidadeId: string; rank: number; caminho: string | null }
  | { t: 'habilidadeRecusada'; tick: number; id: EntidadeId; habilidadeId: string; motivo: MotivoHabilidade }
  /** Marco 24 (D-095): uma passiva geral ligada ou desligada. */
  | { t: 'passivaDefinida'; tick: number; id: EntidadeId; habilidadeId: string; ligada: boolean }
  // Marco 18 (D-068): o estudo de uma habilidade nova.
  | { t: 'estudoIniciado'; tick: number; id: EntidadeId; habilidadeId: string; totalTicks: number }
  /** Marco 50 (D-196): a transmutação consumiu as partes e a fusão começou a ser estudada. */
  | { t: 'receitaAprendida'; tick: number; id: EntidadeId; itemId: string }
  | { t: 'portaisCriados'; tick: number; id: EntidadeId; qtd: number }
  | { t: 'poderItem'; tick: number; id: EntidadeId; familia: number; x: number; y: number; pontos: { x: number; y: number }[] }
  | { t: 'publicacao'; tick: number; id: EntidadeId; itemId: string }
  | { t: 'pocaoPreparada'; tick: number; id: EntidadeId; itemId: string; qtd?: number; extras?: number }
  | { t: 'fusaoFalhou'; tick: number; id: EntidadeId }
  | { t: 'fusaoCriada'; tick: number; id: EntidadeId; habilidadeId: string; partes: string[]; /** Marco 52 (D-198): o nível (3 comum, 1 o mais raro) e se melhorou a fusão da mesma fórmula. */ raridade: 1 | 2 | 3; melhorou: boolean }
  /** Marco 24 (D-094): o livro de uma geral a liberou (aprender custa um ponto). */
  | { t: 'habilidadeLiberada'; tick: number; id: EntidadeId; habilidadeId: string }
  | { t: 'estudoAcelerado'; tick: number; id: EntidadeId; habilidadeId: string; restanteTicks: number }
  | { t: 'estudoConcluido'; tick: number; id: EntidadeId; habilidadeId: string }
  // Marco 18 (D-068, D-069): ressonância nova, combo feito e o renascer do item.
  | { t: 'estiloDespertou'; tick: number; id: EntidadeId; estilo: string }
  /** Marco 39 (D-149): o personagem antigo passou pela tela de atualização. */
  | { t: 'personagemAtualizado'; tick: number; id: EntidadeId; sistema: number }
  /** Marco 40 (13/11/2026, D-164): o movimento da classe (ativo = trocado no G; início, fim, recusado ou o bônus perdido). */
  | { t: 'movimentoClasse'; tick: number; id: EntidadeId; mov: string; fase: 'ativo' | 'inicio' | 'fim' | 'recusado' | 'perdeu' | 'emboscada'; motivo?: string; ponta?: PontaElemental; eco?: boolean; elemento?: Elemento | null; alvos?: EntidadeId[] }
  /** Marco 58 (D-212): a skill fechou um elo de forma com a anterior (o ritmo é o degrau, de 1 a 4). */
  | { t: 'eloDeForma'; tick: number; id: EntidadeId; elo: string; ritmo: number; pct: number; consumidas?: { x: number; y: number }[]; habilidadeId?: string; alvoId: EntidadeId | null; x: number; y: number }
  | { t: 'comboFeito'; tick: number; id: EntidadeId; combo: string; alvoId: EntidadeId | null; x?: number; y?: number; origemX?: number; origemY?: number; atorX?: number; atorY?: number; miraX?: number; miraY?: number }
  | { t: 'buffInteragiu'; tick: number; id: EntidadeId; regra: string }
  // Marco 18 (D-070): missões, origens raras, forja e o diário.
  | { t: 'missaoConcluida'; tick: number; id: EntidadeId; missao: string; itemId: string }
  | { t: 'origemRara'; tick: number; id: EntidadeId; origem: string; itemId: string }
  | { t: 'forjou'; tick: number; id: EntidadeId; receita: string; itemId: string }
  // Marco 22 (D-089): o Mago trocou de encarnação; o Arqueiro disparou o tiro carregado.
  | { t: 'encarnou'; tick: number; id: EntidadeId; elemento: 'fogo' | 'gelo' | 'raio' | 'terra' | 'veneno' | 'trevas' | 'sagrado'; dupla?: string }
  | { t: 'tiroCarregado'; tick: number; id: EntidadeId }
  // Marco 24 (24/10/2026, D-094): o medidor da ultimate encheu, e a ultimate saiu (par de skills e o id dela).
  | { t: 'ultimateCheia'; tick: number; id: EntidadeId }
  | { t: 'ultimateUsada'; tick: number; id: EntidadeId; ultimateId: string; acaoId: number }
  /** Ajuste de 24/10/2026 (D-091): a encarnação do Mago venceu. */
  | { t: 'encarnacaoAcabou'; tick: number; id: EntidadeId }
  /** Marco 62 (13/12/2026, D-225): a sobrecarga do Mago encheu, e a Descarga elemental saiu (no alvo, ou instável em volta). */
  | { t: 'sobrecargaCheia'; tick: number; id: EntidadeId }
  | { t: 'descargaElemental'; tick: number; id: EntidadeId; elementos: Elemento[]; x: number; y: number; instavel: boolean; origemX: number; origemY: number; raioOnda: number }
  /** Marco 61 (12/12/2026, D-223): o Druida mudou de forma (corpo e doador null: humano). */
  | { t: 'formaMudou'; tick: number; id: EntidadeId; corpo: Animal | null; doador: Animal | null; antes: Animal | null }
  /** D-223: a Forma Primordial (a ultimate do Druida) começou ou acabou. */
  | { t: 'giganteMudou'; tick: number; id: EntidadeId; gigante: boolean }
  /** Marco 24 (D-096): uma sinergia passiva agiu (a passiva geral ligada mudou a skill). */
  | { t: 'sinergiaPassiva'; tick: number; id: EntidadeId; sinergia: string }
  /** Marco 22 (D-090): o morto do Necromante longe demais voltou para o lado dele. */
  | { t: 'invocacaoRetornou'; tick: number; id: EntidadeId; donoId: EntidadeId; deX: number; deY: number; x: number; y: number }
  /**
   * Marco 26 (29/10/2026, D-124): alguém foi deslocado por um efeito (puxão, empurrão, arremesso, avanço, teleporte ou
   * troca). Só apresentação: o desenho desliza o corpo e a assinatura da skill (a corrente que recolhe) usa a ação.
   */
  | { t: 'pulsoAlquimico'; tick: number; fonteId: EntidadeId; chave: string; x: number; y: number; deX: number; deY: number; figura: import('../combat/fusao/fenomenos').Figura; raio: number }
  | { t: 'deslocado'; tick: number; id: EntidadeId; deX: number; deY: number; paraX: number; paraY: number; origemId: EntidadeId; causa: CausaDeslocamento; habilidadeId?: string; acaoId?: number; ms?: number }
  | { t: 'descoberta'; tick: number; id: EntidadeId; entrada: string }
  /** D-173 (14/11/2026): uma ressonância (eixo × elemento) disparou no golpe de `id` em `alvoId`. */
  | { t: 'ressonancia'; tick: number; id: EntidadeId; ressonancia: string; alvoId: EntidadeId; x: number; y: number }
  | { t: 'renasceu'; tick: number; id: EntidadeId; hp: number }
  | { t: 'barraMudou'; tick: number; id: EntidadeId }
  /** Marco 15: a dificuldade do mundo mudou. */
  | { t: 'dificuldadeMudou'; tick: number; nivel: Dificuldade }
  | { t: 'efeitoAplicado'; tick: number; saltoDeId?: EntidadeId; alvoId: EntidadeId; origemId: EntidadeId; habilidadeId?: string; tipo: TipoEfeito; ateTick: number }
  /** Marco 8A-2: invocação, dominação e armadilhas. */
  | { t: 'invocou'; tick: number; donoId: EntidadeId; id: EntidadeId; habilidadeId?: string; x?: number; y?: number }
  /** Marco 63 (D-239): `id` é o corpo, `donoId` o Artífice; `n` é o salto (0, 1, 2) ou a quantidade. */
  | { t: 'tecnomagia'; tick: number; id: EntidadeId; donoId: EntidadeId; fase: FaseDaTecnomagia; x: number; y: number; pecas?: readonly import('../combat/artifice/dados').Peca[]; obra?: string; paraX?: number; paraY?: number; alvoId?: EntidadeId; n?: number; /** A mana cobrada ao montar a peça. */ custoMana?: number }
  | { t: 'dominou'; tick: number; donoId: EntidadeId; id: EntidadeId }
  /** Marco 10A-3: cura do curador, explosão da isca e dispensa. */
  | { t: 'invocacaoCurou'; tick: number; id: EntidadeId; donoId: EntidadeId; cura: number }
  | { t: 'explodiu'; tick: number; id: EntidadeId; x: number; y: number; raio: number; cadaver?: boolean }
  | { t: 'dispensou'; tick: number; id: EntidadeId; quantidade: number }
  | { t: 'armadilhaArmada'; habilidadeId?: string; tick: number; donoId: EntidadeId; armadilhaId: number; x: number; y: number }
  // 06/11/2026 (D-135): o elemento do círculo (sem ele, explosão), se era a runa de pé e se o Passo leve protegeu.
  | { t: 'armadilhaDisparou'; tick: number; donoId: EntidadeId; armadilhaId: number; habilidadeId?: string; alvoId: EntidadeId; x?: number; y?: number; elemento?: Elemento; runa?: boolean; protegido?: boolean }
  // Marco 18 (D-068): a Sabedoria revela e desarma armadilhas.
  | { t: 'armadilhaRevelada'; tick: number; id: EntidadeId; armadilhaId: number; x: number; y: number }
  | { t: 'armadilhaDesarmada'; tick: number; id: EntidadeId; armadilhaId: number; sucesso: boolean }
  /** Marco 8A: o que um efeito periódico ou instantâneo fez (números na tela). */
  | { t: 'efeitoResultado'; executou?: boolean; de?: Celula; presaDaSeiva?: EntidadeId; presaDoDreno?: EntidadeId; tick: number; alvoId: EntidadeId; origemId: EntidadeId; habilidadeId?: string; tipo: TipoEfeito; dano: number; cura: number; mana: number }
  | { t: 'redemoinhoDeFolhas'; tick: number; x: number; y: number }
  | { t: 'morreu'; tick: number; id: EntidadeId; porId: EntidadeId | null; npc?: { autor: EntidadeId; x: number; y: number };
      ajuda?: { npcId: EntidadeId; autores: EntidadeId[] }; preset?: string; chefe?: boolean; x?: number; y?: number; creditado?: string }
  | { t: 'xpGanho'; tick: number; id: EntidadeId; xp: number }
  | { t: 'iaNotou'; tick: number; id: EntidadeId; alvoId: EntidadeId; hesitacaoAteTick: number }
  | { t: 'iaPerseguindo'; tick: number; id: EntidadeId; alvoId: EntidadeId }
  | { t: 'iaDesistiu'; tick: number; id: EntidadeId; alvoId: EntidadeId }
  | { t: 'objetoSurgiu'; tick: number; objetoId: string; tipo: TipoObjeto; x: number; y: number }
  /** Marco 26 (D-113): um quebrável quebrou (`forma` é o tipo do enfeite, para as lascas e o som). */
  | { t: 'investidaNoEscudo'; tick: number; fonteId: EntidadeId; x: number; y: number; elemento?: import('../mundo/selos').ElementoDeSelo }
  | { t: 'golpeNoEscudo'; tick: number; objetoId: string; porId: EntidadeId }
  | { t: 'quebrou'; tick: number; objetoId: string; forma: string; x: number; y: number; porId: EntidadeId }
  | { t: 'coletou'; aprendeuReceita?: boolean; tick: number; id: EntidadeId; objetoId: string; tipo: TipoObjeto; ganho: number; itemId: string | null }
  | { t: 'equipou'; tick: number; id: EntidadeId; itemId: string; slot: Slot }
  | { t: 'usouItem'; tick: number; id: EntidadeId; itemId: string; hp: number; mana: number }
  | { t: 'itemRecusado'; tick: number; id: EntidadeId; motivo: MotivoItem }
  /** Marco 24 (D-099): o santuário de Engenho entregou o kit. */
  | { t: 'santuarioUsado'; tick: number; id: EntidadeId; itemId: string }
  /** 08/11/2026 (D-138): a aura do Guerreiro pulsou (o centro, o raio e quem ela feriu). */
  | { t: 'auraPulsou'; tick: number; id: EntidadeId; x: number; y: number; raio: number; atingidos: EntidadeId[] }
  /** 08/11/2026 (D-138): uma área reagiu a um elemento (a água congelou, virou vapor, lama…). */
  | { t: 'terrenoReagiu'; tick: number; x: number; y: number; raio: number; de: TipoTerrenoVivo; para: TipoTerrenoVivo }
  /** Marco 9A: baú e loja. `ateTick` é o fim do congelamento (anel de progresso, contagem da janela). */
  | { t: 'interacaoIniciada'; tick: number; id: EntidadeId; objetoId: string; tipo: 'bau' | 'loja' | 'desarme' | 'coleta'; ateTick: number }
  /** Marco 29 (D-128): o Mundo. O pedido vai ao servidor (salvar, portal, entrar na estrutura, o quadro de missões). */
  | { t: 'pedidoDoMundo'; objetoId?: string; tick: number; id: EntidadeId; tipo: string; ref: string }
  | { t: 'coletado'; tick: number; id: EntidadeId; objetoId: string; itemId: string; qtd: number }
  | { t: 'tumuloCriado'; tick: number; id: EntidadeId; objetoId: string; x: number; y: number; itens: number }
  // Marco 44 (15/11/2026, D-178): a fogueira de acampamento montada (apagada) e acesa (até `ateTick`).
  | { t: 'itemDoSelo'; tick: number; objetoId: string; itemId: string; qtd: number; ref: string | null; x: number; y: number }
  | { t: 'acampamentoMontado'; nivelFogueira?: number; caixaDx: number; caixaDy: number; dono: string; tick: number; id: EntidadeId; objetoId: string; x: number; y: number }
  | { t: 'fogueiraRecolhida'; tick: number; dono: string; x: number; y: number }
  | { t: 'acampamentoAceso'; tick: number; objetoId: string; dono: string; x: number; y: number; ateTick: number }
  | { t: 'tumuloAberto'; tick: number; id: EntidadeId; objetoId: string; itens: number; restantes: number }
  /** Marco 10A-2: penalidade de morte (§2.12). */
  | { t: 'penalidadeMorte'; tick: number; id: EntidadeId; xp: number; ouro: number; niveis: number }
  | { t: 'bauAberto'; tick: number; id: EntidadeId; objetoId: string; itens: string[]; ouro: number }
  /** D-067: `perigo` quando fechou porque um hostil começou a perseguir. */
  | { t: 'lojaFechada'; tick: number; id: EntidadeId; objetoId: string; recargaAteTick: number; perigo?: boolean }
  /** Ajuste de 16/10/2026 (D-067): buff ofensivo armado, ativado em combate ou vencido sem combate; refúgio usado. */
  | { t: 'buffArmado'; tick: number; id: EntidadeId; tipo: TipoEfeito; ateTick: number }
  | { t: 'buffAtivado'; tick: number; id: EntidadeId; tipo: TipoEfeito }
  | { t: 'buffExpirou'; tick: number; id: EntidadeId; tipo: TipoEfeito }
  | { t: 'refugioUsado'; tick: number; id: EntidadeId; ateTick: number }
  | { t: 'comprou'; tick: number; id: EntidadeId; itemId: string; preco: number }
  | { t: 'vendeu'; tick: number; id: EntidadeId; itemId: string; preco: number }
  /** Marco 53 (D-203): a venda desfeita na loja ainda aberta (o ouro devolvido). */
  | { t: 'vendaDesfeita'; tick: number; id: EntidadeId; itemId: string; preco: number }
  /** Marco 10A-1: portas internas e porta de saída. */
  | { t: 'teleportou'; tick: number; id: EntidadeId; numero: number; x: number; y: number }
  | { t: 'saidaAlcancada'; tick: number; id: EntidadeId; retorno?: boolean }
  | { t: 'saidaTrancada'; tick: number; id: EntidadeId; motivo: 'chave' | 'boss' }
  | { t: 'saidaDestrancada'; tick: number; motivo: 'chave' | 'boss'; x: number; y: number }
  | { t: 'subiuNivel'; tick: number; id: EntidadeId; nivel: number }
  | { t: 'reviveu'; tick: number; id: EntidadeId; habilidadeId?: string; x?: number; y?: number }
  /**
   * Marco 45 (16/11/2026, D-182): a marca no chão de uma mecânica de chefe (a zona de silêncio, o ponto do bombardeio,
   * a coluna que vai cair, o mergulho) e a regra que o chefe declara (o pecado, a máscara). `tipo` escolhe o desenho e o
   * texto (i18n); a criatura nascendo pela fenda sai em `fenda`.
   */
  | { t: 'zonaDoChefe'; tick: number; id: EntidadeId; tipo: string; x: number; y: number; raio: number; ateTick: number }
  | { t: 'regraDoChefe'; tick: number; id: EntidadeId; regra: string; ateTick: number }
  | { t: 'fenda'; tick: number; id: EntidadeId; dimensao: string; x: number; y: number }
  | { t: 'surgiu'; tick: number; id: EntidadeId }
  /**
   * 23/12/2026 (D-231): o personagem de alguém saiu do Mundo (saiu do jogo, ou caiu e o corpo foi recolhido), com as
   * invocações (`junto`), e a volta de quem reconectou. A entidade já não está no estado: a posição vai no evento.
   */
  | { t: 'desconectou'; tick: number; id: EntidadeId; x: number; y: number; junto?: EntidadeId[] }
  | { t: 'reconectou'; tick: number; id: EntidadeId; x: number; y: number };

/** Mapa evento -> payload para o `Barramento`. */
export type EventosDaSimulacao = { [E in EventoSimulacao as E['t']]: E };
