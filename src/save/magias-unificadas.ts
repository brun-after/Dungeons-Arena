import type { ContextoHabilidades } from '../combat/compilar-habilidade';
import { ehObjeto, type Objeto } from '../core/validar';
import { assinaturaDoLivro } from '../progression/livros-equivalentes';
import { livroAtual } from '../progression/livros-retirados';

const lista = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const rankDe = (c: Objeto): number => typeof c.rank === 'number' && Number.isInteger(c.rank) ? Math.max(1, c.rank) : 1;

/** Entre duas sementes equivalentes, o personagem conserva a que aprendeu primeiro. */
function mapaDaBolsa(b: Objeto, ctx: ContextoHabilidades): Map<string, string> {
  const mapa = new Map(ctx.conteudo.magiasRetiradas);
  const sementes = new Map<string, string>();
  const conhecidas = lista(b.conhecidas).filter(ehObjeto);
  const estudo = ehObjeto(b.estudo) ? b.estudo : null;
  const aprender = (id: unknown) => {
    if (typeof id !== 'string') return;
    const assinatura = assinaturaDoLivro(ctx, id);
    if (!assinatura) return;
    const anterior = sementes.get(assinatura);
    if (anterior && anterior !== id) mapa.set(id, anterior);
    else sementes.set(assinatura, id);
  };
  for (const c of conhecidas) aprender(c.id);
  aprender(estudo?.id);
  for (const id of [...lista(b.liberadas), ...Object.keys(ehObjeto(b.consumidas) ? b.consumidas : {})]) aprender(id);
  const mochila = lista(b.mochila);
  for (const item of mochila) if (ehObjeto(item) && item.itemId === 'livro_raro') aprender(item.ref);
  return mapa;
}

export function unificarBolsa(b: Objeto, ctx: ContextoHabilidades): Objeto {
  return consolidarBolsa(b, mapaDaBolsa(b, ctx));
}

function consolidarBolsa(b: Objeto, mapa: ReadonlyMap<string, string>): Objeto {
  const conhecidas = lista(b.conhecidas).filter(ehObjeto);
  const estudo = ehObjeto(b.estudo) ? b.estudo : null;
  const alteradas = new Set<string>();
  const atual = (id: unknown): unknown => {
    if (typeof id !== 'string' || !mapa.has(id)) return id;
    alteradas.add(id);
    return mapa.get(id);
  };
  const unicas = (v: unknown) => [...new Set(lista(v).map(atual))];
  const pontos = typeof b.pontosHabilidade === 'number' ? b.pontosHabilidade : 0;
  let devolucao = 0;
  const reunidas = new Map<unknown, Objeto>();
  const originais = new Set<string>();
  const primeirosRanksPagos = new Set<unknown>();
  for (const c of conhecidas) {
    if (typeof c.id !== 'string' || originais.has(c.id)) continue;
    originais.add(c.id);
    const id = atual(c.id);
    // Uma skill consumida em fusão foi reaprendida de graça. Devolve só os primeiros ranks pagos em duplicata.
    if (!ehObjeto(b.consumidas) || !Object.hasOwn(b.consumidas, c.id)) {
      if (primeirosRanksPagos.has(id)) devolucao++;
      primeirosRanksPagos.add(id);
    }
    const outra = reunidas.get(id);
    if (outra) {
      devolucao += Math.min(rankDe(c), rankDe(outra)) - 1;
      if (rankDe(c) < rankDe(outra) || (rankDe(c) === rankDe(outra) && c.id !== id)) continue;
    }
    reunidas.set(id, { ...c, id });
  }
  const idEstudo = atual(estudo?.id);
  const redundante = estudo && reunidas.has(idEstudo) && (mapa.has(String(estudo.id)) || [...originais].some(id => mapa.get(id) === idEstudo));
  if (redundante) devolucao++;
  const barra = lista(b.barra).map(atual).map((id, i, ids) => ids.indexOf(id) === i ? id : null);
  const remapearRegistro = (v: unknown, somar: boolean) => {
    if (!ehObjeto(v)) return v;
    const saida: Record<string, number> = {};
    for (const [id, valor] of Object.entries(v)) {
      if (typeof valor !== 'number') continue;
      const chave = String(atual(id));
      saida[chave] = somar ? (saida[chave] ?? 0) + valor : Math.max(saida[chave] ?? 0, valor);
    }
    return saida;
  };
  const itens = lista(b.mochila).map(item => {
    if (!ehObjeto(item) || typeof item.itemId !== 'string') return item;
    const itemId = livroAtual(item.itemId, mapa);
    if (itemId !== item.itemId) alteradas.add(item.itemId);
    return { ...item, itemId, ...(typeof item.ref === 'string' && { ref: atual(item.ref) }) };
  });
  const nova = {
    ...b, conhecidas: [...reunidas.values()], barra, mochila: itens,
    ...(Array.isArray(b.liberadas) && { liberadas: unicas(b.liberadas) }),
    ...(Array.isArray(b.compreensaoAcelerada) && { compreensaoAcelerada: unicas(b.compreensaoAcelerada) }),
    ...(ehObjeto(b.compreensao) && { compreensao: remapearRegistro(b.compreensao, false) }),
    ...(ehObjeto(b.consumidas) && { consumidas: remapearRegistro(b.consumidas, true) }),
    ...(estudo && { estudo: redundante ? null : { ...estudo, id: idEstudo } }),
    pontosHabilidade: pontos + devolucao,
  };
  return alteradas.size > 0 ? nova : b;
}

export function migrarMagiasUnificadas(r: Objeto, ctx: ContextoHabilidades): Objeto {
  const fase = (v: unknown) => {
    if (!ehObjeto(v) || !Array.isArray(v.entidades)) return v;
    const recargas = ehObjeto(v.recargas) ? new Map(Object.entries(v.recargas)) : undefined;
    const entidades = lista(v.entidades).map(e => {
      if (!ehObjeto(e) || !ehObjeto(e.bolsa)) return e;
      const mapa = mapaDaBolsa(e.bolsa, ctx);
      if (recargas && typeof e.id === 'string') {
        for (const [anterior, destino] of mapa) for (const sufixo of ['', '#cheio']) {
          const velha = e.id + '_' + anterior + sufixo;
          const nova = e.id + '_' + destino + sufixo;
          const prazo = recargas.get(velha);
          if (typeof prazo !== 'number') continue;
          const outro = recargas.get(nova);
          recargas.set(nova, typeof outro === 'number' ? Math.max(outro, prazo) : prazo);
          recargas.delete(velha);
        }
      }
      const bolsa = consolidarBolsa(e.bolsa, mapa);
      if (bolsa === e.bolsa) return e;
      return { ...e, bolsa, habilidades: lista(bolsa.barra).filter(id => typeof id === 'string'), tatica: undefined };
    });
    const item = (id: unknown) => typeof id === 'string' ? livroAtual(id, ctx.conteudo.magiasRetiradas) : id;
    const objetos = lista(v.objetos).map(o => ehObjeto(o) ? { ...o, itemId: item(o.itemId), itens: lista(o.itens).map(item) } : o);
    return { ...v, entidades, objetos, ...(recargas && { recargas: Object.fromEntries(recargas) }) };
  };
  const visitadas = ehObjeto(r.fasesVisitadas) ? Object.fromEntries(Object.entries(r.fasesVisitadas).map(([id,v]) => [id, fase(v)])) : r.fasesVisitadas;
  return { ...r, estado: fase(r.estado), fasesVisitadas: visitadas };
}
