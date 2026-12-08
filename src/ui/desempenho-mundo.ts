// O relatório de desempenho (`?perf=1`) no Mundo. 07/12/2026, D-219. O que pesa lá e não pesa na campanha:
//   - as mensagens do servidor, lidas e aplicadas fora do quadro (`ClienteArena.receber`): o transporte medido conta o
//     tempo e o tamanho de cada uma na fase `rede`;
//   - as regiões que chegam do trabalhador e são carimbadas no atlas (Mundo contínuo): cada uma vira anotação, com o
//     tempo do carimbo, para explicar a travada que vem junto;
//   - a troca de lugar (masmorra, andar, saída): a cena nova herda o medidor, e o relatório cobre a sessão inteira;
//   - o lugar das travadas é a zona da posição (onde o jogador estava), não o nome do atlas.
// Sem `?perf=1`, o transporte passa direto e nada é ligado.

import type { MedidorDeDesempenho } from '../pesquisa/medidor-desempenho';
import type { Transporte } from '../net/transporte';
import { desempenhoAtivo, type PainelDesempenho } from './painel-desempenho';

export type { MedidorDeDesempenho };

export interface TransporteMedido {
  transporte: Transporte;
  /** Para onde vai cada mensagem medida (null: não mede). */
  medir: (destino: ((ms: number, bytes: number) => void) | null) => void;
}

/** Embrulha o transporte para medir a leitura de cada mensagem; sem `?perf=1`, devolve o mesmo. */
export function medirTransporte(t: Transporte): TransporteMedido {
  if (!desempenhoAtivo()) return { transporte: t, medir: () => undefined };
  let destino: ((ms: number, bytes: number) => void) | null = null;
  const transporte: Transporte = {
    enviar: (texto) => {
      t.enviar(texto);
    },
    fechar: () => {
      t.fechar();
    },
    aoReceber: (ouvinte) => {
      t.aoReceber((texto) => {
        if (!destino) {
          ouvinte(texto);
          return;
        }
        const inicio = performance.now();
        try {
          ouvinte(texto);
        } finally {
          destino(performance.now() - inicio, texto.length);
        }
      });
    },
  };
  return {
    transporte,
    medir: (d) => {
      destino = d;
    },
  };
}

/** Quem avisa as regiões que chegam (o Mundo contínuo). */
export interface ChegadaDeRegioes {
  aoMedirRegiao: ((regiaoId: string, ms: number) => void) | null;
}

export interface OpcoesDesempenhoNoMundo {
  painel: PainelDesempenho | null;
  /** O medidor da cena de antes (troca de lugar), para continuar a mesma medição. */
  herdado: MedidorDeDesempenho | null | undefined;
  rede: TransporteMedido;
  regioes: ChegadaDeRegioes | null;
  /** O lugar de agora (a zona da posição no Mundo contínuo). */
  lugar: () => string;
  nomeDoLugar: string;
}

export function ligarDesempenhoNoMundo(o: OpcoesDesempenhoNoMundo): void {
  const p = o.painel;
  if (!p) {
    o.rede.medir(null);
    return;
  }
  if (o.herdado) p.herdar(o.herdado);
  p.anotar(`entrou em ${o.nomeDoLugar}`);
  p.definirLugar(o.lugar);
  o.rede.medir((ms, bytes) => {
    p.medidor.rede(ms, bytes);
  });
  if (o.regioes) {
    o.regioes.aoMedirRegiao = (id, ms) => {
      p.anotar(`região ${id} chegou (${Math.round(ms)} ms)`);
    };
  }
}
