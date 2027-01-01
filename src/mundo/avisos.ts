import type { EstadoJogo } from '../core/estado';
// Os avisos do Mundo (marco 29, 30/10/2026, D-128): o que a sala do Mundo manda só para uma sessão, fora do estado
// do jogo. Vão na mensagem `{ t: 'mundo', aviso }` do protocolo. Puro.
// Marco 30 (30/10/2026, D-129): o banco, o quadro de missões de verdade, o chat, o grupo, a troca e o mercado.

import type { CanalDoChat } from './acoes';
import type { EventoDaRegiao } from './eventos-mundo';
import type { ItemNaMochila } from '../entities/entidade';
import type { MissaoAtiva } from './ficha-mundo';
import type { Perigo } from './reino';
import type { AliadoDaPedra } from './pedras-party';

export interface MarcosDeClasse {
  classe: string;
  nivel: number;
  recebidos: number[];
  livres: number;
}

export interface DestinoDePortal {
  niveis?: readonly [number, number];
  aceitaPedra?: boolean;
  preferida?: boolean;
  vila?: boolean;
  regiao: string;
  nome: string;
  /** A viagem termina no portão sul quando a entrada ainda exige pagamento. */
  fechada?: boolean;
  /** Ouro da viagem (0 com o pergaminho de retorno na mochila não muda: quem tem o pergaminho escolhe gastá-lo). */
  custo: number;
}

export type MotivoDoMundo =
  | import('./vinculos').RecusaSocial
  | 'sem_ouro'
  | 'limite_ouro'
  /** 23/12/2026 (D-231): a mochila passou do teto e o excedente foi para o banco. */
  | 'ouro_no_banco'
  | 'portal_em_recarga'
  | 'nao_descoberto'
  | 'destino_invalido'
  | 'masmorra_em_recarga'
  | 'mesmo_lugar'
  | 'sem_chamado'
  | 'tocha_dia'
  | 'acampamento_combate'
  // Marco 38 (08/11/2026, D-142): o protegido da escolta morreu.
  | 'escolta_falhou'
  // 09/11/2026 (D-143): o Portal temporário.
  | 'portal_dungeon'
  | 'portal_fechado'
  | 'portal_alheio'
  // Marco 30.
  | 'longe'
  /** D-217: o acampamento é de outro membro e o dono não liberou o baú (ou a gestão). */
  | 'sem_permissao'
  | 'sem_item'
  | 'cargueiro_recusa'
  | 'banco_cheio'
  /** D-217: o entregador só leva ao banco com a cidade aberta. */
  | 'vila_fechada'
  | 'mochila_cheia'
  | 'missao_invalida'
  | 'missoes_cheias'
  | 'missao_incompleta'
  | 'missao_feita_hoje'
  | 'chat_rapido'
  /** 23/12/2026 (D-231): pedidos demais ao mercado em poucos segundos. */
  | 'mercado_rapido'
  | 'chat_vazio'
  | 'sem_grupo'
  | 'grupo_cheio'
  | 'ja_em_grupo'
  | 'nao_lider'
  | 'nao_encontrado'
  | 'convite_expirado'
  | 'troca_invalida'
  | 'troca_ocupado'
  /** D-205: há uma cobrança da troca que o ouro do outro lado ainda não cobre. */
  | 'troca_cobranca'
  | 'mercado_cheio'
  | 'preco_invalido'
  | 'anuncio_indisponivel'
  | 'mercado_indisponivel'
  | 'sincronizacao_pendente'
  | 'denuncia_registrada';

/** Uma pilha vista por quem não é o dono (a troca e o mercado): o item e a quantidade. */
export interface PilhaVista {
  ref?: string;
  itemId: string;
  qtd: number;
}

export interface OfertaVista {
  itens: PilhaVista[];
  ouro: number;
  /** D-205: o ouro que este lado cobra do outro. */
  cobra: number;
}

export interface MembroVisto {
  personagemId?: string;
  socialId?: string;
  eu?: boolean;
  atual?: { id?: string; hp: number; hpMax: number; x: number; y: number; lugar: string; nivel: number };
  nome: string;
  classeId: string;
  nivel: number;
  /** O lugar onde está (`regiao:id`…), ou null se saiu do jogo. */
  lugar: string | null;
  lider: boolean;
}

export interface AnuncioVisto {
  ref?: string;
  id: string;
  itemId: string;
  qtd: number;
  preco: number;
  vendedor: string;
  /** Hora (ms) em que o anúncio vence e volta ao vendedor. */
  expiraEm: number;
  /** Só nos "meus": já vendido (o ouro espera em "receber"). */
  vendido?: boolean;
}

export interface VisaoExternaParty { lugar: string; idLocal: string; estado: EstadoJogo }

/**
 * D-217: a party vista do totem. `dono`: o nome do dono; `meu`: quem olha é o dono (só ele mexe nos acessos, convida,
 * muda e levanta); os membros da party por perto, com o acesso, se têm acampamento próprio e se estão mesclados aqui.
 */
export interface PartyNoTotem {
  nomeParty?: string;
  dono: string;
  meu: boolean;
  raio: number;
  barracas: number;
  membros: { nome: string; chave?: string; ausente?: boolean; acesso: import('./acampamento-party').NivelDeAcesso; temAcampamento: boolean; mesclado: boolean; convidado: boolean }[];
}

export interface ConteudoResgate { itens: ItemNaMochila[]; ouro: number }
export interface BauDoCargueiro {
  id: string;
  nome: string;
  slots: number;
  itens: ItemNaMochila[];
}

export type ProgressoMasmorras = Record<string, 'visitada' | 'vencida'>;

export type AvisoDoMundo =
  | { tipo: 'cargueiro'; bauResgate?: ConteudoResgate; visita: string; inicio: boolean; baus: BauDoCargueiro[]; mochila: ItemNaMochila[]; ouro: number; erro?: MotivoDoMundo }
  | { tipo: 'cargueiroSaiu'; visita: string; taxa: number; saldo: number }
  | import('./ultimo-sino').VisaoSino
  | { tipo: 'remessaConcluida' }
  | { tipo: 'desafio'; placar: import('./desafio').PlacarDesafio }
  | { tipo: 'erroDesafio'; motivo: import('./desafio').ErroDesafio }
  | { tipo: 'visoesParty'; visoes: VisaoExternaParty[] }
  /** Onde a sessão está: o nome, o perigo, se há PvP e o canal (a mesma região pode ter mais de uma sala). */
  | { tipo: 'niveisCidades'; medias: import('./viagem-cidade').MediaRegional[] }
  | { tipo: 'perdaReputacao'; regiao: string; vila?: string }
  | { tipo: 'ajudaNpc'; vila: string; pontos: number }
  | { tipo: 'guarda'; entrada: import('./reputacao').EntradaVila }
  | { tipo: 'acessoVilas'; entradas: import('./reputacao').EntradaVila[] }
  | { tipo: 'calendario'; agora: number }
  // D-218: `resumo` é o painel Acampamentos (a saúde, o ataque e a projeção de cada um).
  | { tipo: 'acampamentos'; regioes: string[]; pontos?: { regiao: string; x: number; y: number }[]; resumo?: import('./painel-acampamentos').ResumoDeAcampamento[] }
  | { tipo: 'lugar'; lugar: string; nome: string; perigo: Perigo | 'dungeon'; pvp: boolean; canal: number; vilaSalva: string; descobertas: string[]; andar?: { numero: number; total: number; torre?: boolean } }
  | { tipo: 'encontroMissao'; nome: string; regiao: string; vagas: number; ate: number }
  | { tipo: 'salvo'; vila: string }
  | { tipo: 'destinosRetorno'; aliados?: AliadoDaPedra[]; central: string; salva: string; acampamentos: { destino: string; regiao: string; party: boolean; nome?: string }[] }
  | { tipo: 'destinosChamado'; aliados: AliadoDaPedra[] }
  | { tipo: 'chamadoParty'; numero: number; ate: number; nome: string; lugar: string }
  | { tipo: 'resultadoChamado'; numero: number; resultado: 'enviado' | 'recusado' | 'expirado' | 'cancelado' | 'aceito' }
  | { tipo: 'portais'; destinos: DestinoDePortal[]; livreEm: number; temPergaminho: boolean }
  | { tipo: 'descoberta'; lugar: string; nome: string }
  | { tipo: 'progressoMasmorras'; masmorras: ProgressoMasmorras }
  /** A sessão vai para outra sala: o cliente entra no `lugar` com o bilhete (que o servidor confere). */
  | { tipo: 'trocarSala'; lugar: string; bilhete: string; instancia: string | null }
  | { tipo: 'recompensa'; nome: string; reputacao?: string; itens: string[]; ouro?: number; xp?: number }
  /** Marco 30: o quadro da vila: as ofertas do dia, as aceitas (com o progresso) e as já entregues hoje. */
  | { tipo: 'quadro'; resgates?: import('./resgate-saque').Pista[]; nivelSino?: number; marcos: MarcosDeClasse; fonte?: string; contratos?: import('./missoes-mundo').MissaoDoMundo[]; encontro?: { ate: number; vagas: number }; ofertas: string[]; ativas: MissaoAtiva[]; feitasHoje: string[]; falante?: { nome: string; fala: string } }
  /** 04/12/2026: o diário das missões em andamento (pedido de qualquer lugar, sem o quadro por perto). */
  | { tipo: 'missoes'; resgates?: import('./resgate-saque').Pista[]; marcos: MarcosDeClasse; ativas: MissaoAtiva[]; ativasMax: number }
  /** D-217: um membro da party convida a mesclar os acampamentos (o convidado aceita ou recusa). */
  | { tipo: 'mesclaAcampamento'; mudanca?: string; de: string; expiraEm: number }
  /** Marco 30: uma missão aceita andou (o cliente atualiza o painel e avisa quando completa). */
  | { tipo: 'missao'; id: string; nome?: string; progresso: number; meta: number }
  // Marco 44 (D-178): `caixa` é a caixa do acampamento (sem ouro), no mesmo painel do banco.
  | { tipo: 'banco'; mesclaBaus?: import('./baus-mescla').PainelBaus; bauResgate?: ConteudoResgate; itens: ItemNaMochila[]; ouro: number; slots: number; caixa?: true; titulo?: string; defesa?: string; gestao?: { recargaTochaMs?: number; chefePerto?: boolean; abrirEm?: 'magias' | 'fila' | 'ritual'; nivelFogueira?: number; magiaFogueira?: import('./magias-fogueira').MagiaDaFogueira; fogoMs: number; circulo: number; grau: number; fila: import('./selos').SeloNaFila[]; party?: PartyNoTotem; mesclarConta?: string; saude?: import('./selos').SaudeDoAcampamento }; opcoes?: import('./selos').OpcaoDoAcampamento[] }
  // D-205: 'troca' é o chat de dentro da troca, só entre os dois.
  | import('./vinculos').VinculosVistos
  | { tipo: 'conviteEnviado'; nome: string }
  | { tipo: 'chat'; canal: CanalDoChat | 'sistema' | 'troca'; de: string; texto: string; personagemId?: string }
  | { tipo: 'grupo'; id: string | null; codigo?: string; nome?: string; membros: MembroVisto[] }
  | { tipo: 'convite'; grupo: string; de: string }
  /**
   * A troca direta: `convite` (alguém propôs: aceitar com o `comId`), `aberta` (as duas ofertas e quem confirmou),
   * `feita` e `cancelada`.
   */
  | { tipo: 'troca'; estado: 'convite' | 'aberta' | 'feita' | 'cancelada'; com: string; comId: string; minha: OfertaVista; dele: OfertaVista; confirmei: boolean; confirmou: boolean }
  | { tipo: 'mercado'; anuncios: AnuncioVisto[]; pagina: number; total: number; meus: AnuncioVisto[]; aReceber: number }
  /** Marco 30: o evento da região começou (até `fim`, em ms) ou acabou (null). */
  | { tipo: 'evento'; evento: EventoDaRegiao | null; fim: number; mercador?: { x: number; y: number } }
  | { tipo: 'recusa'; motivo: MotivoDoMundo }
  /** Marco 38 (D-142): a Pedra de retorno começou a conjurar (`fim` null) ou acabou (concluída, cancelada, desviada). */
  | { tipo: 'retorno'; fim: 'concluido' | 'cancelado' | 'desviado' | null }
  /** 09/11/2026 (D-143): o Portal temporário abriu até `fim` (ms), daqui até o `destino` (o lugar). */
  | { tipo: 'portalAberto'; destino: string; fim: number };
