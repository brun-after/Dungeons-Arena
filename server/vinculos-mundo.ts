// 17/12/2026. Um coordenador atende todas as salas do Mundo. Só os vínculos
// persistem. Cada entrada associa o UUID público à sessão atual, inclusive em viagens.
import { consolidar } from './conta-social';
import { randomUUID } from 'node:crypto';
import { BALANCE_PADRAO } from '../src/core/contexto';
import type { AvisoDoMundo, MotivoDoMundo } from '../src/mundo/avisos';
import { LimiteDoChat } from '../src/mundo/chat';
import { RedeSocial, type Mudancas } from '../src/mundo/rede-social';
import type { AcaoVinculos, Pessoa } from '../src/mundo/vinculos';
import { registrarLog } from './metricas';
import type { PersistenciaMundo } from './persistencia-mundo';

const regras = BALANCE_PADRAO.mundo.social;
type Pedido = AcaoVinculos | { a: 'chat'; texto: string };
export class VinculosMundo {
  private readonly personagens = new Map<string, string>();
  private readonly online = new Map<string, string>();
  private readonly pessoas = new Map<string, Pessoa>();
  private readonly limite = new LimiteDoChat(regras.acoes, regras.janelaS * 1000);
  private rede: RedeSocial | null = null;
  private fila = Promise.resolve();

  constructor(
    private readonly banco: PersistenciaMundo,
    private readonly entregar: (identidade: string, aviso: AvisoDoMundo) => boolean,
  ) {}

  entrou(identidade: string, personagem: Pessoa, id = personagem.id) {
    const pessoa = { id, nome: personagem.nome };
    this.personagens.set(identidade, personagem.id);
    this.pessoas.set(identidade, pessoa);
    this.online.set(pessoa.id, identidade);
    this.presenca(pessoa.id);
  }

  saiu(identidade: string) {
    const p = this.pessoas.get(identidade);
    if (!p) return;
    this.pessoas.delete(identidade);
    this.personagens.delete(identidade);
    if (this.online.get(p.id) !== identidade) return;
    this.online.delete(p.id);
    for (const [s, outro] of this.pessoas) if (outro.id === p.id) this.online.set(p.id, s);
    this.limite.esquecer(identidade);
    this.presenca(p.id);
  }

  private presenca(id: string) {
    for (const p of this.rede?.contatos(id) ?? []) if (p.id !== id) this.publicar(p.id);
  }

  amigos(social: string) {
    return this.rede?.ver(social, id => this.online.has(id)).amigos ?? [];
  }

  private publicar(id: string) {
    if (!this.rede || !this.online.has(id)) return;
    const aviso = this.rede.ver(id, p => this.online.has(p), p => {
      const sessao = this.online.get(p.id) ?? '';
      const atual = this.pessoas.get(sessao);
      const personagemId = this.personagens.get(sessao);
      return atual && personagemId && personagemId !== atual.id ? { ...atual, personagemId } : atual ?? p;
    });
    for (const [s, p] of this.pessoas) if (p.id === id) this.entregar(s, aviso);
  }

  /** Nunca adivinhar entre homônimos nem trocar um UUID offline por outro de mesmo nome. */
  buscar(nome: string, id?: string): Pessoa | MotivoDoMundo {
    if (id) return this.pessoas.get(this.online.get(id) ?? [...this.personagens].find(([, chave]) => chave === id)?.[0] ?? '') ?? 'nao_encontrado';
    const chave = nome.trim().toLowerCase();
    const lista = [...this.pessoas.values()].filter(p => p.nome.toLowerCase() === chave);
    return lista.length > 1 ? 'homonimos' : lista[0] ?? 'nao_encontrado';
  }


  sessao(id: string) { return this.online.get(id); }

  // A leitura e a decisão ficam na fila junto com a gravação. Dois aceites
  // simultâneos não ocupam a última vaga duas vezes. Erro de rede força releitura.
  async aliados(id:string, receber:(ids:string[])=>void) {
    await this.executar(rede=>{
      const pessoa=this.pessoas.get(id);
      if(!pessoa)return Promise.resolve();
      const membros=rede.guilda(pessoa.id)?.membros??[];
      receber(membros.flatMap(m=>this.online.get(m.id)??[]));
      return Promise.resolve();
    }).catch(()=>{ /* O convite da party já foi entregue. */ });
  }

  private executar(acao: (rede: RedeSocial) => Promise<void>): Promise<void> {
    const trabalho = this.fila.then(async () => {
      if (!this.rede) {
        const rede = new RedeSocial(regras);
        const lista = await this.banco.lerVinculos();
        rede.aplicar({ gravar: lista, excluir: [] });
        if (this.banco.contasDosPersonagens && lista.some(v => (v.tipo === 'amizade'
          ? [v.de, v.para] : [...v.membros, ...v.convidados]).some(p => !p.id.startsWith('u-')))) {
          const lote = consolidar(lista, await this.banco.contasDosPersonagens());
          if (lote.gravar.length || lote.excluir.length) {
            await this.banco.gravarVinculos(lote);
            rede.aplicar(lote);
          }
        }
        this.rede = rede;
      }
      await acao(this.rede);
    });
    this.fila = trabalho.catch(() => {
      this.rede = null;
      registrarLog('mundo_vinculos_falha', {});
    });
    return trabalho;
  }

  private async salvar(rede: RedeSocial, lote: Mudancas) {
    if (!lote.gravar.length && !lote.excluir.length) return;
    await this.banco.gravarVinculos(lote);
    for (const id of rede.aplicar(lote)) this.publicar(id);
  }

  excluir(id: string, conta: string, slot: number) {
    return this.executar(async rede => {
      const lote = rede.excluirPersonagem(id);
      await this.banco.excluir(conta, slot, lote);
      for (const p of rede.aplicar(lote)) this.publicar(p);
    });
  }

  async atender(identidade: string, a: Pedido) {
    const eu = this.pessoas.get(identidade);
    if (!eu) return;
    const recusar = (motivo: MotivoDoMundo) => { this.entregar(identidade, { tipo: 'recusa', motivo }); };
    if (a.a !== 'chat' && !this.limite.permitir(identidade, Date.now())) { recusar('social_rapido'); return; }
    try {
      await this.executar(async rede => {
        if (this.pessoas.get(identidade)?.id !== eu.id) return;
        if (a.a === 'chat') {
          const g = rede.guilda(eu.id);
          if (!g) { recusar('sem_guilda'); return; }
          for (const p of g.membros) {
            const sessao = this.online.get(p.id);
            if (sessao && rede.guilda(p.id)?.id === g.id) this.entregar(sessao, { tipo: 'chat', canal: 'guilda', de: eu.nome, personagemId: this.personagens.get(identidade) ?? eu.id, texto: a.texto });
          }
          return;
        }
        if (a.op === 'selecionarGuilda') {
          if (!rede.selecionarGuilda(eu.id, a.id)) { recusar('sem_guilda'); return; }
          this.publicar(eu.id);
          return;
        }
        if (a.op === 'consultar') { this.publicar(eu.id); return; }
        let alvo: Pessoa | undefined;
        if (a.op === 'pedir' || a.op === 'convidar') {
          const contato = a.op === 'convidar' && a.id ? rede.contatos(eu.id).find(p => p.id === a.id) : undefined;
          const destino = contato ?? this.buscar(a.nome, a.id);
          if (typeof destino === 'string') { recusar(destino); return; }
          alvo = destino;
        }
        const lote = rede.decidir(eu, a, randomUUID, alvo);
        if (typeof lote === 'string') { recusar(lote); return; }
        await this.salvar(rede, lote);
      });
    } catch {
      recusar('social_indisponivel');
    }
  }
}
