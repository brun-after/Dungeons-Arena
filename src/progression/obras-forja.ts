import dados from '../data/obras-forja.json';
import type { Item } from './itens';
import type { Slot, Raridade } from '../modos/modo';

const modelos: Record<string, string> = {
  'Lâminas': 'espada_curta', Arcos: 'arco_simples', Tomos: 'tomo_aprendiz', Cajados: 'cajado_aprendiz',
  Arremesso: 'bumerangue_madeira', Garras: 'garras_de_ferro', Ombreiras: 'ombreira_couro', 'Núcleos': 'nucleo_de_cobre',
  'Mão secundária': 'escudo_madeira', 'Cabeça': 'elmo_chifrudo', Corpo: 'couraca_de_obsidiana', 'Mãos': 'luvas_do_trovao',
  Pernas: 'calcas_viajante', 'Pés': 'botas_de_couro_de_troll', Anel: 'anel_de_dente_de_ouro', Amuleto: 'amuleto_do_necromante', Capa: 'manto_da_bruxa',
};
export const tiposDePeca: Slot[] = ['arma_principal','arma_secundaria','cabeca','corpo','maos','pernas','pes','capa','anel','amuleto'];
export const niveisDaObra = [1, 5, 12, 24, 36];
export const custoDaObra = [35, 140, 480, 1200, 3200];
export const suporte = ['minerio_ferro','minerio_prata','pedra_runica','cristal_arcano','minerio_obsidiana'];
const raridades: Raridade[] = ['incomum','raro','epico','lendario','ultima'];
export const obras = new Map(dados.pecas.map(p => [p.id, p]));
export type Inscricao = { familia: number; grau: number };
export const chaveObra = (id: string) => 'obra_' + id.toLowerCase();
export const linhaDaPeca = (p: Item) => p.arma ? 0 : p.slotPadrao ? tiposDePeca.indexOf(p.slotPadrao) : -1;
export function vagas(p: Item) {
  return p.raridade === 'ultima' || p.raridade === 'lendario' ? 3 : p.raridade === 'epico' || p.raridade === 'raro' ? 2 : 1;
}

export function pecaDaForja(id: string, buscar: (base: string) => Item | undefined): Item | undefined {
  const p = obras.get(id.slice(5).toUpperCase());
  if (!p || chaveObra(p.id) !== id) return;
  const base = buscar(p.id === 'F34' ? 'aljava_do_batedor' : modelos[p.categoria] ?? '');
  const raridade = raridades[p.grau - 1];
  const slotPadrao = tiposDePeca[p.slot];
  if (!base || !raridade || !slotPadrao) return;
  return {
    id, nome: p.nome, raridade, tipo: 'equipamento', slotPadrao, icone: base.icone,
    descricao: p.efeito, nivelMinimo: niveisDaObra[p.grau - 1] ?? 1, valorBase: custoDaObra[p.grau - 1] ?? 1,
    bonusAtributos: {}, bonusDefesa: p.slot > 0 ? p.grau : 0, efeitos: [], modificadores: [], dropavel: false,
    ensina: null, base: null, forma: null, elemento: null, ganchos: [], ...(base.arma && { arma: base.arma }),
    obra: p.id,
  };
}

export function idInscrito(base: string, marcas: Inscricao[]) {
  return 'sig_' + marcas.map(i => String(i.familia).padStart(2, '0') + String(i.grau)).join('') + '_' + base;
}

export function pecaInscrita(id: string, buscar: (base: string) => Item | undefined): Item | undefined {
  const m = /^sig_((?:[01]\d[1-5]){1,3})_(.+)$/.exec(id);
  if (!m?.[1] || !m[2] || m[2].includes('sig_') || id.length > 320) return;
  const base = buscar(m[2]);
  if (!base || base.tipo !== 'equipamento' || base.inscricoes) return;
  const linha = linhaDaPeca(base);
  const inscricoes: Inscricao[] = [];
  const titulos: string[] = [];
  for (let i = 0; i < m[1].length; i += 3) {
    const familia = Number(m[1].slice(i, i + 2));
    const grau = Number(m[1][i + 2]);
    const encanto = dados.familias[familia]?.encantos[linha];
    if (!encanto || (i && grau > 2) || inscricoes.some(s => s.familia === familia)) return;
    inscricoes.push({ familia, grau });
    titulos.push(encanto.nome + ' ' + (['I','II','III','IV','V'][grau - 1] ?? ''));
  }
  if (inscricoes.length > vagas(base)) return;
  return { ...base, id, inscricoes, baseInscrita: base.id, nome: base.nome + ' · ' + titulos.join(' · ') };
}
