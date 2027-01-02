// Marco 40 (D-164): o estado do movimento da classe na entidade (o modo em curso, as cargas, os círculos). Separado de
// entidade.ts (o limite de linhas por arquivo). Marco 61 (12/12/2026, D-223): o fôlego, a montaria, o Arremesso, a
// Contenção e o Revezamento das feras do Aventureiro saíram com elas (o Druida se transforma).

import type { PontaElemental } from '../progression/vinculo';

/** Marco 40 (D-164): o modo de movimento em curso (voo, montaria, névoa, marcha, tirolesa, camuflagem ou o preparo). */
export interface ModoDeMovimento {
  tipo: 'vortice' | 'preparo' | 'voo' | 'nevoa' | 'marcha' | 'tirolesa' | 'camuflado' | 'salto' | 'vestido';
  id: string;
  desdeTick: number;
  ateTick?: number;
  /** O Acelerar já dobrou o tempo restante deste Voo Arcano. */
  vooEstendido?: boolean;
  primeiroDisparo?: number;
  duracaoVoo?: number;
  jetpack?: 'baixo' | 'alto';
  trocaAlturaTick?: number;
  x?: number;
  y?: number;
  rumoX?: number;
  rumoY?: number;
  /** A tirolesa: as células que ainda faltam e a velocidade (células por segundo). */
  restante?: number;
  comprimentoCorda?: number;
  /** Confirmação de que o botão continua pressionado e o rumo indicado pelo mouse. */
  cordaAteTick?: number;
  cordaEstendida?: boolean;
  miraCordaX?: number;
  miraCordaY?: number;
  velocidade?: number;
  /** Cada quique referencia a poça e guarda a origem e o pouso previstos para os dois renderizadores. */
  trampolim?: number;
  partidaX?: number;
  partidaY?: number;
  saltoAteTick?: number;
  saltoInicial?: boolean;
  lentidaoPct?: number;
  pesada?: boolean;
  /** Atacou ou foi atingido: o bônus de viagem acabou (o modo segue até o fim). */
  semBuff?: boolean;
  /** Marco 40 (14/11/2026, D-168): a ponta do eneágono que o modo leva, a partir do marco elemental da mecânica. */
  ponta?: PontaElemental;
  /** D-223: a forma em que o Druida usou o movimento (o ajuste dela vale até o fim). */
  forma?: import('../combat/druida/dados').Animal;
  /** D-223: a Disparada do Druida na forma que atravessa corpos (o falcão, a bola do tatu). */
  atravessa?: boolean;
  /** Corrida astral ou sequência iniciada sob o efeito dela. */
  astral?: import('../combat/druida/dados').Animal;
  fimAstral?: number;
  impulso?: import('../combat/druida/dados').Animal;
  saltosV?: number;
  distanciaInicial?: number;
  alturaInicial?: number;
  apoioId?: string;
  pousando?: boolean;
  prolongar?: { dx: number; dy: number; alcance: number };
  /** Apoios já usados pelo X, na ordem. */
  atingidos?: string[];
  /** Marco 60 (05/12/2026, D-215): o deslize no mercúrio do Caminho de Prata (a tirolesa sem corda, rente ao chão). */
  prata?: boolean;
  /** Direção de partida e desvio pedido pelo mouse, em radianos. Só no Deslizamento. */
  partidaPrata?: number;
  desvioPrata?: number;
}

/**
 * D-251 (26/12/2026): a Linha do Espelho do Arqueiro, atravessada em relação a ele. (x, y) é o meio dela, em células
 * contínuas; (dirX, dirY), o rumo que saía do Arqueiro (ela corre na perpendicular), e `celulas`, o comprimento.
 */
export interface LinhaEncantada {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  celulas: number;
  desdeTick: number;
  ateTick: number;
}

export interface EstadoMovimento {
  ativo: string;
  /** Id do Necromante cuja nuvem o jogador escolheu acompanhar. */
  passageiroDe?: string;
  /** Até chegar pelo Posto dos Mortos. Também vence se o servo desaparecer da sala. */
  travessiaAteTick?: number;
  /** Por mecânica, os ticks em que cada carga gasta volta. */
  cargas: Record<string, number[]>;
  modo?: ModoDeMovimento;
  /** A Âncora Rúnica do Mago: o totem no ponto de volta, até `ateTick`; `raio` é o alcance para voltar (D-168). */
  ancora?: { x: number; y: number; ateTick: number; raio: number; manaGasta?: number };
  /** Limite da descarga pelo básico após o retorno ao totem. */
  descargaBasicoAte?: number;
  marcasTravessia?: { alvoId: string; ateTick: number; golpePlaca?: number }[];
  /** Marco 40 (14/11/2026, D-168): a Mana Zone do Mago, com a ponta quando é elemental. */
  circulo?: { x: number; y: number; raio: number; pct: number; desdeTick: number; ateTick: number; ponta?: PontaElemental };
  /** D-170: o tick do último Salto para Trás (a armadilha sob o Arqueiro não dispara se ele saltou a tempo). */
  recuoTick?: number;
  recuoX?: number;
  recuoY?: number;
  /** 15/11/2026: o tick em que a Arremetida (o dash) acaba; saltar logo depois dá o alcance máximo do salto. */
  avancoAteTick?: number;
  /** D-251 (26/12/2026): a Linha do Espelho do Arqueiro (combat/linha-do-espelho.ts). */
  linha?: LinhaEncantada;
  /** D-168: o tiro solto no balanço da corda leva a ponta até sair, mesmo que o balanço acabe antes. */
  tiroElemental?: { ponta: PontaElemental; ateTick: number };
}

/** Mantém também os prazos escalares usados pela previsão no cliente. */
export function clonarMovimento(m: EstadoMovimento): EstadoMovimento {
  const copia = {
    ...m,
    cargas: Object.fromEntries(Object.entries(m.cargas).map(([k, v]) => [k, [...v]])),
  };
  if (m.modo) copia.modo = {
    ...m.modo,
    ...(m.modo.prolongar && { prolongar: { ...m.modo.prolongar } }),
    ...(m.modo.atingidos && { atingidos: [...m.modo.atingidos] }),
  };
  if (m.marcasTravessia) copia.marcasTravessia = m.marcasTravessia.map(marca => ({ ...marca }));
  if (m.ancora) copia.ancora = { ...m.ancora };
  if (m.circulo) copia.circulo = { ...m.circulo };
  if (m.linha) copia.linha = { ...m.linha };
  if (m.tiroElemental) copia.tiroElemental = { ...m.tiroElemental };
  return copia;
}
