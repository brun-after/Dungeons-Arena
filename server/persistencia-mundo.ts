// Persistência dos personagens do Mundo (marco 29, 30/10/2026, D-128). Duas implementações:
// - Supabase, com a chave de serviço (`SUPABASE_SERVICE_KEY`, segredo do GitHub que só o servidor conhece): confere
//   o token da conta (o JWT do login Google) e lê e grava a tabela `personagens_mundo`;
// - memória, para os testes e o desenvolvimento sem nuvem: a "conta" é o próprio token, que precisa começar com
//   `local:` (nunca vale em produção, onde a chave de serviço existe).

import { randomUUID } from 'node:crypto';
import { BALANCE_PADRAO } from '../src/core/contexto';
import { conferirRecibo, type Integracao } from './lotes-mundo';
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
  integracao?: Integracao;
  reservar?(conta: string, slot: number): Promise<boolean>;
  liberar?(conta: string, slot: number): Promise<void>;
  renovar?(): Promise<void>;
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
  async rpcLan(args: Record<string,unknown>) {
    const {data,error}=await this.cliente.rpc('mundo_lan',args).overrideTypes<Record<string,unknown>,{merge:false}>();
    if (error || !ehObjeto(data)) throw new Error(error?.message??'indisponivel');
    return data;
  }
  readonly integracao: Integracao = {
    reservado: id=>this.ocupados.has(id),
    integrar: async lote=>{
      const fichas=lote.fichas.map(x=>({...x,resumo:resumoDaFicha(Number(x.identidade.split('#')[1]),x.ficha)}));
      const {data,error}=await this.cliente.rpc('mundo_lote',{
        processo:this.processo,local_lan:false,lote:{...lote,fichas,regras:BALANCE_PADRAO.mundo.mercado},
      }).overrideTypes<Record<string,unknown>,{merge:false}>();
      if (error || !ehObjeto(data)) throw new Error(error?.message??'indisponivel');
      if (!('id' in data)) throw new Error('recibo');
      return conferirRecibo(lote,data);
    },
  };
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
  private readonly processo = randomUUID();
  private readonly ocupados = new Set<string>();
  private readonly versoes = new Map<string, string>();
  private async web(acao: string, jogador?: string, posicao?: number, ficha?: FichaDoMundo) {
    const resposta = await this.cliente.rpc('mundo_web', {
      acao, processo: this.processo, jogador, posicao,
      ...(ficha && jogador && posicao && {
        dados: { ficha, lida: this.versoes.get(jogador + '#' + String(posicao)) },
        resumo_novo: resumoDaFicha(posicao, ficha),
      }),
    });
    if (resposta.error) throw new Error('mundo_web: ' + resposta.error.message);
    return resposta.data === true;
  }
  async reservar(conta: string, slot: number) {
    const id = conta + '#' + String(slot);
    if (this.ocupados.has(id)) return this.web('conferir',conta,slot);
    if (!await this.web('entrar', conta, slot)) return false;
    this.ocupados.add(id);
    return true;
  }
  async liberar(conta: string, slot: number) {
    const id = conta + '#' + String(slot);
    if (!this.ocupados.has(id)) return;
    await this.web('sair', conta, slot);
    this.ocupados.delete(id);
    this.versoes.delete(id);
  }
  async renovar() {
    if (this.ocupados.size) await this.web('pulso');
  }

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
      const { data, error } = await this.cliente.rpc('acampamentos_web').select('user_id,slot,ficha,atualizado_em')
        .order('user_id').order('slot').range(inicio, inicio + pagina - 1)
        .overrideTypes<{user_id:string;slot:number;ficha:unknown;atualizado_em:string}[],{merge:false}>();
      if (error) throw new Error(error.message);
      if (!Array.isArray(data)) throw new Error('acampamentos_web');
      for (const linha of data) {
        this.versoes.set(linha.user_id+'#'+String(linha.slot),linha.atualizado_em);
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
    const { data, error } = await this.cliente.from('personagens_mundo').select('ficha,atualizado_em').eq('user_id', conta).eq('slot', slot).maybeSingle();
    if (error) throw new Error(`personagens_mundo: ${error.message}`);
    const linha: unknown = data;
    if (ehObjeto(linha) && typeof linha.atualizado_em === 'string') this.versoes.set(conta + '#' + String(slot), linha.atualizado_em);
    return ehObjeto(linha) ? lerFichaDoMundo(linha.ficha, this.reino) : null;
  }

  async gravar(conta: string, slot: number, ficha: FichaDoMundo): Promise<void> {
    const acao = this.ocupados.has(conta + '#' + String(slot)) ? 'salvar' : 'externo';
    if (!await this.web(acao, conta, slot, ficha)) throw new Error('reserva_expirada');
  }

  async excluir(conta: string, slot: number, vinculos: Mudancas): Promise<void> {
    const { error } = await this.cliente.rpc('excluir_personagem_mundo', { conta, posicao: slot, gravar: vinculos.gravar, excluir: vinculos.excluir });
    if (error) throw new Error(`personagens_mundo: ${error.message}`);
  }
}
