// 02/12/2026. Uma reação entre duas famílias tem uma âncora, uma figura que evolui no tempo
// e uma consequência no alvo. O eco modifica a mesma reação. Tudo se reconstrói da receita.
import type { TipoDom } from './dons';
import type { Operacao } from './encontros';
import type { DefinicaoHabilidade } from '../habilidades';
import type { TipoEfeito } from '../registro-efeitos';

export const FAMILIAS = ['passo', 'dardo', 'onda', 'fio', 'selo', 'terreno', 'guarda', 'espirito'] as const;
export type Familia = typeof FAMILIAS[number];
const NUCLEOS: Readonly<Record<string, Familia>> = {
  investida: 'passo', recuo: 'passo', projetil: 'dardo', fragmentos: 'dardo', lance: 'dardo', rastro: 'dardo',
  explosao: 'onda', detonar: 'onda', nova: 'onda', chuva: 'onda', feixe: 'fio', fio: 'fio', cadeia: 'fio', circulo: 'fio',
  maldicao: 'selo', marca: 'selo', prisao: 'selo', amarra: 'selo', campo: 'terreno', muro: 'terreno', armadilha: 'terreno',
  escudo: 'guarda', cura: 'guarda', postura: 'guarda', grito: 'guarda', dreno: 'espirito', invocar: 'espirito',
};
export function familiaDaParte(d: DefinicaoHabilidade): Familia {
  const familia = d.nucleo && NUCLEOS[d.nucleo];
  if (familia) return familia;
  // Livros anteriores aos núcleos e habilidades por semente também têm uma função no combate.
  const h = d.base;
  const tem = (...tipos: TipoEfeito[]) => h.efeitos.some(e => tipos.includes(e.tipo));
  if (tem('avanco', 'passo_sombrio', 'teleporte') || h.papel === 'mobilidade') return 'passo';
  if (tem('invocar', 'invocar_temporario') || h.papel === 'invocacao') return 'espirito';
  if (tem('armadilha', 'campo_cura', 'campo_veneno', 'muralha_pedra')) return 'terreno';
  if (h.formulaCura || h.politicaAlvo === 'aliados' || h.politicaAlvo === 'aliado' || h.papel === 'defesa' || tem('escudo')) return 'guarda';
  if (h.tipoArea === 'linha' || h.saltos || h.entrega?.cadencia === 'feixe') return 'fio';
  if (h.politicaImpacto === 'projetil') return 'dardo';
  if (h.politicaImpacto === 'area') return 'onda';
  return h.formulaDano ? 'dardo' : h.politicaAlvo === 'proprio' ? 'guarda' : 'selo';
}

export type Ancora = 'mira' | 'travessia' | 'vigia' | 'corpo' | 'presa' | 'servo' | 'caça';
export type Figura = 'disco' | 'aro' | 'cruz' | 'diagonais' | 'trilho' | 'barra' | 'miolo' | 'asas';
export interface Fenomeno {
  nome: string;
  texto: string;
  ancora: Ancora;
  figuras: readonly Figura[];
  efeito: TipoEfeito | 'roubo_de_vida' | null;
  sustento: boolean;
  eco?: Familia;
  operacao?: Operacao;
  traco?: Traco;
  /** Marco 59 (D-214): nasceu de uma doação; a própria história já conta o caminho e a chegada. */
  doado?: boolean;
  dom?: TipoDom;
}
// Marco 59 (06/12/2026, D-214): a matriz dos 36 encontros entre famílias saiu: o par é uma doação (doacoes.ts).

export const ECOS: Record<Familia, string> = {
  passo: 'O eco leva a reação no seu corpo até o pouso. Se a magia já viaja, o impulso alarga o impacto.',
  dardo: 'O eco prolonga a figura com uma ponta além do centro.',
  onda: 'O eco alarga a figura em uma célula.',
  fio: 'O eco costura a linha entre origem e centro. Um trilho já existente ganha dois fios laterais.',
  selo: 'O eco enraíza os inimigos atingidos.',
  terreno: 'O eco grava o último pulso no chão para quem entrar depois.',
  guarda: 'O eco tece proteção para aliados nas células atingidas.',
  espirito: 'O eco devolve parte da vida retirada dos inimigos.',
};

export const TEXTO_TRACO = {
  lascas: 'A quebra da figura espalha lascas nos quatro cantos.',
  ponta: 'A ponta alcança também quem está logo atrás da figura.',
  sulco: 'O último pulso grava no chão um sulco que fere quem entrar depois.',
  queda: 'Uma sombra anuncia a queda do primeiro pulso na mira.',
  dilatacao: 'A última onda se abre uma célula além da borda.',
  detonacao: 'Um inimigo já marcado sofre a detonação da marca e a perde.',
  parede: 'No fim, os fragmentos se fincam numa barreira onde há espaço.',
  vinculo: 'A pressão da figura enraíza os inimigos que ela alcança.',
  sifao: 'Parte da vida retirada volta ao conjurador.',
  salto: 'A carga escapa para um inimigo fora da figura.',
  filamento: 'O filamento alcança também a linha entre origem e centro.',
};
export type Traco = keyof typeof TEXTO_TRACO;
export function historiaDoFenomeno(f: Fenomeno): string {
  return [f.texto, f.traco && !f.doado && TEXTO_TRACO[f.traco], f.eco && ECOS[f.eco]].filter(Boolean).join(' ');
}
