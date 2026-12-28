import type { AcaoDoMundo } from '../mundo/acoes';

/** Uma consulta de cada vez: atraso de rede não pode virar uma fila de snapshots completos. */
export class ConsultaParty {
  private enviadaEm: number | null = null;
  private camerasAtivas = false;

  /** A própria sala transmite por patches. As outras continuam sob consulta. */
  sincronizar(ativas: boolean, enviar: (acao: AcaoDoMundo) => void): void {
    if (ativas === this.camerasAtivas) return;
    enviar({ a: 'camerasParty', ativas });
    this.camerasAtivas = ativas;
    if (!ativas) this.concluir();
  }

  podeConsultar(agora: number): boolean {
    if (this.enviadaEm !== null && agora - this.enviadaEm < 2000) return false;
    this.enviadaEm = agora;
    return true;
  }

  concluir(): void { this.enviadaEm = null; }
}
