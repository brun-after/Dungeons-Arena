import type { Entidade } from '../entities/entidade';
// Retrato da classe (marco 26, D-116; marco 32, D-131): o personagem pré-renderizado, de frente, com a arma e a mão
// secundária da classe. 06/12/2026: o retrato em SVG do desenho 2D saiu.

import { equipamento3d } from './adornos';
import { SEM_GIRO } from './equipamento-3d';
import { armaDe, atlasDe, existeArma3d, existeAtlas, maoNoQuadro, urlDoAtlas } from './personagens-3d';

/** A direção do atlas de frente para a câmera (para baixo na tela). */
const DE_FRENTE = 1;

function imagem(url: Promise<string>): Promise<HTMLImageElement> {
  return url.then((u) => {
    const img = new Image();
    img.src = u;
    return img.decode().then(() => img);
  });
}

/**
 * Marco 32 (31/10/2026, D-131): o retrato pré-renderizado (o primeiro quadro parado, de frente, com a arma da classe
 * na mão), num canvas do tamanho do quadro. Null se a classe não tiver atlas; `pronto` resolve false se a imagem falhar
 * (quem chama mantém o desenho de antes).
 */
export function retrato3d(modelo: string, aparencia: Entidade['aparencia'] = null): { canvas: HTMLCanvasElement; pronto: Promise<boolean> } | null {
  const corpo = atlasDe(modelo);
  const urlCorpo = urlDoAtlas(modelo);
  if (!corpo || !urlCorpo) return null;
  const canvas = document.createElement('canvas');
  canvas.width = corpo.quadroL;
  canvas.height = corpo.quadroA;
  const eq = equipamento3d(modelo, aparencia, existeArma3d, existeAtlas);
  const armas = (['d', 'e'] as const).flatMap((lado) => {
    const a = lado === 'd' ? eq?.arma : eq?.secundaria;
    const dados = a ? armaDe(a.modelo) : null;
    const mao = maoNoQuadro(modelo, lado, DE_FRENTE, 0);
    return a && dados && mao ? [{ a, dados, mao }] : [];
  });
  const camadas = eq?.camadas.flatMap(c => { const u = urlDoAtlas(c.nome); return u ? [u] : []; }) ?? [];
  const pronto = Promise.all([imagem(urlCorpo), ...armas.map((x) => imagem(x.dados.url)), ...camadas.map(u => imagem(u))]).then(
    ([img, ...resto]) => {
      const imgsArmas = resto.slice(0, armas.length);
      const imgsCamadas = resto.slice(armas.length);
      const g = canvas.getContext('2d');
      if (!g) return false;
      const desenharArma = (j: number) => {
        const x = armas[j];
        const im = imgsArmas[j];
        if (!x || !im) return;
        const m = x.dados.medidas;
        g.save();
        g.translate(x.mao.x, x.mao.y);
        if (!SEM_GIRO.has(x.a.modelo)) {
          g.rotate(x.mao.angulo);
          g.scale(1, x.mao.encurta);
        }
        g.drawImage(im, x.a.grau * m.celL, 0, m.celL, m.celA, -m.pegaX, -m.pegaY, m.celL, m.celA);
        g.restore();
      };
      armas.forEach((x, j) => {
        if (!x.mao.frente) desenharArma(j);
      });
      g.drawImage(img, 0, DE_FRENTE * corpo.quadroA, corpo.quadroL, corpo.quadroA, 0, 0, corpo.quadroL, corpo.quadroA);
      for (const im of imgsCamadas) g.drawImage(im, 0, DE_FRENTE * corpo.quadroA, corpo.quadroL, corpo.quadroA, 0, 0, corpo.quadroL, corpo.quadroA);
      armas.forEach((x, j) => {
        if (x.mao.frente) desenharArma(j);
      });
      return true;
    },
    () => false,
  );
  return { canvas, pronto };
}
