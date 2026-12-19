// 17/12/2026. Uma amizade é um só registro para os dois lados. Na guilda a ordem
// define a sucessão se o líder sair. Cada decisão produz o lote a gravar de uma vez.
import type { MotivoDoMundo } from './avisos';
import type { AcaoVinculos, Pessoa, VinculosVistos } from './vinculos';
import type { BALANCE_PADRAO } from '../core/contexto';

interface Amizade {
  tipo: 'amizade';
  id: string;
  de: Pessoa;
  para: Pessoa;
  aceita: boolean;
}

interface Guilda {
  tipo: 'guilda';
  id: string;
  nome: string;
  membros: Pessoa[];
  convidados: Pessoa[];
}

export type Vinculo = Amizade | Guilda;
export interface Mudancas {
  gravar: Vinculo[];
  excluir: string[];
}

const gravar = (...registros: Vinculo[]): Mudancas => ({ gravar: registros, excluir: [] });
const contem = (lista: Pessoa[], id: string) => lista.some(p => p.id === id);
const sem = (lista: Pessoa[], id: string) => lista.filter(p => p.id !== id);
const envolvidos = (v: Vinculo) => v.tipo === 'amizade' ? [v.de, v.para] : [...v.membros, ...v.convidados];
const outro = (a: Amizade, id: string) => a.de.id === id ? a.para : a.de;
const tirarConvite = (g: Guilda, id: string): Guilda => ({ ...g, convidados: sem(g.convidados, id) });
const nomeChave = (nome: string) => nome.toLowerCase().normalize('NFC');

export class RedeSocial {
  private readonly registros = new Map<string, Vinculo>();
  private readonly porPessoa = new Map<string, Set<Vinculo>>();
  private readonly nomes = new Set<string>();

  constructor(private readonly regras: typeof BALANCE_PADRAO.mundo.social) {}

  /** Reindexa só os registros que mudaram e devolve quem precisa de uma nova lista. */
  aplicar(m: Mudancas): Set<string> {
    const avisar = new Set<string>();
    for (const id of [...m.excluir, ...m.gravar.map(v => v.id)]) {
      const v = this.registros.get(id);
      if (!v) continue;
      this.registros.delete(id);
      if (v.tipo === 'guilda') this.nomes.delete(nomeChave(v.nome));
      for (const p of envolvidos(v)) {
        avisar.add(p.id);
        const lista = this.porPessoa.get(p.id);
        lista?.delete(v);
        if (!lista?.size) this.porPessoa.delete(p.id);
      }
    }
    for (const v of m.gravar) {
      this.registros.set(v.id, v);
      if (v.tipo === 'guilda') this.nomes.add(nomeChave(v.nome));
      for (const p of envolvidos(v)) {
        avisar.add(p.id);
        const lista = this.porPessoa.get(p.id) ?? new Set<Vinculo>();
        lista.add(v);
        this.porPessoa.set(p.id, lista);
      }
    }
    return avisar;
  }

  private vinculos(id: string) { return [...(this.porPessoa.get(id) ?? [])]; }
  private amizades(id: string) { return this.vinculos(id).filter(v => v.tipo === 'amizade'); }
  private convites(id: string) {
    return this.vinculos(id).filter((v): v is Guilda => v.tipo === 'guilda' && contem(v.convidados, id));
  }
  // Uma conta pode ter herdado várias guildas dos antigos slots. Preserva todas,
  // mas mantém a regra de uma guilda para novas adesões e um só canal ativo.
  private readonly escolhidas = new Map<string, string>();
  private guildas(id: string) {
    return this.vinculos(id).filter((v): v is Guilda => v.tipo === 'guilda' && contem(v.membros, id))
      .sort((a, b) => Number(b.membros[0]?.id === id) - Number(a.membros[0]?.id === id) || a.id.localeCompare(b.id));
  }
  guilda(id: string) {
    const lista = this.guildas(id);
    return lista.find(g => g.id === this.escolhidas.get(id)) ?? lista[0];
  }
  selecionarGuilda(id: string, guilda: string) {
    if (!this.guildas(id).some(g => g.id === guilda)) return false;
    this.escolhidas.set(id, guilda);
    return true;
  }
  contatos(id: string): Pessoa[] {
    return [...this.amizades(id).filter(a => a.aceita).map(a => outro(a, id)), ...this.guildas(id).flatMap(g => g.membros)];
  }

  ver(id: string, online: (id: string) => boolean, atual: (p: Pessoa) => Pessoa = p => p): VinculosVistos {
    const estado = (p: Pessoa) => ({ ...atual(p), online: online(p.id) });
    const a = this.amizades(id);
    const g = this.guilda(id);
    const lider = g?.membros[0]?.id;
    const outras = this.guildas(id).filter(v => v !== g).map(v => ({ id: v.id, nome: v.nome }));
    return {
      tipo: 'vinculos', eu: id,
      ...(outras.length && { guildasAnteriores: outras }),
      amigos: a.filter(v => v.aceita).map(v => estado(outro(v, id))),
      recebidos: a.filter(v => !v.aceita && v.para.id === id).map(v => atual(v.de)),
      enviados: a.filter(v => !v.aceita && v.de.id === id).map(v => atual(v.para)),
      convites: this.convites(id).map(v => ({ id: v.id, nome: v.nome, lider: v.membros[0]?.nome ?? '' })),
      guilda: g && lider ? { id: g.id, nome: g.nome, lider, membros: g.membros.map(estado),
        convidados: id === lider ? g.convidados.map(atual) : [] } : null,
    };
  }

  excluirPersonagem(id: string): Mudancas {
    const lote = gravar();
    for (const v of this.vinculos(id)) {
      if (v.tipo === 'amizade' || (v.membros.length === 1 && v.membros[0]?.id === id)) lote.excluir.push(v.id);
      else lote.gravar.push({ ...tirarConvite(v, id), membros: sem(v.membros, id) });
    }
    return lote;
  }

  decidir(eu: Pessoa, a: AcaoVinculos, novoId: () => string, alvo?: Pessoa): Mudancas | MotivoDoMundo {
    const id = eu.id;
    const g = this.guilda(id);
    const r = this.regras;
    const cheia = (p: string) => this.amizades(p).filter(v => v.aceita).length >= r.amigos;
    const lotada = (p: string) => this.amizades(p).filter(v => !v.aceita).length >= r.pendentes;
    switch (a.op) {
      case 'selecionarGuilda': case 'consultar': return gravar();
      case 'pedir': {
        if (!alvo) return 'nao_encontrado';
        if (alvo.id === id) return 'proprio_personagem';
        const anterior = this.amizades(id).find(v => outro(v, id).id === alvo.id);
        if (anterior) return anterior.aceita ? 'amizade_existente' : 'convite_pendente';
        if (cheia(id) || cheia(alvo.id)) return 'lista_cheia';
        if (lotada(id) || lotada(alvo.id)) return 'muitos_convites';
        return gravar({ tipo: 'amizade', id: novoId(), de: eu, para: alvo, aceita: false });
      }
      case 'aceitar': case 'recusar': case 'cancelar': case 'remover': {
        const v = this.amizades(id).find(x => outro(x, id).id === a.id);
        if (!v || v.aceita !== (a.op === 'remover')) return 'convite_expirado';
        if (!v.aceita && (v.de.id === id) !== (a.op === 'cancelar')) return 'convite_expirado';
        if (a.op !== 'aceitar') return { gravar: [], excluir: [v.id] };
        if (cheia(id) || cheia(a.id)) return 'lista_cheia';
        return gravar({ ...v, aceita: true });
      }
      case 'criar': {
        if (g) return 'ja_na_guilda';
        const nome = a.nome.normalize('NFC').trim().replace(/ +/g, ' ');
        if (nome.length < r.nomeMin || nome.length > r.nomeMax || !/^[\p{L}\p{N}][\p{L}\p{N} -]*$/u.test(nome)) return 'nome_guilda';
        if (this.nomes.has(nomeChave(nome))) return 'nome_ocupado';
        return gravar({ tipo: 'guilda', id: novoId(), nome, membros: [eu], convidados: [] },
          ...this.convites(id).map(v => tirarConvite(v, id)));
      }
      case 'entrar': case 'ignorar': {
        const guilda = this.convites(id).find(v => v.id === a.id);
        if (!guilda) return 'convite_expirado';
        if (a.op === 'ignorar') return gravar(tirarConvite(guilda, id));
        if (g) return 'ja_na_guilda';
        if (guilda.membros.length >= r.membros) return 'guilda_cheia';
        return gravar(...this.convites(id).map(v => v === guilda
          ? { ...tirarConvite(v, id), membros: [...v.membros, eu] } : tirarConvite(v, id)));
      }
      case 'sair':
        if (!g) return 'sem_guilda';
        return g.membros.length === 1 ? { gravar: [], excluir: [g.id] } : gravar({ ...g, membros: sem(g.membros, id) });
    }
    if (!g || g.membros[0]?.id !== id) return 'nao_lider_guilda';
    if (a.op === 'convidar') {
      if (!alvo) return 'nao_encontrado';
      if (this.guilda(alvo.id)) return 'ja_na_guilda';
      if (contem(g.convidados, alvo.id)) return 'convite_pendente';
      if (g.membros.length >= r.membros) return 'guilda_cheia';
      if (g.convidados.length >= r.pendentes || this.convites(alvo.id).length >= r.pendentes) return 'muitos_convites';
      return gravar({ ...g, convidados: [...g.convidados, alvo] });
    }
    if (a.op === 'revogar') return contem(g.convidados, a.id) ? gravar(tirarConvite(g, a.id)) : 'convite_expirado';
    const membro = g.membros.find(p => p.id === a.id);
    if (!membro || membro.id === id) return 'nao_encontrado';
    const membros = sem(g.membros, membro.id);
    if (a.op === 'transferir') membros.unshift(membro);
    return gravar({ ...g, membros });
  }
}
