// Marco 57 (28/11/2026, D-210): as peças de arte das escadarias (render/descidas-iso.ts, pré-renderizadas por
// tools/objetos/descidas.ts). Cada escadaria vira uma peça pelo nome, que diz tudo o que a muda na imagem: o tipo
// (o portal de um andar, a interna entre terraços, a entrada com a fachada), a forma, o sentido e as medidas. A pegada é
// o retângulo de células que a peça cobre (os degraus, as paredes da vala, o arco do fim, a fachada), e o canto dela, na
// altura do chão da escadaria, é a âncora da imagem. O mesmo para a ferramenta e para o jogo. Puro.

import { celulasDaEscadaria, type Escadaria } from './escadaria';

export type Sentido = 'n' | 's' | 'l' | 'o';
export type TipoDePeca = 'portal' | 'interna' | 'entrada';

export function sentidoDe(e: Pick<Escadaria, 'dx' | 'dy'>): Sentido {
  return e.dy < 0 ? 'n' : e.dy > 0 ? 's' : e.dx > 0 ? 'l' : 'o';
}

export function tipoDePeca(e: Pick<Escadaria, 'papel'>): TipoDePeca {
  return e.papel === 'interna' ? 'interna' : e.papel === 'entrada' ? 'entrada' : 'portal';
}

/** O nome da peça (o arquivo da imagem). */
export function nomeDaPeca(e: Escadaria): string {
  const d = e.fim - e.chao;
  const medidas = `${String(e.largura)}x${String(e.comprimento)}${d >= 0 ? 's' : 'd'}${String(Math.abs(d))}`;
  const tipo = tipoDePeca(e);
  if (tipo === 'entrada') {
    const f = e.estrutura;
    return `entrada_${f?.tipo ?? 'cripta'}_${String(f?.largura ?? 0)}x${String(f?.altura ?? 0)}_${medidas}`;
  }
  return `${tipo}_${e.forma}_${sentidoDe(e)}_${medidas}`;
}

/** As células que a peça cobre: os degraus e, nos portais e nas entradas, a borda da vala e o arco do fim. */
export function celulasDaPeca(e: Escadaria): { x: number; y: number }[] {
  const tipo = tipoDePeca(e);
  const meia = e.largura >> 1;
  const r = celulasDaEscadaria(e).map((c) => ({ x: c.x, y: c.y }));
  if (tipo === 'interna') return r;
  const px = -e.dy;
  const py = e.dx;
  const ate = tipo === 'portal' ? e.comprimento : e.comprimento - 1;
  for (let i = 0; i <= ate; i++) {
    for (let l = -meia - 1; l <= meia + 1; l++) {
      if (i < e.comprimento && Math.abs(l) <= meia) continue;
      r.push({ x: e.x + e.dx * i + px * l, y: e.y + e.dy * i + py * l });
    }
  }
  const f = e.estrutura;
  if (tipo === 'entrada' && f) for (let y = 0; y < f.altura; y++) for (let x = 0; x < f.largura; x++) r.push({ x: e.x + f.ox + x, y: e.y + f.oy + y });
  return r;
}

/** O retângulo da peça em células, [x0, x1) × [y0, y1). */
export function pegadaDaPeca(e: Escadaria): { x0: number; y0: number; x1: number; y1: number } {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const c of celulasDaPeca(e)) {
    x0 = Math.min(x0, c.x);
    y0 = Math.min(y0, c.y);
    x1 = Math.max(x1, c.x + 1);
    y1 = Math.max(y1, c.y + 1);
  }
  return { x0, y0, x1, y1 };
}

/** O lado da escadaria que fica entre ela e quem olha no isométrico (−1 ou 1, pelo `lado` de `celulasDaEscadaria`). */
export function ladoDaFrente(e: Pick<Escadaria, 'dx' | 'dy'>): number {
  // A perpendicular (−dy, dx) aponta para a frente quando anda para o sul ou para o leste da tela.
  return -e.dy + e.dx > 0 ? 1 : -1;
}
