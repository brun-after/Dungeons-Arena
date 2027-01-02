// Fila de comandos (§3.3). `simular()` nunca lê entrada diretamente: consome comandos
// produzidos por entrada local, IA, rede ou bot de teste.

import type { Dificuldade } from '../modos/dificuldade';
import type { Atributos } from '../entities/entidade';
import type { Elemento } from '../combat/elementos';
import type { Slot } from '../modos/modo';

export type EntidadeId = string;
export type InteracaoMontaria = { t: 'interagir'; montaria: 'pedir' | 'aceitar' | 'sair'; alvo: EntidadeId; objetoId?: never; tecno?: never };
/** Marco 63 (23/12/2026, D-239): a tecla de interagir sobre um construto ou uma máquina do Artífice (`alvo`: o corpo, o piloto ou quem pediu). */
export type InteracaoTecnomagia = { t: 'interagir'; tecno: 'vestir' | 'devolver' | 'entrar' | 'sair' | 'pedir' | 'aceitar'; alvo: EntidadeId; objetoId?: never; montaria?: never };

export interface Celula {
  x: number;
  y: number;
}

export type Dir8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SO' | 'O' | 'NO';

export type Comando =
  // Marco 26 (25/10/2026, D-104): `dx`, `dy` é o vetor exato (inteiros em ±1000; o joystick manda qualquer ângulo);
  // `dir` é o octante dele (ou a direção, para quem só tem 8). O `irPara` aceita um ponto com fração (o toque).
  | { t: 'mover'; dir: Dir8 | 'parado'; dx?: number; dy?: number }
  | { t: 'irPara'; x: number; y: number }
  | { t: 'usarHabilidade'; id: string; alvo?: EntidadeId | Celula; pressao?: 'iniciar' | 'soltar' | 'cancelar' }
  // Marco 26 (26/10/2026, D-113): o básico também mira uma célula (o quebrável que o jogador clicou).
  | { t: 'ataqueBasico'; alvo?: EntidadeId | Celula }
  // Ajuste de 15/10/2026 (D-065): `travar` (padrão true com alvo): a escolha manual trava; false destrava.
  // Marco 60 (D-215): `circulo` escolhe um círculo do Alquimista como alvo (o `alvo` fica null).
  | { t: 'selecionarAlvo'; alvo: EntidadeId | null; travar?: boolean; circulo?: number; proximo?: true }
  | { t: 'usarItem'; invId: string; alvo?: string | Celula; estudar?: true }
  | { t: 'criarPortais'; qtd: number }
  | { t: 'prepararPocao'; itemId: string; qtd?: number; mistura?: string[] }
  | { t: 'soltarItem'; invId: string; qtd: number }
  /** 06/12/2026 (D-218): o filtro de loot do jogador e o item escolhido na lista de loots próximos. */
  | { t: 'filtroLoot'; filtro: import('../progression/filtro-loot').FiltroDeLoot }
  | { t: 'pegarLoot'; objetoId: string }
  | { t: 'equipar'; invId: string; slot: Slot }
  | { t: 'desequipar'; slot: Slot }
  | { t: 'distribuirPontos'; pontos: Partial<Atributos> }
  | { t: 'distribuirPonto'; atributo: keyof Atributos }
  | { t: 'interagir'; objetoId?: string; montaria?: never; tecno?: never }
  | InteracaoMontaria
  | InteracaoTecnomagia
  /** Ajuste de 16/10/2026 (D-067): abriu a mochila (gasta a carga de refúgio, se houver). */
  | { t: 'apagarTocha'; soMagia?: true }
  | { t: 'abrirMenu' }
  /** Marco 53 (D-203): a mochila fechou; o que o jogador soltou nela fica recolhível em 5 s. */
  | { t: 'bancada'; oficio: import('../progression/bancadas').Oficio | null }
  | { t: 'fecharMochila' }
  /** Marco 9A (14/10/2026): loja (com a janela aberta) e ordenação manual da mochila. */
  | { t:'servicoLoja'; servico:import('../progression/servicos-loja').Servico; alvo:string; insumos?:string[] }
  | { t: 'comprar'; itemId: string }
  | { t: 'vender'; invId: string; qtd?: number }
  /** Marco 53 (D-203): desfaz a venda `indice` desta janela da loja (enquanto ela está aberta). */
  | { t: 'desfazerVenda'; indice: number }
  | { t: 'fecharLoja'; janela?: number }
  | { t: 'moverItem'; invId: string; posicao: number }
  /** Marco 10A-3: dispensa as próprias invocações (§2.9). */
  | { t: 'dispensar'; alvo?: EntidadeId }
  | { t: 'possuir'; alvo: EntidadeId | null }
  | { t: 'composicaoHorda'; indice: number | 'alternar' }
  | { t: 'favoritaHorda'; indice: number; fronts: number }
  | { t: 'fixarMorto'; alvo: EntidadeId; fixa: boolean }
  | { t: 'formacaoHorda'; modo: import('../combat/dominio-mortos').Formacao | 'alternar' }
  | { t: 'modoInvocacao'; alvo: EntidadeId; modo: 'front' | 'caster' }
  /** O passageiro escolhe a nuvem ou o servo. A simulação resolve o destino. */
  | { t: 'viajarNasTrevas'; alvo: EntidadeId }
  /** Marco 14: sobe o rank (ou aprende, do 0 para o 1); nos ranks de evolução, com o caminho escolhido. */
  | { t: 'escolherMaestria'; id: string; marco: number; opcao: number }
  | { t: 'subirRank'; id: string; caminho?: string; invId?: string; rankEsperado?: number }
  /** Legado D-068: recusado com orientação para usar Aceleração da mente (D-075). */
  | { t: 'acelerarEstudo' }
  /** Marco 18 (D-070): forja na loja aberta (`invId` é a peça Lendária quando a receita ascende). */
  | { t: 'forjar'; receita: string; invId?: string }
  /** Marco 14: põe uma habilidade conhecida numa das teclas (null limpa a tecla). Marco 24: 6 teclas, 1–2 de classe. */
  | { t: 'equiparHabilidade'; id: string | null; slot: number }
  /** Marco 15: troca a dificuldade do mundo (o personagem não muda). */
  | { t: 'definirDificuldade'; nivel: Dificuldade }
  /** Marco 24 (D-097): liga ou desliga o ataque básico automático (o botão Parar ataque e a tecla F). */
  | { t: 'autoAtaque'; ligado: boolean }
  /** Marco 26 (28/10/2026, D-121): liga ou desliga o seguir alvo (a opção das Configurações). */
  | { t: 'seguirAlvo'; ligado: boolean }
  /** 06/11/2026: veste uma skin da classe (id) ou volta ao visual do equipamento (null). Só visual. */
  | { t: 'skin'; id: string | null }
  /** As duas teclas iniciais de um Aventureiro migrado. */
  | { t: 'escolherFormas'; primeira: string; segunda: string }
  /** Marco 39 (D-149): a tela de atualização confirma a build nova (os pontos pedidos sobre a base da classe). */
  | { t: 'atualizarSistema'; pontos: Partial<Record<keyof Atributos, number>> }
  /** Marco 39 (D-151): a runa do encaixe de uma skill de classe ou ultimate (null = volta para a padrão). */
  | { t: 'tecnicaEstilo'; acao: import('../progression/tecnicas').AcaoTecnica; habilidade?: string }
  | { t: 'escolherRuna'; habilidade: string; runa: 'fisico' | Elemento | null }
  /** O primeiro material mantém a leitura dos pedidos antigos. A runa de repetição tem encaixe próprio. */
  | { t: 'publicar'; id: string; edicao: 'livro' | 'receita' }
  | { t: 'fundir'; partes: string[]; runas: string[]; material: string | null; materiais?: readonly string[]; runaTransmutacao?: string | null }
  /** Marco 51 (21/11/2026, D-197): no ferreiro, a receita (invId) transforma a peça base (invId), às vezes com a segunda. */
  | { t: 'exibirFerraria'; exibir: boolean }
  | import('../progression/caderno-oficios').Anotacao
  | { t: 'priorizarItem'; poder: string }
  | { t: 'ativarItem'; poder: string }
  | ({ t: 'trabalharMetal' } & import('../progression/bigorna').Projeto)
  | { t: 'forjarMolde'; receita: string; base: string; segunda: string | null }
  /** D-197: põe o material (invId) num engaste livre da peça (invId). */
  | { t: 'engastar'; peca: string; material: string }
  /** D-197: tira o material do engaste `indice` da peça; ele volta às vezes. */
  | { t: 'extrair'; peca: string; indice: number }
  /** Marco 24 (D-094): a ultimate do par nas teclas 1 e 2, com o medidor cheio (o botão grande e a tecla R). */
  | { t: 'usarUltimate'; alvo?: EntidadeId | Celula }
  /** Marco 24 (D-095): liga ou desliga uma passiva geral conhecida (até 3, fora de combate). */
  | { t: 'ativarPassiva'; id: string }
  | { t: 'desativarPassiva'; id: string }
  /** Marco 40 (13/11/2026, D-164): usa o movimento da classe (Shift), no rumo pedido (±1000) ou no de agora. */
  // D-172: `botao` escolhe o movimento (0 o principal, no Shift; 1 e 2 os outros, no V e no X (D-186), do de menor recarga ao
  // de maior); sem ele, o movimento ativo.
  | { t: 'movimentoClasse'; dx?: number; dy?: number; alvo?: Celula; botao?: number; postura?: number; alternarAltura?: true }
  /** A Chegada já lançada. O vetor do mouse é opcional e não muda a caminhada depois da corda. */
  | { t: 'controlarCorda'; manter: boolean; dx?: number; dy?: number }
  /** Corrige somente o rumo do Deslizamento já em curso. */
  | { t: 'guiarDeslize'; dx: number; dy: number }
  /** D-253 (26/12/2026): o rumo do mouse durante a mira de precisão do Arqueiro (sem o direcional em uso). */
  | { t: 'guiarMira'; dx: number; dy: number }
  /** D-164: troca a mecânica de movimento ativa (G). */
  | { t: 'trocarMovimento' };

/** Marco 15: os tipos de comando, para os modos listarem quais aceitam pela rede (`comandosDeRede`). */
export const TIPOS_DE_COMANDO: readonly Comando['t'][] = [
  'mover',
  'irPara',
  'usarHabilidade',
  'ataqueBasico',
  'selecionarAlvo',
  'usarItem',
  'soltarItem',
  'filtroLoot',
  'pegarLoot',
  'equipar',
  'desequipar',
  'distribuirPonto',
  'distribuirPontos',
  'interagir',
  'apagarTocha',
  'abrirMenu',
  'bancada',
  'fecharMochila',
  'comprar',
  'vender',
  'desfazerVenda',
  'fecharLoja',
  'moverItem',
  'dispensar',
  'possuir',
  'composicaoHorda', 'favoritaHorda', 'fixarMorto',
  'formacaoHorda',
  'modoInvocacao',
  'viajarNasTrevas',
  'escolherMaestria',
  'subirRank',
  'acelerarEstudo',
  'forjar',
  'equiparHabilidade',
  'definirDificuldade',
  'autoAtaque',
  'seguirAlvo',
  'skin',
  'atualizarSistema',
  'escolherFormas',
  'escolherRuna', 'tecnicaEstilo',
  'publicar', 'fundir',
  'prepararPocao',
  'criarPortais',
  'exibirFerraria', 'caderno', 'priorizarItem', 'ativarItem', 'trabalharMetal', 'forjarMolde',
  'engastar',
  'extrair',
  'usarUltimate',
  'ativarPassiva',
  'desativarPassiva',
  'movimentoClasse',
  'controlarCorda',
  'guiarDeslize',
  'guiarMira',
  'trocarMovimento',
];

/** Envelope de rede. O servidor deriva o jogador da sessão e atribui o tick de aplicação. */
export interface ComandoEmpacotado {
  sessaoId: string;
  epocaSala: number;
  seq: number;
  tickCliente: number;
  cmd: Comando;
}

/** Comando já atribuído a uma entidade e a um tick, pronto para a simulação. */
export interface ComandoDoTick {
  tick: number;
  entidadeId: EntidadeId;
  cmd: Comando;
}

export interface FilaDeComandos {
  readonly limite: number;
  pendentes: ComandoDoTick[];
}

export function criarFila(limite = 256): FilaDeComandos {
  return { limite, pendentes: [] };
}

/** Enfileira um comando. Retorna `false` se a fila estiver cheia (fila limitada, §3.6). */
export function enfileirar(fila: FilaDeComandos, comando: ComandoDoTick): boolean {
  if (fila.pendentes.length >= fila.limite) return false;
  fila.pendentes.push(comando);
  return true;
}

/** Remove e devolve, na ordem de chegada, os comandos com tick <= `tick`. */
export function retirarAte(fila: FilaDeComandos, tick: number): ComandoDoTick[] {
  const prontos: ComandoDoTick[] = [];
  const restantes: ComandoDoTick[] = [];
  for (const c of fila.pendentes) {
    (c.tick <= tick ? prontos : restantes).push(c);
  }
  fila.pendentes = restantes;
  return prontos;
}
