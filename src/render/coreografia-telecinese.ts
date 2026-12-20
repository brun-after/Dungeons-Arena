import { VORTICE_MS } from '../combat/telecinese-catalogo';
import { msDe } from '../core/tempo';
import { hash01 } from '../combat/entrega/rota';
import { porteDaLanca, raioDoCerco, REUNIR_MS, voos, type Telecinese, type Voo } from '../combat/telecinese';
import { DURACAO_DESTRUICAO } from '../world/reconstrucao';
import { materialDaPeca, pecaDaPilha, type Peca } from './pecas-de-cenario';

export interface PecaEmVoo extends Peca, Pick<Voo, 'desvio'> {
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
const LIMITE_VISUAL = 32;

function anel(t: Telecinese, n: number): Voo[] {
  const r = raioDoCerco(t.quantidade);
  return Array.from({ length: n }, (_, indice) => {
    const angulo = indice * TAU / n;
    return { x: t.mira.x + r * Math.cos(angulo), y: t.mira.y + r * Math.sin(angulo),
      altura: 0.19, angulo, partida: REUNIR_MS, indice, onda: 0, raio: 0 };
  });
}

/** A deriva se desfaz na partida de cada peça. Depois só a orientação varia,
 * enquanto a posição acompanha o voo calculado pelo combate. */
function suspender(t: Telecinese, v: Voo, n: number, ms: number, reduzido: boolean, p: PecaEmVoo, semente: number): void {
  const falta = v.partida - ms;
  const lanca = t.id === 'telecinese_lanca';
  const espera = suave(falta / (lanca || reduzido ? 86 : 86 + 52 * hash01(semente, 0)));
  const i = p.indice;
  p.disparada = falta <= 0;
  p.rumo = v.angulo;
  p.x = v.x;
  p.y = v.y;
  p.altura = v.altura;
  if (v.desvio) p.desvio = v.desvio;
  switch (t.id) {
    case 'telecinese_lanca': {
      const comprimento = 1.2 + porteDaLanca(t.quantidade) * 0.34;
      const intervalo = comprimento / n;
      const d = (i - (n - 1) / 2) * intervalo;
      p.x += d * Math.cos(v.angulo);
      p.y += d * Math.sin(v.angulo);
      p.altura += 0.52 * espera;
      p.comprimento = Math.max(1, intervalo / 0.38);
      p.tamanho *= i === n - 1 ? 1.18 : 0.83 + 0.22 * hash01(semente, 1);
      break;
    }
    case 'telecinese_rajada':
    case 'telecinese_trinca':
    case 'telecinese_leque': {
      // Distribui os tiros pelos dois ombros sem varrer a tela sempre da esquerda para a direita.
      const coluna = (2 * i + t.acaoId) % n - (n - 1) / 2;
      const abertura = coluna * (n === 3 ? 0.62 : 0.49) * espera;
      p.x += abertura;
      p.y -= abertura;
      p.altura += 1.15 * espera;
      if (t.id === 'telecinese_trinca') p.tamanho *= 1.38;
      break;
    }
    case 'telecinese_arremesso':
      p.altura += 0.96 * espera;
      break;
    case 'telecinese_redemoinho':
      p.altura += 0.4 * espera;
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
  if (reduzido) return;
  // A lança se alinha enquanto a ponta se forma e depois avança como uma peça só.
  const solta = lanca ? suave((REUNIR_MS - ms) / 190) : 1;
  const fase = TAU * hash01(semente, 2);
  if (espera > 0) {
    const a = fase + ms * (hash01(semente, 3) - 0.5) * 0.013;
    const massa = t.id === 'telecinese_arremesso';
    // Espalha pelo disco inteiro e abre espaço quando há muitas peças suspensas.
    const raio = massa ? 0.78 + 0.2 * Math.sqrt(n) : 0.26;
    const d = (0.12 + Math.sqrt(hash01(semente, 4)) * raio) * espera * solta;
    p.x += d * Math.cos(a);
    p.y += d * Math.sin(a);
    p.altura += espera * solta * ((hash01(semente, 5) - 0.5) * (massa ? 1.36 : 0.86) + 0.12 * Math.sin(fase + ms * 0.012));
  }
  const sentido = hash01(semente, 6) < 0.5 ? -1 : 1;
  const velocidade = 0.007 + 0.013 * hash01(semente, 7);
  const tempo = ms * 0.34 + Math.max(0, -falta) * 0.66;
  p.giro = solta * (fase - Math.PI + sentido * tempo * velocidade);
}

/** Uma amostra contínua por quadro, inclusive entre dois ticks. O limite visual é
 * independente da quantidade consumida e do número de trajetórias de colisão. */
export function coreografia(t: Telecinese, ms: number, reduzido: boolean): PecaEmVoo[] {
  const n = Math.min(LIMITE_VISUAL, t.quantidade);
  if (!n) return [];
  const cerco = t.id === 'telecinese_cerco';
  const esperando = t.esperaAte !== undefined;
  const caminhos = esperando || cerco ? anel(t, n) : voos(t, ms, true);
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
  const dividir = !esperando && t.id === 'telecinese_prensa';
  const trilhas = esperando ? n : dividir || t.id === 'telecinese_lanca' ? caminhos.length
    : t.id === 'telecinese_chuva' ? Math.min(16, n)
    : t.id === 'telecinese_redemoinho' ? Math.min(12, n) : n;
  const porIndice = new Map(caminhos.map(v => [v.indice, v]));
  for (let i = 0; i < Math.max(n, caminhos.length); i++) {
    const indice = i % trilhas;
    const v = porIndice.get(indice);
    if (!v) continue;
    const de = origens[i % n] ?? pecaDaPilha(t, i, materialDaPeca('pedra', undefined));
    // O mesmo sorteio por peça ao desenhar o quadro e ao buscar o ponto anterior do rastro.
    const semente = (t.inicio + 31 * t.acaoId) * LIMITE_VISUAL + i;
    const tempo = ms - 86 * hash01(semente, 8);
    const subir = reduzido ? 1 : suave(tempo / (86 + 58 * hash01(semente, 9)));
    const reunir = reduzido ? 1 : suave((tempo - 44) / (208 + 62 * hash01(semente, 10)));
    const p: PecaEmVoo = { ...de, giro: 0, tamanho: de.tamanho * 1.19, indice: i, carga: subir, disparada: false };
    if (!esperando) suspender(t, v, n, ms, reduzido, p, semente);
    if (esperando || (t.suspensaDesde !== undefined && ms < REUNIR_MS+120)) {
      const tempo = esperando ? ms : ms + msDe(t.inicio - (t.suspensaDesde ?? t.inicio));
      const fase = TAU * i / n + (reduzido ? 0 : tempo * .006);
      const queda = esperando ? suave((tempo - VORTICE_MS + 230)/230) : 0;
      const raio = (.62 + .15*(i%3) + .09*Math.sin(2*fase))*(1-queda);
      const peso = esperando ? 1 : 1-suave((ms-REUNIR_MS)/120);
      p.x = misturar(p.x,t.x+Math.cos(fase)*raio,peso);
      p.y = misturar(p.y,t.y+Math.sin(fase)*raio,peso);
      p.altura = misturar(p.altura,.08+(1-queda)*(1.1+.35*Math.sin(fase*2+i)),peso);
      p.giro = misturar(p.giro,fase*1.5,peso);
      p.rumo = misturar(p.rumo,fase+Math.PI/2,peso);
    }
    if (dividir && i >= n) p.tamanho *= reunir;
    if (i >= trilhas && t.id !== 'telecinese_lanca') {
      const a = TAU * hash01(semente, 11);
      p.x += Math.cos(a) * 0.19;
      p.y += Math.sin(a) * 0.19;
      p.altura += 0.11 + 0.28 * hash01(semente, 12);
      p.tamanho *= 0.74;
    }
    if (reunir < 1) {
      const arco = Math.sin(reunir * Math.PI);
      const lado = (hash01(semente, 13) - 0.5) * arco * 0.48;
      const alvoX = p.x;
      p.x = misturar(de.x, alvoX, reunir) - (p.y - de.y) * lado;
      p.y = misturar(de.y, p.y, reunir) + (alvoX - de.x) * lado;
      const salto = subir * (0.41 + 0.63 * hash01(semente, 14));
      p.altura = misturar(de.altura + salto, p.altura, reunir) + arco * (0.22 + 0.81 * hash01(semente, 15));
      const delta = p.rumo - de.rumo;
      p.rumo = de.rumo + Math.atan2(Math.sin(delta), Math.cos(delta)) * reunir;
      p.giro = misturar(de.giro, p.giro, subir);
      if (i < n) p.tamanho = misturar(de.tamanho, p.tamanho, subir);
    }
    // A rotação em torno do eixo longo é quase invisível no Pixi. Incline a peça também no plano.
    if (!reduzido) p.rumo += 0.72 * subir * Math.sin(p.giro);
    if (p.tamanho > 0.01) pecas.push(p);
  }
  return pecas;
}
