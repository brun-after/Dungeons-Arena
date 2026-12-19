// 17/12/2026. O protocolo usa um identificador social público, nunca a conta ou o slot.
export interface Pessoa {
  personagemId?: string;
  id: string;
  nome: string;
}

export interface Contato extends Pessoa {
  online: boolean;
}

export interface VinculosVistos {
  tipo: 'vinculos';
  eu: string;
  amigos: Contato[];
  recebidos: Pessoa[];
  enviados: Pessoa[];
  convites: { id: string; nome: string; lider: string }[];
  guildasAnteriores?: { id: string; nome: string }[];
  guilda: { id: string; nome: string; lider: string; membros: Contato[]; convidados: Pessoa[] } | null;
}

export type AcaoVinculos =
  | { a: 'vinculos'; op: 'consultar' | 'sair' }
  | { a: 'vinculos'; op: 'criar'; nome: string }
  | { a: 'vinculos'; op: 'pedir' | 'convidar'; nome: string; id?: string }
  | { a: 'vinculos'; op: 'aceitar' | 'recusar' | 'cancelar' | 'remover' | 'entrar' | 'ignorar' | 'revogar' | 'expulsar' | 'transferir' | 'selecionarGuilda'; id: string };

export type RecusaSocial =
  | 'nome_guilda' | 'nome_ocupado' | 'nao_lider_guilda' | 'ja_na_guilda' | 'sem_guilda'
  | 'guilda_cheia' | 'amizade_existente' | 'lista_cheia' | 'convite_pendente' | 'muitos_convites'
  | 'social_indisponivel' | 'homonimos' | 'social_rapido' | 'proprio_personagem';

export function lerVinculos(v: Record<string, unknown>): AcaoVinculos | null {
  const op = v.op;
  const id = typeof v.id === 'string' && v.id.length > 0 && v.id.length <= 64 ? v.id : null;
  if (op === 'consultar' || op === 'sair') return { a: 'vinculos', op };
  if (op === 'pedir' || op === 'convidar' || op === 'criar') {
    if (typeof v.nome !== 'string' || !v.nome.trim() || v.nome.length > 64) return null;
    if (op === 'criar') return { a: 'vinculos', op, nome: v.nome };
    if (v.id !== undefined && !id) return null;
    return { a: 'vinculos', op, nome: v.nome, ...(id && { id }) };
  }
  switch (op) {
    case 'aceitar': case 'recusar': case 'cancelar': case 'remover':
    case 'entrar': case 'ignorar': case 'revogar': case 'expulsar': case 'transferir': case 'selecionarGuilda':
      return id ? { a: 'vinculos', op, id } : null;
    default: return null;
  }
}
