import { daParty, type Hospedeiro } from './painel-acampamentos';
// O resumo dos acampamentos de um personagem (14/12/2026), para a tela de escolha dos personagens do Mundo: quantos
// são e o estado de cada um (a fogueira, a saúde real e o escudo, os selos e o baú). Lê a ficha sem mudá-la:
// os selos são copiados antes de a fila andar até `agora`. Não simula a ausência (os ataques de quem passou por lá
// só entram quando o dono volta), então é o estado da última gravação com os relógios em dia. Puro.

import type { Balance } from '../core/contexto';
import { acampamentosValidos, type AcampamentoDaFicha } from './acampamento-sala';
import type { FichaDoMundo } from './ficha-mundo';
import { filaDeSelos, saudeDoAcampamento, type SaudeDoAcampamento } from './selos';

export interface ResumoDoAcampamento {
  regiao: string;
  dono?: { jogador: string; personagem: string };
  /** Compatibilidade com clientes que só mostram destinos marcados como ativos. */
  estado: 'ativo';
  fogoAceso: boolean;
  saude: SaudeDoAcampamento;
  /** Selos na fila e por quanto tempo ainda protegem (ms). */
  selos: number;
  protegidoMs: number;
  /** Pilhas guardadas nos baús (o pessoal e o da party). */
  itensNoBau: number;
  /** Prazo para expirar se estiver vazio. Depois dele, o baú ou a party ainda podem mantê-lo. */
  venceEmMs: number;
}

const copiar = (a: AcampamentoDaFicha): AcampamentoDaFicha => ({ ...a, selos: (a.selos ?? []).map((s) => ({ ...s })) });

export function resumoDosAcampamentos(ficha: FichaDoMundo, agora: number, balance: Pick<Balance, 'mundo'>, host?: Hospedeiro): ResumoDoAcampamento[] {
  const copia: FichaDoMundo = { ...ficha };
  const party = daParty(ficha, agora, host);
  const locais = acampamentosValidos(copia, agora).filter(a => !a.mesclado);
  if (party) locais.push(party.a);
  return locais.map((original) => {
    const compartilhado = party?.a === original;
    const a = copiar(original);
    const fila = filaDeSelos(a, agora);
    return {
      regiao: a.regiao,
      ...(compartilhado && { dono: party.dono }),
      estado: 'ativo',
      fogoAceso: a.acesoAteMs > agora,
      saude: saudeDoAcampamento(a, agora, balance.mundo.ciclo),
      selos: fila.length,
      protegidoMs: Math.max(0, (fila.at(-1)?.ate ?? agora) - agora),
      itensNoBau: (compartilhado ? 0 : a.caixa.itens.length) + (a.compartilhado?.bau.itens.length ?? 0),
      venceEmMs: Math.max(0, a.ateMs - agora),
    };
  });
}
