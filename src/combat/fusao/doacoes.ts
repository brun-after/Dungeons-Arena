// A fusão pela doação (marco 59, 06/12/2026, D-214). Não se somam duas skills: uma conduz (dá o quadro da animação e do
// comportamento: o corpo que avança, a peça que voa, o fio, a onda, o selo, o terreno, a guarda ou o espírito) e a outra
// doa só as partes que cabem nesse quadro (o que veste o corpo, o que fica no caminho, o que acontece na chegada, o que
// pega no alvo, o que volta a quem lançou). Os tipos seguem o Grimório da Alquimia: cada núcleo tem o quadro da família
// dele e o que oferece. Skills parecidas doam parecido, trocando só a matéria (o elemento) e o que aparece na chegada.
// Ex.: Clarão + Investida — a Investida conduz (o corpo que avança); o Clarão doa a luz que veste o corpo e o clarão da
// chegada: a Passagem do Alvorecer. Com outra explosão, a mesma passagem vem vestida de outra matéria.

import type { Elemento } from '../elementos';
import type { DefinicaoHabilidade } from '../habilidades';
import type { TipoEfeito } from '../registro-efeitos';
import { familiaDaParte, type Ancora, type Familia, type Fenomeno, type Figura, type Traco } from './fenomenos';

/** As partes de um quadro que podem ser doadas. */
export const LUGARES = ['corpo', 'caminho', 'chegada', 'alvo', 'retorno'] as const;
export type Lugar = (typeof LUGARES)[number];

/** O que veste o corpo (de quem avança ou da peça que voa). */
type Corpo = 'materia' | 'redoma' | 'alma' | 'impulso';

interface Oferta {
  corpo?: Corpo;
  caminho?: Traco;
  chegada?: { figura?: Figura; traco?: Traco };
  alvo?: TipoEfeito;
  retorno?: 'vida';
}

interface Quadro {
  ancora: Ancora;
  figuras: readonly Figura[];
  /** Quem conduz: o de maior peso no par (empate: o primeiro da receita). */
  peso: number;
  /** Na ordem em que o quadro aceita as doações (no máximo duas entram). */
  recebe: readonly Lugar[];
  /** O que o quadro já traz por si (a guarda protege; o espírito devolve vida). */
  sustento?: boolean;
  efeito?: 'roubo_de_vida';
  /** Como a história chama o que avança ou voa neste quadro. */
  corpo: string;
  texto: string;
}

const QUADROS: Readonly<Record<Familia, Quadro>> = {
  passo: { ancora: 'travessia', figuras: ['disco'], peso: 8, recebe: ['corpo', 'chegada', 'caminho', 'alvo', 'retorno'], corpo: 'o seu corpo', texto: 'Você avança até a mira e a magia acontece onde o corpo volta a tomar forma.' },
  espirito: { ancora: 'caça', figuras: ['miolo', 'miolo'], peso: 6, recebe: ['chegada', 'alvo', 'corpo', 'caminho'], efeito: 'roubo_de_vida', corpo: 'o espírito', texto: 'Um espírito fareja a presa mais perto da mira e morde duas vezes, devolvendo vida a você.' },
  terreno: { ancora: 'vigia', figuras: ['cruz'], peso: 5, recebe: ['chegada', 'alvo', 'caminho', 'retorno'], corpo: 'a armadilha', texto: 'A magia se enterra na mira e espera um inimigo pisar perto.' },
  selo: { ancora: 'presa', figuras: ['aro', 'miolo'], peso: 4, recebe: ['chegada', 'retorno', 'caminho', 'corpo'], corpo: 'o selo', texto: 'Um selo segue a presa e se fecha da borda para o centro.' },
  fio: { ancora: 'mira', figuras: ['trilho', 'barra'], peso: 3, recebe: ['corpo', 'chegada', 'alvo', 'retorno'], corpo: 'o fio', texto: 'Um fio corre de você até a mira e se abre de lado na ponta.' },
  dardo: { ancora: 'mira', figuras: ['miolo'], peso: 2, recebe: ['corpo', 'caminho', 'chegada', 'alvo', 'retorno'], corpo: 'a peça que voa', texto: 'Uma peça voa até a mira e acerta o centro.' },
  guarda: { ancora: 'corpo', figuras: ['disco', 'aro'], peso: 1, recebe: ['chegada', 'alvo', 'retorno', 'caminho'], sustento: true, corpo: 'a redoma', texto: 'Uma redoma se fecha em volta de você e ampara os aliados perto.' },
  onda: { ancora: 'mira', figuras: ['disco'], peso: 0, recebe: ['corpo', 'chegada', 'alvo', 'retorno'], corpo: 'a onda', texto: 'A magia estoura na mira.' },
};

/** O que cada núcleo oferece quando é ele quem doa, e como se chama quando é ele quem conduz. */
const OFERTAS: Readonly<Record<string, { nome: string; doa: Oferta }>> = {
  investida: { nome: 'Passagem', doa: { corpo: 'impulso', caminho: 'sulco' } },
  recuo: { nome: 'Retirada', doa: { corpo: 'impulso', chegada: { figura: 'aro' }, alvo: 'empurrao' } },
  projetil: { nome: 'Dardo', doa: { caminho: 'ponta', chegada: { figura: 'miolo' } } },
  fragmentos: { nome: 'Estilhaço', doa: { caminho: 'lascas', chegada: { figura: 'diagonais', traco: 'lascas' } } },
  lance: { nome: 'Lança', doa: { caminho: 'ponta', chegada: { figura: 'miolo' }, alvo: 'exposto' } },
  rastro: { nome: 'Rastro', doa: { caminho: 'sulco', chegada: { figura: 'trilho' } } },
  explosao: { nome: 'Caldeira', doa: { corpo: 'materia', chegada: { figura: 'disco' } } },
  detonar: { nome: 'Detonação', doa: { corpo: 'materia', chegada: { figura: 'miolo', traco: 'detonacao' } } },
  nova: { nome: 'Coroa', doa: { corpo: 'materia', chegada: { figura: 'aro', traco: 'dilatacao' } } },
  chuva: { nome: 'Chuva', doa: { corpo: 'materia', chegada: { figura: 'disco', traco: 'queda' } } },
  feixe: { nome: 'Raio', doa: { corpo: 'materia', caminho: 'filamento', chegada: { figura: 'barra' } } },
  fio: { nome: 'Fio', doa: { caminho: 'filamento', alvo: 'sem_movimento' } },
  cadeia: { nome: 'Corrente', doa: { caminho: 'salto', chegada: { figura: 'cruz' }, alvo: 'eletrizado' } },
  circulo: { nome: 'Círculo', doa: { corpo: 'materia', chegada: { figura: 'aro' } } },
  maldicao: { nome: 'Maldição', doa: { alvo: 'marcado', chegada: { figura: 'aro' } } },
  marca: { nome: 'Marca', doa: { alvo: 'marcado', chegada: { figura: 'miolo' } } },
  prisao: { nome: 'Prisão', doa: { alvo: 'enraizado', chegada: { figura: 'aro', traco: 'vinculo' } } },
  amarra: { nome: 'Amarra', doa: { alvo: 'sem_movimento', caminho: 'vinculo' } },
  campo: { nome: 'Campo', doa: { caminho: 'sulco', chegada: { figura: 'disco' }, alvo: 'atolado' } },
  muro: { nome: 'Muralha', doa: { chegada: { figura: 'barra', traco: 'parede' } } },
  armadilha: { nome: 'Armadilha', doa: { caminho: 'sulco', alvo: 'enraizado' } },
  escudo: { nome: 'Égide', doa: { corpo: 'redoma' } },
  cura: { nome: 'Bálsamo', doa: { corpo: 'redoma', chegada: { figura: 'disco' } } },
  postura: { nome: 'Postura', doa: { corpo: 'redoma', caminho: 'sulco' } },
  grito: { nome: 'Brado', doa: { chegada: { figura: 'aro', traco: 'dilatacao' }, alvo: 'aterrorizado' } },
  dreno: { nome: 'Sifão', doa: { corpo: 'alma', retorno: 'vida' } },
  invocar: { nome: 'Chamado', doa: { corpo: 'alma', chegada: { figura: 'miolo' }, retorno: 'vida' } },
};

/** O que cada família oferece quando a parte não tem núcleo (livros antigos, skills por semente). */
const OFERTA_DA_FAMILIA: Readonly<Record<Familia, string>> = {
  passo: 'investida', dardo: 'projetil', onda: 'explosao', fio: 'feixe', selo: 'maldicao', terreno: 'campo', guarda: 'cura', espirito: 'dreno',
};

/** O epíteto da matéria doada (o elemento de quem doa). */
const EPITETO: Readonly<Record<Elemento | 'fisico', string>> = {
  fisico: 'do Aço', fogo: 'da Brasa', gelo: 'da Geada', raio: 'do Trovão', veneno: 'da Peste', terra: 'da Rocha',
  trevas: 'da Noite', sagrado: 'do Alvorecer', psiquico: 'da Mente', vento: 'do Vendaval',
};

const MATERIA: Readonly<Record<Elemento | 'fisico', string>> = {
  fisico: 'aço', fogo: 'brasa', gelo: 'geada', raio: 'trovão', veneno: 'peste', terra: 'rocha', trevas: 'sombra', sagrado: 'luz',
  psiquico: 'pensamento', vento: 'vendaval',
};

const NO_ALVO: Partial<Record<TipoEfeito, string>> = {
  empurrao: 'o empurrão', exposto: 'a exposição', eletrizado: 'a carga elétrica', marcado: 'a marca', enraizado: 'as raízes',
  sem_movimento: 'a amarra', atolado: 'o atoleiro', aterrorizado: 'o medo',
};

const nucleoDe = (d: DefinicaoHabilidade): string => (d.nucleo && OFERTAS[d.nucleo] ? d.nucleo : OFERTA_DA_FAMILIA[familiaDaParte(d)]);

/** As frases de cada doação, com quem doa e o que conduz. */
function frase(lugar: Lugar, o: Oferta, doador: string, quadro: Quadro, materia: string): string {
  switch (lugar) {
    case 'corpo':
      return o.corpo === 'materia' ? `${doador} veste ${quadro.corpo} de ${materia}.`
        : o.corpo === 'redoma' ? `${doador} cobre ${quadro.corpo} de proteção, e os aliados no caminho dela ganham escudo.`
          : o.corpo === 'alma' ? `${doador} dá a ${quadro.corpo} uma fome de alma: a vida tirada volta a você.`
            : `${doador} dá impulso a ${quadro.corpo}: o impacto se alarga.`;
    case 'caminho': return `${doador} deixa no caminho ${o.caminho === 'sulco' ? 'um sulco que morde quem entra depois' : o.caminho === 'filamento' ? 'um fio que fere a linha toda' : o.caminho === 'salto' ? 'uma carga que salta para um inimigo de fora' : o.caminho === 'vinculo' ? 'uma pressão que enraíza' : o.caminho === 'lascas' ? 'lascas que cortam os cantos' : 'uma ponta que fere quem está logo atrás'}.`;
    case 'chegada': return `${doador} dá a chegada: ${o.chegada?.traco === 'queda' ? 'uma sombra anuncia e a magia cai do alto' : o.chegada?.traco === 'detonacao' ? 'a marca de quem já estava marcado detona' : o.chegada?.traco === 'parede' ? 'os restos se fincam numa barreira' : o.chegada?.traco === 'dilatacao' ? 'a última onda se abre além da borda' : o.chegada?.traco === 'lascas' ? 'a figura quebra em lascas' : o.chegada?.traco === 'vinculo' ? 'um anel que aperta e enraíza' : 'o estouro da magia dele'}.`;
    case 'alvo': return `${doador} deixa no alvo ${o.alvo ? (NO_ALVO[o.alvo] ?? 'o efeito dele') : 'o efeito dele'}.`;
    case 'retorno': return `${doador} faz a vida tirada voltar a você.`;
  }
}

/**
 * O fenômeno do par pela doação: quem conduz, o que o outro doa (no máximo duas partes, na ordem do quadro), o nome
 * (o do quadro de quem conduz e o epíteto da matéria de quem doa) e a história contada pelas doações.
 */
export function fenomenoDoPar(a: DefinicaoHabilidade, b: DefinicaoHabilidade): { fenomeno: Fenomeno; elementoDoCorpo?: Elemento | 'fisico' } {
  const fa = familiaDaParte(a);
  const fb = familiaDaParte(b);
  const [condutor, doador, fc] = QUADROS[fb].peso > QUADROS[fa].peso ? [b, a, fb] as const : [a, b, fa] as const;
  const quadro = QUADROS[fc];
  const oferta = OFERTAS[nucleoDe(doador)]?.doa ?? {};
  const doacoes = quadro.recebe.filter((l) => oferta[l] !== undefined).slice(0, 2);
  const elDoador = doador.base.elemento ?? 'fisico';
  const figuras = [...quadro.figuras];
  let traco: Traco | undefined;
  let efeito: Fenomeno['efeito'] = quadro.efeito ?? null;
  let sustento = !!quadro.sustento;
  let elementoDoCorpo: Elemento | 'fisico' | undefined;
  for (const l of doacoes) {
    if (l === 'chegada') {
      const fig = oferta.chegada?.figura;
      if (fig && figuras.at(-1) !== fig) figuras.push(fig);
      traco ??= oferta.chegada?.traco;
    } else if (l === 'caminho') traco = oferta.caminho;
    else if (l === 'alvo') efeito = oferta.alvo ?? efeito;
    else if (l === 'retorno') { if (efeito === null) efeito = 'roubo_de_vida'; else traco ??= 'sifao'; }
    else if (oferta.corpo === 'materia') elementoDoCorpo = elDoador;
    else if (oferta.corpo === 'redoma') sustento = true;
    else if (oferta.corpo === 'alma') { if (efeito === null) efeito = 'roubo_de_vida'; else traco ??= 'sifao'; }
    else traco ??= 'dilatacao';
  }
  const nome = `${OFERTAS[nucleoDe(condutor)]?.nome ?? condutor.base.nome} ${EPITETO[elDoador]}`;
  const texto = [quadro.texto, ...doacoes.map((l) => frase(l, oferta, doador.base.nome, quadro, MATERIA[elDoador]))].join(' ');
  return { fenomeno: { nome, texto, ancora: quadro.ancora, figuras, efeito, sustento, doado: true, ...(traco && { traco }) }, ...(elementoDoCorpo && { elementoDoCorpo }) };
}

/** As doações do par, para a prévia da bancada e o caderno (quem conduz, quem doa e em que partes). */
export function doacoesDoPar(a: DefinicaoHabilidade, b: DefinicaoHabilidade): { condutor: string; doador: string; lugares: Lugar[] } {
  const fa = familiaDaParte(a);
  const fb = familiaDaParte(b);
  const [condutor, doador, fc] = QUADROS[fb].peso > QUADROS[fa].peso ? [b, a, fb] as const : [a, b, fa] as const;
  const oferta = OFERTAS[nucleoDe(doador)]?.doa ?? {};
  return { condutor: condutor.base.id, doador: doador.base.id, lugares: QUADROS[fc].recebe.filter((l) => oferta[l] !== undefined).slice(0, 2) };
}
