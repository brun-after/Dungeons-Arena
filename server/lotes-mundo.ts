import { randomUUID } from 'node:crypto';
import type { LivroSino } from '../src/mundo/conselho-sino';
import type { FichaDoMundo } from '../src/mundo/ficha-mundo';
import type { MotivoDoMundo } from '../src/mundo/avisos';
import type { PendenciaDoMundo, ResultadoDoMercado } from '../src/mundo/pendencias';
import type { RegistroTroca } from '../src/mundo/sala-social';
import { registrarLog } from './metricas';

export type Pedido = Extract<PendenciaDoMundo,{tipo:'mercado'}>;
export interface Lote {
  id: string;
  fichas: { identidade: string; ficha: FichaDoMundo }[];
  pedidos: Pedido[];
  livros: { id: string; livro: LivroSino; anterior: LivroSino | null }[];
  trocas: RegistroTroca[];
}
export interface Entrega extends ResultadoDoMercado { identidade: string; motivo: MotivoDoMundo | null }
export interface Integracao {
  reservado(id: string): boolean;
  integrar(lote: Lote): Promise<Entrega[]>;
  quadro?(p: Pedido): Promise<import('../src/mundo/avisos').AvisoDoMundo>;
}

export function conferirRecibo(lote: Lote, r: {id?:unknown; entregas?:unknown}): Entrega[] {
  if (r.id !== lote.id || !Array.isArray(r.entregas) || r.entregas.length !== lote.pedidos.length ||
      r.entregas.some((e: Entrega,i) => e.identidade !== lote.pedidos[i]?.identidade || !Array.isArray(e.itens))) {
    throw new Error('recibo');
  }
  return r.entregas as Entrega[];
}

// Enquanto o commit viaja, a simulação continua. Só tiramos a próxima foto após aplicar
// as entregas anteriores. A fila retém o pedido exato se houver timeout depois do commit.
export class LotesMundo {
  private readonly alteradas = new Map<string,FichaDoMundo>();
  private readonly pedidos: Pedido[] = [];
  private readonly trocas: RegistroTroca[] = [];
  private readonly confirmacoes: (()=>void)[] = [];
  private readonly livros = new Map<string,LivroSino>();
  private readonly anteriores = new Map<string,LivroSino>();
  private enviando: Lote | undefined;
  private execucao: Promise<void> | undefined;
  private capturando = false;
  private falhou = false;
  constructor(readonly canal: Integracao, private readonly capturar: () => void,
    private readonly entregar: (e: Entrega, pendente?: FichaDoMundo) => void,
    private readonly avisarFalha?: (id:string)=>void) {}

  lido(id:string, livro:LivroSino|null) {
    if (livro) this.anteriores.set(id, structuredClone(livro));
    else this.anteriores.delete(id);
  }
  sino(id:string, livro:LivroSino) { this.livros.set(id,livro); this.agendar(); }
  ficha(id:string, ficha:FichaDoMundo) {
    if (!this.canal.reservado(id)) return false;
    this.alteradas.set(id,ficha);
    this.agendar();
    return true;
  }
  mercado(p:Pedido) { this.pedidos.push(p); this.agendar(); }
  troca(t:RegistroTroca, confirmar:()=>void) {
    this.trocas.push(t);
    this.confirmacoes.push(confirmar);
    this.agendar();
  }
  pendente(id?:string) {
    if (id) return this.alteradas.has(id) || !!this.enviando?.fichas.some(f=>f.identidade===id)
      || this.pedidos.some(p=>p.identidade===id) || this.trocas.some(t=>t.ids.includes(id));
    return !!(this.enviando || this.alteradas.size || this.pedidos.length || this.livros.size || this.trocas.length);
  }
  async esperar(id:string) {
    while (this.pendente(id) && this.execucao) await this.execucao;
    return !this.pendente(id);
  }
  agendar() {
    if (this.capturando || this.execucao || !this.pendente()) return;
    this.execucao = Promise.resolve().then(async () => {
      while (this.pendente()) {
        if (!this.enviando) {
          this.capturando=true;
          try { this.capturar(); } finally { this.capturando=false; }
          this.enviando=structuredClone({
            id:randomUUID(), fichas:[...this.alteradas].map(([identidade,ficha])=>({identidade,ficha})),
            pedidos:this.pedidos.splice(0), trocas:this.trocas.splice(0),
            livros:[...this.livros].map(([id,livro])=>({id,livro,anterior:this.anteriores.get(id)??null})),
          });
          this.alteradas.clear();
          this.livros.clear();
        }
        const lote=this.enviando;
        const entregas=await this.canal.integrar(lote);
        this.falhou=false;
        for (const l of lote.livros) this.lido(l.id,l.livro);
        this.enviando=undefined;
        // Nunca repetir a entrega local de um lote confirmado por falha de notificação.
        for (const e of entregas) this.entregar(e,this.alteradas.get(e.identidade));
        for (const confirmar of this.confirmacoes.splice(0,lote.trocas.length)) confirmar();
      }
    }).catch((erro:unknown)=>{
      if (!this.falhou) for (const f of this.enviando?.fichas??[]) this.avisarFalha?.(f.identidade);
      this.falhou=true;
      registrarLog('mundo_gravacao_falhou',{motivo:erro instanceof Error?erro.message:'lote'});
    }).finally(()=>{
      this.execucao=undefined;
      if (!this.falhou) this.agendar();
    });
  }
}
