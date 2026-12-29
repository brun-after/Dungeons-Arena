import { randomUUID } from 'node:crypto';
import { conferirRecibo, type Integracao, type Lote } from '../../server/lotes-mundo';
import type { LivroSino } from '../../src/mundo/conselho-sino';
import type { AvisoDoMundo } from '../../src/mundo/avisos';
import { depositarNoBanco } from '../../src/mundo/banco';
import { PersistenciaEmMemoria, slotValido } from '../../server/persistencia-mundo';
import { lerFichaDoMundo, type FichaDoMundo } from '../../src/mundo/ficha-mundo';
import type { Reino } from '../../src/mundo/reino';
import type { Pedir } from './nuvem';

interface Entrada {
  id: string; conta: string; slot: number; revisao: number; senha: string; ficha: FichaDoMundo;
}
// Uma conexão WebRTC já autenticada recebe um único slot. A credencial de loopback nunca sai do processo.
export class PersistenciaLan extends PersistenciaEmMemoria {
  private readonly entradas = new Map<string, Entrada>();
  constructor(private readonly pedir: Pedir, private readonly reino: Reino) { super(); }
  get ativos() { return [...this.entradas.values()].map(e => e.id); }

  async receber(id: string) {
    const { conta, slot, ficha } = await this.pedir('entrar', { id });
    const f = lerFichaDoMundo(ficha, this.reino);
    if (typeof conta !== 'string' || !slotValido(slot) || !f || this.entradas.has(conta)) throw new Error('ja_jogando');
    const e = { conta, slot, ficha: f, id, revisao: 0, senha: randomUUID() };
    this.entradas.set(conta, e);
    return e;
  }
  async soltar(id: string) {
    const e = [...this.entradas.values()].find(x => x.id === id);
    if (e && this.pendente?.fichas.some(f=>f.id===id)) throw new Error('gravacao_pendente');
    await this.pedir('sair', { id });
    if (e) this.entradas.delete(e.conta);
  }
  override autenticar(token: string) {
    return Promise.resolve([...this.entradas.values()].find(e => e.senha === token)?.conta ?? null);
  }
  override limiteDeSlots() { return Promise.resolve(10); }
  override carregar(conta: string, slot: number) {
    const e = this.entradas.get(conta);
    return Promise.resolve(e?.slot === slot ? structuredClone(e.ficha) : null);
  }
  private entrada(id:string) {
    return [...this.entradas.values()].find(e=>e.conta+'#'+String(e.slot)===id);
  }
  override async lerSino(livro:string) {
    const e=[...this.entradas.values()].find(x=>x.ficha.sino?.expedicao===livro);
    if (!e) throw new Error('expedicao');
    const r=await this.pedir('livro',{id:e.id,livro});
    return r.livro as LivroSino|null;
  }
  private preparar(lote:Lote) {
    const fichas=lote.fichas.map(x=>{
      const e=this.entrada(x.identidade);
      if (!e) throw new Error('sem_conta');
      return {...x,id:e.id,revisao:e.revisao+1};
    });
    return structuredClone({...lote,fichas});
  }
  private pendente: ReturnType<PersistenciaLan['preparar']>|undefined;
  readonly integracao:Integracao={
    reservado:id=>!!this.entrada(id),
    quadro:async p=>{
      const e=this.entrada(p.identidade);
      if (!e) throw new Error('sem_conta');
      const r=await this.pedir('quadro',{id:e.id,pedido:p.acao});
      return r.aviso as AvisoDoMundo;
    },
    integrar:async lote=>{
      const envio=this.pendente??=this.preparar(lote);
      if (envio.id!==lote.id) throw new Error('gravacao_pendente');
      const resposta=await this.pedir('integrar',{lote:envio});
      const entregas=conferirRecibo(envio,resposta);
      for (const f of envio.fichas) {
        const e=this.entrada(f.identidade);
        if (e?.id!==f.id) throw new Error('expirou');
        e.ficha=structuredClone(f.ficha);
        e.revisao=f.revisao;
        for (const r of entregas) if (r.identidade===f.identidade) depositarNoBanco(e.ficha.banco,r.itens,r.ouro+r.ouroNoBanco);
      }
      this.pendente=undefined;
      return entregas;
    },
  };
  override gravar(): Promise<void> {
    return Promise.reject(new Error('gravacao_fora_do_lote'));
  }
}
