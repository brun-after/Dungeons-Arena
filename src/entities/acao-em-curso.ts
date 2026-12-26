// A ação em conjuração de uma entidade. Saiu de entidade.ts em 26/12/2026 (D-251), pelo teto de linhas. Só dados.

import type { EntidadeId } from '../core/comandos';
import type { Uso } from '../combat/alquimista/tipos';

/** 26/12/2026 (D-251): o tiro mirado do Arqueiro entre soltar o botão e a flecha sair. Trocado por inteiro. */
export interface TiroMirado {
  /** O rumo da linha, em milésimos (unitário). */
  rumoX: number;
  rumoY: number;
  /** Até onde a flecha vai, em células. */
  alcance: number;
  /** A corda foi segurada até o fim: o tiro sai na versão forte. */
  pleno: boolean;
  /** Quem a linha ainda segue (null: ficou no rumo em que foi solta). */
  alvoId: EntidadeId | null;
}

export interface AcaoEmCurso {
  marcial?: import('../combat/guerreiro/estado').GolpeMarcial;
  uso?: Uso;
  tiro?: TiroMirado;
  destrocos?: readonly import('../combat/telecinese').OrigemDeDestrocos[];
  preparaGiro?: boolean;
  maoSecundaria?: boolean;
  raioCombo?: number;
  acaoId: number;
  habilidadeId: string;
  /** Marco 14: a chave compilada (rank, caminhos e modificadores do momento da conjuração). */
  chave: string;
  alvoId: EntidadeId | null;
  /** Célula mirada (área) ou célula do alvo no início. */
  alvoX: number;
  alvoY: number;
  inicioTick: number;
  lancamentoTick: number;
  impactoPrevistoTick: number;
}
