// 02/12/2026. Uma reação entre duas famílias tem uma âncora, uma figura que evolui no tempo
// e uma consequência no alvo. O eco modifica a mesma reação. Tudo se reconstrói da receita.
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
}
function f(nome: string, texto: string, ancora: Ancora, figuras: Figura[], efeito: TipoEfeito | 'roubo_de_vida' | null = null, sustento = false): Fenomeno {
  return { nome, texto, ancora, figuras, efeito, sustento };
}
// Cada linha começa na diagonal da matriz simétrica. Trocar as pontas conserva o gesto e pode mudar a matéria.
const PARES: Record<Familia, Partial<Record<Familia, Fenomeno>>> = {
  passo: {
    passo: f('Passo da Tesoura', 'O corpo corta o espaço. Duas asas se fecham atrás dele e o corte termina no pouso.', 'travessia', ['asas', 'disco'], 'sangrando'),
    dardo: f('Agulha de Horizonte', 'O corpo vira a ponta de uma agulha. Ao pousar, costura a linha percorrida e expõe quem ficou no fio.', 'travessia', ['trilho'], 'exposto'),
    onda: f('Corpo de Cometa', 'Seu corpo assume a matéria da magia durante o avanço. Ao retomar a forma, libera o impacto ao redor da chegada.', 'travessia', ['disco']),
    fio: f('Corda de Arco', 'O avanço estica um fio entre partida e pouso. Quando a corda estala, atinge a linha e depois as laterais do pouso.', 'travessia', ['trilho', 'barra'], 'eletrizado'),
    selo: f('Sinete do Mensageiro', 'Você leva o selo no corpo. No pouso ele se imprime no chão e fecha uma prisão das bordas para o centro.', 'travessia', ['aro', 'disco'], 'enraizado'),
    terreno: f('Sulco de Arrasto', 'O corpo abre um sulco. A trilha só morde depois da passagem e prende quem ficou nela.', 'travessia', ['trilho'], 'enraizado'),
    guarda: f('Arca Peregrina', 'Você transporta uma redoma até o pouso. Ela protege os aliados que recebem a arca e repele os inimigos.', 'travessia', ['disco'], 'empurrao', true),
    espirito: f('Travessia do Barqueiro', 'Você cruza em forma de alma. O pedágio cobrado dos inimigos na chegada volta como vida.', 'travessia', ['disco'], 'roubo_de_vida'),
  },
  dardo: {
    dardo: f('Tesoura de Vidro', 'Duas lâminas riscam diagonais na mira. O segundo corte fecha a tesoura sobre o centro.', 'mira', ['diagonais', 'miolo'], 'sangrando'),
    onda: f('Estrela de Impacto', 'Uma semente cai na mira. A casca estoura em quatro raios e o caroço explode por último.', 'mira', ['cruz', 'miolo']),
    fio: f('Arpão de Tear', 'Um fio atravessa a distância até a presa. Uma farpa transversal se abre onde ela estiver no segundo pulso.', 'presa', ['trilho', 'barra'], 'sem_movimento'),
    selo: f('Olho de Agulha', 'Um olho acompanha a presa e fecha a pupila sobre ela. Quem estiver na borda pode escapar antes da contração.', 'presa', ['aro', 'miolo'], 'marcado'),
    terreno: f('Espinheiro de Emboscada', 'Uma estaca espera um inimigo pisar perto da mira. O disparador abre duas fileiras cruzadas de espinhos.', 'vigia', ['cruz', 'diagonais'], 'sangrando'),
    guarda: f('Vitral Partido', 'Um vitral se arma na mira. Seus cacos cortam as diagonais e revestem os aliados na mesma figura.', 'mira', ['diagonais'], 'exposto', true),
    espirito: f('Dente Farejador', 'Um dente espectral fareja a presa mais próxima da mira. A mordida muda de centro se outra presa se aproximar.', 'caça', ['miolo', 'cruz'], 'roubo_de_vida'),
  },
  onda: {
    onda: f('Caldeira Oca', 'O chão cede primeiro na borda da caldeira. A pressão escapa pelo centro no segundo pulso.', 'mira', ['aro', 'disco'], 'empurrao'),
    fio: f('Rosácea de Trovão', 'Uma descarga desenha uma cruz. O segundo pulso gira os braços para atingir as diagonais.', 'mira', ['cruz', 'diagonais'], 'eletrizado'),
    selo: f('Pupila do Vazio', 'Uma íris acompanha a presa e contrai o anel até apagar a visão no centro.', 'presa', ['aro', 'disco'], 'cego'),
    terreno: f('Caldeira de Pressão', 'Uma caldeira enterrada espera peso inimigo. Ao disparar, o chão rompe do miolo para a borda.', 'vigia', ['miolo', 'disco', 'aro'], 'atordoar'),
    guarda: f('Sino de Abrigo', 'Você vira o badalo de uma redoma móvel. Cada badalada protege aliados e afasta inimigos em torno de você.', 'corpo', ['disco', 'aro'], 'empurrao', true),
    espirito: f('Boca do Abismo', 'A sombra de um servo, ou a mira se você estiver só, abre uma boca que morde a borda e suga a vida no interior.', 'servo', ['aro', 'disco'], 'roubo_de_vida'),
  },
  fio: {
    fio: f('Nó de Refração', 'O nó corre até a mira, abre uma barra transversal e se rompe no ponto de encontro.', 'mira', ['trilho', 'barra', 'miolo'], 'exposto'),
    selo: f('Fio de Marionete', 'Um fio segue a presa. Ao esticar, imobiliza quem cruza a linha entre ela e a partida.', 'presa', ['trilho', 'trilho'], 'enraizado'),
    terreno: f('Cerca de Indução', 'A proximidade de um inimigo liga os polos da cerca. A descarga varre uma barra e volta pela linha de alimentação.', 'vigia', ['barra', 'trilho'], 'eletrizado'),
    guarda: f('Aurora de Bolso', 'Um arco móvel sai do seu corpo. Os braços alternam entre cruz e diagonais, protegendo aliados e expondo inimigos.', 'corpo', ['cruz', 'diagonais'], 'exposto', true),
    espirito: f('Cordão de Prata', 'Um servo ancora a ponta de um cordão vital. A vida dos inimigos sobre o fio retorna a você. Sem servo, a ponta fica na mira.', 'servo', ['trilho'], 'roubo_de_vida'),
  },
  selo: {
    selo: f('Fecho de Pálpebras', 'Duas pálpebras se fecham sobre a presa. A barra que a segue se transforma num ponto de silêncio.', 'presa', ['barra', 'miolo'], 'silenciar'),
    terreno: f('Mandíbula Enterrada', 'Um selo espera um inimigo entrar. Duas mandíbulas se fecham pelas diagonais e prendem o centro.', 'vigia', ['diagonais', 'miolo'], 'enraizado'),
    guarda: f('Olho da Sentinela', 'Um olho vigia a mira. Ao perceber um inimigo, cega quem estiver no disco e abriga os aliados dentro dele.', 'vigia', ['disco'], 'cego', true),
    espirito: f('Carrapato Astral', 'Um parasita acompanha a presa. Primeiro se fixa no centro, depois drena quem estiver junto dela.', 'presa', ['miolo', 'disco'], 'roubo_de_vida'),
  },
  terreno: {
    terreno: f('Jardim de Dentes', 'O primeiro intruso acorda o jardim. Os dentes brotam em cruz e depois na borda do canteiro.', 'vigia', ['cruz', 'aro'], 'atolado'),
    guarda: f('Porta do Refúgio', 'Uma soleira espera o primeiro intruso. A porta repele quem a cruza enquanto ampara os aliados ao longo da barra.', 'vigia', ['barra', 'disco'], 'empurrao', true),
    espirito: f('Ninho de Fomes', 'Um ninho libera bocas que procuram o inimigo mais próximo da mira a cada mordida e devolvem vida.', 'caça', ['miolo', 'diagonais', 'miolo'], 'roubo_de_vida'),
  },
  guarda: {
    guarda: f('Casulo de Vigília', 'Um casulo acompanha você. A primeira camada protege quem está por perto e a segunda se abre para os aliados na borda.', 'corpo', ['disco', 'aro'], null, true),
    espirito: f('Fanal das Almas', 'Um servo sustenta um farol de abrigo. Sua luz ampara aliados no disco e drena os inimigos. Sem servo, o farol nasce na mira.', 'servo', ['disco'], 'roubo_de_vida', true),
  },
  espirito: { espirito: f('Cardume do Além', 'Um cardume ronda a mira. A cada mordida procura novamente a presa mais próxima e devolve vida ao conjurador.', 'caça', ['miolo', 'aro', 'disco'], 'roubo_de_vida') },
};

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

export function encontro(a: Familia, b: Familia): Fenomeno {
  const desenho = PARES[a][b] ?? PARES[b][a];
  if (!desenho) throw new Error(`Encontro ausente: ${a} × ${b}`);
  return desenho;
}

// O núcleo que dá forma tem uma propriedade física mesmo quando compartilha a família com outro.
const TRACOS: Readonly<Record<string, Traco>> = {
  fragmentos: 'lascas', lance: 'ponta', rastro: 'sulco', chuva: 'queda',
  nova: 'dilatacao', detonar: 'detonacao', muro: 'parede', amarra: 'vinculo', dreno: 'sifao',
  cadeia: 'salto', fio: 'filamento', grito: 'dilatacao', armadilha: 'sulco', prisao: 'vinculo',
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
export const tracoDe = (a: DefinicaoHabilidade, b: DefinicaoHabilidade): Traco | undefined =>
  TRACOS[b.nucleo ?? ''] ?? TRACOS[a.nucleo ?? ''];

export function historiaDoFenomeno(f: Fenomeno): string {
  return [f.texto, f.traco && TEXTO_TRACO[f.traco], f.eco && ECOS[f.eco]].filter(Boolean).join(' ');
}
