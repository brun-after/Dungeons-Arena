import { clonarUltimateAlquimica, type UltimateAlquimica } from '../combat/alquimista/ultimates-tipos';
import { clonarCapturas, type Bomba, type Residuo } from '../combat/alquimista/tipos';
import type { Trampolim } from '../combat/trampolim';
import type { PulsoAlquimico } from '../combat/fusao/pulsar';
import type { CampoTatico } from '../combat/estado-tatico';
import type { EstadoVariacao } from '../combat/projeteis-variacoes';
import type { Rota } from '../combat/entrega/rota';
import type { Entrega } from '../combat/entrega/tipos';
import type { Solo } from '../combat/solos';
import { clonarCirculo, type CirculoAlquimico } from '../combat/circulos/tipos';
import type { TerrenoVivo } from '../world/ambiente-tipos';
// Estado raiz da simulação (§3.3). Um único objeto tipado, só com dados: sem classes,
// sem funções e sem referências cíclicas, para clonar, comparar (digest) e gravar em checkpoint.
// O terreno da fase é conteúdo imutável e fica no contexto (D-007); aqui só o `faseId`.

import type { Dificuldade } from '../modos/dificuldade';
import type { EfeitoCanonico } from '../combat/registro-efeitos';
import type { Elemento } from '../combat/elementos';
import type { EntidadeId } from './comandos';
import { clonarEntidade, type Entidade } from '../entities/entidade';
import { clonarRng, criarRng, type EstadoRng } from './rng';

export { criarEntidade, clonarEntidade, type Entidade } from '../entities/entidade';

/** Projétil em voo (§2.7, etapa 4). Continua mesmo se o lançador morrer ou for atordoado. */
export interface Projetil {
  origemInvocacao?: 'horda' | 'outra';
  desafioTiro?: 'F18' | 'F31';
  coletasForja?: number;
  refratado?: boolean;
  ativouObra?: boolean;
  marcial?: import('../combat/guerreiro/estado').GolpeMarcial;
  supernovaAtivada?: boolean;
  /** Marco 63 (23/12/2026, D-239): já passou pela Lente plantada do Artífice (não divide de novo). */
  dividido?: boolean;
  /** D-251 (26/12/2026): já se dobrou na Linha do Espelho do Arqueiro (uma vez só, em qualquer faixa): o id do par. */
  espelhado?: number;
  perfuraPlaca?: boolean;
  esquivaRecuo?: { alvo: string; x: number; y: number; ate: number };
  /** D-251: a arma arremessada que se crava e abre o solo dela onde para, e a que gira em volta do alvo. */
  planta?: boolean;
  gira?: boolean;
  pontaArqueiro?: import('../combat/flechas').PontaArqueiro;
  faroAlquimico?: string;
  pavioLiquido?: boolean;
  elementoCenario?: Elemento;
  /** Uma faísca do Tiçãozinho só reforça o primeiro aliado atravessado. */
  acendeu?: boolean;
  /** A agulha só corrige a direção durante a primeira metade do voo. */
  perseguirId?: string;
  efeitosDoCombo?: EfeitoCanonico[];
  pulso?: number;
  saltosExtrasCombo?: number;
  id: number;
  acaoId: number;
  donoId: EntidadeId;
  equipeDono: string;
  habilidadeId: string;
  /** Marco 14: a chave compilada; o projétil se resolve por ela mesmo se o conjurador morrer. */
  chave: string;
  /** Posição contínua em células (centro da célula = coordenada inteira). */
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  /** Distância que ainda pode percorrer, em células. */
  restante: number;
  /** Células por segundo. */
  velocidade: number;
  /** Bônus de atributo e Carisma do lançador congelados no lançamento. */
  bonusAtributo: number;
  carisma: number;
  /** Marco 18 (D-068): multiplicador da rolagem (Força e Inteligência) e potência dos efeitos, no lançamento. */
  multRolagem: number;
  potencia: number;
  /** Marco 8A: multiplicador de dano e perfuração (`atravessar`) congelados no lançamento. */
  multDano: number;
  /** Marco 14: multiplicador de cura (rank, caminhos e perfil) congelado no lançamento. */
  multCura: number;
  atravessa: boolean;
  /** Marco 22 (D-089): o tiro carregado da Mira firme leva o crítico garantido até o impacto. */
  varianteEstilo?: string;
  poderesEstilo?: readonly import('../progression/subclasses').Poder[];
  d20Minimo?: number;
  /** Quem já foi atingido (o projétil que atravessa não acerta o mesmo alvo duas vezes). */
  atingidos: EntidadeId[];
  /** Marco 24 (D-095): o tiro cheio do Arqueiro e o que a sintonia pôs nele (mágico, ricochetes, invisível). */
  carregado?: boolean;
  /** 25/12/2026 (D-247): o tiro cheio corrige o rumo até acertar este alvo; depois segue reto. */
  guiadoPara?: EntidadeId;
  magico?: boolean;
  ricochetes?: number;
  ricochetePct?: number;
  invisivel?: boolean;
  /** Marco 24 (D-096): quantos alvos a mais o projétil mágico ainda atravessa (ressonância Engenhoso). */
  perfuraExtra?: number;
  /** Aliados que o tiro cheio já curou (a sintonia sagrada), à parte de `atingidos`. */
  curados?: EntidadeId[];
  /** Marco 27 (29/10/2026, D-126): o estado da variação do básico em voo (bumerangue, ricochetes, órbita…). */
  var?: EstadoVariacao;
  /** Marco 49 (21/11/2026, D-194): a rota da entrega (combat/entrega/rota.ts) e o progresso nela (0 a 1). */
  rota?: Rota;
  t?: number;
  /** D-194: a salva e os grãos esperam na mão até este tick. */
  saiEm?: number;
  /** 29/11/2026: a forma da emissão deste tiro, quando a skill (fusão) emite mais de uma; vale no lugar da `entrega` da skill. */
  entrega?: Entrega;
  /** D-194: o retorno (alvo ou servo para quem lançou) não fere; traz vida ou escudo ao chegar. */
  traz?: { tipo: 'vida' | 'escudo'; valor: number };
  /** Marco 58 (D-212): o portador do contato só acerta este alvo (hostil ou aliado); errou, o efeito se perde. */
  portaAlvoId?: EntidadeId;
  /** D-212: o portador da célula não fere no caminho; ao chegar, o primeiro (`efeitos`) solta o campo ou a invocação. */
  chegada?: 'efeitos' | 'visual';
  /** D-194: o giro e o pulso no alvo depois do acerto. */
  perm?: { alvoId: EntidadeId; ateTick: number; proximoTick: number; voltas: number };
  /** D-194: o par convergente (o irmão) e o alvo e o tick em que o irmão acertou. */
  parId?: number;
  parAlvoId?: EntidadeId;
  parTick?: number;
  /** D-194: a última célula da trilha. */
  trilhaX?: number;
  trilhaY?: number;
}

/**
 * Marco 9A (14/10/2026): `bau`, `loja` (interagíveis) e `ouro` (coletado ao pisar). Marco 10A-1:
 * `saida`, a porta temporária que surge onde o boss morre (§2.1).
 */
/** Ajuste de 16/10/2026 (D-067): `orbe_refugio`, a carga de imunidade ao abrir a mochila ou a loja. */
/** Marco 26 (26/10/2026, D-113): `quebravel`, o enfeite que quebra (a forma em `ref`; combat/quebraveis.ts). */
/** Marco 29 (D-128): os do Mundo: `npc`, `coleta`, `tumulo`, `porta_estrutura`, `pedra_portal` e `pedra_save`. */
export type TipoObjeto =
  | 'orbe_hp' | 'orbe_recurso' | 'orbe_efeito' | 'orbe_refugio' | 'item' | 'ouro' | 'bau' | 'loja' | 'saida' | 'santuario' | 'quebravel' | 'destrocos'
  | 'npc' | 'coleta' | 'tumulo' | 'porta_estrutura' | 'pedra_portal' | 'pedra_save'
  // Marco 38 (08/11/2026, D-142): o círculo da Pedra de retorno (`ref`: quem conjura; `abertoTick` e `valor`: início e fim).
  | 'circulo_retorno'
  // 09/11/2026 (D-143): a ponta de um Portal temporário (`ref`: `<portal>:<ponta>`; mundo/portais-temporarios.ts).
  | 'portal_temporario'
  // Marco 42 (15/11/2026, D-176): o poste de tocha e a fogueira (acendem a tocha de quem interage; iluminam em volta).
  | 'poste_tocha' | 'fogueira'
  // Marco 44 (15/11/2026, D-178): a caixa do acampamento (`ref`: `acampamento:<dono>`; o conteúdo fica na ficha).
  | 'totem_acampamento'
  | 'caixa_acampamento'
  // 06/12/2026 (D-217): a barraca de um integrante da party (`ref`: o acampamento; `inquilino`: de quem é).
  | 'barraca_acampamento'
  // 06/12/2026 (D-217): o lobo do Pergaminho do entregador (`ref`: o dono, único que vê; `abertoTick` e `valor`: da
  // chegada ao tick em que some, já longe com a mochila).
  | 'lobo_entregador'
  // 16/11/2026 (D-184): a luz de XP do abate (`ref`: o dono, único que vê e pega; `valor`: o XP).
  | 'orbe_xp';

/**
 * Objeto coletável no mundo (§2.1). `objetoId` é estável; a coleta é uma transação dentro do
 * tick (§3.6): verifica, consome e transfere sem pausa entre os passos.
 */
export interface ObjetoNoMundo {
  /** No portal temporário, faixa dos inimigos da outra ponta. */
  niveisDestino?: readonly [number, number];
  autorDoDrop?: string;
  reacao?: Elemento;
  reconstruirEm?: number;
  destrocos?: number;
  dispersao?: Readonly<{ x: number; y: number; tick: number }>;
  /** Até dois saltos elétricos, em coordenadas do mundo. */
  arcos?: readonly { x: number; y: number }[];
  biomaColeta?: string;
  nivelFogueira?: number;
  magiaFogueira?: import('../mundo/magias-fogueira').MagiaDaFogueira;
  ataqueRunicoTick?: number;
  surgeTick?: number;
  raioChamado?: number;
  impactoRunicoTick?: number;
  /** D-217: `raio`, o alcance da barreira (cresce com as barracas da party; ausente = 3). */
  protecao?: { grupo?: string | null; circulo: boolean; selos: import('../mundo/selos').Selo[]; raio?: number; aliados?: string[] };
  /** D-217: de quem é a barraca (`barraca_acampamento`), e o nome que aparece. */
  lona?: import('../mundo/barracas').Lona;
  inquilino?: string;
  nomeInquilino?: string;
  objetoId: string;
  tipo: TipoObjeto;
  x: number;
  y: number;
  valor: number;
  modo: 'abs' | 'pct';
  geracao: number;
  /** Só para `tipo: 'item'` (marco 6); null nos orbes. */
  itemId: string | null;
  /** Só para `tipo: 'orbe_efeito'` (marco 8A); null nos demais. */
  efeito: EfeitoCanonico | null;
  /**
   * Marco 9A: conteúdo do baú ou estoque da loja (ids de item); vazio nos demais. No `item`, a
   * quantidade é o `valor`; no `ouro`, o `valor` é a quantia.
   */
  lote?: import('../progression/estoques').Lote;
  revendas?: import('../progression/estoques').Revenda[];
  chegadaTick?: number;
  fimVisita?: number;
  /** A troca de vendedor na rota é independente da reposição do lote. */
  fimTurno?: number;
  /** Rodada do estoque da vila, inclusive nas lojas sem armaduras. */
  abertura?: number;
  baseLoja?: string[];
  itens: string[];
  /** Conteúdo individual dos itens da lápide, pelo índice em itens. Só no servidor. */
  refsTumulo?: Record<number, string>;
  /** Ouro dentro do baú; 0 nos demais. */
  ouro: number;
  /** Item exigido (e consumido) para abrir o baú; null quando não está trancado. */
  chave: string | null;
  /** Tick em que o baú foi aberto (some depois de `bauSomeMs`); 0 enquanto fechado. */
  abertoTick: number;
  /** Quem está abrindo o baú agora: um abridor por vez (§3.6); null quando livre. */
  abridorId: EntidadeId | null;
  /** Marco 14: o conteúdo do livro raro no chão (o id da habilidade gerada); null nos demais. */
  ref: string | null;
  /** Quem soltou precisa sair da célula antes de recolher; aliados podem pegar imediatamente. */
  aguardaSaidaDe?: EntidadeId;
  /**
   * Marco 53 (22/11/2026, D-203): quem soltou o item não o recolhe até este tick: 5 s depois de fechar a mochila (o
   * comando `fecharMochila`), ou o teto se a mochila nunca fechar. Os outros pegam na hora.
   */
  soltoPor?: EntidadeId;
  soltoAteTick?: number;
  /** Marco 26 (29/10/2026, D-122): tick em que o drop caiu (só os largados em jogo; o prazo no chão conta daqui). */
  largadoTick?: number;
  prazoMs?: number;
  /**
   * 06/12/2026 (D-218): só quem o objeto mostra: o personagem `dono` (a identidade) e quem é do `grupo` dele (o Portal
   * temporário). A sala não manda o objeto aos outros (arena/interesse.ts).
   */
  soPara?: { dono: string; grupo: string | null };
  /** Marco 30 (30/10/2026, D-129): o render não desenha (a porta da estrutura escondida do Mundo; o prompt mostra). */
  escondido?: boolean;
  /**
   * Marco 47 (20/11/2026, D-190): a vitrine de armadura da loja (progression/vitrine.ts), posta pela sala do Mundo: o
   * perfil (data/lojas.json), a rodada de estoque e o nível do lugar.
   */
  vitrine?: string;
  rodadaVitrine?: number;
  nivelVitrine?: number;
}

/** Célula de rastro (§2.8): aplica dano ou efeito a quem é hostil ao dono e entra nela. */
export interface Rastro {
  deServoNecromante?: boolean;
  perfuraPlaca?: boolean;
  habilidadeId?: string;
  x: number;
  y: number;
  donoId: EntidadeId;
  equipeDono: string;
  tipo: 'rastro_dano' | 'rastro_efeito';
  valor: number;
  interno: EfeitoCanonico | null;
  ateTick: number;
  /** Quem já foi atingido por esta célula (uma vez por célula). */
  atingidos: EntidadeId[];
}

/** Dono e equipe das armadilhas de fase e do spawner (marco 9A-2): o disparo segue `relacao()`. */
export const DONO_FASE = 'fase';

/**
 * Armadilha (§2.11): de habilidade (disparo único no primeiro hostil que pisar), de fase (conteúdo,
 * permanente, única ou com rearme) ou do spawner (única, expira). Marco 9A-2 (14/10/2026).
 */
export interface Armadilha {
  deServoNecromante?: boolean;
  habilidadeId?: string;
  id: number;
  donoId: EntidadeId;
  equipeDono: string;
  x: number;
  y: number;
  valor: number;
  interno: EfeitoCanonico | null;
  ateTick: number;
  /** De onde veio: só as de habilidade contam no limite do jogador; o spawner conta as dele. */
  origem: 'habilidade' | 'fase' | 'spawner';
  /** Não expira por tempo (as da fase). */
  permanente: boolean;
  /** 0 = disparo único; senão, depois de disparar fica inerte por estes ticks e volta. */
  rearmeTicks: number;
  inerteAteTick: number;
  /** Marco 18 (D-068): quem já a vê (revelada pela Sabedoria; o dono sempre vê a dele). */
  reveladaPara: EntidadeId[];
  /**
   * 06/11/2026 (D-135): o elemento do círculo (sem ele, a armadilha é de explosão) e se é a runa de pé do
   * armadilheiro (à vista de todos).
   */
  elemento?: Elemento;
  runa?: boolean;
  /** Minas da mesma fileira são consumidas juntas pela primeira pisada. */
  fileira?: number;
  /** D-170: quem pisou e a armadilha espera o retardo dele para disparar (o Arqueiro pode saltar para trás a tempo). */
  pisada?: { id: EntidadeId; desdeTick: number; ateTick: number };
  /** Marco 40 (13/11/2026, D-161): quantas vezes ainda arma de novo sozinha depois de disparar. */
  rearmes?: number;
  /** D-161: o que dá ao aliado que pisa nela (uma vez). */
  aoAliado?: EfeitoCanonico;
  /** 22/11/2026: o lado do quadrado que ela ocupa, a partir de (x, y) para +x e +y (sem ele, 1 célula). */
  lado?: number;
  /** D-238 (23/12/2026): veio do Salto para Trás; no limite do modo, a mais antiga dá lugar à nova. */
  doRecuo?: true;
}

/** A armadilha cobre a célula? (O quadrado de `lado` células a partir de x, y.) */
export function armadilhaCobre(a: Pick<Armadilha, 'x' | 'y' | 'lado'>, x: number, y: number): boolean {
  const l = a.lado ?? 1;
  return x >= a.x && y >= a.y && x < a.x + l && y < a.y + l;
}

/** Efeito agendado para disparar numa entidade (§2.8, `efeito_atrasado`). */
export interface Atrasado {
  deServoNecromante?: boolean;
  inicioTick?: number;
  habilidadeId?: string;
  alvoId: EntidadeId;
  origemId: EntidadeId;
  origemX: number;
  origemY: number;
  disparaTick: number;
  efeito: EfeitoCanonico;
}

/**
 * Marco 24 (24/10/2026, D-094): a fase de uma habilidade em etapas (ultimates, Brado, Contragolpe). No `tick`, quem
 * lançou solta a habilidade `chave` no alvo (ou na célula), sem custo nem recarga.
 */
export interface FaseAgendada {
  pulso?: PulsoAlquimico;
  atorId: EntidadeId;
  chave: string;
  alvoId: EntidadeId | null;
  x: number;
  y: number;
  tick: number;
  /**
   * Marco 25 (25/10/2026, D-102): o golpe do falcão em voo. Com a ação, o lançamento é o completo (combo, ganchos),
   * só adiado até o falcão chegar ao alvo.
   */
  acaoId?: number;
  /** 07/11/2026 (D-136): o círculo no ar do Dardo funesto fica onde foi conjurado, e o tiro sai dele. */
  origemX?: number;
  origemY?: number;
  /**
   * 06/12/2026: a ultimate solta de um círculo do Alquimista (combat/circulos/ultimate.ts): a força em %, as células a
   * mais na área e no alcance e o elemento que ela guardou. As etapas que ela agenda herdam os três.
   */
  escalaPct?: number;
  escalaRaio?: number;
  elementoFixo?: Elemento;
}

/** Respawn agendado de um inimigo (§2.5): o id continua estável e a geração incrementa. */
export interface RespawnPendente {
  elite?: boolean;
  semConjuracaoZona?: boolean;
  id: EntidadeId;
  preset: string;
  x: number;
  y: number;
  nivel: number;
  geracao: number;
  abates: number;
  noTick: number;
  /** Marco 14: habilidades extras da instância (as geradas por semente), que voltam com o respawn. */
  habilidades: string[];
}

export interface EstadoJogo {
  /** Só no recorte de rede. Companheiros fora da cena não entram na simulação nem no render. */
  aliadosMapa?: Pick<Entidade, 'id' | 'nome' | 'x' | 'y' | 'morto'>[];
  raizesRituais?: import('../combat/fusao/raiz-ritual').RastroDaRaiz[];
  rituaisAtivos?: import('../combat/fusao/ritual-combate').RitualAtivo[];
  pactosDeSangue?: import('../combat/fusao/vinculos-extraordinarios').PactoDeSangue[];
  coroasDoInverno?: import('../combat/fusao/vinculos-extraordinarios').CoroaDoInverno[];
  pulsosForja?: import('../combat/pulsos-forja').PulsoDaForja[];
  supernovas?: { donoId: string; acaoId: number; x: number; y: number; dano: number; tick: number }[];
  encantos?: import('../combat/mago').Encanto[];
  telecineses?: import('../combat/telecinese').Telecinese[];
  zonasControle?: import('../entities/criaturas/zona-formas').ZonaControle[];
  camposTaticos?: CampoTatico[];
  /** Marco 27 (29/10/2026, D-126): o solo amaldiçoado do Necromante e a runa do Mago (combat/solos.ts). */
  solos?: Solo[];
  /** Marco 60 (05/12/2026, D-215): os círculos de transmutação do Alquimista (combat/circulos/). */
  circulos?: CirculoAlquimico[];
  flechasCravadas?: import('../combat/flechas-impacto').FlechaCravada[];
  bombas?: Bomba[];
  trampolins?: Trampolim[];
  residuos?: Residuo[];
  ultimatesAlquimicas?: UltimateAlquimica[];
  cargasEmprestadas?: import('../combat/emprestimos').CargaEmprestada[];
  /** 08/11/2026 (D-138): os terrenos vivos (reações dos elementos e focos do Mundo, world/terrenos-vivos.ts). */
  terrenos?: TerrenoVivo[];
  /** Marco 24: fases agendadas (ausente = nenhuma). */
  fases?: FaseAgendada[];
  versao: 1;
  faseId: string;
  tick: number;
  rng: EstadoRng;
  entidades: Entidade[];
  /** Expiração de recarga em tick, por `entidadeId_habilidadeId` (§2.7). */
  recargas: Record<string, number>;
  projeteis: Projetil[];
  objetos: ObjetoNoMundo[];
  respawns: RespawnPendente[];
  /** Marco 8A-2: rastros, armadilhas e efeitos atrasados. */
  rastros: Rastro[];
  armadilhas: Armadilha[];
  /** 17/10/2026: índices de inimigos ainda inertes nas fases de enxame. */
  reservaEnxame?: number[];
  atrasados: Atrasado[];
  orbesDeSelo?: { elemento: import('../mundo/selos').ElementoDeSelo; origemId: string; x: number; y: number; alvoId: string; geracao: number; impacto: number }[];
  /** Marco 10A-1: a porta de saída trancada já foi aberta (boss morto ou chave usada) e fica aberta. */
  saidaAberta: boolean;
  /** Gerador de IDs de ação e de projétil, para não duplicar VFX/som (§3.6). */
  lootGrupo?: { turno:number; semArma:number; semLivro:number; semPeca:number; semRara:number };
  proximoId: number;
  /** Marco 15 (D-061): a dificuldade do mundo; muda pelo comando `definirDificuldade`, nunca o personagem. */
  dificuldade: Dificuldade;
  /** Marco 26 (D-113): os quebráveis já foram postos (o save de antes não tem; world/populacao.ts põe uma vez). */
  quebraveis?: true;
}

export interface OpcoesEstado {
  semente: number;
  faseId: string;
}

export function criarEstado(opcoes: OpcoesEstado): EstadoJogo {
  return {
    versao: 1,
    faseId: opcoes.faseId,
    tick: 0,
    rng: criarRng(opcoes.semente),
    entidades: [],
    recargas: {},
    projeteis: [],
    objetos: [],
    respawns: [],
    rastros: [],
    armadilhas: [],
    atrasados: [],
    saidaAberta: false,
    proximoId: 1,
    dificuldade: 'normal',
  };
}

// Marco 54 (26/11/2026, D-207): com centenas de entidades acordadas no Mundo contínuo, procurar por id na lista a cada
// pedido pesava. Um índice id para a posição por lista: o acerto é conferido na própria lista (`entidades[i].id === id`),
// e quem não acha (o índice ficou velho, ou a entidade não está) cai na busca de sempre, então a resposta é a mesma.
const INDICES_POR_ID = new WeakMap<readonly Entidade[], Map<EntidadeId, number>>();

export function buscarEntidade(estado: EstadoJogo, id: EntidadeId): Entidade | undefined {
  const lista = estado.entidades;
  if (lista.length < 64) return lista.find((e) => e.id === id);
  let indice = INDICES_POR_ID.get(lista);
  const i = indice?.get(id);
  if (i !== undefined && lista[i]?.id === id) return lista[i];
  if (!indice || i !== undefined) {
    indice = new Map(lista.map((e, k) => [e.id, k]));
    INDICES_POR_ID.set(lista, indice);
    const j = indice.get(id);
    return j === undefined ? undefined : lista[j];
  }
  return lista.find((e) => e.id === id);
}

export function novoId(estado: EstadoJogo): number {
  return estado.proximoId++;
}

const copiaEfeito = (e: EfeitoCanonico | null): EfeitoCanonico | null => (e ? { ...e, interno: e.interno ? { ...e.interno } : null } : null);

const copiarPonta = (p: import('../combat/flechas').Ponta) => ({
  ...p, fonte: { ...p.fonte }, ...(p.efeitos && { efeitos: p.efeitos.map(f => ({ ...f, interno: copiaEfeito(f.interno) })) }),
});

/** D-251: a mistura de uma flecha tem dono próprio (o irmão que se multiplica não divide a lista de atingidos). */
export const copiarMistura = (m: import('../combat/flechas').PontaArqueiro): import('../combat/flechas').PontaArqueiro => ({
  ...m, pontas: m.pontas.map(copiarPonta), espalhou: [...m.espalhou], ...(m.tiro && { tiro: copiarPonta(m.tiro) }),
});

/** Um projétil com listas próprias: o clone do estado e o par que nasce na Linha do Espelho (D-251). */
export const copiarProjetil = (p: Projetil): Projetil => ({
  ...p, ...(p.pontaArqueiro && { pontaArqueiro: copiarMistura(p.pontaArqueiro) }), ...(p.efeitosDoCombo && { efeitosDoCombo: p.efeitosDoCombo.map(f => ({ ...f, interno: copiaEfeito(f.interno) })) }),
  atingidos: [...p.atingidos], ...(p.curados && { curados: [...p.curados] }), ...(p.var && { var: { ...p.var } }), ...(p.rota && { rota: { ...p.rota } }), ...(p.traz && { traz: { ...p.traz } }), ...(p.perm && { perm: { ...p.perm } }),
});

// Clone explícito, campo a campo (§5.3 regra 4): nada de ida e volta por JSON em estado vivo.
export function clonarEstado(estado: EstadoJogo, copiar: (e: Entidade) => Entidade = clonarEntidade): EstadoJogo {
  return {
    ...(estado.aliadosMapa && { aliadosMapa: estado.aliadosMapa.map(a => ({ ...a })) }),
    ...(estado.raizesRituais && { raizesRituais: estado.raizesRituais.map(r => ({ ...r, ritual: { ...r.ritual }, atingidos: [...r.atingidos] })) }),
    ...(estado.rituaisAtivos && { rituaisAtivos: estado.rituaisAtivos.map(r => ({ ...r, ritual: { ...r.ritual } })) }),
    ...(estado.pactosDeSangue && { pactosDeSangue: estado.pactosDeSangue.map(p => ({ ...p })) }),
    ...(estado.coroasDoInverno && { coroasDoInverno: estado.coroasDoInverno.map(c => ({ ...c, atingidos: [...c.atingidos] })) }),
    ...(estado.pulsosForja && { pulsosForja: estado.pulsosForja.map(p => ({ ...p, ...(p.trilha && { trilha: p.trilha.map(c => ({ ...c })) }) })) }),
    ...(estado.supernovas && { supernovas: estado.supernovas.map(s => ({ ...s })) }),
    ...(estado.fases ? { fases: estado.fases.map(x => ({ ...x, ...(x.pulso && { pulso: {
      ...x.pulso, fonte: { ...x.pulso.fonte }, ...(x.pulso.sinapse && { sinapse: { ...x.pulso.sinapse } }),
    } }) })) } : {}),
    ...(estado.solos ? { solos: estado.solos.map((s) => ({ ...s })) } : {}),
    ...(estado.flechasCravadas && { flechasCravadas: estado.flechasCravadas.map(f => ({ ...f, ponta: copiarPonta(f.ponta), ...(f.mistura && { mistura: copiarMistura(f.mistura) }) })) }),
    ...(estado.bombas && { bombas: estado.bombas.map(b => ({ ...b, ...clonarCapturas(b), fonte: { ...b.fonte },
      ...(b.aderidos && { aderidos: b.aderidos.map(a=>({...a})) }),
      ...(b.alvos && { alvos: [...b.alvos] }), ...(b.impactosIrmaos && { impactosIrmaos: b.impactosIrmaos.slice() }), ...(b.oficio && { oficio: { ...b.oficio, atingidos: [...b.oficio.atingidos] } }) })) }),
    ...(estado.residuos && { residuos: estado.residuos.map(r => ({ ...r, ...(r.corpos && { corpos: [...r.corpos] }),
      ...(r.escorreAte && { escorreAte: {...r.escorreAte} }),
      ...(r.aderidos && { aderidos: r.aderidos.map(a=>({...a})) }),
      ...(r.deslizaram && { deslizaram: r.deslizaram.slice() }),
      ...(r.enraizados && { enraizados: r.enraizados.slice() }),
      ...(r.desviosVisuais && { desviosVisuais: [...r.desviosVisuais] }),
      ...clonarCapturas(r) })) }),
    ...(estado.trampolins && { trampolins: estado.trampolins.map(t => ({ ...t })) }),
    ...(estado.ultimatesAlquimicas && { ultimatesAlquimicas: estado.ultimatesAlquimicas.map(clonarUltimateAlquimica) }),
    ...(estado.cargasEmprestadas && { cargasEmprestadas: estado.cargasEmprestadas.map(c => ({ ...c })) }),
    ...(estado.circulos ? { circulos: estado.circulos.map(clonarCirculo) } : {}),
    ...(estado.terrenos ? { terrenos: estado.terrenos.map((t) => ({ ...t })) } : {}),
    ...(estado.encantos && { encantos: estado.encantos.map(c => ({
      ...c, fonte: { ...c.fonte },
      ...(c.tipo === 'lanca' && { fila: c.fila.slice(), visitados: c.visitados.slice() }),
      ...(c.tipo === 'olho' && { marcas: c.marcas.map(m => ({ ...m })) }),
      ...(c.tipo === 'forja' && { despertos: c.despertos.slice() }),
      ...(c.tipo === 'golem' && c.dash && { dash: { ...c.dash, atingidos: [...c.dash.atingidos] } }),
      ...(c.tipo === 'golem' && c.visitados && { visitados: [...c.visitados] }),
      ...(c.tipo === 'golem' && c.cadeia && { cadeia: c.cadeia.map(p => ({ ...p })) }),
    })) }),
    ...(estado.telecineses && { telecineses: estado.telecineses.map(t => ({
      ...t, mira: { ...t.mira }, atingidos: [...t.atingidos], fonte: { ...t.fonte }, origens: t.origens.map(o => ({ ...o })),
      ...(t.choques && { choques: t.choques.map(c => ({ ...c })) }),
    })) }),
    ...(estado.zonasControle && { zonasControle: estado.zonasControle.map(z => ({ ...z, ...(z.gelo && { gelo: Object.fromEntries(Object.entries(z.gelo).map(([id, p]) => [id, { ...p }])) }) })) }),
    ...(estado.camposTaticos ? { camposTaticos: estado.camposTaticos.map((c) => ({ ...c, ...(c.doses && { doses: { ...c.doses } }), efeito: copiaEfeito(c.efeito) })) } : {}),
    versao: estado.versao,
    faseId: estado.faseId,
    tick: estado.tick,
    rng: clonarRng(estado.rng),
    entidades: estado.entidades.map((e) => copiar(e)),
    recargas: { ...estado.recargas },
    projeteis: estado.projeteis.map(copiarProjetil),
    objetos: estado.objetos.map((o) => ({ ...o, efeito: copiaEfeito(o.efeito), itens: [...o.itens],
      ...(o.refsTumulo && { refsTumulo: { ...o.refsTumulo } }),
      ...(o.lote && { lote: { ...o.lote, vendidos:{ ...o.lote.vendidos } } }),
      ...(o.revendas && { revendas:o.revendas.map(v => ({ ...v })) }) })),
    respawns: estado.respawns.map((r) => ({ ...r, habilidades: [...r.habilidades] })),
    rastros: estado.rastros.map((r) => ({ ...r, interno: copiaEfeito(r.interno), atingidos: [...r.atingidos] })),
    ...(estado.reservaEnxame && { reservaEnxame: [...estado.reservaEnxame] }),
    armadilhas: estado.armadilhas.map((a) => ({ ...a, reveladaPara: [...a.reveladaPara], interno: copiaEfeito(a.interno), ...(a.aoAliado && { aoAliado: { ...a.aoAliado } }), ...(a.pisada && { pisada: { ...a.pisada } }) })),
    ...(estado.orbesDeSelo && { orbesDeSelo: estado.orbesDeSelo.map(o => ({ ...o })) }),
    atrasados: estado.atrasados.map((a) => ({ ...a, efeito: { ...a.efeito, interno: copiaEfeito(a.efeito.interno) } })),
    saidaAberta: estado.saidaAberta,
    ...(estado.lootGrupo && {lootGrupo:{...estado.lootGrupo}}),
    proximoId: estado.proximoId,
    dificuldade: estado.dificuldade,
    ...(estado.quebraveis && { quebraveis: true }),
  };
}

/**
 * Marco 26 (29/10/2026, D-122): a cada `LIMPEZA_RECARGAS_TICKS`, tira de `recargas` as que já venceram. Toda leitura
 * trata a chave ausente como pronta, então nada muda no jogo; só para de crescer (cada invocação nova deixava as suas
 * chaves para sempre, e o save copiava todas).
 */
export const LIMPEZA_RECARGAS_TICKS = 600;
export function limparRecargasVencidas(estado: EstadoJogo): void {
  if (estado.tick % LIMPEZA_RECARGAS_TICKS !== 0) return;
  if (!Object.values(estado.recargas).some((fim) => fim <= estado.tick)) return;
  estado.recargas = Object.fromEntries(Object.entries(estado.recargas).filter(([, fim]) => fim > estado.tick));
}
