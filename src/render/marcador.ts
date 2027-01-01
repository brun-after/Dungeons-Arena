// O que a camada das entidades (sprites.ts) guarda de cada corpo na tela: os desenhos dele e a memória da pose. Saiu de
// sprites.ts no marco 63 (23/12/2026), pelo teto de linhas.

import type { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { Entidade } from '../entities/entidade';
import type { DonoDoProjetil } from './armas-em-voo';
import type { Golpe } from './caminhada';
import type { Figura3d } from './figura-3d';
import type { FormaEspectral } from './forma-espectral';
import type { PosturasElementais } from './posturas-elementais';
import type { Runa } from './runas';
import type { RelogioDaRetorta } from './vivos/instante-retorta';

export interface Marcador extends RelogioDaRetorta {
  anterior?: Entidade;
  materia?: Graphics;
  caixao?: Graphics;
  desfoque?: import('./desfoque-vazio').Desfoque;
  raiz: Container;
  corpo: Container;
  formaEspectral: FormaEspectral;
  posturas: PosturasElementais;
  /** Marco 31 (D-130): barras, anéis e indicador (na camada de rótulos, ou dentro da raiz). */
  sobre: Container;
  chao: Graphics;
  silhueta: Graphics;
  seta: Graphics;
  /** Marco 32 (D-131): a figura pré-renderizada, com a armadura e as armas (null: ainda não montada). */
  figura3d: Figura3d | null;
  /** 06/11/2026: a figura do acompanhante do ajuste (o pombo do Mágico). */
  acomp3d: Figura3d | null;
  /** Marco 37: o quadrinho do personagem 3D em tempo real (null: o atlas). */
  carga?: Graphics;
  vivo: Sprite | null;
  /** Marco 32 (D-131): o modelo e a arma da figura 3D (o desenho do projétil das armas de arremesso). */
  dono3d: DonoDoProjetil | null;
  /** Quando a entidade caiu (para a animação de morte), ou -1. */
  morteDesdeMs: number;
  barras: Graphics;
  aneis: Graphics;
  indicador: Text;
  agradecimento?: Container;
  /** Marco 26 (D-116): a runa da classe (só jogadores) e a chave do último desenho (classe, cor, se é o local). */
  runa: Graphics | null;
  runaDesenhada: string;
  /** 27/12/2026 (D-257): o que as barras e os anéis mostram agora; igual, não se redesenha. Vazio: redesenha. */
  barrasDesenhadas: string;
  aneisDesenhados: string;
  cor: number;
  angulo: number;
  sentido: number;
  ultimoX: number;
  ultimoY: number;
  visualX: number;
  visualY: number;
  andandoAteMs: number;
  acaoId: number | null;
  ataqueDesdeMs: number;
  /** D-194: a última ação lançada, quando e para onde, para a pose segurar (e olhar para lá) enquanto a magia vive. */
  lancada: { acaoId: number; emMs: number; angulo: number; secundaria: boolean; viva?: boolean } | null;
  anguloAcao: number;
  /** Marco 24 (D-098): o golpe da última ação (pela chave), que a pose anima. */
  golpe: Golpe | null;
  chaveGolpe: string;
  habilidadeGolpe?: string;
  maoSecundaria?: boolean;
  /** Marco 37. Variação do golpe, duração, tipo e progresso da última conjuração, no corpo 3D e no atlas. */
  golpes: number;
  conjuraMs: number;
  fisico: boolean;
  preparoAcao: number | null;
  /** D-251 (26/12/2026): quanto da corda o Arqueiro puxou segurando a mira (0: não está mirando). */
  puxada: number;
  /** 12/12/2026: o piscar de quem apanhou (0 a 1) e a cor do rastro da lâmina (o elemento da ação, ou o aço). */
  brilho: number;
  corRastro: number;
  /** 12/12/2026: a ação é golpe de perto, e o arco dele no atlas (arco-do-golpe.ts). */
  dePerto: boolean;
  arco: Graphics | null;
  /** Marco 32 (D-131): a runa do elemento da última ação, acesa no tomo enquanto conjura. */
  runaGolpe: Runa | null;
  escala: number;
  escalaAtlas: number;
  /** Altura do topo do desenho acima da origem (negativo), para barras e indicador. */
  topo: number;
  /** Achatamento dos anéis no chão: 1 de cima, 0,5 no isométrico. */
  achatamento: number;
  chaoDesenhado: string;
}
