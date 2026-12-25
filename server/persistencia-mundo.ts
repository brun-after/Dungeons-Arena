// Persistência dos personagens do Mundo (marco 29, 30/10/2026, D-128). Duas implementações:
// - Supabase, com a chave de serviço (`SUPABASE_SERVICE_KEY`, segredo do GitHub que só o servidor conhece): confere
//   o token da conta (o JWT do login Google) e lê e grava a tabela `personagens_mundo`;
// - memória, para os testes e o desenvolvimento sem nuvem: a "conta" é o próprio token, que precisa começar com
//   `local:` (nunca vale em produção, onde a chave de serviço existe).

import { createClient } from '@supabase/supabase-js';
import { ehObjeto } from '../src/core/validar';
import { lerFichaDoMundo, limiteDeSlotsMundo, MAX_SLOTS_MUNDO, SLOTS_BASE_MUNDO, type FichaDoMundo } from '../src/mundo/ficha-mundo';
import { registrarLog } from './metricas';
import type { Reino } from '../src/mundo/reino';
import type { Mudancas, Vinculo } from '../src/mundo/rede-social';

export interface ResumoDoMundo {
  slot: number;
  nome: string;
  classeId: string;
  nivel: number;
  vilaSalva: string;
}

import type { LivroSino } from '../src/mundo/conselho-sino';

export interface PersistenciaMundo {
  lerSino?(id:string):Promise<LivroSino|null>;
  gravarSino?(id:string,livro:LivroSino):Promise<void>;
  contasDosPersonagens?(): Promise<Map<string, string>>;
  lerVinculos(): Promise<Vinculo[]>;
  gravarVinculos(mudancas: Mudancas): Promise<void>;
  /** A conta do token, ou null se não confere. */
  autenticar(token: string): Promise<string | null>;
  limiteDeSlots(conta: string): Promise<number>;
  listar(conta: string): Promise<ResumoDoMundo[]>;
  listarAcampados?(): Promise<{ identidade: string; ficha: FichaDoMundo }[]>;
  carregar(conta: string, slot: number): Promise<FichaDoMundo | null>;
  gravar(conta: string, slot: number, ficha: FichaDoMundo): Promise<void>;
  excluir(conta: string, slot: number, vinculos: Mudancas): Promise<void>;
}

export function slotValido(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_SLOTS_MUNDO;
}

/** Para os cinco slots básicos a entrada continua sem consulta adicional. */
export async function slotPermitido(p: PersistenciaMundo, conta: string, slot: number): Promise<boolean> {
  return slot <= SLOTS_BASE_MUNDO || slot <= await p.limiteDeSlots(conta);
}

export function resumoDaFicha(slot: number, f: FichaDoMundo): ResumoDoMundo {
  const p = f.personagem;
  return { slot, nome: p.nome, classeId: p.bolsa.classeId, nivel: p.nivel, vilaSalva: f.vilaSalva };
}

export class PersistenciaEmMemoria implements PersistenciaMundo {
  private readonly livros=new Map<string,LivroSino>();
  lerSino(id:string){return Promise.resolve(structuredClone(this.livros.get(id)??null));}
  gravarSino(id:string,livro:LivroSino){this.livros.set(id,structuredClone(livro));return Promise.resolve();}
  private readonly vinculos = new Map<string, Vinculo>();

  lerVinculos(): Promise<Vinculo[]> {
    return Promise.resolve(structuredClone([...this.vinculos.values()]));
  }

  gravarVinculos(m: Mudancas): Promise<void> {
    for (const id of m.excluir) this.vinculos.delete(id);
    for (const v of m.gravar) this.vinculos.set(v.id, structuredClone(v));
    return Promise.resolve();
  }

  private readonly fichas = new Map<string, FichaDoMundo>();

  contasDosPersonagens() {
    return Promise.resolve(new Map([...this.fichas].map(([id, f]) =>
      [f.personagem.bolsa.personagemId, id.split('#')[0] ?? ''])));
  }

  listarAcampados(): Promise<{ identidade: string; ficha: FichaDoMundo }[]> {
    return Promise.resolve([...this.fichas].filter(([, f]) => f.acampamento || f.acampamentos?.length).map(([identidade, ficha]) => ({ identidade, ficha: structuredClone(ficha) })));
  }

  async excluir(conta: string, slot: number, vinculos: Mudancas): Promise<void> {
    await this.gravarVinculos(vinculos);
    this.fichas.delete(`${conta}#${String(slot)}`);
  }

  limiteDeSlots(): Promise<number> {
    return Promise.resolve(SLOTS_BASE_MUNDO);
  }

  autenticar(token: string): Promise<string | null> {
    return Promise.resolve(/^local:[\w-]{1,40}$/.test(token) ? token : null);
  }

  listar(conta: string): Promise<ResumoDoMundo[]> {
    const lista: ResumoDoMundo[] = [];
    for (let slot = 1; slot <= MAX_SLOTS_MUNDO; slot++) {
      const f = this.fichas.get(`${conta}#${String(slot)}`);
      if (f) lista.push(resumoDaFicha(slot, f));
    }
    return Promise.resolve(lista);
  }

  carregar(conta: string, slot: number): Promise<FichaDoMundo | null> {
    const f = this.fichas.get(`${conta}#${String(slot)}`);
    return Promise.resolve(f ? structuredClone(f) : null);
  }

  gravar(conta: string, slot: number, ficha: FichaDoMundo): Promise<void> {
    this.fichas.set(`${conta}#${String(slot)}`, structuredClone(ficha));
    return Promise.resolve();
  }
}

export class PersistenciaSupabase implements PersistenciaMundo {
  async lerSino(id:string):Promise<LivroSino|null>{
    const {data,error}=await this.cliente.from('expedicoes_mundo').select('livro').eq('id',id).maybeSingle<{livro:LivroSino}>();
    if(error)throw new Error(error.message);
    return data?.livro??null;
  }
  async gravarSino(id:string,livro:LivroSino){
    const {error}=await this.cliente.from('expedicoes_mundo').upsert({id,livro});
    if(error)throw new Error(error.message);
  }
  private readonly cliente;

  async contasDosPersonagens() {
    const contas = new Map<string, string>();
    for (let inicio = 0; ; inicio += 500) {
      const { data, error } = await this.cliente.from('personagens_mundo')
        .select('user_id,personagem:ficha->personagem->bolsa->>personagemId')
        .order('user_id').order('slot').range(inicio, inicio + 499)
        .overrideTypes<{ user_id: string; personagem: string }[], { merge: false }>();
      if (error) throw new Error(error.message);
      for (const l of data) if (l.personagem) contas.set(l.personagem, l.user_id);
      if (data.length < 500) return contas;
    }
  }

  async lerVinculos(): Promise<Vinculo[]> {
    const lista: Vinculo[] = [];
    const pagina = 200;
    for (let inicio = 0; ; inicio += pagina) {
      const { data, error } = await this.cliente.from('vinculos_mundo').select('dados').order('id')
        .range(inicio, inicio + pagina - 1).overrideTypes<{ dados: Vinculo }[], { merge: false }>();
      if (error) throw new Error(error.message);
      for (const linha of data) lista.push(linha.dados);
      if (data.length < pagina) return lista;
    }
  }

  async gravarVinculos(m: Mudancas): Promise<void> {
    const { error } = await this.cliente.rpc('gravar_vinculos_mundo', { gravar: m.gravar, excluir: m.excluir });
    if (error) throw new Error(error.message);
  }

  constructor(
    url: string,
    chaveServico: string,
    private readonly reino: Reino,
  ) {
    this.cliente = createClient(url, chaveServico, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async autenticar(token: string): Promise<string | null> {
    const { data, error } = await this.cliente.auth.getUser(token);
    return error ? null : data.user.id;
  }

  async limiteDeSlots(conta: string): Promise<number> {
    const { data, error } = await this.cliente.from('slots_mundo').select('limite').eq('user_id', conta).maybeSingle();
    if (error) {
      registrarLog('slots_mundo_indisponiveis', { codigo: error.code });
      return SLOTS_BASE_MUNDO;
    }
    return limiteDeSlotsMundo(data?.limite);
  }

  async listarAcampados(): Promise<{ identidade: string; ficha: FichaDoMundo }[]> {
    const ativos: { identidade: string; ficha: FichaDoMundo }[] = [];
    const pagina = 200;
    for (let inicio = 0; ; inicio += pagina) {
      const { data, error } = await this.cliente.from('personagens_mundo').select('user_id,slot,ficha')
        .or('ficha->acampamento.not.is.null,ficha->acampamentos->0.not.is.null').order('user_id').order('slot').range(inicio, inicio + pagina - 1);
      if (error) throw new Error(error.message);
      for (const linha of data) {
        const ficha = lerFichaDoMundo(linha.ficha, this.reino);
        if (ficha) ativos.push({ identidade: `${linha.user_id}#${linha.slot}`, ficha });
      }
      if (data.length < pagina) return ativos;
    }
  }

  async listar(conta: string): Promise<ResumoDoMundo[]> {
    const { data, error } = await this.cliente.from('personagens_mundo').select('slot, resumo').eq('user_id', conta);
    if (error) throw new Error(`personagens_mundo: ${error.message}`);
    return (data as { slot: number; resumo: ResumoDoMundo }[]).map((l) => ({ ...l.resumo, slot: l.slot }));
  }

  async carregar(conta: string, slot: number): Promise<FichaDoMundo | null> {
    const { data, error } = await this.cliente.from('personagens_mundo').select('ficha').eq('user_id', conta).eq('slot', slot).maybeSingle();
    if (error) throw new Error(`personagens_mundo: ${error.message}`);
    const linha: unknown = data;
    return ehObjeto(linha) ? lerFichaDoMundo(linha.ficha, this.reino) : null;
  }

  async gravar(conta: string, slot: number, ficha: FichaDoMundo): Promise<void> {
    const linha = { user_id: conta, slot, ficha, resumo: resumoDaFicha(slot, ficha), vila_salva: ficha.vilaSalva, atualizado_em: new Date().toISOString() };
    const { error } = await this.cliente.from('personagens_mundo').upsert(linha);
    if (error) throw new Error(`personagens_mundo: ${error.message}`);
  }

  async excluir(conta: string, slot: number, vinculos: Mudancas): Promise<void> {
    const { error } = await this.cliente.rpc('excluir_personagem_mundo', { conta, posicao: slot, gravar: vinculos.gravar, excluir: vinculos.excluir });
    if (error) throw new Error(`personagens_mundo: ${error.message}`);
  }
}
