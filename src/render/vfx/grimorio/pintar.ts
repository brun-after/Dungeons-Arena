// O jogo e a bancada do Grimório usam este mesmo desenho. Coordenadas em pixels
// projetados, uma célula de 32 px. Nenhuma dependência do relógio, do DOM ou do Pixi.
import type { P } from '../cena';
import type { Pincel } from '../pincel';
import type { Forma } from './formas';

type Tela = Pick<Pincel, 'desenhar' | 'esticar'>;
export interface Quadro {
  fase: 'preparo' | 'resolucao' | 'veste';
  t: number;
  de: P;
  em: P;
  piso: P;
  cor: number;
  iso: boolean;
  reduzido: boolean;
  raio?: number;
}

const PI = Math.PI;
const TAU = PI * 2;
const peso = { graos: 0.31, medio: 0.64, grande: 1.08 };
const soma = (a: P, x: number, y: number): P => ({ x: a.x + x, y: a.y + y });

/** A matéria se forma junto à fonte e se desfaz no destino. O trecho entre
 * os dois pertence ao projétil, ao canal ou ao deslocamento observado. */
export function pintar(p: Tela, f: Forma, q: Quadro): void {
  const { de, em, piso, t, cor, reduzido } = q;
  const achatamento = q.iso ? 0.5 : 0.78;
  const escala = peso[f.corpo];
  const ang = Math.atan2(em.y - de.y, em.x - de.x) + (f.sentido === 'volta' ? PI : 0);
  const dx = Math.cos(ang), dy = Math.sin(ang);
  if (q.fase === 'veste') {
    // As bordas respiram junto aos ombros. O miolo fica livre para o modelo.
    const onda = Math.sin(TAU * t);
    for (const lado of [-1, 1]) {
      const x = em.x + lado * (12 + onda * 1.8);
      p.desenhar(f.textura, x, em.y - 4 - lado * onda * 3, { cor, rot: lado * 0.48,
        sx: lado * 0.31, sy: 0.46 + escala * 0.18, alpha: 0.61 + 0.15 * onda, aditivo: true });
    }
    return;
  }
  const preparo = q.fase === 'preparo';
  const a = preparo ? Math.min(1, t * 5) : 1 - t ** 2;
  const invocar = f.sentido === 'invocacao_usuario' || f.sentido === 'invocacao_alvo';
  const fixa = f.origem === 'sob_alvo' || f.origem === 'selo';
  const base = preparo && !fixa && f.sentido !== 'volta' ? de : em;
  const centro = fixa || (preparo && f.origem === 'chao') ? piso : base;
  const pos = (d: number, lado: number): P => soma(centro, dx * d - dy * lado, dy * d + dx * lado);
  const anel = (r: number, fase: number, opacidade: number): void => {
    p.desenhar(f.origem === 'selo' || invocar ? 'circulo_alquimico' : 'circulo_runico', piso.x, piso.y,
      { sx: r, sy: achatamento * r, alpha: opacidade * a, cor, rot: 0, aditivo: true });
    if (!reduzido) {
      const ponta = soma(piso, Math.cos(fase) * 13 * r, Math.sin(fase) * 13 * r * achatamento);
      p.desenhar('cintilar', ponta.x, ponta.y, { cor, sx: 0.45, aditivo: true, alpha: a });
    }
  };
  if (invocar || fixa || f.marca === 'chao' || f.origem === 'chao') anel(0.65 + escala * (preparo ? t : 1 - t * 0.4), TAU * t, 0.75);

  const portal = f.origem === 'circulos_atras' ? -1 : f.origem === 'circulos_frente' ? 1 : 0;
  const n = reduzido ? 1 : portal && preparo && f.circulos ? Math.min(5, f.circulos) : f.cadencia === 'salva' || f.corpo === 'graos' ? 3 :
    f.cadencia === 'rajada' || f.trajetoria === 'convergente' || portal ? 2 : 1;
  const alcance = preparo ? 17 : Math.max(12, Math.min(68, (q.raio ?? 0.7) * 29));
  const r = f.trajetoria === 'radial' && f.contrair ? (1 - t) ** 2 : 1 - (1 - t) ** 3;
  if (f.trajetoria === 'radial' || f.permanencia === 'pulsa') {
    const raio = f.trajetoria === 'radial' ? 0.2 + alcance * r / 14 : 1.1 + 0.23 * Math.sin(4 * PI * t);
    p.desenhar('choque', centro.x, centro.y, { sx: raio, sy: raio * achatamento, cor, alpha: a * 0.85, aditivo: true });
  }

  for (let i = 0; i < n; i++) {
    const lado = i - (n - 1) / 2;
    const u = f.cadencia === 'rajada' ? (t * 2 + i * 0.5) % 1 :
      f.cadencia === 'salva' ? Math.max(0, Math.min(1, (t - i * 0.17) * 1.52)) : t;
    if (f.cadencia === 'salva' && u === 0) continue;
    const d = preparo ? u * 14 : (1 - (1 - u) ** 3) * 9;
    const abertura = n === 1 ? 0 : lado * 10;
    const inicio = portal && preparo ? pos(16 * portal, lado * (n > 3 ? 14 : 22)) :
      f.origem === 'ceu' ? soma(centro, abertura, -42) :
      f.origem === 'chao' || fixa ? piso : pos(0, abertura * 0.5);
    if (portal && preparo) p.desenhar('circulo_runico', inicio.x, inicio.y, { rot: ang, sx: 0.4, sy: 0.94, cor, alpha: a, aditivo: true });
    let ponto = pos(d, abertura);
    let giro = ang;
    switch (f.trajetoria) {
      case 'varredura': {
        giro = ang + (u - 0.5) * PI * 1.22;
        ponto = soma(centro, Math.cos(giro) * alcance, Math.sin(giro) * alcance * achatamento);
        p.desenhar('arco_golpe', centro.x, centro.y, { rot: giro, cor, sx: alcance / 13, alpha: a, aditivo: true });
        break;
      }
      case 'radial': {
        giro = ang + i * TAU / n;
        ponto = soma(centro, Math.cos(giro) * alcance * r, Math.sin(giro) * alcance * r * achatamento);
        if (f.contrair) giro += PI;
        break;
      }
      case 'orbita':
      case 'espiral': {
        giro = TAU * (u + i / n);
        const raio = f.trajetoria === 'orbita' ? alcance : alcance * (preparo ? 1 - u : u);
        ponto = soma(centro, Math.cos(giro) * raio, Math.sin(giro) * raio * achatamento - (preparo ? u * 10 : 0));
        break;
      }
      case 'caotica': ponto = pos(d, abertura + 8 * Math.sin(15 * u + i * PI)); break;
      case 'convergente': ponto = pos(d, (lado || 0.5) * 44 * (1 - u)); break;
      case 'parabola': ponto = soma(ponto, 0, -20 * Math.sin(PI * u)); break;
      case 'ricochete':
      case 'perseguicao':
      case 'reta': break; // A curva ou a quina é amostrada no voo, nunca prevista aqui.
    }
    if (preparo && portal) ponto = soma(ponto, (inicio.x - centro.x) * (1 - u), (inicio.y - centro.y) * (1 - u));
    if (f.origem === 'ceu') ponto = soma(ponto, 0, -(preparo ? 38 - 18 * u : 18 * (1 - u)));
    if (f.origem === 'chao' || fixa || invocar || f.permanencia === 'erupcao') ponto = soma(ponto, 0, -u * (invocar ? 32 : 17));
    if (f.cadencia === 'feixe' || f.marca === 'trilha' || f.trajetoria === 'convergente' || (portal && preparo)) {
      p.esticar('feixe', inicio, ponto, f.cadencia === 'feixe' ? 12 : 5, { cor, alpha: a * 0.75, aditivo: true });
    }
    const s = escala * (preparo ? 0.42 + 0.58 * u : 1 - 0.45 * u);
    p.desenhar(f.textura, ponto.x, ponto.y, { rot: giro + (f.permanencia === 'gira' ? t * TAU : 0),
      cor, sx: s, alpha: a, aditivo: true });
  }
}
