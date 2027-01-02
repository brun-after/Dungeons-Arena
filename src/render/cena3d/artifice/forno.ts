// O forno da tecnomagia (marco 63, 23/12/2026, D-239): assa cada modelo uma vez só e guarda. Assar um inteiro custa
// dezenas de milésimos; no meio da luta isso seria um engasgo para quem está perto. Então ele trabalha em passos de
// uns poucos milésimos por quadro, e o que se sabe que vai ser usado (as peças da barra, a ultimate) entra antes.

import type { Peca } from '../../../combat/artifice/dados';
import { PECAS } from '../../../combat/artifice/dados';
import { assarAosPoucos, type Molde } from './assar';
import type { ModeloDeMaquina } from './maquina';
import { fazerObra } from './obras';
import { fazerFundida, fazerPeca, temFundida, type Modo } from './pecas';
import { acabamentos } from './kingmachina';
import { projetarObra } from './obra-kingmachina';
import { amostras, type Modelo, type Pose } from './pose';

export interface Assado { molde: Molde<Pose>; modelo: Modelo | ModeloDeMaquina }

export const idDaPeca = (p: Peca, modo: Modo): string => `${p}:${modo}`;
/** O par na ordem em que as peças são sempre escritas. */
export const emOrdem = (a: Peca, b: Peca): readonly [Peca, Peca] => (PECAS.indexOf(a) <= PECAS.indexOf(b) ? [a, b] : [b, a]);
export const idDaFundida = (a: Peca, b: Peca, modo: Modo): string | null => { const [x, y] = emOrdem(a, b); return temFundida(x, y) ? `${x}+${y}:${modo}` : null; };

const PREFIXO = 'king:';
export const variante = (id: string, king: boolean): string => king ? PREFIXO + id : id;

function fazer(id: string): Modelo | null {
  const king = id.startsWith(PREFIXO);
  const nome = king ? id.slice(PREFIXO.length) : id;
  if (nome.startsWith('ult_')) {
    const obra = fazerObra(nome);
    return king && obra ? projetarObra(obra,nome) : obra;
  }
  const [peca, modo] = nome.split(':') as [string, Modo], [a, b] = peca.split('+') as [Peca, Peca | undefined];
  const modelo = b ? fazerFundida(a, b, modo, king) : fazerPeca(a, modo, king);
  return modelo && king ? acabamentos(modelo, peca, modo) : modelo;
}

export class Forno {
  private readonly prontos = new Map<string, Assado | null>();
  private fila: string[] = [];
  private naBoca: { id: string; modelo: Modelo; passos: Generator<void, Molde<Pose>> } | null = null;

  /** O modelo assado, ou undefined se ainda não está (ele vai para a frente da fila). */
  pegar(id: string): Assado | null | undefined {
    const p = this.prontos.get(id);
    if (p === undefined && this.naBoca?.id !== id && this.fila[0] !== id) this.fila = [id, ...this.fila.filter((x) => x !== id)];
    return p;
  }
  /** Deixa para quando houver folga. */
  encomendar(ids: Iterable<string>): void {
    for (const id of ids) if (!this.prontos.has(id) && this.naBoca?.id !== id && !this.fila.includes(id)) this.fila.push(id);
  }
  temPronto(id: string): boolean { return !!this.prontos.get(id); }
  get ocupado(): boolean { return this.naBoca !== null || this.fila.length > 0; }
  /** Trabalha por até `ms`. */
  trabalhar(ms: number): void {
    const fim = performance.now() + ms;
    while (performance.now() < fim) {
      if (!this.naBoca) {
        const id = this.fila.shift();
        if (id === undefined) return;
        const modelo = fazer(id);
        if (!modelo) { this.prontos.set(id, null); continue; }
        this.naBoca = { id, modelo, passos: assarAosPoucos(modelo.raiz, modelo.mover, amostras()) };
        continue;
      }
      const r = this.naBoca.passos.next();
      if (!r.done) continue;
      this.prontos.set(this.naBoca.id, { molde: r.value, modelo: this.naBoca.modelo });
      this.naBoca = null;
    }
  }
  /** Assa já o que falta de `ids` (a tela de carregar). */
  async adiantar(ids: readonly string[]): Promise<void> {
    this.encomendar(ids);
    while (ids.some((id) => !this.prontos.has(id)) && this.ocupado) {
      this.trabalhar(12);
      await new Promise<void>((r) => setTimeout(r, 0));
    }
  }
}
/** Um só para o jogo: os modelos não mudam de uma fase para outra. */
export const forno = new Forno();
