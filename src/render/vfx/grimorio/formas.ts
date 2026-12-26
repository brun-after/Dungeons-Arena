import { GESTOS } from './gestos';
import type { PontaElemental } from '../../../progression/vinculo';
import { identidade, type Identidade } from './identidade';
import { arte, type Arte } from './arte';
// As sete escolhas descrevem o que desenhar, não são instruções para resolver o golpe.
// A rota física, o alvo, as células e o instante de cada acerto vêm da simulação.
import { CADENCIAS, CORPOS, MARCAS, ORIGENS, PERMANENCIAS, SENTIDOS, TRAJETORIAS, type Entrega } from '../../../combat/entrega/tipos';
import type { Habilidade } from '../../../combat/habilidades';
import type { TexturaRica } from '../texturas';
import { RECEITAS } from './receitas';

export const EIXOS = {
  origem: [...ORIGENS, 'selo'],
  trajetoria: [...TRAJETORIAS, 'varredura', 'radial', 'ricochete', 'perseguicao'],
  cadencia: CADENCIAS,
  marca: MARCAS,
  permanencia: [...PERMANENCIAS, 'revestimento'],
  sentido: SENTIDOS,
  corpo: CORPOS,
} as const;

export type Forma = { [K in keyof typeof EIXOS]: (typeof EIXOS)[K][number] } & {
  /** A direção da única trajetória radial. */
  contrair?: boolean;
  circulos?: number;
  visual?: Arte;
  escala?: number;
  giro?: boolean;
  gesto?: NonNullable<(typeof GESTOS)[string]>;
  tumulo?: boolean;
  identidade?: Identidade;
  textura: TexturaRica;
};

export const MATERIA = {
  fisico: 'lamina', fogo: 'brasa', gelo: 'gelo', terra: 'rocha', raio: 'cintilar',
  vento: 'pena', psiquico: 'olho', sagrado: 'clarao', trevas: 'espectro', veneno: 'gota_viva',
} as const;

/** A silhueta acompanha o elemento resolvido (inclusive runas), preservando os símbolos das armas. */
export function materia(h: Habilidade, f: Forma): TexturaRica {
  return h.runa ? MATERIA[h.runa] : f.textura;
}

function deduzir(h: Habilidade): Forma {
  const v = h.variacao;
  const area = h.tipoArea;
  const protege = h.efeitos.some(e => e.tipo === 'escudo' || e.tipo === 'intercepta');
  const puxa = h.efeitos.some(e => e.tipo === 'puxao');
  const corta = h.tipoAtaque === 'fisico' && (h.politicaImpacto === 'contato' || area === 'cone');
  const textura = MATERIA[h.elemento ?? 'fisico'];
  return {
    visual: arte(protege ? 'casca' : puxa ? 'prisao' : area === 'cone' ? 'cone' :
      area === 'ao_redor' ? 'anel' : area === 'linha' ? 'linha' : area === 'quadrado' ? 'area' : 'ponta', h.elemento ?? 'fisico'),
    origem: h.circulo ? 'selo' : area === 'quadrado' ? 'sob_alvo' : 'mao',
    trajetoria: v?.guiado ? 'perseguicao' : v?.ricocheteParede || v?.ricochetes ? 'ricochete' :
      v?.porCima ? 'parabola' : v?.orbita ? 'orbita' : puxa || area === 'ao_redor' ? 'radial' :
        corta ? 'varredura' : 'reta',
    ...(puxa && !v ? { contrair: true } : {}),
    cadencia: v?.multiplos?.recuo ? 'salva' : 'golpe',
    marca: v?.rastro ? 'trilha' : 'nenhuma',
    permanencia: protege ? 'revestimento' : 'nenhuma',
    sentido: 'ida', corpo: v?.estilhacos ? 'graos' : 'medio', textura,
  };
}

function misturar(h: Habilidade): Forma {
  const f = h.fenomeno;
  const base = deduzir(h);
  if (!f) return base;
  const viaja = f.ancora === 'travessia' || f.eco === 'passo';
  const fecha = f.ancora === 'presa' || f.traco === 'vinculo';
  const desenho = f.figuras[0];
  const chuva = f.traco === 'queda';
  const guarda = f.sustento || f.eco === 'guarda';
  const fio = desenho === 'trilho' || f.traco === 'filamento' || f.operacao === 'prisma';
  return {
    origem: chuva ? 'ceu' : viaja ? 'mao' : f.ancora === 'vigia' ? 'selo' :
      fio ? 'circulos_frente' : f.ancora === 'presa' ? 'sob_alvo' : 'mao',
    trajetoria: viaja || fio || chuva ? 'reta' : f.ancora === 'caça' ? 'perseguicao' :
      f.operacao === 'moinho' ? 'varredura' : desenho === 'asas' ? 'convergente' :
        desenho === 'aro' && !fecha ? 'orbita' : 'radial',
    ...(!viaja && !fio && !chuva && fecha ? { contrair: true } : {}),
    cadencia: fio ? 'feixe' : 'golpe',
    marca: f.traco === 'sulco' || f.eco === 'terreno' ? 'trilha' : 'nenhuma',
    permanencia: guarda ? 'revestimento' : 'nenhuma',
    sentido: f.ancora === 'servo' ? 'invocacao_alvo' : 'ida',
    corpo: f.traco === 'lascas' || chuva ? 'graos' : f.traco === 'dilatacao' ? 'grande' : 'medio',
    visual: arte(guarda ? 'casca' : fecha ? 'prisao' : desenho === 'aro' ? 'anel' :
      f.traco === 'parede' ? 'parede' : fio ? 'linha' : 'area', h.elemento ?? 'fisico',
      h.elementosFusao?.find(el => el !== h.elemento), ...(chuva ? ['chuva' as const] : [])),
    textura: base.textura,
  };
}

/** Tanto a chave da skill quanto o movimento de classe podem carregar a matéria. */
export function comMateria(f: Forma, elemento: PontaElemental): Forma {
  if (!f.visual) return f;
  const troca = f.visual.tinta !== elemento;
  const visual = { ...f.visual, tinta: elemento };
  if (troca || elemento === 'raio') delete visual.reflexo;
  return { ...f, textura: troca ? MATERIA[elemento] : f.textura, visual };
}

const cache = new WeakMap<Habilidade, Forma>();

/** A receita veste a trajetória física. O voo é amostrado em pontoEm. */
export function formaDe(h: Habilidade): Forma {
  const anterior = cache.get(h);
  if (anterior) return anterior;
  // D-251 (26/12/2026): o golpe da arma na mão do Arqueiro segue a receita do golpe de onde veio.
  const id = h.arremesso?.de ?? h.id;
  const autoral = Object.hasOwn(RECEITAS, id) ? RECEITAS[id] : undefined;
  const receita = h.fenomeno ? misturar(h) : autoral ?? deduzir(h);
  const e: Entrega | undefined = h.entrega;
  let forma = receita;
  if (e) {
    // Entregas vindas de material ou de livro por semente podem mudar qualquer eixo.
    // Conserve a ornamentação de entrada só para as fichas autorais.
    const fixa = !!autoral && !h.fenomeno;
    forma = {
      ...receita, ...(e.circulos ? { circulos: e.circulos } : {}),
      origem: fixa && e.sentido === 'ida' && e.origem === 'mao' ? receita.origem : e.origem,
      trajetoria: fixa && e.trajetoria === 'reta' ? receita.trajetoria : e.trajetoria,
      cadencia: e.cadencia, sentido: e.sentido, corpo: fixa ? receita.corpo : e.corpo,
      marca: e.marca, permanencia: e.permanencia === 'nenhuma' && fixa ? receita.permanencia : e.permanencia,
    };
  }
  if (forma.trajetoria !== 'radial' && forma.contrair) {
    forma = { ...forma };
    delete forma.contrair;
  }
  if (h.escalaVisual > 1 || h.tags.includes('ultimate') || h.raridadeFusao) {
    forma = { ...forma, escala: Math.min(1.65, Math.max(1, h.escalaVisual) + (h.tags.includes('ultimate') ? 0.26 : 0) + (h.raridadeFusao ?? 0) * 0.12) };
  }
  // O elemento compilado governa o corpo, o rastro e a resolução.
  // O visual de uma fusão já inclui os ingredientes da liga.
  const elemento = h.runa ?? h.elemento;
  if (elemento && !h.fenomeno) forma = comMateria(forma, elemento);
  if (h.id === 'redemoinho') forma = { ...forma, giro: true };
  if (h.id === 'prisao_gelo') forma = { ...forma, tumulo: true };
  const gesto = GESTOS[h.id];
  if (gesto) forma = { ...forma, gesto };
  const desenho = identidade(h);
  if (desenho) forma = { ...forma, identidade: desenho };
  cache.set(h, forma);
  return forma;
}
