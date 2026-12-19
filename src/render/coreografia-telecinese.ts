import { porteDaLanca, raioDoCerco, REUNIR_MS, voos, type Telecinese, type Voo } from '../combat/telecinese';
import { DURACAO_DESTRUICAO } from '../world/reconstrucao';
import { materialDaPeca, pecaDaPilha, type Peca } from './pecas-de-cenario';

export interface PecaEmVoo extends Peca {
  indice: number;
  carga: number;
  disparada: boolean;
}

const suave = (q: number) => {
  const u = Math.min(1, Math.max(0, q));
  return u * u * (3 - 2 * u);
};
const misturar = (a: number, b: number, t: number) => a + (b - a) * t;
const TAU = Math.PI * 2;

function anel(t: Telecinese, n: number): Voo[] {
  const r = raioDoCerco(t.quantidade);
  return Array.from({ length: n }, (_, indice) => {
    const angulo = indice * TAU / n;
    return { x: t.mira.x + r * Math.cos(angulo), y: t.mira.y + r * Math.sin(angulo),
      altura: 0.19, angulo, partida: REUNIR_MS, indice, onda: 0, raio: 0 };
  });
}

/** A formação termina na própria trajetória de combate. A fila se fecha peça a peça,
 * sem adiantar a colisão de um tiro que ainda está suspenso. */
function organizar(t: Telecinese, v: Voo, i: number, n: number, ms: number, reduzido: boolean, p: PecaEmVoo): void {
  const falta = v.partida - ms;
  const espera = suave(falta / 86);
  const avanco = Math.max(0, -falta);
  const dx = Math.cos(v.angulo), dy = Math.sin(v.angulo);
  const linha = i - (n - 1) / 2;
  p.disparada = falta <= 0;
  p.rumo = v.angulo;
  p.x = v.x;
  p.y = v.y;
  p.altura = v.altura;
  switch (t.id) {
    case 'telecinese_lanca': {
      const comprimento = 1.2 + porteDaLanca(t.quantidade) * 0.34;
      const intervalo = comprimento / n;
      const d = linha * intervalo;
      p.x += d * dx;
      p.y += d * dy;
      p.altura += 0.52 * espera;
      p.comprimento = Math.max(1, intervalo / 0.38);
      p.tamanho *= i === n - 1 ? 1.18 : 0.83 + 0.22 * (i % 2);
      break;
    }
    case 'telecinese_rajada':
    case 'telecinese_trinca':
    case 'telecinese_leque': {
      // Um arco visível acima dos ombros, inclusive ao mirar na diagonal da câmera.
      const abertura = linha * (n === 3 ? 0.57 : 0.45) * espera;
      p.x += abertura;
      p.y -= abertura;
      p.altura += (1.36 - 0.17 * linha ** 2) * espera;
      if (t.id === 'telecinese_trinca') p.tamanho *= 1.38;
      break;
    }
    case 'telecinese_arremesso':
      p.altura += (0.84 + 0.06 * Math.cos(linha * 1.4)) * espera;
      p.x += linha * 0.095 * espera;
      p.y -= linha * 0.095 * espera;
      break;
    case 'telecinese_chuva':
      p.altura += 0.24 * Math.sin(i * 2.4) * espera;
      break;
    case 'telecinese_prensa':
      p.altura += 0.42 * espera;
      p.tamanho *= 1.24;
      break;
    case 'telecinese_puxao':
      p.altura += 0.51 * espera;
      p.tamanho *= 1.32;
      break;
    case 'telecinese_cerco':
      p.altura += 0.54 * espera;
      p.rumo += Math.PI / 2;
      break;
  }
  if (!reduzido && t.id !== 'telecinese_lanca') {
    p.altura += 0.043 * espera * Math.sin(ms * 0.012 + i);
    p.giro = avanco * 0.011 + 0.25 * Math.sin(i + ms * 0.009);
  }
}

/** Uma amostra contínua por quadro, inclusive entre dois ticks. O limite visual é
 * independente da quantidade consumida e do número de trajetórias de colisão. */
export function coreografia(t: Telecinese, ms: number, reduzido: boolean): PecaEmVoo[] {
  const n = Math.min(32, t.quantidade);
  if (!n) return [];
  const cerco = t.id === 'telecinese_cerco';
  const caminhos = cerco ? anel(t, n) : voos(t, ms, true);
  if (!caminhos.length) return [];
  const pecas: PecaEmVoo[] = [];
  const origens: Peca[] = [];
  for (const o of t.origens) {
    const material = materialDaPeca(o.forma ?? 'pedra', o.reacao);
    const q = reduzido || o.abertoTick === undefined ? 1 : Math.max(0, Math.min(1, (t.inicio - o.abertoTick) / DURACAO_DESTRUICAO));
    for (let j = 0; j < o.quantidade && origens.length < n; j++) {
      origens.push(pecaDaPilha(o, (o.primeira ?? 0) + j, material, q));
    }
    if (origens.length === n) break;
  }
  // A prensa pode dividir duas peças em seis. Em ataques densos, peças excedentes
  // viajam agrupadas na mesma trajetória, sem trocar de lugar quando outra cai.
  const dividir = t.id === 'telecinese_prensa';
  const salva = t.id === 'telecinese_trinca' || t.id === 'telecinese_rajada';
  const trilhas = salva ? n : t.id === 'telecinese_chuva' ? Math.min(16, n) : caminhos.length;
  const porIndice = new Map(caminhos.map(v => [v.indice, v]));
  for (let i = 0; i < Math.max(n, caminhos.length); i++) {
    const indice = i % trilhas;
    const v = porIndice.get(indice);
    if (!v) continue;
    const de = origens[i % n] ?? pecaDaPilha(t, i, materialDaPeca('pedra', undefined));
    const atraso = (i % 5) * 9;
    const tempo = ms - atraso;
    const subir = reduzido ? 1 : suave(tempo / 107);
    const reunir = reduzido ? 1 : suave((tempo - 62) / (REUNIR_MS - 246));
    const p: PecaEmVoo = { ...de, giro: 0, tamanho: de.tamanho * 1.19, indice: i, carga: subir, disparada: false };
    organizar(t, v, i, n, ms, reduzido, p);
    if (dividir && i >= n) p.tamanho *= reunir;
    if (i >= trilhas && t.id !== 'telecinese_lanca') {
      p.x += Math.cos(i * 2.4) * 0.19;
      p.y += Math.sin(i * 2.4) * 0.19;
      p.altura += 0.19 * (1 + i % 2);
      p.tamanho *= 0.74;
    }
    if (reunir < 1) {
      const lado = (i % 2 ? 1 : -1) * Math.sin(reunir * Math.PI) * 0.14;
      const alvoX = p.x;
      p.x = misturar(de.x, alvoX, reunir) - (p.y - de.y) * lado;
      p.y = misturar(de.y, p.y, reunir) + (alvoX - de.x) * lado;
      p.altura = misturar(de.altura + subir * (0.64 + i % 3 * 0.12), p.altura, reunir) + Math.sin(reunir * Math.PI) * 0.58;
      const delta = p.rumo - de.rumo;
      p.rumo = de.rumo + Math.atan2(Math.sin(delta), Math.cos(delta)) * reunir;
      p.giro = misturar(de.giro, p.giro, reunir) + TAU * (subir * 0.18 + reunir * 0.82);
      if (i < n) p.tamanho = misturar(de.tamanho, p.tamanho, subir);
    }
    if (p.tamanho > 0.01) pecas.push(p);
  }
  return pecas;
}
