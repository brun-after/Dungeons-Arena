// 17/12/2026. Um coordenador atende todas as salas do Mundo. Só os vínculos
// persistem. Cada entrada associa o UUID público à sessão atual, inclusive em viagens.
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
  private readonly online = new Map<string, string>();
  private readonly pessoas = new Map<string, Pessoa>();
  private readonly limite = new LimiteDoChat(regras.acoes, regras.janelaS * 1000);
  private rede: RedeSocial | null = null;
  private fila = Promise.resolve();

  constructor(
    private readonly banco: PersistenciaMundo,
    private readonly entregar: (identidade: string, aviso: AvisoDoMundo) => boolean,
  ) {}

  entrou(identidade: string, pessoa: Pessoa) {
    const nova = !this.online.has(pessoa.id);
    this.pessoas.set(identidade, pessoa);
    this.online.set(pessoa.id, identidade);
    if (nova) this.presenca(pessoa.id);
  }

  saiu(identidade: string) {
    const p = this.pessoas.get(identidade);
    if (!p) return;
    this.pessoas.delete(identidade);
    this.online.delete(p.id);
    this.limite.esquecer(identidade);
    this.presenca(p.id);
  }

  private presenca(id: string) {
    for (const p of this.rede?.contatos(id) ?? []) if (p.id !== id) this.publicar(p.id);
  }

  private publicar(id: string) {
    const sessao = this.online.get(id);
    if (sessao && this.rede) this.entregar(sessao, this.rede.ver(id, p => this.online.has(p)));
  }

  /** Nunca adivinhar entre homônimos nem trocar um UUID offline por outro de mesmo nome. */
  buscar(nome: string, id?: string): Pessoa | MotivoDoMundo {
    if (id) return this.pessoas.get(this.online.get(id) ?? '') ?? 'nao_encontrado';
    const chave = nome.trim().toLowerCase();
    const lista = [...this.pessoas.values()].filter(p => p.nome.toLowerCase() === chave);
    return lista.length > 1 ? 'homonimos' : lista[0] ?? 'nao_encontrado';
  }

  sessao(id: string) { return this.online.get(id); }

  // A leitura e a decisão ficam na fila junto com a gravação. Dois aceites
  // simultâneos não ocupam a última vaga duas vezes. Erro de rede força releitura.
  private executar(acao: (rede: RedeSocial) => Promise<void>): Promise<void> {
    const trabalho = this.fila.then(async () => {
      if (!this.rede) {
        const rede = new RedeSocial(regras);
        rede.aplicar({ gravar: await this.banco.lerVinculos(), excluir: [] });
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
            if (sessao) this.entregar(sessao, { tipo: 'chat', canal: 'guilda', de: eu.nome, personagemId: eu.id, texto: a.texto });
          }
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
