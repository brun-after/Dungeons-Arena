// Os grupos do Mundo (marco 30, 30/10/2026, D-129), guardados pelo coordenador do servidor (valem em todas as salas
// do processo e somem quando ele reinicia). Até `mundo.grupo.max` personagens:
// - o convite vai pelo nome, tem validade e um id opaco (a identidade da conta nunca vai para os outros clientes);
// - quem aceita entra no grupo de quem convidou (que nasce no aceite, com o convidante de líder);
// - o líder expulsa; quem sai passa a liderança ao próximo; o grupo de um só se desfaz.
// No jogo, o grupo partilha a XP (a regra do modo), não se fere no PvP e entra junto na mesma masmorra. Puro.

import type { MotivoDoMundo } from './avisos';

export interface GrupoDoMundo {
  id: string;
  lider: string;
  /** Identidades, na ordem de entrada. */
  membros: string[];
  codigo?: string;
  nome?: string;
}

interface Convite {
  id: string;
  de: string;
  para: string;
  expira: number;
}

const conta = (id: string) => id.replace(/#\d+$/, '');

export class GruposDoMundo {
  private readonly grupos = new Map<string, GrupoDoMundo>();
  private readonly deQuem = new Map<string, string>();
  private convites: Convite[] = [];
  private proximo = 1;

  constructor(
    private readonly max: number,
    private readonly validadeMs: number,
    private readonly novoId?: () => string,
  ) {}

  /** A party reserva uma vaga por conta. Só a sessão ativa representa a vaga. */
  ativar(id: string) {
    for (const c of this.convites) {
      if (conta(c.de) === conta(id)) c.de = id;
      if (conta(c.para) === conta(id)) c.para = id;
    }
    const g = this.grupoDe(id);
    const anterior = g?.membros.find(m => conta(m) === conta(id));
    if (g && anterior && anterior !== id) {
      g.membros[g.membros.indexOf(anterior)] = id;
      if (g.lider === anterior) g.lider = id;
    }
    return anterior;
  }

  grupoDe(identidade: string): GrupoDoMundo | undefined {
    const id = this.deQuem.get(conta(identidade));
    return id ? this.grupos.get(id) : undefined;
  }

  /** 02/11/2026: código gerado no servidor, independente das identidades das contas. */
  criarPorCodigo(quem: string, codigo: string): GrupoDoMundo {
    const existente = this.grupoDe(quem);
    if (existente) { if (!existente.codigo && existente.lider === quem) existente.codigo = codigo; return existente; }
    const g: GrupoDoMundo = { id: this.novoId?.() ?? `g${String(this.proximo++)}`, lider: quem, membros: [quem], codigo };
    this.grupos.set(g.id, g);
    this.deQuem.set(conta(quem), g.id);
    return g;
  }

  entrarPorCodigo(quem: string, codigo: string): GrupoDoMundo | MotivoDoMundo {
    if (this.grupoDe(quem)) return 'ja_em_grupo';
    const g = [...this.grupos.values()].find(x => x.codigo === codigo);
    if (!g) return 'nao_encontrado';
    if (g.membros.length >= this.max) return 'grupo_cheio';
    g.membros.push(quem);
    this.deQuem.set(conta(quem), g.id);
    return g;
  }

  /** O convite (devolve o id dele) ou o motivo da recusa. */
  convidar(de: string, para: string, agora: number): { convite: string } | MotivoDoMundo {
    this.convites = this.convites.filter((c) => c.expira > agora && !(c.de === de && c.para === para));
    if (conta(de) === conta(para)) return 'nao_encontrado';
    if (this.grupoDe(para)) return 'ja_em_grupo';
    const meu = this.grupoDe(de);
    if (meu && meu.lider !== de) return 'nao_lider';
    if (meu && meu.membros.length >= this.max) return 'grupo_cheio';
    const id = `c${String(this.proximo++)}`;
    this.convites.push({ id, de, para, expira: agora + this.validadeMs });
    return { convite: id };
  }

  /** Aceita o convite; devolve o grupo (novo ou o de quem convidou). */
  aceitar(quem: string, conviteId: string, agora: number): GrupoDoMundo | MotivoDoMundo {
    const c = this.convites.find((x) => x.id === conviteId && x.para === quem && x.expira > agora);
    if (!c) return 'convite_expirado';
    this.convites = this.convites.filter((x) => x !== c);
    if (this.grupoDe(quem)) return 'ja_em_grupo';
    let g = this.grupoDe(c.de);
    if (g && g.lider !== c.de) return 'convite_expirado';
    if (g && g.membros.length >= this.max) return 'grupo_cheio';
    if (!g) {
      g = { id: this.novoId?.() ?? `g${String(this.proximo++)}`, lider: c.de, membros: [c.de] };
      this.grupos.set(g.id, g);
      this.deQuem.set(conta(c.de), g.id);
    }
    g.membros.push(quem);
    this.deQuem.set(conta(quem), g.id);
    return g;
  }

  desconectar(quem: string) {
    this.convites = this.convites.filter(c => c.de !== quem);
  }

  /** Tira do grupo (saiu ou foi expulso); devolve o grupo como ficou (ou desfeito). */
  sair(quem: string): { grupo: GrupoDoMundo; desfeito: boolean } | null {
    // 17/12/2026. Um convite anterior à saída não pode recriar uma party com um líder offline.
    this.convites = this.convites.filter(c => c.de !== quem && c.para !== quem);
    const g = this.grupoDe(quem);
    if (!g) return null;
    quem = g.membros.find(m => conta(m) === conta(quem)) ?? quem;
    g.membros = g.membros.filter((m) => m !== quem);
    this.deQuem.delete(conta(quem));
    if (g.lider === quem) g.lider = g.membros[0] ?? '';
    if (g.membros.length === 0 || g.membros.length === 1 && !g.codigo) {
      for (const m of g.membros) this.deQuem.delete(conta(m));
      this.grupos.delete(g.id);
      return { grupo: g, desfeito: true };
    }
    return { grupo: g, desfeito: false };
  }

  expulsar(lider: string, alvo: string): { grupo: GrupoDoMundo; desfeito: boolean } | MotivoDoMundo {
    const g = this.grupoDe(lider);
    if (!g) return 'sem_grupo';
    if (g.lider !== lider) return 'nao_lider';
    if (!g.membros.includes(alvo) || alvo === lider) return 'nao_encontrado';
    return this.sair(alvo) ?? 'nao_encontrado';
  }
}
