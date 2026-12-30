import type { EstadoArmas } from './estado-armas';
export type { EstadoArmas } from './estado-armas';
import { grauVisivel } from '../progression/insignia';
import { clonarBolsa } from './clonar-bolsa';
import { clonarRetorta, type Retorta } from "../combat/alquimista/tipos";
import type { EloDeForma } from '../combat/elos-forma';
import { clonarVia } from '../combat/alquimista/vias-estado';
import { clonarAlquimico } from '../combat/circulos/tipos';
import { clonarTecno, type EstadoTecno } from '../combat/artifice/tipos';
import type { Interacao } from './interacao-tipos';
import type { DadosInvocacao } from './dados-invocacao';
export type { ComportamentoInvocacao, DadosInvocacao } from './dados-invocacao';
import type { MemoriaTatica } from '../combat/estado-tatico';
// Entidade (§2.5). Só dados, para clonar, comparar no digest e gravar em checkpoint.
import type { Celula, Dir8, EntidadeId } from '../core/comandos';
import { clonarRng, type EstadoRng } from '../core/rng';
import { clonarCriatura, type EstadoCriatura } from './criaturas/tipos';
import type { MemoriaVeterana } from './criaturas/postura';
import type { EfeitoCanonico, TipoEfeito } from '../combat/registro-efeitos';
import type { Afinidade } from '../combat/afinidade';
import type { Animal } from '../combat/druida/dados';
import type { Elemento } from '../combat/elementos';
import type { EstadoMovimento } from './movimento-estado';
import type { Escalada } from '../world/escalada';
import type { CanalAtivo } from '../combat/entrega/tipos';
import type { MiraDaChuva } from '../combat/mira-da-chuva';
import type { MiraDePrecisao, UltimoElemento } from '../combat/mira-de-precisao';
import type { AcaoEmCurso } from './acao-em-curso';
export type { AcaoEmCurso, TiroMirado } from './acao-em-curso';
export type { EstadoMovimento, ModoDeMovimento } from './movimento-estado';
import type { Slot } from '../modos/modo';
import { clonarAparencia, type AparenciaEquipada } from './aparencia-equipada';
export type { AparenciaEquipada } from './aparencia-equipada';
export type TipoEntidade = 'jogador' | 'inimigo' | 'invocacao' | 'avatar';
export type EquipeId = string;
export type TipoControlador = 'local' | 'remoto' | 'ia';
/** Marco 14: `atirador` soma a Destreza ao dano (arqueiro). */
export type ClasseCombate = 'corpo_a_corpo' | 'conjurador' | 'atirador';
export type Arquetipo = 'jogador' | 'perseguidor' | 'atirador' | 'controlador' | 'boss' | 'boneco';
export interface Atributos {
  vontade: number;
  destreza: number;
  constituicao: number;
  inteligencia: number;
  sabedoria: number;
  carisma: number;
}
/**
 * Marco 39 (12/11/2026, D-155): a classe que se manifesta nos estilos (progression/dominio.ts): o valor de cada chave de
 * melhoria e os degraus somados das cinco pontas.
 */
export interface TrilhaDeClasse {
  chaves: Record<string, number>;
  degraus: number;
}
export interface EfeitoAtivo {
  magiaTochaAteTick?: number;
  /** Somente o dano já resolvido que o Círculo rúnico ainda vai entregar. */
  marcaRunica?: import('../combat/circulo-runico').MarcaRunica;
  /** Célula na última pulsação do sangramento da armadilha. */
  feridaX?: number;
  feridaY?: number;
  habilidadeId?: string;
  posturasAte?: import('../combat/posturas-elementais').JanelasDePostura;
  /** Janela da postura dentro de fantasma, que pode ser renovado também por equipamento. */
  formaEspectral?: Readonly<{ inicioTick: number; ateTick: number }>;
  tipo: TipoEfeito;
  /** Tick em que o efeito expira (§2.7: tempo em ticks, nunca relógio de parede). */
  ateTick: number;
  origemId: EntidadeId;
  /** Marco 8A: magnitude (campos do tipo no registro; 0 quando não usa). */
  valor: number;
  pct: number;
  /** Próxima aplicação dos periódicos; 0 nos demais. */
  proximoTick: number;
  /** Marco 8A-2: o efeito carregado (rastro de efeito) e a referência (preset); null nos demais. */
  interno: EfeitoCanonico | null;
  ref: string | null;
  /** Marco 14: quando começou (o anel de duração do HUD) e quantos acúmulos tem (regra `soma`). */
  inicioTick: number;
  acumulos: number;
}
/** Ação em conjuração (§2.7, etapa 3). Ticks publicados para a telegrafia (§3.6). */
/**
 * Marco 27 (29/10/2026, D-126): o estado das armas de classe na entidade. Só primitivos. O básico da mão secundária é
 * derivado do equipamento (progression/armas.ts); o contador anda a cada básico lançado.
 */

/**
 * Só o falcão do Aventureiro: `pousado` no ombro do dono (marco 24, D-098); `mergulho` voando ao alvo do golpe e
 * `dash` cortando a linha de um projétil (marco 25, D-102), os dois mais rápidos que a patrulha.
 */
export type ModoIa = 'patrulha' | 'hesitando' | 'perseguindo' | 'pousado' | 'mergulho' | 'dash';
/** Estado da IA (§2.6). Só dados, com PRNG próprio: reproduzível no harness. */
export interface EstadoIa extends MemoriaVeterana {
  modo: ModoIa;
  /** Tick em que o modo atual começou (para o "!" e o "?" da apresentação). */
  modoDesdeTick: number;
  alvoId: EntidadeId | null;
  hesitacaoAteTick: number;
  /**
   * Alvos que já foram perseguidos: ao voltar ao raio, a perseguição é imediata. Ajuste de 15/10/2026 (D-060):
   * só entra quem chegou a ser perseguido (sair durante o "?" desarma a hesitação).
   */
  detectados: EntidadeId[];
  /** Ajuste de 15/10/2026: há quantos ticks o alvo da hesitação está fora da zona de atenção (0 = dentro). */
  foraDaZonaTicks: number;
  proximaAvaliacaoTick: number;
  proximoPassoTick: number;
  direcaoPatrulha: Dir8 | null;
  /** Últimas 3 células visitadas na patrulha (antitravamento, §2.3). */
  recentes: Celula[];
  proximaChecagemDesistenciaTick: number;
  falhasCaminho: number;
  /** Célula do alvo quando o caminho foi calculado (cache do perseguidor, §2.3). */
  alvoCacheX: number;
  alvoCacheY: number;
  proximoAtaqueTick: number;
  ataquesFeitos: number;
  /** Marco 18 (17/10/2026): o tick do último golpe recebido que já virou revide (os mais novos ainda não). */
  ultimaAgressaoVista: number;
  rng: EstadoRng;
  /**
   * Marco 25 (25/10/2026, D-100): donos de armadilha que esta IA viu disparar (passa a contornar as deles), até
   * `balance.ia.armadilhasLembradas`; e se está indo se curar na área do próprio elemento.
   */
  armadilhasVistas?: EntidadeId[];
  curando?: boolean;
  /**
   * 04/11/2026 (D-132): o fôlego de caça. Desde quando persegue fora do alcance (-1: não está) e quantos níveis está
   * acima do alvo (para o bônus por nível).
   */
  cacaDesdeTick?: number;
  cacaNiveis?: number;
  /**
   * 06/11/2026 (D-135): a fase do comportamento especial (entities/ia-especiais.ts) e até quando ela vai; o sentido do
   * giro do armadilheiro em volta do alvo.
   */
  especial?: 'corrida';
  especialAteTick?: number;
  sentidoCerco?: number;
  /** 09/11/2026 (D-143): o monstro com quem se estranhou (entities/ia-estranhamento.ts), até quando, e o próximo sorteio. */
  estranhoId?: EntidadeId;
  estranhoAteTick?: number;
  proximoEstranhamentoTick?: number;
}
/** Quem causou dano e quando, para dividir XP entre participantes (§2.7, morte). */
export interface Participacao {
  id: EntidadeId;
  tick: number;
}
/** Uma entrada da mochila. `invId` é estável enquanto o item existir (§2.10). */
export interface ItemNaMochila {
  invId: string;
  itemId: string;
  qtd: number;
  /** Marco 14: o conteúdo do livro raro (o id da habilidade gerada); null nos demais. */
  ref: string | null;
}
/** Marco 24 (24/10/2026, D-094): a barra tem 6 teclas — 1 e 2 só de classe, 3 a 6 só gerais (eram 4 livres). */
export const SLOTS_BARRA = 6;
export const SLOTS_CLASSE = 2;
/** Caminhos de rank são definitivos. As três escolhas da maestria podem mudar fora de combate. */
export interface HabilidadeConhecida {
  maestria?: number[];
  rankHerdado?: number; // Ranks da transmutação ou da conversão das magias do Mago.
  essencias?: { itemId: string; rank: number; compreensao: number }[]; // Histórico dos bônus já incorporados ao rank e à compreensão.
  id: string;
  rank: number;
  caminhos: string[];
}
/**
 * Ficha de quem tem progressão (§2.10, §2.12): atributos-base e fontes de modificador. Os campos
 * `atributos`, `defesa`, `hpMax` e `manaMax` da entidade são sempre derivados daqui
 * (`recalcularFicha`), nunca guardados como deltas.
 */
/**
 * Marco 39 (D-146): a versão atual do sistema de personagem (estilos, vínculo elemental e runas). 12/11/2026 (D-155): 40,
 * sem o atributo de classe (a classe vive nos estilos); quem montou a build no 39 passa pela tela de novo e recebe de
 * volta também os pontos que tinha posto nele.
 */
export const SISTEMA_DO_PERSONAGEM = 40;
export interface Bolsa {
  atributosBase: Atributos;
  defesaBase: number;
  hpBase: number;
  equipamento: Record<Slot, ItemNaMochila | null>;
  mochila: ItemNaMochila[];
  pontosAtributo: number;
  proximoInv: number;
  /** Marco 9A: moeda única (§2.10). Nunca negativa. */
  ouro: number;
  /** Marco 14 (D-059): a classe escolhida ao criar o personagem (fixa). */
  classeId: string;
  conhecidas: HabilidadeConhecida[];
  /** As 6 teclas (1–2 de classe, 3–6 gerais): ids de habilidades conhecidas, ou null. `Entidade.habilidades` deriva daqui. */
  barra: (string | null)[];
  pontosHabilidade: number;
  /** Marco 24 (D-094): as gerais que um livro liberou; aprender uma delas custa um ponto. */
  liberadas?: string[];
  /** Marco 24 (D-095): as passivas gerais ligadas (até 3), trocadas só fora de combate. */
  passivasAtivas?: string[];
  /** D-075 (17/10/2026): origens permanentes dos ganhos por consumíveis e saldo fracionário de XP. */
  /** 02/11/2026: assistência na dungeon atual; o servidor restaura da ficha ao entrar. */
  mortesNaDungeon?: number;
  /**
   * 08/11/2026 (D-138): na masmorra do Mundo, o chefe dela e quantas vezes o personagem já o derrubou (o XP do chefe cai
   * pela metade a cada vez, até 1). A sala põe ao entrar e tira fora da masmorra.
   */
  dungeonChefe?: { preset: string; vezes: number };
  tomosComprados?: number;
  pontosPorItens?: number;
  ranksPorItens?: number;
  xpFracao?: number;
  xpLegado?: number;
  /** 18/10/2026: XP de abates por fase, persistente e sem reembolso na morte. */
  xpPorFase?: Record<string, { xpBaseAcumulado: number; meiaVidaXp?: number }>;
  /**
   * Marco 17 (D-063): identidade do personagem (UUID), dada pelo cliente ao criar; vazia nos saves antigos até o
   * jogo dar uma. O certificado da arena se prende a ela.
   */
  personagemId: string;
  /** D-146: sem a versão do sistema, o personagem precisa da tela de atualização. */
  sistema?: number;
  /** Formas iniciais provisórias que o antigo Aventureiro ainda pode substituir uma vez. */
  formasProvisorias?: readonly string[];
  /** Distingue uma barra esvaziada de propósito do save antigo sem as duas teclas. */
  formasDefinidas?: true;
  kitCiclone?: true; // Depois da migração o Mago pode voltar a equipar a Lança.
  /** Marco 39 (D-150): o uso de cada elemento para o vínculo (valor no `tick`; esfria na leitura). */
  vinculoUso?: Partial<Record<'fisico' | Elemento, { valor: number; tick: number }>>;
  /** Marco 39 (D-151): a runa escolhida em cada encaixe (id da skill de classe ou da ultimate); ausente = a padrão. */
  variantes?: Record<string, string>;
  paginas?: string[];
  runas?: Partial<Record<string, 'fisico' | Elemento>>;
  /** Marco 18 (17/10/2026, D-068): a habilidade sendo estudada (aprender não é instantâneo); null = nenhuma. */
  estudo: Estudo | null;
  /** Marco 18 (D-070): a contagem de cada missão (as que zeram por fase usam `id@fase`) e as concluídas. */
  missoes: Record<string, number>;
  missoesConcluidas: string[];
  /** Marco 18 (D-070): as entradas do diário de descobertas. */
  diario: string[];
  vitorias?: Record<string, number>; // Usado na garantia da primeira recompensa de chefe.
  /** Maior nível visto em cada forma. O número de mortes é da espécie inteira. */
  encontros?: Record<string, { nivel: number; general: number; mortes: number }>;
  /** Marco 47 (20/11/2026, D-190): a garantia contra azar no loot de armadura (abates sem peça e sem peça rara). */
  /** Aventura persistida. Nenhuma dessas contagens depende de pegar o item. */
  viagem?: string;
  encomendas?: number;
  sucata?: number;
  trofeus?: Record<string,number>;
  desafiosCovil?: string[];
  abatesLoot?: number;
  semArma?: number;
  semLivro?: number;
  azarDePeca?: { semPeca: number; semRara: number };
  /** Marco 50 (21/11/2026, D-196): a compreensão de cada skill (0 a 100%); com 100%, ela entra numa fórmula. */
  compreensao?: Record<string, number>;
  /** D-196: as skills que já levaram a essência que acelera a compreensão (uma vez cada). */
  compreensaoAcelerada?: string[];
  feridas?: Record<string, number>; // Ticks online restantes por habilidade conhecida.
  creditoMana?: Record<string, number>; // Fração pré-paga em unidades de PRECISAO_MANA.
  /** D-198: usos em fusões bem-sucedidas para o reaprendizado gratuito. */
  consumidas?: Record<string, number>;
  /** D-198: as tentativas de cada fórmula (o id sem o nível); cada uma sobe a chance do 2º e do 1º nível. */
  tentativasFusao?: Record<string, number>;
  receitasPocao?: string[];
  caderno?: Record<string, { registrada?: true; lida?: true; propria?: 1 | 2 | 3 }>;
  exibirFerraria?: true;
  desafiosForja?: Record<string,number>;
  projetosOficio?: import('../progression/caderno-oficios').Caderno;
  prioridadeItens?: readonly string[];
  ajusteMetal?: string;
  ajustePocao?: string;
  profissoes?: import('../progression/profissoes').Profissoes;
}
/** Marco 18 (D-068): estudo de uma habilidade nova. Só anda com o jogo rodando (um tick por tick de simulação). */
export interface Estudo {
  id: string;
  totalTicks: number;
  restanteTicks: number;
  /** Legado: apenas migração/reembolso dos pontos antigos. */
  aceleracoes: number;
  /** D-075: velocidade em doze avos e resto do progresso, sem arredondar cada tick. */
  velocidade12?: number;
  fracao12?: number;
  /** Marco 50 (D-196): o rank em que a fusão nasce (a média das partes); ausente = 1. */
  rank?: number;
}
// 22/11/2026 (marco 53): a interação em curso mora em interacao-tipos.ts (só tipos).
export type { Interacao, VendaDesfazivel } from './interacao-tipos';
export interface Entidade {
  bancadas?: import('../progression/bancadas').Bancada[];
  fortaleza?: { ateTick: number; placas: number; resistencia: number; habilidadeId: string };
  retornoCelestial?: { ateTick: number; x: number; y: number; habilidadeId: string; geracao: number };
  arvore?: import('./arvore').ArvoreViva;
  desconectada?: boolean; // Corpo na reserva de reconexão.
  variedade?: Record<string, { desde: number; outras: Record<string, number>; minimo?: true }> | null;
  id: EntidadeId;
  nome: string;
  /** O que é. Nunca decide hostilidade (§2.5): isso é papel de `relacao()`. */
  tipo: TipoEntidade;
  equipe: EquipeId; // De que lado está.
  /** 06/12/2026 (D-218): o filtro de loot do jogador (progression/filtro-loot.ts); ausente = o padrão do modo. */
  filtroLoot?: import('../progression/filtro-loot').FiltroDeLoot;
  /** Marco 30 (30/10/2026, D-129): o grupo do Mundo (a sala põe e tira); null ao sair (o patch leva o null; a chave apagada não iria). */
  grupo?: string | null;
  emDialogo?: boolean;
  controlador: TipoControlador;
  /** Jogador que controla, quando `controlador` não é IA. Vazio para IA. */
  jogadorId: string;
  /**
   * A célula ocupada (§2.2): onde valem as regras (armadilhas, áreas, alcance, terreno). Marco 26 (25/10/2026,
   * D-104): é o arredondamento da posição contínua `px`, `py`, mantido pelo integrador e por `posicionar`.
   */
  x: number;
  y: number;
  /** Marco 26 (D-104): a posição contínua, em células (o centro de uma célula é o inteiro). */
  px: number;
  py: number;
  /** O octante da direção mantida ('parado' sem direção); `rumoX`, `rumoY` é o vetor exato, quantizado em ±1000. */
  direcao: Dir8 | 'parado';
  rumoX: number;
  rumoY: number;
  /** Pontos a percorrer em linha reta (o caminho já suavizado), e a fila curta de onde o integrador tira o próximo. */
  waypoints: Celula[];
  caminho: Celula[];
  relogioAndar: number;
  /**
   * 04/11/2026 (D-132): o impulso da aceleração, de 0 (acabou de sair) a 1 (no pico), em milésimos. Ausente vale 0.
   * Nunca apagado: zera com 0 (o patch leva o valor; a chave apagada não iria).
   */
  impulso?: number;
  /** 04/11/2026 (D-132): a lentidão de quem atacou de longe (%) e até quando vale. */
  recuoPct?: number;
  recuoAteTick?: number;
  /**
   * 20/11/2026 (D-191): a escalada do muro ou o pulo curto da queda em curso (world/escalada.ts). Acaba em null, não
   * apagada (o patch não leva a chave apagada).
   */
  escalada?: Escalada | null;
  atributos: Atributos;
  classe: ClasseCombate;
  defesa: number;
  /** Marco 28 (D-127): o % de dano dos itens equipados (derivado em recalcularFicha). */
  danoItensPct?: number;
  temperaSino?: string;
  expedicaoSino?: string;
  bonecoAte?: number;
  quedaPortal?: { x:number; y:number; fim:number };
  sono?: { objetoId: string; inicio: number };
  descanso?: { fim: number; carga: number; fracaoMana: number };
  ritualAcampamentoTick?: number;
  agressaoAcampamento?: { objetoId: string; tick: number };
  impactoVila?: { x: number; y: number; tick: number };
  nascimentoNoPortao?: { x: number; y: number };
  abatidoPorSelo?: string; // objetoId da fogueira que originou o golpe fatal
  hp: number;
  hpMax: number;
  mana: number;
  manaMax: number;
  ataqueBasico: string;
  /** 08/11/2026 (D-141): o tick em que o último básico começou (o encadeio do guerreiro lê). */
  ultimoBasicoTick?: number;
  /** 14/11/2026 (D-171): o deslize próprio em curso (recuo, avanço, teleporte curto): o fim e o rumo. */
  deslize?: { ateTick: number; dx: number; dy: number };
  /** Marco 27 (29/10/2026, D-126): as armas de classe (o 3º golpe pela mão secundária e as frações de passiva). */
  armas?: EstadoArmas;
  insigniaFerreiro?: number;
  guardia?: import('../combat/memoria-obra').MemoriaDeObra;
  recargasItens?: Record<string, number>;
  /** Marco 27 (D-126): caiu num solo da Colheita; na morte, se ergue como morto deste dono. */
  colhidoPor?: EntidadeId;
  habilidades: string[];
  efeitos: EfeitoAtivo[];
  paralelo?: AcaoEmCurso;
  acao: AcaoEmCurso | null;
  alvoSelecionado: EntidadeId | null;
  /** Ajuste de 15/10/2026 (D-065): travado, o alvo só muda por escolha do jogador. Ausente em saves antigos = false. */
  alvoTravado: boolean;
  autoAtaque: boolean;
  /** O jogador continua dono da ficha. Movimento e combate vão para esta invocação. */
  posseId?: EntidadeId;
  /** Marco 26 (28/10/2026, D-121): a opção seguir alvo do jogador (comando `seguirAlvo`); ausente = desligada. */
  seguirAlvo?: boolean;
  /** Centro do raio da perseguição automática, independente do inimigo selecionado. */
  origemSeguimento?: { x: number; y: number };
  /** 06/11/2026: a skin escolhida (entities/skins.ts, comando `skin`); ausente ou null = o visual do equipamento. */
  skin?: string | null;
  /** O alvo que a automação segue, a célula onde o caminho foi planejado e se ela está andando atrás dele. */
  seguindo?: { id: EntidadeId; x: number; y: number; andando: boolean; novaBuscaTick?: number };
  /** O alvo cuja automação o direcional cancelou (até outro ser escolhido). */
  seguirCanceladoDe?: EntidadeId;
  invisivelAteTick: number;
  saidaDungeonAteTick?: number;
  obrigadoAteTick?: number;
  /** Proteção compartilhada contra o controle dos projéteis e das teias no chão. */
  imuneTeiaAteTick?: number;
  morto: boolean;
  /** Tick em que o jogador revive; 0 quando não há revivescência pendente. */
  reviverEmTick: number;
  preset: string;
  /** Identidade de classe pública, inclusive em fichas de treino sem bolsa. Opcional em saves antigos. */
  classeId?: string;
  arquetipo: Arquetipo;
  nivel: number;
  /** Incrementa a cada respawn; o id continua estável (§3.6). */
  elite?: boolean;
  geracao: number;
  origemX: number;
  origemY: number;
  xp: number;
  /** XP concedido ao morrer, antes do antifarm. */
  xpBase: number;
  /** Quantas vezes esta instância já morreu (antifarm, §2.12). */
  abates: number;
  participacao: Participacao[];
  /** Criado no primeiro tick para entidades de IA; null para jogadores e bonecos. */
  ia: EstadoIa | null;
  /** Só jogadores da campanha; null para NPCs e para a ficha de sessão da arena (§3.7). */
  bolsa: Bolsa | null;
  /** Marco 8A-2: invocações e dominados; null nas demais entidades. */
  invocacao: DadosInvocacao | null;
  /** Marco 9A: baú ou loja aberta (congela); null quando livre. */
  interacao: Interacao | null;
  /** Ajuste de 16/10/2026 (D-067): buffs ofensivos pegos, esperando o combate para começar. */
  buffsArmados: BuffArmado[];
  /** D-067: carga de refúgio (imune por 45 s ao abrir a mochila ou a loja). */
  refugio: boolean;
  /** D-067: o que está equipado, para o token (público: a arena mostra para todos). */
  aparencia: AparenciaEquipada | null;
  /** Marco 39 (D-147): os estilos que já despertaram (ids; ponta com a intensidade mínima do diário). */
  estilos: string[];
  tecnica?: import('../progression/tecnicas').EstadoTecnica;
  brasasAte?: number;
  marcasEstilo?: { dono: string; tipo: string; ate: number; nivel: number; pulso: number }[];
  recursoEstilo?: { id: string; cargas: number; ate: number; proximo: number; acao?: number; alvo?: string; skill?: string };
  /** Marco 18: o último golpe com dano que a entidade levou (quem e com qual habilidade) — o "ao abater" lê. */
  ultimoGolpe: { fonteId: EntidadeId; chave: string } | null;
  /** Marco 40 (13/11/2026, D-161): o que os escudos quebrados neste tick deixam (aplicado no ciclo dos efeitos). */
  aoQuebrarEscudo?: EfeitoCanonico[];
  /** Marco 40 (13/11/2026, D-162): até que tick cada reação elemental espera para disparar de novo neste alvo. */
  reacoesAte?: Record<string, number>;
  parcelasRecebidas?: number[]; // Ações parceladas que já ativaram efeitos nesta vítima.
  /** Marco 18: a última habilidade que usou (combos e a Lâmina rúnica). */
  tatica?: MemoriaTatica;
  ultimaHabilidade: { id: string; chave: string; tick: number; alvoId: EntidadeId | null } | null;
  /** Marco 45 (D-182): o estado dos traços da criatura de Filo (entities/criaturas). */
  criatura?: EstadoCriatura;
  tracao?: import('../combat/alquimista/tracao').Tracao;
  retorta?: Retorta;
  alquimia?: import('../combat/circulos/tipos').EstadoAlquimico; // Marco 60 (05/12/2026, D-215): círculos, sustento, natureza trocada.
  /**
   * Marco 40 (13/11/2026, D-163): a última skill (sem o básico) para os combos de papel: o papel dela, o alvo, quantos
   * inimigos atingiu e se abateu.
   */
  ultimaDePapel?: { id: string; papel: string; tick: number; alvoId: EntidadeId | null; atingidos: number; abateu: boolean; alvos: EntidadeId[]; miraX: number; miraY: number };
  /** Marco 58 (D-212): o que a última skill deixou para o elo de forma seguinte e o ritmo (combat/elos-forma.ts). */
  elo?: EloDeForma;
  /** Marco 40 (13/11/2026, D-164): o movimento da classe — a mecânica ativa, as recargas das cargas e o modo em curso. */
  movimentoClasse?: EstadoMovimento;
  /** Marco 18 (D-069): a fase em que o renascer do item já foi usado ('' = disponível). */
  renascerFase: string;
  /** Marco 18 (D-070): a última reação que a entidade sofreu (as origens raras olham ao cair). */
  ultimaSinergia: string | null;
  /** 18/10/2026: um encontro por visita à fase, iniciado na primeira agressão hostil. */
  encontro?: { faseId: string; inicioTick: number };
  /** Marco 49 (21/11/2026, D-194): a rajada ou o feixe em curso (combat/entrega/canal.ts). */
  canal?: CanalAtivo;
  flechasProntas?: import('../combat/flechas').PreparoFlecha[];
  miraChuva?: MiraDaChuva | null;
  /** 26/12/2026 (D-251): a linha da mira de precisão enquanto o botão está preso (null solta; trocada por inteiro). */
  miraPrecisao?: MiraDePrecisao | null;
  /** D-251: o elemento da última skill elemental que o Arqueiro usou (a Flecha herdeira copia). */
  ultimoElemento?: UltimoElemento;
  auraFracoes?: Record<string, number>;
  auraCuraFracao?: number;
  /** Marco 23 (D-092): a afinidade elemental do inimigo (absorve o elemento, fraco ao oposto). */
  afinidade?: Afinidade;
  /** Marco 22 (D-089): o elemento que o Mago encarna. Marco 24 (D-095): o tick da última magia do elemento (a janela da dupla) e a dupla (id) até quando. */
  encarnacao?: 'fogo' | 'gelo' | 'raio' | 'terra' | 'veneno' | 'trevas' | 'sagrado';
  encarnacaoUltimoTick?: number;
  encarnacaoDupla?: string;
  encarnacaoDuplaAteTick?: number;
  /** Marco 62 (13/12/2026, D-225): a sobrecarga do Mago (0 a 100) e desde quando está cheia (null: não está); 0 e null, nunca apagados (a rede). */
  sobrecarga?: number; sobrecargaCheiaTick?: number | null;
  formaPocao?: Readonly<{ animal: Animal; ateTick: number }> | null;
  /**
   * Marco 61 (12/12/2026, D-223): a forma do Druida (combat/druida/formas.ts). `formaCorpo` é o animal em que ele está
   * (null em humano); `formaDoador`, o 2º animal da quimera (null fora dela). Campos soltos, e null em vez de apagados
   * (o patch da rede leva o null; a chave apagada não iria).
   */
  formaCorpo?: Animal | null; formaDoador?: Animal | null;
  /** Vínculo recíproco, substituído por inteiro. Prazo nulo indica que o Druida já aceitou. */
  /** Marco 63 (23/12/2026, D-239): os construtos e a máquina do Artífice em volta deste corpo (combat/artifice/estado.ts). */
  tecno?: EstadoTecno | null;
  montariaDruida?: Readonly<{ outroId: EntidadeId; papel: 'druida' | 'passageiro'; pedidoAteTick: number | null }> | null;
  /** D-223: a última forma usada (a ultimate em humano volta a ela) e o tick da última troca (o visual). */
  formaUltima?: Animal | null;
  quimerasSeguidas?: readonly string[] | null; // D-247 (druida/rotacao.ts)
  formaDesdeTick?: number;
  /** D-223: prazo da forma (null em humano). A quimera renova o prazo ao começar e ao expirar, quando fica
   * só o segundo animal. Tirar uma parte manualmente muda formaDesdeTick, mas mantém o prazo da barra. */
  formaPrazoDesdeTick?: number | null;
  formaAteTick?: number | null;
  /** Início da pausa enquanto o Druida transporta um passageiro. */
  formaPausaTick?: number;
  /** D-223: até quando a Forma Primordial (a ultimate) deixa a forma gigante. */
  giganteAteTick?: number | null;
  /** Marco 24 (25/10/2026, D-099): desde quando o jogador está parado na porta de fase (a saída leva 3 s). */
  naPortaDesdeTick?: number;
  /** Ajuste de 24/10/2026 (D-091): até quando a encarnação vale (renova ao lançar outra magia do elemento). */
  encarnacaoAteTick?: number;
  /** Marco 22 (D-089): Mira firme do Arqueiro — a barra enche a partir deste tick (dano recebido ou tiro carregado zeram). */
  mira?: { desdeTick: number };
  /** Marco 21 (D-088): fúria do Guerreiro, valor no `ultimoTick` (o esvaziamento é calculado na leitura). */
  /** Marco 24 (D-094): `frenesiAteTick`, o fim do Frenesi (a barra fica cheia até lá e zera no fim). */
  /** Marco 24 (D-095): `frenesiExtraTicks`, quanto o Frenesi já foi prolongado (Berserker, até o teto). */
  /**
   * D-155: a trilha de classe, publicada pela ficha (`recalcularFicha`) para quem não tem a bolsa dos outros (a aura e os
   * orbes na apresentação). Quem tem a bolsa recalcula pelo radar.
   */
  trilhaClasse?: TrilhaDeClasse;
  guerreiro?: import('../combat/guerreiro/estado').EstadoGuerreiro;
  protecaoMarcial?: { ate: number; elemento: import('../progression/vinculo').PontaElemental };
  ordemMarcial?: { ate: number; elemento: import('../progression/vinculo').PontaElemental };
  travaMarcial?: number;
  vulneravelMarcial?: {ate:number;origem:string};
  bastiaoAte?: number;
  furia?: { valor: number; ultimoTick: number; frenesiAteTick?: number; frenesiExtraTicks?: number };
  /** Marco 24 (D-095): a sintonia da sombra do Guerreiro deixou o próximo golpe como pelas costas. */
  costasGarantidas?: boolean;
  /** Marco 24 (D-096): a skill lançada antes da última (as sinergias de sequência, como a Avalanche humana). */
  habilidadeAnterior?: { id: string; tick: number };
  /** Marco 24 (D-096): a próxima skill de classe não gasta mana (ressonância Eco ancestral). */
  classeSemMana?: boolean;
  /** 06/11/2026 (D-135): a fração de cura do vínculo dos mortos que ainda não virou ponto de vida (Necromante). */
  vinculoResto?: number;
  /** Marco 24 (D-095): marcas da sintonia por alvo (`id/geração` para tick), como o desafio que já enraizou (Carcereiro). */
  sintoniaVistos?: Record<string, number>;
  /** Marco 24 (24/10/2026, D-097): para onde olha (último passo ou quem ataca); ausente = sul. Decide o "pelas costas". */
  olhando?: Dir8;
  /** Marco 24 (D-094): o medidor da ultimate (0..balance.ultimate.max); ausente = vazio. */
  cargaUltimate?: number;
  /** Marco 24 (D-094): o tick do último ganho de carga de cada momento da classe (o intervalo mínimo entre eles). */
  cargaClasseTick?: Partial<Record<string, number>>;
  /** 18/10/2026: acertos efetivos consecutivos do Dardo no mesmo alvo e vida. */
  concentracaoArcana?: { alvoId: string; geracao: number; abates: number; acertos: number; ultimoTick: number };
}
export interface BuffArmado {
  efeito: EfeitoCanonico;
  /** Fim do prazo para entrar em combate. */
  ateTick: number;
}
export const ATRIBUTOS_NEUTROS: Readonly<Atributos> = {
  vontade: 10,
  destreza: 10,
  constituicao: 10,
  inteligencia: 10,
  sabedoria: 10,
  carisma: 10,
};
export interface NovaEntidade {
  id: EntidadeId;
  tipo: TipoEntidade;
  x: number;
  y: number;
  nome?: string;
  equipe?: EquipeId;
  controlador?: TipoControlador;
  jogadorId?: string;
  atributos?: Partial<Atributos>;
  classe?: ClasseCombate;
  defesa?: number;
  hpMax?: number;
  manaMax?: number;
  ataqueBasico?: string;
  habilidades?: string[];
  autoAtaque?: boolean;
  preset?: string;
  arquetipo?: Arquetipo;
  nivel?: number;
  xpBase?: number;
}
export function criarEntidade(n: NovaEntidade): Entidade {
  const hpMax = n.hpMax ?? 100;
  const manaMax = n.manaMax ?? 100;
  const jogador = n.tipo === 'jogador';
  return {
    id: n.id,
    nome: n.nome ?? n.id,
    tipo: n.tipo,
    equipe: n.equipe ?? (jogador ? 'jogadores' : 'inimigos'),
    controlador: n.controlador ?? (jogador ? 'local' : 'ia'),
    jogadorId: n.jogadorId ?? '',
    x: n.x,
    y: n.y,
    px: n.x,
    py: n.y,
    direcao: 'parado',
    rumoX: 0,
    rumoY: 0,
    waypoints: [],
    caminho: [],
    relogioAndar: 0,
    atributos: { ...ATRIBUTOS_NEUTROS, ...n.atributos },
    classe: n.classe ?? 'corpo_a_corpo',
    defesa: n.defesa ?? 0,
    hp: hpMax,
    hpMax,
    mana: manaMax,
    manaMax,
    ataqueBasico: n.ataqueBasico ?? 'ataque_basico',
    habilidades: [...(n.habilidades ?? [])],
    efeitos: [],
    acao: null,
    alvoSelecionado: null,
    alvoTravado: false,
    autoAtaque: n.autoAtaque ?? jogador,
    invisivelAteTick: 0,
    morto: false,
    reviverEmTick: 0,
    preset: n.preset ?? '',
    arquetipo: n.arquetipo ?? (jogador ? 'jogador' : 'perseguidor'),
    nivel: n.nivel ?? 1,
    geracao: 0,
    origemX: n.x,
    origemY: n.y,
    xp: 0,
    xpBase: n.xpBase ?? 0,
    abates: 0,
    participacao: [],
    ia: null,
    bolsa: null,
    invocacao: null,
    interacao: null,
    buffsArmados: [],
    refugio: false,
    aparencia: null,
    estilos: [],
    ultimoGolpe: null,
    ultimaHabilidade: null,
    renascerFase: '',
    ultimaSinergia: null,
  };
}
export interface PontoVisual {
  x: number;
  y: number;
  /** Nos remotos, a travessia no instante da posição interpolada. Null indica que o corpo estava no chão. */
  escaladaRemota?: Escalada | null;
}
/** Sem travessia, uma troca direta da célula leva o corpo ao centro dela. */
export function posicaoNoPasso(e: Pick<Entidade, 'x' | 'y' | 'px' | 'py' | 'escalada'>): PontoVisual {
  // Na travessia a célula só troca ao pousar. A posição contínua já pode ter cruzado a borda.
  if (e.escalada) return { x: e.px, y: e.py };
  return Math.round(e.px) === e.x && Math.round(e.py) === e.y ? { x: e.px, y: e.py } : { x: e.x, y: e.y };
}
/** Marco 26 (D-104): traz a posição contínua para a célula, se ela foi mudada direto (ver `posicaoNoPasso`). */
export function sincronizarPosicao(e: Entidade): void {
  const p = posicaoNoPasso(e);
  e.px = p.x;
  e.py = p.y;
}
/** Marco 26 (D-104): indo a um ponto (o waypoint em curso). Quem só segura uma direção não está "em passo". */
export function emPasso(e: Entidade): boolean {
  return e.waypoints.length > 0;
}
/**
 * Marco 26 (25/10/2026, D-104): põe a entidade num lugar (teletransporte, respawn, avanço, troca de fase): a posição
 * contínua no ponto, a célula no arredondamento, e o movimento em curso descartado.
 */
export function posicionar(e: Entidade, x: number, y: number): void {
  if (e.escalada) e.escalada = null;
  e.px = x;
  e.py = y;
  e.x = Math.round(x);
  e.y = Math.round(y);
  e.caminho = [];
  e.waypoints = [];
}
/** Ao usar uma habilidade manual, pode voltar a seguir imediatamente a partir daqui. */
export function renovarSeguimento(e: Entidade): void {
  if (!e.origemSeguimento) return;
  e.origemSeguimento = { x: e.px, y: e.py };
  if (e.seguindo) delete e.seguindo.novaBuscaTick;
}
export function vivo(e: Entidade): boolean {
  return !e.morto && e.hp > 0;
}
export function montadoNoDruida(e: Entidade): boolean {
  return e.montariaDruida?.papel === 'passageiro' && e.montariaDruida.pedidoAteTick === null;
}
/** Congelada por baú ou loja (§2.2, etapa 5): não começa passo nem ação. */
export function congelada(e: Entidade): boolean {
  return e.interacao !== null;
}
const copiarCelulas = (lista: readonly Celula[]): Celula[] => lista.map((c) => ({ x: c.x, y: c.y }));
// Clone explícito, campo a campo (§5.3 regra 4).
export function clonarEntidade(e: Entidade): Entidade {
  return copiarEntidade(e, true);
}
/** 27/12/2026 (D-257): a cópia do estado público, sem a bolsa e sem a IA (quem chama põe o que é público). */
export function clonarSemPrivados(e: Entidade): Entidade {
  return copiarEntidade(e, false);
}
// 27/12/2026 (D-257): uma cópia só do corpo e as trocas por cima. Abrir um objeto novo por campo opcional custava mais que
// copiar os campos, e a cópia roda dezenas de vezes por segundo com centenas de entidades.
function copiarEntidade(e: Entidade, privados: boolean): Entidade {
  const c: Entidade = { ...e };
  if (e.tecno) c.tecno = clonarTecno(e.tecno);
  if (e.fortaleza) c.fortaleza = { ...e.fortaleza };
  if (e.retornoCelestial) c.retornoCelestial = { ...e.retornoCelestial };
  if (e.arvore) c.arvore = { ...e.arvore, visual: { ...e.arvore.visual } };
  if (e.encontro) c.encontro = { ...e.encontro };
  if (e.canal) c.canal = { ...e.canal, ...(e.canal.efeitosDoCombo && { efeitosDoCombo: e.canal.efeitosDoCombo.map(f => ({ ...f, interno: f.interno && { ...f.interno } })) }), exposicao: { ...e.canal.exposicao } };
  if (e.escalada) c.escalada = { ...e.escalada };
  if (e.concentracaoArcana) c.concentracaoArcana = { ...e.concentracaoArcana };
  if (e.auraFracoes) c.auraFracoes = { ...e.auraFracoes };
  if (e.variedade) c.variedade = Object.fromEntries(Object.entries(e.variedade).map(([id, v]) => [id, { ...v, outras: { ...v.outras } }]));
  if (e.guerreiro) c.guerreiro = {
    ...e.guerreiro,
    ...(e.guerreiro.campos && { campos: e.guerreiro.campos.map(c => ({ ...c,
      ...(c.colisoes && { colisoes: [...c.colisoes] }),
      ...(c.atingidos && { atingidos: [...c.atingidos] }),
      ...(c.golpe && { golpe: { ...c.golpe } }),
    })) }),
    ...(e.guerreiro.fila && { fila: { ...e.guerreiro.fila, ...(typeof e.guerreiro.fila.alvo === 'object' && { alvo: { ...e.guerreiro.fila.alvo } }) } }),
    ...(e.guerreiro.visual && { visual: { ...e.guerreiro.visual } }),
  };
  if (e.furia) c.furia = { ...e.furia };
  if (e.parcelasRecebidas) c.parcelasRecebidas = [...e.parcelasRecebidas];
  if (e.reacoesAte) c.reacoesAte = { ...e.reacoesAte };
  if (e.movimentoClasse) c.movimentoClasse = {
    ativo: e.movimentoClasse.ativo,
    ...(e.movimentoClasse.passageiroDe && { passageiroDe: e.movimentoClasse.passageiroDe }),
    ...(e.movimentoClasse.travessiaAteTick !== undefined && { travessiaAteTick: e.movimentoClasse.travessiaAteTick }),
    cargas: Object.fromEntries(Object.entries(e.movimentoClasse.cargas).map(([k, v]) => [k, [...v]])),
    ...(e.movimentoClasse.modo ? { modo: { ...e.movimentoClasse.modo, ...(e.movimentoClasse.modo.prolongar && { prolongar: { ...e.movimentoClasse.modo.prolongar } }), ...(e.movimentoClasse.modo.atingidos && { atingidos: [...e.movimentoClasse.modo.atingidos] }) } } : {}),
    ...(e.movimentoClasse.ancora ? { ancora: { ...e.movimentoClasse.ancora } } : {}),
    ...(e.movimentoClasse.circulo ? { circulo: { ...e.movimentoClasse.circulo } } : {}),
    ...(e.movimentoClasse.linha ? { linha: { ...e.movimentoClasse.linha } } : {}),
    ...(e.movimentoClasse.tiroElemental ? { tiroElemental: { ...e.movimentoClasse.tiroElemental } } : {}),
    ...(e.movimentoClasse.recuoTick !== undefined ? { recuoTick: e.movimentoClasse.recuoTick } : {}),
    ...(e.movimentoClasse.avancoAteTick !== undefined ? { avancoAteTick: e.movimentoClasse.avancoAteTick } : {}),
  };
  if (e.ultimaDePapel) c.ultimaDePapel = { ...e.ultimaDePapel, alvos: [...e.ultimaDePapel.alvos] };
  if (e.elo) c.elo = { ...e.elo, sai: [...e.elo.sai] };
  if (e.trilhaClasse) c.trilhaClasse = { chaves: { ...e.trilhaClasse.chaves }, degraus: e.trilhaClasse.degraus };
  if (e.flechasProntas) c.flechasProntas = e.flechasProntas.map(f => ({ ...f }));
  if (e.mira) c.mira = { ...e.mira };
  if (e.miraPrecisao) c.miraPrecisao = { ...e.miraPrecisao };
  if (e.ultimoElemento) c.ultimoElemento = { ...e.ultimoElemento };
  if (e.deslize) c.deslize = { ...e.deslize };
  if (e.afinidade) c.afinidade = { ...e.afinidade };
  if (e.cargaClasseTick) c.cargaClasseTick = { ...e.cargaClasseTick };
  if (e.sintoniaVistos) c.sintoniaVistos = { ...e.sintoniaVistos };
  if (e.habilidadeAnterior) c.habilidadeAnterior = { ...e.habilidadeAnterior };
  if (e.seguindo) c.seguindo = { ...e.seguindo };
  if (e.origemSeguimento) c.origemSeguimento = { ...e.origemSeguimento };
  if (privados && e.guardia) c.guardia = { ...e.guardia };
  else delete c.guardia;
  if (e.recargasItens) c.recargasItens = { ...e.recargasItens };
  if (e.armas) c.armas = { ...e.armas };
  if (e.criatura) c.criatura = clonarCriatura(e.criatura);
  if (e.tracao) c.tracao = { ...e.tracao };
  if (e.retorta) c.retorta = clonarRetorta(e.retorta);
  if (e.alquimia) c.alquimia = clonarAlquimico(e.alquimia);
  c.waypoints = copiarCelulas(e.waypoints);
  c.caminho = copiarCelulas(e.caminho);
  c.atributos = { ...e.atributos };
  c.habilidades = [...e.habilidades];
  if (e.descanso) c.descanso = { ...e.descanso };
  c.efeitos = e.efeitos.map((f) => ({ ...f, interno: f.interno ? { ...f.interno } : null }));
  if (e.paralelo) c.paralelo = { ...e.paralelo };
  c.acao = e.acao ? { ...e.acao, ...(e.acao.uso && { uso: { ...e.acao.uso } }), ...(e.acao.tiro && { tiro: { ...e.acao.tiro } }) } : null;
  if (e.bancadas) c.bancadas = e.bancadas.map(m => ({ ...m }));
  c.participacao = e.participacao.map((p) => ({ ...p }));
  c.ia = privados && e.ia
    ? {
        ...e.ia,
        detectados: [...e.ia.detectados],
        recentes: copiarCelulas(e.ia.recentes),
        ...(e.ia.ameacas && { ameacas: e.ia.ameacas.map(a => ({ ...a })) }),
        rng: clonarRng(e.ia.rng),
        ...(e.ia.armadilhasVistas ? { armadilhasVistas: [...e.ia.armadilhasVistas] } : {}),
      }
    : null;
  if (!privados && e.bolsa?.exibirFerraria) c.insigniaFerreiro = grauVisivel(e);
  c.bolsa = privados && e.bolsa ? clonarBolsa(e.bolsa) : null;
  c.invocacao = e.invocacao ? {
    ...e.invocacao,
    ...(e.invocacao.posto && { posto: { ...e.invocacao.posto } }),
    ...(e.invocacao.magiasDoEco && { magiasDoEco: [...e.invocacao.magiasDoEco] }),
  } : null;
  c.interacao = e.interacao ? { ...e.interacao, ...(e.interacao.vendas && { vendas: e.interacao.vendas.map((v) => ({ ...v })) }) } : null;
  c.buffsArmados = e.buffsArmados.map((b) => ({ ateTick: b.ateTick, efeito: { ...b.efeito, interno: b.efeito.interno ? { ...b.efeito.interno } : null } }));
  c.aparencia = clonarAparencia(e.aparencia);
  c.estilos = [...e.estilos];
  if (e.marcasEstilo) c.marcasEstilo = e.marcasEstilo.map(m => ({ ...m }));
  if (e.tecnica) c.tecnica = { ...e.tecnica, ...(e.tecnica.zonas && { zonas: e.tecnica.zonas.map(z => ({ ...z })) }),
    ...(e.tecnica.retorta && { retorta: clonarVia(e.tecnica.retorta) }),
    ...(e.tecnica.fila && { fila: [...e.tecnica.fila] }) };
  if (e.recursoEstilo) c.recursoEstilo = { ...e.recursoEstilo };
  c.ultimoGolpe = e.ultimoGolpe ? { ...e.ultimoGolpe } : null;
  if (e.tatica) c.tatica = { ...e.tatica, aparou: e.tatica.aparou ? { ...e.tatica.aparou } : null, etapas: e.tatica.etapas.map((a) => ({ ...a, alvos: [...a.alvos], fatos: [...a.fatos], concluidos: [...a.concluidos] })) };
  c.ultimaHabilidade = e.ultimaHabilidade ? { ...e.ultimaHabilidade } : null;
  return c;
}
