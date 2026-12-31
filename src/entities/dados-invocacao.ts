import type { EntidadeId } from '../core/comandos';

/** Comportamento da invocação (§2.9, marco 10A-3). */
// Marco 38 (08/11/2026, D-142): `escoltado`, o protegido da missão de escolta (só segue o dono, nunca ataca).
export type ComportamentoInvocacao = 'agressivo' | 'assassino' | 'protetor' | 'curador' | 'isca' | 'torre' | 'escoltado';
/** Invocação ou dominado (§2.9): de quem é, até quando, e se foi dominado (sobrevive ao dono). */
export interface DadosInvocacao {
  cargueiro?: true;
  /** O corpo pode ser atingido. A Forja comanda o movimento e os ataques. */
  golem?: import('../combat/elementos').Elemento;
  reducaoDanoPct?: number;
  /** Marco 63 (23/12/2026, D-239): o corpo de um construto plantado ou de uma máquina vazia do Artífice (combat/artifice/). */
  tecno?: 'peca' | 'maquina';
  donoId: EntidadeId;
  expiraTick: number;
  dominado: boolean;
  comportamento: ComportamentoInvocacao;
  avatar: boolean;
  golpesRestantes: number;
  /** Rampa (§2.9): a invocação fica mais forte com o tempo e com os abates. */
  abates: number;
  criadoTick: number;
  /** Cascata de dominação: 0 para invocações, 1 para dominados, 2 para quem um dominado dominou… */
  nivelDominacao: number;
  /** 01/11/2026: reservas cumulativas; curar HP não repõe estas reservas. */
  /** Marco 39 (D-148): o estilo de invocação do dono ao invocar (% de dano a mais). */
  estiloPct?: number;
  ataquesRestantes?: number;
  ataquesTotal?: number;
  ultimoAtaqueId?: number;
  resistenciaRestante?: number;
  resistenciaTotal?: number;
  /** Vida antes da função. As frações evitam cura ou perda por arredondamento ao alternar. */
  vidaBaseHorda?: number;
  fracaoVidaTroca?: number;
  fracaoReservaTroca?: number;
  exercitoBoss?: boolean;
  necromancia?: 'servo' | 'reanimado' | 'eco';
  /** Papel escolhido pelo dono. Mortos antigos sem o campo continuam Front. */
  modo?: 'front' | 'caster';
  funcaoFixa?: boolean;
  mudandoPara?: 'front' | 'caster';
  trocaEm?: number;
  reposicionarEm?: number;
  trocarApos?: number;
  salvoAte?: number;
  atingidoEm?: number;
  interceptarApos?: number;
  conjurarAte?: number;
  avancoAte?: number;
  correrAte?: number;
  atrasouAcao?: number;
  perigoHorda?: { x: number; y: number; raio: number; ate: number; inicio: number };
  /** O corpo usa o preset do servo, mas as magias vêm da criatura derrubada. */
  presetOriginal?: string;
  generalOriginal?: boolean;
  magiasDoEco?: readonly string[];
  /** Quantidade usada no cálculo de dano. Só os reforços contam também os excedentes. */
  exercito?: number;
  modeloOriginal?: string;
  /** Apenas para o porte visual. O poder do morto continua sendo o da horda. */
  nivelOriginal?: number;
  materiaDoLivro?: 'fogo' | 'terra';
  /** Marco 24 (24/10/2026): invocação temporária fora do limite (Levante profano). */
  extra?: boolean;
  /** Marco 27 (29/10/2026, D-126): veio de um pergaminho; conta no limite próprio dos pergaminhos (acumulam). */
  pergaminho?: boolean;
  /**
   * Marco 40 (13/11/2026, D-164): o servo deixado no Posto dos Mortos (a célula do posto). D-168 (14/11/2026): até o
   * tick `ateTick` (1 min); depois volta a ser um servo comum.
   */
  copiaPostoDe?: EntidadeId;
  posto?: {
    x: number; y: number; ateTick?: number;
    /** O aliado que reservou o posto e o instante em que as trevas terminam de envolvê-lo. */
    aliadoId?: EntidadeId;
    travessiaTick?: number;
  };
  /** Marco 40 (14/11/2026, D-168): o servo vai na névoa do Necromante até este tick (em volta dele, sem lutar). */
  nevoaAteTick?: number;
}

/** Só a horda do Necromante recebe uma função e uma reserva de ataques.
 * O cajado também pode reanimar um morto para outra classe, sem integrá-lo à horda. */
export function servoDaHorda(e?: { invocacao: DadosInvocacao | null }): boolean {
  const i = e?.invocacao;
  return !!i?.necromancia && !i.dominado && !i.copiaPostoDe && (i.modo !== undefined || i.ataquesTotal !== undefined);
}

/** Guarda a origem até o impacto, mesmo que o lançador já tenha saído do mapa. */
export function autoriaInvocacao(e: { invocacao: DadosInvocacao | null }) {
  if (!e.invocacao) return {};
  return { origemInvocacao: servoDaHorda(e) ? 'horda' : 'outra' } as const;
}

export function clonarInvocacao(i: DadosInvocacao): DadosInvocacao {
  return {
    ...i,
    ...(i.posto && { posto: { ...i.posto } }),
    ...(i.magiasDoEco && { magiasDoEco: [...i.magiasDoEco] }),
    ...(i.perigoHorda && { perigoHorda: { ...i.perigoHorda } }),
  };
}
