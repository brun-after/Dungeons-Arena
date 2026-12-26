import type { Celula } from '../../core/comandos';
import type { EventoExtraordinario, EventoSimulacao } from '../../core/eventos-simulacao';
import { hashTexto } from '../../core/rng';
import type { Entidade } from '../../entities/entidade';
import type { Elemento } from '../elementos';
import type { DefinicaoHabilidade } from '../habilidades';
import type { MaterialNaMagia } from './catalogo';
import { doacoesDoPar } from './doacoes';
import { EXTRAORDINARIAS, type Extraordinaria } from './extraordinarias';
import { familiaDaParte, FAMILIAS, type Familia } from './fenomenos';
import { materiaisDaReceita, type Receita } from './receita';
import type { RegrasAlquimia } from './regras';

type Gesto = 'chuva' | 'nova' | 'explosao' | 'detonar' | 'leque' | 'prisao' | 'amarra' | 'marca' | 'maldicao';

// A família determina a regra de combate. Dentro dela, preservar o movimento
// da parte antes de a fusão substituir sua área e sua forma de entrega.
function gestoDaParte(d: DefinicaoHabilidade, familia: Familia): Gesto | undefined {
  const { nucleo, base } = d;
  if (familia === 'onda') {
    if (nucleo === 'chuva' || nucleo === 'nova' || nucleo === 'explosao' || nucleo === 'detonar') return nucleo;
    const assinatura = base.visual?.assinatura;
    if (base.entrega?.origem === 'ceu' || assinatura?.startsWith('chuva_') || assinatura === 'meteoro') return 'chuva';
    if (assinatura === 'nova_glacial') return 'nova';
    if (assinatura === 'marca_sombria') return 'marca';
    if (base.tipoArea === 'cone') return 'leque';
    if (base.tipoArea === 'ao_redor') return 'nova';
    return base.entrega?.permanencia === 'erupcao' ? 'detonar' : 'explosao';
  }
  if (familia === 'selo') {
    if (nucleo === 'prisao' || nucleo === 'amarra' || nucleo === 'marca' || nucleo === 'maldicao') return nucleo;
    if (base.efeitos.some(e => e.tipo === 'enraizado' || e.tipo === 'sem_movimento')) return 'prisao';
    return base.efeitos.some(e => e.tipo === 'marcado') ? 'marca' : 'maldicao';
  }
  return undefined;
}

/** A mesma composição é lida pela simulação, pela gravura e pelos dois palcos. */
export interface RitualVisual {
  familia: Familia;
  doacao: Familia;
  gesto?: Gesto;
  gestoDoado?: Gesto;
  aliados?: boolean;
  eco?: Familia;
  runa: Elemento;
  secundaria?: Elemento;
  semente: number;
  raiz?: boolean;
}

export interface Ritual extends RitualVisual {
  nome: string;
}

export function ampara(h: Pick<import('../habilidades').Habilidade, 'formulaDano' | 'politicaAlvo'>): boolean {
  return !h.formulaDano && (h.politicaAlvo === 'aliados' || h.politicaAlvo === 'aliado' || h.politicaAlvo === 'proprio');
}

/** Um só orçamento, mesmo que a habilidade original tenha uma salva, um canal ou vários pulsos. */
export function parametrosDoRitual(r: RegrasAlquimia['rituais'], ritual: RitualVisual, amparo: boolean) {
  const { familia, doacao, runa } = ritual;
  const forma = r.formas[familia];
  const aliados = amparo || runa === 'terra' || runa === 'vento' || runa === 'sagrado';
  const arco = doacao === 'fio' || runa === 'raio';
  const raio = forma.raio + (doacao === 'terreno' ? r.doacao.alcance : 0);
  const avisoMs = forma.avisoMs - (doacao === 'passo' ? r.doacao.rapidezMs : 0);
  const alvos = Math.min(r.limiteAlvos, forma.alvos + (doacao === 'onda' || arco ? 1 : 0));
  return { raio, avisoMs, alvos, aliados, arco, linha: familia === 'fio' || familia === 'passo' };
}

const RAIZES: Record<Elemento, string> = {
  fogo: 'Lenha de Sangue', terra: 'Sepultamento', gelo: 'Seiva de Vidro', raio: 'Sinapse',
  veneno: 'Parasita', sagrado: 'Árvore da Vida', psiquico: 'Olho Subterrâneo',
  vento: 'Raiz Peregrina', trevas: 'Floresta Faminta',
};

// Cada linha é uma silhueta. A coluna, na ordem das famílias, dá a função da segunda parte.
type Oito = readonly [string, string, string, string, string, string, string, string];
const FORMAS: Record<Familia, Oito> = {
  passo: ['Travessia', 'Espora', 'Cavalgada', 'Rastro', 'Pegada', 'Peregrinação', 'Escolta', 'Procissão'],
  dardo: ['Flecha Errante', 'Lança', 'Estilhaço', 'Arpão', 'Agulha', 'Cravo', 'Virote', 'Pena'],
  onda: ['Marcha', 'Chuva', 'Maré', 'Dobra', 'Repique', 'Abalo', 'Aurora', 'Lamento'],
  fio: ['Véu Errante', 'Farpão', 'Cascata', 'Rosário', 'Laço', 'Sutura', 'Trama', 'Cordão'],
  selo: ['Runa Andarilha', 'Ferrão', 'Mandala', 'Nó', 'Estigma', 'Lápide', 'Juramento', 'Olho'],
  terreno: ['Vereda', 'Espinheiro', 'Caldeira', 'Fenda', 'Sepulcro', 'Catedral', 'Baluarte', 'Jardim'],
  guarda: ['Manto', 'Pavês', 'Cúpula', 'Véu', 'Insígnia', 'Claustro', 'Égide', 'Relicário'],
  espirito: ['Romaria', 'Corvo', 'Coro', 'Sussurro', 'Oráculo', 'Vigia', 'Custódio', 'Arauto'],
};

const TITULOS: Record<Elemento, Oito> = {
  fogo: ['das Cinzas Reais', 'da Pira Rubra', 'do Sol Partido', 'da Forja Cega', 'do Braseiro', 'do Poente', 'do Último Carvão', 'da Estrela Caída'],
  gelo: ['do Mar Imóvel', 'da Lua Branca', 'da Geada', 'do Inverno Oco', 'do Norte Mudo', 'do Degelo', 'da Neve Negra', 'dos Lagos de Vidro'],
  raio: ['da Tempestade', 'do Céu Rasgado', 'do Sino de Cobre', 'do Trovão', 'do Firmamento', 'da Centelha', 'das Nuvens de Ouro', 'da Tormenta Azul'],
  veneno: ['da Rosa Pálida', 'das Cicutas', 'do Brejo Verde', 'da Peçonha', 'do Líquen', 'da Febre', 'do Pomar Amargo', 'das Víboras'],
  terra: ['dos Reis de Pedra', 'do Basalto', 'da Montanha Oca', 'do Vale Sepulto', 'das Sete Colinas', 'dos Ossos de Sal', 'da Pedreira', 'do Granito'],
  trevas: ['da Noite Sem Lua', 'dos Esquecidos', 'do Eclipse', 'da Vigília Negra', 'do Abismo', 'das Velas Mortas', 'da Hora Vazia', 'do Luto'],
  sagrado: ['do Altar Partido', 'dos Sete Votos', 'do Primeiro Dia', 'do Ouro Antigo', 'da Graça', 'da Luz Velada', 'do Sol Nascente', 'da Misericórdia'],
  psiquico: ['dos Sonhos Rotos', 'do Espelho Cego', 'da Insônia', 'da Memória', 'do Sono Lilás', 'das Mil Faces', 'do Delírio', 'da Segunda Visão'],
  vento: ['das Folhas', 'da Asa Partida', 'do Vendaval', 'dos Quatro Ventos', 'da Brisa Alta', 'das Torres Vazias', 'da Corrente Sul', 'dos Céus Livres'],
};

/** Na infusão, o ofício do material ocupa o lugar de doador. */
function oficio(m: MaterialNaMagia | undefined, familia: Familia): Familia {
  if (!m) return familia;
  if (m.saltos || m.entrega?.cadencia === 'feixe') return 'fio';
  if (m.perfura || m.entrega?.cadencia === 'salva') return 'dardo';
  if (m.entrega?.permanencia) return 'terreno';
  if (m.custoVidaPct) return 'espirito';
  if (m.efeitos.length || m.duracaoPct) return 'selo';
  if (m.recargaPct) return 'passo';
  if (m.custoPct) return 'guarda';
  return m.danoPct ? 'onda' : familia;
}

export function comporRitual(receita: Receita, defs: readonly DefinicaoHabilidade[], materiais: readonly MaterialNaMagia[],
  especial: Extraordinaria | undefined, raiz: boolean): Ritual | undefined {
  const [a, b, c] = defs;
  if (!a || !receita.runas.length) return undefined;
  const troca = b && doacoesDoPar(a, b).condutor === b.base.id;
  const [condutor, doador] = troca ? [b, a] : [a, b];
  const familia = familiaDaParte(condutor);
  const doacao = doador ? familiaDaParte(doador) : oficio(materiais[0], familia);
  const gesto = gestoDaParte(condutor, familia);
  const gestoDoado = doador && gestoDaParte(doador, doacao);
  const runas = [...receita.runas].sort();
  // Os encaixes são comutativos. Preferir a runa da assinatura, depois a do condutor ou do doador.
  const afinidade = [condutor.base.elemento, doador?.base.elemento, c?.base.elemento].find(e => e && runas.includes(e));
  const runa = especial ? EXTRAORDINARIAS[especial].runa : afinidade ?? runas[0];
  if (!runa) return undefined;
  const secundaria = runas.length > 1 ? runas[runas[0] === runa ? 1 : 0] : undefined;
  // A raridade, o rank e as tentativas nunca modificam o desenho nem gastam o RNG da partida.
  const semente = hashTexto([...receita.partes.slice(0, 2).sort(), ...receita.partes.slice(2),
    ...runas, ...[...materiaisDaReceita(receita)].sort()].join('/'));
  const forma = FORMAS[familia][FAMILIAS.indexOf(doacao)] ?? 'Relíquia';
  const epiteto = TITULOS[runa][semente % TITULOS[runa].length] ?? TITULOS[runa][0];
  const nome = especial ? EXTRAORDINARIAS[especial].nome : raiz ? RAIZES[runa] : forma + ' ' + epiteto;
  return { nome, familia, doacao, runa, semente, ...(secundaria && { secundaria }),
    ...(gesto && { gesto }), ...(gestoDoado && { gestoDoado }),
    ...(c && { eco: familiaDaParte(c) }), ...(raiz && { raiz: true }) };
}

export function sinalRitual(saida: EventoSimulacao[], tick: number, ator: Pick<Entidade, 'id'>, ritual: RitualVisual,
  fase: EventoExtraordinario['fase'], de: Celula, ate: Celula, duracaoMs: number, raio = 0, acaoId?: number, aliados = false): void {
  const { familia, doacao, runa, semente, eco, secundaria, raiz, gesto, gestoDoado } = ritual;
  saida.push({
    t: 'extraordinaria', tipo: 'procedural', tick, fonteId: ator.id, fase, duracaoMs, raio,
    ritual: { familia, doacao, runa, semente, ...(gesto && { gesto }), ...(gestoDoado && { gestoDoado }),
      ...(eco && { eco }), ...(secundaria && { secundaria }), ...(raiz && { raiz }), ...(aliados && { aliados }) },
    x: de.x, y: de.y, destinoX: ate.x, destinoY: ate.y, ...(acaoId !== undefined && { acaoId }),
    ...('id' in de && typeof de.id === 'string' && { origemId: de.id }),
    ...('id' in ate && typeof ate.id === 'string' && { destinoId: ate.id }),
  });
}
