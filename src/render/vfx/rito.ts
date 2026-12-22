// 22/12/2026. A mesma receita escolhe o corte das peças e o ritmo de abertura
// nos dois palcos. Nada depende da ordem de desenho ou da semente do combate.
import type { Elemento } from '../../combat/elementos';
import type { RitualVisual } from '../../combat/fusao/rituais';
import type { QuadroExtraordinario } from './extraordinarias';
import { saturar, TAU } from './formas-extraordinarias';

export interface Esmalte {
  sombra: number;
  corpo: number;
  ouro: number;
  luz: number;
}

export const esmaltes: Record<Elemento, Esmalte> = {
  fogo:     { sombra: 0x270e22, corpo: 0xe93314, ouro: 0xff9b34, luz: 0xffedaf },
  gelo:     { sombra: 0x14254b, corpo: 0x337ccc, ouro: 0x74dafa, luz: 0xe8fcff },
  raio:     { sombra: 0x321a35, corpo: 0xe67921, ouro: 0xffdc54, luz: 0xfffee0 },
  veneno:   { sombra: 0x122524, corpo: 0x43804a, ouro: 0xb2e756, luz: 0xf4ffc6 },
  psiquico: { sombra: 0x250d35, corpo: 0xa53079, ouro: 0xfd8dc7, luz: 0xffdeea },
  terra:    { sombra: 0x211d21, corpo: 0x97614a, ouro: 0xe0a564, luz: 0xffebb5 },
  trevas:   { sombra: 0x0a0711, corpo: 0x64239b, ouro: 0xbd72ff, luz: 0xf2d0ff },
  sagrado:  { sombra: 0x3c2619, corpo: 0xcb9252, ouro: 0xffda81, luz: 0xffffdc },
  vento:    { sombra: 0x0e363b, corpo: 0x219d9c, ouro: 0x74f2d4, luz: 0xf2fff0 },
};

export function entalhe(semente: number, indice: number) {
  let x = semente ^ Math.imul(indice + 1, 0x9e3779b1);
  x = Math.imul(x ^ x >>> 16, 0x7feb352d);
  x = Math.imul(x ^ x >>> 15, 0x846ca68b);
  return ((x ^ x >>> 16) >>> 0) / 4294967296;
}

export function ritmo(q: QuadroExtraordinario, r: RitualVisual) {
  const { t, simples } = q;
  const sai = q.fase === 'fim';
  const impacto = q.fase === 'impacto';
  const abertura = simples ? 1 : sai ? 1 - t * t : impacto && !r.raiz ? 1 : 1 - (1 - saturar(t * (impacto ? 4 : 3))) ** 3;
  const alpha = sai ? 1 - t : impacto ? saturar((1 - t) * 2.6) : 1;
  const tempo = simples ? .36 : t;
  const sinal = entalhe(r.semente, 1) < .5 ? -1 : 1;
  const giro = entalhe(r.semente, 2) * TAU + sinal * tempo * (sai ? .43 : 1.38);
  const cortes = 5 + Math.floor(entalhe(r.semente, 3) * 4);
  const pulso = simples ? .5 : (.5 - .5 * Math.cos((tempo * 2 + entalhe(r.semente, 4)) * TAU));
  const esmalte = esmaltes[r.runa];
  const detalhe = r.secundaria ? esmaltes[r.secundaria] : esmalte;
  return { sai, impacto, abertura, alpha, tempo, sinal, giro, cortes, pulso, esmalte, detalhe };
}
