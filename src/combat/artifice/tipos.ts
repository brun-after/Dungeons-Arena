// Marco 63 (23/12/2026, D-239): o estado da tecnomagia numa entidade só (`Entidade.tecno`). As peças vestidas ficam em
// quem as veste (o Artífice ou um aliado); as plantadas, no corpo do construto. A máquina da ultimate fica em volta de
// quem está dentro ou, vazia, no corpo dela, que luta sozinho (combat/artifice/ia.ts). As zonas (o ruído no chão, o
// domo, o risco, o cofre, a roda) ficam no Artífice. Tudo são dados: o patch leva o campo inteiro quando ele muda, e
// por isso a integridade anda em unidades inteiras, a cada pulso. Puro.

import type { EntidadeId } from '../../core/comandos';
import type { PontaElemental } from '../../progression/vinculo';
import type { Carga, Peca, TipoDeZona } from './dados';

/** Um construto montado: no corpo de alguém ou plantado. */
export interface PecaMontada {
  peca: Peca;
  /** O Artífice que a fez. */
  donoId: EntidadeId;
  integridade: number;
  max: number;
  /** A runa do encaixe da skill ao montar: dá o elemento dos golpes e a cor. */
  runa: PontaElemental;
  faixa: number;
  /** Saldos no início do uso atual. Só o modo ativo desconta o tempo a partir de desdeTick. */
  corpoTicks: number;
  chaoTicks: number;
  maxCorpoTicks: number;
  maxChaoTicks: number;
  desdeTick: number;
}

export interface EstadoMaquina {
  /** O id da ultimate (data/ultimates.json) e da obra (data/artifice.json). */
  obra: string;
  donoId: EntidadeId;
  vida: number;
  vidaMax: number;
  desdeTick: number;
  fimTick: number;
  runa: PontaElemental;
  faixa: number;
  /** O elemento de cada uma das duas peças, para a cor das duas metades da runa. */
  cores?: [PontaElemental, PontaElemental];
  /** O nível do Artífice ao montar (os ranks da ultimate). */
  nivel: number;
  /** Quanto cada estilo da classe pesa nela (0 a 10), fixado ao montar. */
  estilos: Partial<Record<string, number>>;
  /** Quando cada salto (à frente, para trás, parado) fica pronto. */
  saltos: [number, number, number];
  /** O salto em curso, para o desenho. */
  salto?: { tipo: 0 | 1 | 2; deX: number; deY: number; desdeTick: number; ateTick: number };
  /** Quando os dois golpes ficam prontos; viaja com a máquina ao trocar de piloto. */
  prontos: [number, number];
  /** O último dos dois golpes usado (no rank 5, a queda o repete). */
  ultimo?: 0 | 1;
  /** Rank 5: já repetiu o golpe e desaba neste tick. */
  ecoAte?: number;
  /** Vazia e guardada para o Artífice, que a chamou de volta. */
  reservada?: boolean;
  /** Um aliado pediu para entrar: com o Artífice dentro, espera o sim; vazia, entra no fim deste tick. */
  pedidoDe?: EntidadeId;
  pedidoAteTick?: number;
  /** O Artífice chamou: quem está dentro desce neste tick. */
  saiEm?: number;
  /** A vida acabou ou o tempo venceu: desaba no próximo processamento. */
  caiu?: boolean;
}

export interface ZonaTecno {
  tipo: TipoDeZona;
  x: number;
  y: number;
  raio: number;
  /** A linha do risco: do centro até aqui. */
  ateX?: number;
  ateY?: number;
  desdeTick: number;
  ateTick: number;
  runa: PontaElemental;
  /** O id da obra que a abriu (o estilo dela muda a zona). */
  obra?: string;
}

/** Contadores que mudam o golpe seguinte. */
export interface EstadoTecno {
  pecas?: PecaMontada[];
  /** Inativas durante a janela de troca. A sucata cai onde a peça parou. */
  guardadas?: { item: PecaMontada; x: number; y: number }[];
  maquina?: EstadoMaquina;
  zonas?: ZonaTecno[];
  /** Tiros bloqueados, brasa, vapor, sucata e a volta completa da máquina ou do encaixe. */
  cargas?: Partial<Record<Carga, number>>;
  /** Básicos dados com a Bobina, para o quarto que interrompe. */
  contador?: number;
  /** O Canhão de Feixe no mesmo alvo. */
  foco?: { alvoId: EntidadeId; n: number };
  /** Quantos tiros o domo do construto ainda segura. */
  domo?: { restam: number; renovaTick: number };
  /** Os prazos das passivas que batem sozinhas, por golpe. */
  pulsos?: Record<string, number>;
  /** O golpe que a peça dá sozinha: quando começou a armar e quando sai (o desenho acompanha). */
  bate?: { golpe: string; desdeTick: number; saiTick: number; x: number; y: number };
  /** O último tiro que o vidro (um por segundo) parou. */
  barrouTick?: number;
  /** Dentro da postura fechada (as costelas, o botão). */
  posturaAteTick?: number;
  /** Já saiu de cima do construto que plantou (pode vestir de novo pisando nele). */
  solto?: boolean;
  /** Dobrado na Monorroda do dono, à esquerda (-1) ou à direita (1). */
  carona?: -1 | 1;
  /** Para onde a parede ou a máquina olha (radianos). */
  rumo?: number;
}

export function clonarTecno(t: EstadoTecno): EstadoTecno {
  return {
    ...t,
    ...(t.pecas && { pecas: t.pecas.map((p) => ({ ...p })) }),
    ...(t.guardadas && { guardadas: t.guardadas.map((g) => ({ ...g, item: { ...g.item } })) }),
    ...(t.maquina && { maquina: { ...t.maquina, estilos: { ...t.maquina.estilos }, saltos: [...t.maquina.saltos], prontos: [...t.maquina.prontos], ...(t.maquina.salto && { salto: { ...t.maquina.salto } }) } }),
    ...(t.zonas && { zonas: t.zonas.map((z) => ({ ...z })) }),
    ...(t.cargas && { cargas: { ...t.cargas } }),
    ...(t.foco && { foco: { ...t.foco } }),
    ...(t.domo && { domo: { ...t.domo } }),
    ...(t.pulsos && { pulsos: { ...t.pulsos } }),
    ...(t.bate && { bate: { ...t.bate } }),
  };
}
