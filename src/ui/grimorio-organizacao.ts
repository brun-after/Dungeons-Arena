// A organização do grimório (04/12/2026): pastas criadas pelo jogador, o agrupamento e a ordem das skills
// conhecidas, guardados por personagem neste aparelho. É preferência de tela (não muda o jogo): fica fora da bolsa,
// e uma skill esquecida ou uma pasta apagada só some da organização. As funções daqui não tocam no DOM nem no
// armazenamento; quem lê e grava é `grimorio-pastas.ts`.

export const AGRUPAMENTOS = ['tipo', 'pasta', 'elemento', 'grau', 'classe', 'nenhum'] as const;
export type Agrupamento = (typeof AGRUPAMENTOS)[number];
export const ORDENS = ['padrao', 'nome', 'rank', 'grau', 'elemento'] as const;
export type Ordem = (typeof ORDENS)[number];

/** O filtro das pastas: todas, só as sem pasta, ou uma pasta. */
export const SEM_PASTA = '__sem';

export interface PastaDoGrimorio { id: string; nome: string }

export interface OrganizacaoDoGrimorio {
  pastas: PastaDoGrimorio[];
  /** A pasta de cada skill (do id da skill para o id da pasta). */
  daSkill: Record<string, string>;
  agrupar: Agrupamento;
  ordem: Ordem;
  /** null: todas as skills; `SEM_PASTA` ou o id de uma pasta. */
  filtro: string | null;
}

export const MAX_PASTAS = 24;
export const MAX_NOME_PASTA = 24;

export function organizacaoPadrao(): OrganizacaoDoGrimorio {
  return { pastas: [], daSkill: {}, agrupar: 'tipo', ordem: 'padrao', filtro: null };
}

const umDe = <T extends string>(lista: readonly T[], v: unknown, padrao: T): T => (typeof v === 'string' && (lista as readonly string[]).includes(v) ? v as T : padrao);

/** Lê o que veio do armazenamento; o que estiver estragado volta ao padrão (sem perder o resto). */
export function lerOrganizacao(v: unknown): OrganizacaoDoGrimorio {
  const o = organizacaoPadrao();
  if (typeof v !== 'object' || v === null) return o;
  const d = v as Record<string, unknown>;
  const vistas = new Set<string>();
  if (Array.isArray(d.pastas)) {
    for (const p of d.pastas) {
      if (o.pastas.length >= MAX_PASTAS || typeof p !== 'object' || p === null) continue;
      const { id, nome } = p as Record<string, unknown>;
      if (typeof id !== 'string' || !id || vistas.has(id) || typeof nome !== 'string') continue;
      const limpo = limparNome(nome);
      if (!limpo) continue;
      vistas.add(id);
      o.pastas.push({ id, nome: limpo });
    }
  }
  if (typeof d.daSkill === 'object' && d.daSkill !== null) {
    for (const [skill, pasta] of Object.entries(d.daSkill as Record<string, unknown>)) {
      if (typeof pasta === 'string' && vistas.has(pasta)) o.daSkill[skill] = pasta;
    }
  }
  o.agrupar = umDe(AGRUPAMENTOS, d.agrupar, o.agrupar);
  o.ordem = umDe(ORDENS, d.ordem, o.ordem);
  o.filtro = d.filtro === SEM_PASTA || (typeof d.filtro === 'string' && vistas.has(d.filtro)) ? d.filtro : null;
  return o;
}

export function limparNome(nome: string): string {
  return nome.replace(/\s+/g, ' ').trim().slice(0, MAX_NOME_PASTA);
}

/** Cria a pasta (nome repetido ou vazio não cria); devolve o id dela, ou null. */
export function criarPasta(o: OrganizacaoDoGrimorio, nome: string): string | null {
  const limpo = limparNome(nome);
  if (!limpo || o.pastas.length >= MAX_PASTAS || o.pastas.some((p) => p.nome.toLowerCase() === limpo.toLowerCase())) return null;
  let n = o.pastas.length + 1;
  while (o.pastas.some((p) => p.id === `p${String(n)}`)) n++;
  const id = `p${String(n)}`;
  o.pastas.push({ id, nome: limpo });
  return id;
}

export function renomearPasta(o: OrganizacaoDoGrimorio, id: string, nome: string): boolean {
  const limpo = limparNome(nome);
  const p = o.pastas.find((x) => x.id === id);
  if (!p || !limpo || o.pastas.some((x) => x.id !== id && x.nome.toLowerCase() === limpo.toLowerCase())) return false;
  p.nome = limpo;
  return true;
}

/** Apaga a pasta; as skills dela ficam sem pasta. */
export function apagarPasta(o: OrganizacaoDoGrimorio, id: string): void {
  o.pastas = o.pastas.filter((p) => p.id !== id);
  o.daSkill = Object.fromEntries(Object.entries(o.daSkill).filter(([, pasta]) => pasta !== id));
  if (o.filtro === id) o.filtro = null;
}

/** Move a pasta uma posição (-1 para a esquerda, +1 para a direita). */
export function moverPasta(o: OrganizacaoDoGrimorio, id: string, passo: -1 | 1): void {
  const i = o.pastas.findIndex((p) => p.id === id);
  const j = i + passo;
  const p = o.pastas[i];
  if (i < 0 || !p || j < 0 || j >= o.pastas.length) return;
  o.pastas.splice(i, 1);
  o.pastas.splice(j, 0, p);
}

/** Põe a skill numa pasta (null tira de todas). */
export function porNaPasta(o: OrganizacaoDoGrimorio, skill: string, pasta: string | null): void {
  if (pasta && o.pastas.some((p) => p.id === pasta)) o.daSkill[skill] = pasta;
  else o.daSkill = Object.fromEntries(Object.entries(o.daSkill).filter(([s]) => s !== skill));
}

/** O que a organização precisa saber de cada skill (lido do conteúdo por quem chama). */
export interface SkillParaOrganizar {
  id: string;
  nome: string;
  passiva: boolean;
  rank: number;
  grau: string;
  /** O id e o nome do elemento (null: sem elemento). */
  elemento: { id: string; nome: string } | null;
  classe: { id: string; nome: string } | null;
}

export interface GrupoDoGrimorio {
  chave: string;
  /** O rótulo vem por chave de texto (para o i18n) ou já pronto (o nome da pasta, do elemento, da classe). */
  rotulo: { texto: string } | { chave: string; grau?: string };
  ids: string[];
}

const PESO_GRAU: Record<string, number> = { S: 0, A: 1, B: 2 };

function comparar(ordem: Ordem): (a: SkillParaOrganizar & { i: number }, b: SkillParaOrganizar & { i: number }) => number {
  const nome = (a: SkillParaOrganizar, b: SkillParaOrganizar) => a.nome.localeCompare(b.nome, 'pt-BR');
  switch (ordem) {
    case 'nome': return nome;
    case 'rank': return (a, b) => b.rank - a.rank || nome(a, b);
    case 'grau': return (a, b) => (PESO_GRAU[a.grau] ?? 9) - (PESO_GRAU[b.grau] ?? 9) || nome(a, b);
    case 'elemento': return (a, b) => (a.elemento?.nome ?? '￿').localeCompare(b.elemento?.nome ?? '￿', 'pt-BR') || nome(a, b);
    case 'padrao': return (a, b) => a.i - b.i;
  }
}

/**
 * Filtra (pasta e busca), ordena e agrupa as skills conhecidas. A ordem dos grupos: as pastas na ordem do jogador
 * (e "sem pasta" no fim), os graus de S a B, os outros pelo nome, e o grupo sem valor sempre por último.
 */
export function organizar(skills: readonly SkillParaOrganizar[], o: OrganizacaoDoGrimorio, busca = ''): GrupoDoGrimorio[] {
  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const lista = skills
    .map((s, i) => ({ ...s, i }))
    .filter((s) => (o.filtro === null ? true : o.filtro === SEM_PASTA ? !o.daSkill[s.id] : o.daSkill[s.id] === o.filtro))
    .filter((s) => !termo || s.nome.toLocaleLowerCase('pt-BR').includes(termo))
    .sort(comparar(o.ordem));
  const grupos = new Map<string, GrupoDoGrimorio & { peso: number }>();
  const pasta = (id: string) => o.pastas.findIndex((p) => p.id === id);
  for (const s of lista) {
    let chave: string, rotulo: GrupoDoGrimorio['rotulo'], peso: number;
    switch (o.agrupar) {
      case 'tipo':
        chave = s.passiva ? 'tipo:passiva' : 'tipo:ativa';
        rotulo = { chave: s.passiva ? 'habilidades.passivas' : 'habilidades.conhecidas' };
        peso = s.passiva ? 1 : 0;
        break;
      case 'pasta': {
        const p = o.daSkill[s.id];
        const nome = p ? o.pastas.find((x) => x.id === p)?.nome : undefined;
        chave = p && nome ? `pasta:${p}` : `pasta:${SEM_PASTA}`;
        rotulo = p && nome ? { texto: nome } : { chave: 'grimorio.semPasta' };
        peso = p && nome ? pasta(p) : 1e6;
        break;
      }
      case 'elemento':
        chave = `elemento:${s.elemento?.id ?? ''}`;
        rotulo = s.elemento ? { texto: s.elemento.nome } : { chave: 'grimorio.semElemento' };
        peso = s.elemento ? 0 : 1e6;
        break;
      case 'grau':
        chave = `grau:${s.grau}`;
        rotulo = { chave: 'grimorio.grupoGrau', grau: s.grau };
        peso = PESO_GRAU[s.grau] ?? 9;
        break;
      case 'classe':
        chave = `classe:${s.classe?.id ?? ''}`;
        rotulo = s.classe ? { texto: s.classe.nome } : { chave: 'grimorio.gerais' };
        peso = s.classe ? 0 : 1e6;
        break;
      case 'nenhum':
        chave = 'todas';
        rotulo = { chave: 'habilidades.conhecidas' };
        peso = 0;
        break;
    }
    const g = grupos.get(chave) ?? { chave, rotulo, ids: [], peso };
    g.ids.push(s.id);
    grupos.set(chave, g);
  }
  const titulo = (g: GrupoDoGrimorio) => ('texto' in g.rotulo ? g.rotulo.texto : '');
  return [...grupos.values()]
    .sort((a, b) => a.peso - b.peso || titulo(a).localeCompare(titulo(b), 'pt-BR'))
    .map(({ chave, rotulo, ids }) => ({ chave, rotulo, ids }));
}

/** Quantas skills há em cada pasta (e sem pasta), para os botões do filtro. */
export function contagemPorPasta(skills: readonly { id: string }[], o: OrganizacaoDoGrimorio): Map<string, number> {
  const n = new Map<string, number>();
  for (const s of skills) {
    const p = o.daSkill[s.id];
    const chave = p && o.pastas.some((x) => x.id === p) ? p : SEM_PASTA;
    n.set(chave, (n.get(chave) ?? 0) + 1);
  }
  return n;
}
