// Marco 57 (28/11/2026, D-210): o esboço de um andar do subsolo: a forma (caverna ou construção), a escadaria de
// chegada (cavada para fora do andar num sentido sorteado, a partir do chão mais avançado nele) e, longe dela a pé, a
// de baixo (a descida ao próximo andar ou a saída do último). As áreas para povoar ficam em ordem de distância da
// chegada: a última, a mais longe, é a do chefe. Puro e semeado.

import { criarRng, inteiro, type EstadoRng } from '../../core/rng';
import { celulasDaEscadaria, patamares, type Escadaria, type PapelDaEscadaria } from '../escadaria';
import { gerarCaverna } from './caverna';
import { gerarConstruido } from './construido';
import { cavarEscadaria, distancias, inicioDa, ordenarSalas, pontaPara, type DescidaPedida, type EsbocoDoSubsolo } from './esboco';

export type FormaDoAndar = 'caverna' | 'construido';

export interface RegrasDoSubsolo {
  /** Células de miolo por área pedida (o tamanho do andar). */
  areaPorSala: number;
  /** A altura do chão médio (há espaço para descer e subir dela). */
  base: number;
  /** A caverna: quanto a encosta varia e o degrau da plataforma. */
  encosta: number;
  degrau: number;
  /** A construção: os desníveis dos salões. */
  niveis: readonly number[];
  /** A largura das escadarias que levam a outro lugar. */
  larguraDaEscadaria: number;
}

export interface PedidoDoAndar {
  semente: number;
  salas: number;
  forma: FormaDoAndar;
  /** A de chegada (o desnível até o fim, de onde se vem) e a de baixo (null: o andar não tem outra). */
  chegada: DescidaPedida;
  baixo: { papel: Extract<PapelDaEscadaria, 'descida' | 'saida'>; pedida: DescidaPedida } | null;
  /** O andar do dragão: salões do tamanho dele (a construção, sempre). */
  porte?: { sala: number; corredor: number };
}

/** Os sentidos em ordem sorteada. */
function embaralhados(rng: EstadoRng): [number, number][] {
  // Marco 57 (28/11/2026, D-210): só para o norte e para o oeste, para o arco do fim da escadaria (render/descidas-iso.ts)
  // ficar virado para quem olha no isométrico.
  const s: [number, number][] = [[0, -1], [-1, 0]];
  for (let i = s.length - 1; i > 0; i--) {
    const j = inteiro(rng, 0, i);
    [s[i], s[j]] = [s[j] as [number, number], s[i] as [number, number]];
  }
  return s;
}

export function esbocarAndar(p: PedidoDoAndar, r: RegrasDoSubsolo): EsbocoDoSubsolo {
  const rng = criarRng(p.semente);
  const area = Math.max(400, p.salas * r.areaPorSala, p.porte ? p.salas * (p.porte.sala + 4) ** 2 * 1.5 : 0);
  const miolo = { largura: Math.round(Math.sqrt(area * 1.3)), altura: 0 };
  miolo.altura = Math.round(area / miolo.largura);
  const margem = Math.max(p.chegada.comprimento, p.baixo?.pedida.comprimento ?? 0) + 4;
  const corpo = p.forma === 'caverna' && !p.porte
    ? { internas: [] as Escadaria[], ...gerarCaverna(rng, { ...miolo, margem, base: r.base, encosta: r.encosta, degrau: r.degrau }) }
    : gerarConstruido(rng, { ...miolo, margem, base: r.base, niveis: r.niveis, ...(p.porte && { porte: p.porte }) });
  const { grade, alturas, largura, altura } = corpo;
  const esb = { grade, alturas, largura };
  const escadarias: Escadaria[] = [...corpo.internas];
  const ocupadas = new Set<number>();
  const reservar = (e: Escadaria) => {
    for (const c of [...celulasDaEscadaria(e), ...patamares(e)]) ocupadas.add(c.y * largura + c.x);
  };
  corpo.internas.forEach(reservar);
  const ponta = pontaPara(grade, largura, altura, () => true, embaralhados(rng), p.chegada.comprimento, r.larguraDaEscadaria, ocupadas);
  if (!ponta) throw new Error('andar sem lugar para a escadaria de chegada');
  const chegada = cavarEscadaria(esb, ponta.de, ponta.dx, ponta.dy, 'chegada', p.chegada, r.larguraDaEscadaria);
  escadarias.push(chegada);
  reservar(chegada);
  const d = distancias(grade, largura, altura, ponta.de);
  let maximo = 0;
  for (const v of d) if (v > maximo) maximo = v;
  let fim = null;
  if (p.baixo) {
    const baixo = p.baixo;
    // Longe da chegada a pé (60% do mais longe, relaxando se não couber).
    let achada = null;
    for (const fracao of [0.6, 0.45, 0.3, 0]) {
      achada = pontaPara(grade, largura, altura, (x, y) => (d[y * largura + x] ?? -1) >= maximo * fracao, embaralhados(rng), baixo.pedida.comprimento, r.larguraDaEscadaria, ocupadas);
      if (achada) break;
    }
    if (!achada) throw new Error('andar sem lugar para a escadaria de baixo');
    const e = cavarEscadaria(esb, achada.de, achada.dx, achada.dy, baixo.papel, baixo.pedida, r.larguraDaEscadaria);
    escadarias.push(e);
    fim = { x: e.x + e.dx * (e.comprimento - 1), y: e.y + e.dy * (e.comprimento - 1) };
  }
  return { forma: p.forma === 'caverna' && !p.porte ? 'caverna' : 'construido', largura, altura, grade, alturas, salas: ordenarSalas(corpo.salas, d, largura), inicio: inicioDa(chegada), fim, escadarias };
}
