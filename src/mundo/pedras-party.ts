import type { Celula } from '../core/comandos';
import type { AvisoDoMundo } from './avisos';

export interface AliadoDaPedra { id: string; nome: string; lugar: string }
export interface DestinoDaParty extends AliadoDaPedra {
  ponto: Celula;
  instancia: string | null;
}

interface Participante {
  grupo: () => string | null;
  local: (comoDestino: boolean) => DestinoDaParty | null;
  avisar: (a: AvisoDoMundo) => void;
  gastarChamado: () => boolean;
  viajar: (d: DestinoDaParty) => void;
}

interface Convite {
  numero: number;
  autor: string;
  grupo: string;
  lugar: string;
  ate: number;
}

/** Compartilhado pelas salas. Somente o servidor resolve personagem, instância e posição. */
export class PedrasParty {
  private readonly online = new Map<string, Participante>();
  private readonly convites = new Map<string, Convite>();
  private proximo = 0;

  registrar(id: string, membro: Participante): () => void {
    this.cancelar(id);
    this.online.set(id, membro);
    return () => {
      if (this.online.get(id) !== membro) return;
      this.cancelar(id);
      this.online.delete(id);
    };
  }

  private encerrar(id: string, c: Convite, resultado: 'recusado' | 'expirado' | 'cancelado' | 'aceito'): void {
    this.convites.delete(id);
    const aviso = { tipo: 'resultadoChamado', numero: c.numero, resultado } as const;
    this.online.get(c.autor)?.avisar(aviso);
    this.online.get(id)?.avisar(aviso);
  }

  cancelar(id: string): void {
    for (const [alvo, c] of this.convites) if (alvo === id || c.autor === id) this.encerrar(alvo, c, 'cancelado');
  }

  expirar(agora: number): void {
    for (const [alvo, c] of this.convites) if (agora >= c.ate) this.encerrar(alvo, c, 'expirado');
  }

  private parceiro(id: string, alvo: string, convocar: boolean): DestinoDaParty | null {
    const eu = this.online.get(id), aliado = this.online.get(alvo);
    const grupo = eu?.grupo();
    if (!grupo || !aliado || alvo === id || aliado.grupo() !== grupo || !eu?.local(convocar)) return null;
    return aliado.local(!convocar);
  }

  destino(id: string, alvo: string): DestinoDaParty | null {
    return this.parceiro(id, alvo, false);
  }

  aliados(id: string, convocar = false): AliadoDaPedra[] {
    const lista: AliadoDaPedra[] = [];
    for (const alvo of this.online.keys()) {
      const d = this.parceiro(id, alvo, convocar);
      if (d) lista.push({ id: d.id, nome: d.nome, lugar: d.lugar });
    }
    return lista;
  }

  chamar(autor: string, alvo: string, agora: number, prazo: number): boolean {
    this.expirar(agora);
    const eu = this.online.get(autor), aliado = this.online.get(alvo);
    const grupo = eu?.grupo(), local = this.destino(alvo, autor);
    if (!eu || !aliado || !grupo || !local || this.convites.has(alvo)) return false;
    const numero = ++this.proximo, ate = agora + prazo;
    this.convites.set(alvo, { numero, autor, grupo, lugar: local.lugar, ate });
    aliado.avisar({ tipo: 'chamadoParty', numero, ate, nome: local.nome, lugar: local.lugar });
    eu.avisar({ tipo: 'resultadoChamado', numero, resultado: 'enviado' });
    return true;
  }

  responder(id: string, numero: number, aceitar: boolean, agora: number): void {
    const c = this.convites.get(id);
    if (!c || c.numero !== numero) return;
    if (agora >= c.ate || !aceitar) {
      this.encerrar(id, c, agora >= c.ate ? 'expirado' : 'recusado');
      return;
    }
    const autor = this.online.get(c.autor), aliado = this.online.get(id);
    const destino = this.destino(id, c.autor);
    if (!aliado || !destino || destino.lugar !== c.lugar || autor?.grupo() !== c.grupo || !autor.gastarChamado()) {
      this.encerrar(id, c, 'cancelado');
      return;
    }
    this.encerrar(id, c, 'aceito');
    aliado.viajar(destino);
  }
}
