import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade, EstadoJogo, ObjetoNoMundo } from '../core/estado';
import { ehNpcAliado } from '../entities/npc-aliado';
import { contratosDeEstrada, emPartida, historiasAndarilhos, papeisNpc, type TextoNpc } from '../i18n/pt-BR-npcs';
import { PREFIXO_ANDARILHO } from '../mundo/objetos-mundo';
import { SAIDA_MERCADOR } from '../mundo/partida-mercador';
import { icone } from './icones';

export interface FichaNpc extends TextoNpc {
  id: string;
}

const oficios: FichaNpc[] = Object.entries(papeisNpc).map(([id, texto]) => ({ id, ...texto }));

/** O id da ficha não muda a cada visita, troca de turno ou sorteio de um novo encontro. */
export function catalogoNpcs(ctx: ContextoSimulacao): FichaNpc[] {
  const fichas = [...oficios];
  for (const reino of ctx.conteudo.reinos.values()) {
    for (const regiao of reino.regioes) {
      for (const a of regiao.andarilhos ?? []) {
        fichas.push({
          id: PREFIXO_ANDARILHO + a.id, nome: a.nome, icone: 'mapa',
          oficio: `${contratosDeEstrada} · ${regiao.nome}`,
          lore: historiasAndarilhos[a.id] ?? a.fala,
          servico: `“${a.fala}”`,
        });
      }
    }
  }
  return fichas;
}

function mesmoAtor(e: Entidade, o: ObjetoNoMundo): boolean {
  return e.x === o.x && e.y === o.y && e.preset === o.itemId && !e.morto && !e.bolsa;
}

/** Lojas de campanha não têm ref. Encontros têm o papel no id e, quando há um ator, o nome fica nele. */
export function fichaDoNpc(o: ObjetoNoMundo, ctx: ContextoSimulacao, estado?: EstadoJogo): FichaNpc | null {
  if (o.tipo !== 'npc' && o.tipo !== 'loja') return null;
  if (o.ref === SAIDA_MERCADOR) {
    const id = o.objetoId.startsWith('vendedor_noturno:') ? 'noturno' : 'errante';
    return { id, ...papeisNpc[id], servico: emPartida };
  }
  if (o.ref?.startsWith(PREFIXO_ANDARILHO)) {
    const papel = /^encontro_([^_]+)_/.exec(o.objetoId)?.[1];
    if (!papel) return catalogoNpcs(ctx).find(f => f.id === o.ref) ?? null;
    const ficha = oficios.find(f => f.id === papel);
    if (!ficha) return null;
    const ator = estado?.entidades.find(e => mesmoAtor(e, o) && (papel === 'pacto' ? e.emDialogo : e.id.startsWith('encontro-')));
    return ator ? { ...ficha, nome: ator.nome } : ficha;
  }
  const id = o.ref ?? (o.tipo === 'loja' ? 'mercador' : 'missoes');
  return oficios.find(f => f.id === id) ?? null;
}

/** Uma escolta aceita deixa de ter objeto de conversa e passa a seguir o jogador. */
export function fichaDoAliado(e: Entidade, ctx: ContextoSimulacao, estado: EstadoJogo): FichaNpc | null {
  if (e.morto || e.bolsa) return null;
  if (e.invocacao?.comportamento === 'escoltado') return { ...papeisNpc.escolta, id: 'escolta', nome: e.nome };
  if (!ehNpcAliado(estado, e)) return null;
  const o = estado.objetos.find(o => o.tipo === 'npc' && o.objetoId.startsWith('encontro_') && mesmoAtor(e, o));
  if (o) return fichaDoNpc(o, ctx, estado);
  const id = e.preset === ctx.balance.mundo.desafios.protegido ? 'defesa' : 'viajante';
  return { ...papeisNpc[id], id, nome: e.nome };
}

export function paginaDoNpc(ficha: FichaNpc): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'pagina-monstro vista pagina-npc';
  li.dataset.entrada = 'npc:' + ficha.id;
  const textos = document.createElement('div');
  textos.className = 'textos-monstro';
  const titulo = document.createElement('strong');
  titulo.append(icone(ficha.icone), ' ', ficha.nome);
  textos.append(titulo);
  for (const [classe, texto] of [
    ['oficio-npc', ficha.oficio],
    ['lore-monstro', ficha.lore],
    ['linha-diario servico-npc', ficha.servico],
  ] as const) {
    const linha = document.createElement('span');
    linha.className = classe;
    linha.textContent = texto;
    textos.append(linha);
  }
  li.append(textos);
  return li;
}
