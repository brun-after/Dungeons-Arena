import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { ehObjeto, type Objeto } from '../core/validar';
import { SLOTS_BARRA, SLOTS_CLASSE, type Bolsa } from '../entities/entidade';
import { rankDeClassePeloNivel } from '../progression/habilidades-classe';
import { habilidadesDaBarra } from '../progression/habilidades-personagem';

// Os IDs históricos continuam sendo os dos livros comuns, inclusive em receitas já salvas.
export const SUCESSORAS = new Map([
  ['lanca_de_gelo', 'forja_de_auras'], ['raio_em_cadeia', 'lanca_errante'],
  ['nova_glacial', 'olho_do_ciclone'], ['afinidade_elemental', 'prisma_de_eco'],
  ['sobrecarga_arcana', 'moncao_arcana'], ['orbe_instavel', 'elo_dos_astros'],
]);
type Contexto = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

export function prepararBolsaMago(b: Objeto, ctx: Contexto, nivel: number): Objeto {
  if (b.classeId !== 'mago' || b.kitCiclone === true) return b;
  const atual = migrarMagiasAntigas(b, ctx, nivel);
  if (!Array.isArray(atual.conhecidas) || !Array.isArray(atual.barra)) return atual;
  const conhecidas: unknown[] = atual.conhecidas;
  const barra: unknown[] = atual.barra;
  const sabe = (id: string) => conhecidas.some(c => ehObjeto(c) && c.id === id);
  const nova = { ...atual, kitCiclone: true };
  if (!sabe('lanca_errante')) return nova;
  // Preserva a Lança, seus caminhos e runa. Só troca a tecla do par inicial, mesmo se invertido.
  const id = 'olho_do_ciclone';
  const par = barra.slice(0, SLOTS_CLASSE);
  const trocar = par.includes('forja_de_auras') && par.includes('lanca_errante')
    && !(ehObjeto(atual.feridas) && atual.feridas[id]);
  return {
    ...nova,
    conhecidas: sabe(id) ? conhecidas : [...conhecidas, { id, rank: Math.max(1, rankDeClassePeloNivel(ctx, id, nivel, [])), caminhos: [] }],
    barra: trocar ? barra.map(h => h === 'lanca_errante' ? id : h) : barra,
  };
}

function migrarMagiasAntigas(b: Objeto, ctx: Contexto, nivel: number): Objeto {
  if (!Array.isArray(b.conhecidas)) return b;
  const kit = ctx.conteudo.classes.get('mago')?.exclusivas ?? [];
  const antigas = b.conhecidas.filter(ehObjeto);
  if (antigas.some(c => typeof c.id === 'string' && kit.includes(c.id))) return b;
  const adicoes: Bolsa['conhecidas'] = [];
  const barra = Array.from({ length: SLOTS_BARRA }, (_, i) =>
    Array.isArray(b.barra) && typeof b.barra[i] === 'string' ? b.barra[i] : null);
  let runas = ehObjeto(b.runas) ? { ...b.runas } : {};
  const liberadas = new Set(Array.isArray(b.liberadas) ? b.liberadas : []);
  const conhecidas = antigas.map(c => {
    const id = typeof c.id === 'string' && SUCESSORAS.get(c.id);
    if (!id || typeof c.id !== 'string' || !kit.includes(id) || liberadas.has(c.id)) return c;
    liberadas.add(c.id);
    if (runas[c.id]) {
      runas[id] = runas[c.id];
      runas = Object.fromEntries(Object.entries(runas).filter(([chave]) => chave !== c.id));
    }
    const slot = barra.indexOf(c.id);
    if (slot >= 0 && slot < SLOTS_CLASSE) {
      barra[slot] = id;
      const livre = barra.findIndex((v,i) => i >= SLOTS_CLASSE && !v);
      if (livre >= 0) barra[livre] = c.id;
    }
    adicoes.push({ id, rank: Math.max(1, rankDeClassePeloNivel(ctx, id, nivel, [])), caminhos: [] });
    return { ...c, rankHerdado: c.rank };
  });
  if (!adicoes.length) return b;
  return { ...b, barra, runas, liberadas: [...liberadas], conhecidas: [...conhecidas, ...adicoes] };
}

export function prepararMagos(estado: EstadoJogo, ctx: Contexto): EstadoJogo {
  return { ...estado, entidades: estado.entidades.map(e => {
    if (!ehObjeto(e) || e.bolsa?.classeId !== 'mago') return e;
    const bolsa = prepararBolsaMago(e.bolsa as unknown as Objeto, ctx, e.nivel) as unknown as Bolsa;
    return bolsa === e.bolsa ? e : { ...e, bolsa, habilidades: habilidadesDaBarra(bolsa) };
  }) };
}
