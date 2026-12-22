import { numeroDePortais, portal } from './origens';
import { particula, prender, redemoinho } from './materia';
import { CELULA_PX } from '../../camera-calculo';
// Palco independente da câmera. Um quadro usa posições projetadas e a escala
// do mundo do Pixi. Só as camadas da figura se animam, o ator é sempre real.
import type { P } from '../cena';
import type { Forma } from './formas';
import { QUADROS_MAO } from '../texturas';
import { glifo, polar, ponta, porte, rastro, soma, TAU, tons, varrer, type Tela } from './tracos';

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
  minimo?: boolean;
  portais?: readonly P[] | undefined;
  reunirNaMao?: boolean;
}

const abrir = (t: number) => 1 - (1 - t) ** 3;
const limitar = (t: number) => Math.max(0, Math.min(1, t));

/** O eixo de orientação pode mudar durante o preparo. A matéria só atravessa
 * o intervalo entre as duas entidades quando a simulação libera o tiro. */
function preparar(p: Tela, f: Forma, q: Quadro, cor: number, luz: number): void {
  const { de, em, piso, t } = q;
  const ang = Math.atan2(em.y - de.y, em.x - de.x);
  const op = limitar(0.35 + t * 4);
  const portais = numeroDePortais(f);
  const baixo = f.origem === 'sob_alvo' || f.origem === 'selo' || f.origem === 'chao';
  const alto = f.origem === 'ceu';
  const simples = !!q.minimo || q.reduzido;
  const s = porte[f.corpo] * (f.escala ?? 1);
  const base = baixo ? piso : alto ? soma(em, 0, -65) : f.sentido === 'volta' ? em : de;
  const n = portais || (f.trajetoria === 'convergente' ? 2 :
    f.corpo === 'graos' || f.cadencia === 'salva' ? 3 : 1);
  const fase = q.reduzido ? 0 : t * TAU;
  if (baixo || alto || f.visual?.figura === 'anel') {
    glifo(p, piso, 19 + 21 * abrir(t), q.iso ? 0.42 : 0.85, cor, luz, fase, op, false, simples);
  }
  if (!simples && (f.escala ?? 1) > 1) {
    const no = baixo || alto ? base : de;
    const figura = f.visual?.figura;
    const b = polar(no, ang, baixo || alto ? 0 : 21);
    if (figura === 'prisao' || figura === 'mira') {
      p.desenhar(figura === 'mira' ? 'iris' : 'orbital', b.x, b.y - 32, { sx: 1.36, cor: luz, alpha: op, aditivo: true });
    } else if (figura === 'cone' || figura === 'linha') {
      const n = figura === 'cone' ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * 0.39;
        const extremidade = polar(b, a, 31 + 15 * t);
        p.esticar('cauda', b, extremidade, n > 1 ? 11 : 28, { cor: luz, alpha: op, aditivo: true });
      }
    } else {
      p.desenhar(f.textura, b.x, b.y - 22, { sx: 1.36 * t, rot: fase, cor: luz, alpha: op, aditivo: true });
    }
  }
  if (f.trajetoria === 'varredura' && !portais) {
    varrer(p, de, ang - 1.24 + t * 0.5, 26 + t * 11, 1, cor, luz, t * 0.8, simples);
    const brilho = polar(de, ang - 1.24 + t * 0.5, 26 + t * 11);
    p.desenhar(particula(f), brilho.x, brilho.y, { sx: 0.95, cor, alpha: op });
    return;
  }
  for (let i = 0; i < n; i++) {
    const lado = i - (n - 1) / 2;
    const a = fase + i * TAU / n;
    const u = f.cadencia === 'salva' ? limitar(t * 1.5 - i * 0.22) : f.cadencia === 'rajada' ? (t * 3 + i / n) % 1 : t;
    const b = portais ? q.portais?.[i] ?? portal(f, de, em, i)
      : polar(polar(base, ang, baixo || alto ? 0 : 16), ang + Math.PI / 2, lado * 12);
    if (portais) {
      glifo(p, b, 16 + 7 * u, 0.58, cor, luz, a, op, true, simples || n > 3);
      if (!simples) p.desenhar('clarao', b.x, b.y, { sx: 1.68, sy: 2.6, cor, alpha: 0.67 * op, aditivo: true });
    }
    let no: P;
    switch (f.trajetoria) {
      case 'orbita': no = polar(b, a, 23, 0.63); break;
      case 'espiral': no = polar(b, a, 24 - u * 20, 0.78); break;
      case 'convergente': no = polar(b, ang + Math.PI / 2, 37 * lado * (1 - u)); break;
      case 'caotica': no = polar(b, ang + Math.PI / 2, Math.sin(a * 2.6) * 9); break;
      case 'parabola': no = soma(b, 0, -Math.sin(Math.PI * u) * 20); break;
      case 'radial': no = polar(b, a, (f.contrair ? 1 - u : u) * 27, 0.56); break;
      default: no = polar(b, ang, (alto || baixo ? 0 : 9) * u);
    }
    // Uma única trajetória da mão recebe a energia de todos os círculos.
    // Não invente projéteis laterais que poderiam atravessar um obstáculo.
    if (portais && q.reunirNaMao && t > 0.66) {
      const juntar = limitar((t - 0.66) / 0.34);
      no = soma(b, (de.x - b.x) * juntar, (de.y - b.y) * juntar);
      rastro(p, b, no, cor, luz, s * 0.64, op, true);
    }
    if (baixo && f.contrair) no = polar(soma(piso, 0, -u * 31), a, 40 * (1 - u), 0.44);
    else if (baixo || alto) no = soma(no, 0, (alto ? 1 : -1) * u * 19);
    if (!simples && !portais) rastro(p, b, no, cor, luz, s, op, true);
    if (!simples && !portais) p.desenhar('clarao', no.x, no.y, { sx: 2.14 * s, cor, alpha: 0.68 * op, aditivo: true });
    ponta(p, f, no, alto ? Math.PI / 2 : ang, cor, luz, s * (0.48 + u * 0.54), op, simples || n > 2);
  }
  if (!simples && n <= 3) for (let i = 0; i < 3; i++) {
    const b = polar(base, i * 2.4 + fase, 29 * (1 - t), 0.77);
    p.desenhar('vertice', b.x, b.y, { cor: luz, sx: 0.15, alpha: op, aditivo: true });
  }
}

function casca(p: Tela, f: Forma, q: Quadro, cor: number, luz: number, alpha: number): void {
  const { em, t } = q;
  const a = q.reduzido ? 0 : TAU * t;
  const r = 27 + 2.5 * Math.sin(a);
  const n = q.minimo ? 2 : q.fase === 'veste' ? 6 : 3;
  const asas = f.visual?.motivos?.includes('asas');
  const ossos = f.visual?.motivos?.includes('costelas');
  if (asas) for (const lado of [-1, 1]) p.desenhar('asa', em.x + lado * 18, em.y - 9, {
    sx: lado * 1.35, sy: 1.35, rot: lado * (0.4 + 0.13 * Math.sin(a)), alpha, cor: luz,
  });
  p.desenhar('anteparo', em.x, em.y, { sx: r / 12, rot: a, cor, alpha, aditivo: true });
  for (let i = 0; i < n; i++) {
    const b = a + i * TAU / n;
    const u = polar(em, b, r, 0.4);
    p.desenhar(ossos ? 'osso' : particula(f), u.x, u.y, {
      cor: i % 2 === 0 ? cor : luz, sx: 0.34, sy: 0.58, rot: Math.cos(b) * 0.37,
      alpha: alpha * (Math.sin(b) > 0 ? 0.85 : 0.49), aditivo: true,
    });
  }
}

/** Os dedos agarram antes de o punho fazer força. Ao escorregar, a mão
 * se abre para tentar outra vez. Cada pose é um único sprite do atlas. */
export function puxarMao(p: Tela, x: number, y: number, lado: number, tamanho: number, cor: number, alpha: number, ciclo: number): void {
  const fase = ciclo % 1;
  const fechar = limitar((fase - 0.24) * 3.2) * limitar((1 - fase) * 3.4);
  const puxar = limitar((fase - 0.49) * 3.5) * limitar((1 - fase) * 5);
  const pose = QUADROS_MAO[Math.round(fechar * (QUADROS_MAO.length - 1))] ?? 'mao_ossea';
  const escala = tamanho * (1 - 0.16 * puxar);
  p.desenhar(pose, x, y, {
    ay: 0.92, sx: lado * escala, sy: escala, rot: lado * (0.035 - 0.18 * fechar + 0.08 * puxar),
    cor, alpha,
  });
}

/** Cada punho se apoia num lado do círculo. O segundo tenta se erguer
 * um pouco depois do primeiro, com outro ritmo. */
function maosDaCova(p: Tela, q: Quadro, raio: number, escala: number, cor: number, invocacao: boolean): void {
  const tamanho = Math.min(1.26, Math.max(0.92, escala));
  const distancia = Math.min(raio * 0.72, 25 * tamanho);
  for (let lado = -1; lado <= 1; lado += 2) {
    const t = q.t - (lado > 0 && !q.reduzido ? 0.12 : 0);
    const subir = q.reduzido ? 1 : abrir(limitar(t * 4.5)) * limitar((1 - q.t) * 5);
    if (subir <= 0) continue;
    const ciclo = q.reduzido ? 0 : t * (invocacao ? (lado < 0 ? 1.85 : 1.52) : 1.1);
    puxarMao(p, q.piso.x + lado * distancia, q.piso.y + 4, lado, tamanho * subir,
      cor, Math.min(subir * 2, 1, (1 - q.t) * 5), ciclo);
  }
}

/** O corpo, a cadência e a matéria modulam o desfecho sem criar outros acertos. */
export function pintar(p: Tela, f: Forma, q: Quadro): void {
  const { de, em, t, piso } = q;
  const [cor, luz] = tons(f, q.cor);
  if (f.visual?.tinta === 'terra' && q.fase !== 'resolucao') {
    if (q.fase === 'preparo') {
      for (let i = 0; i < numeroDePortais(f); i++) {
        const b = q.portais?.[i] ?? portal(f, de, em, i);
        glifo(p, b, 16 + 7 * t, 0.58, cor, luz, 0, 1, true, true);
      }
    }
    const escala = q.fase === 'veste' ? 1 : 0.4 + 0.7 * t;
    p.desenhar('rachadura', piso.x, piso.y, { sx: escala, sy: escala * (q.iso ? 0.5 : 1), cor });
    return;
  }
  if (!f.giro && f.visual?.tinta === 'psiquico' && !q.minimo && !q.reduzido && q.fase !== 'resolucao') {
    const no = q.fase === 'veste' || f.origem === 'sob_alvo' ? em : de;
    p.espaco?.lente(no.x, no.y, 36, q.fase === 'veste' ? 0.35 : t * 0.72);
  }
  if (f.giro && q.fase !== 'veste') {
    const centro = q.fase === 'preparo' ? de : em;
    redemoinho(p, f, centro, t, Math.min(148, (q.raio ?? 1) * CELULA_PX + 8),
      q.iso, q.fase === 'preparo', !!q.minimo || q.reduzido, q.reduzido);
    return;
  }
  if (q.fase === 'preparo') { preparar(p, f, q, cor, luz); return; }
  const figura = f.visual?.figura;
  const motivos = f.visual?.motivos;
  const simples = !!q.minimo || q.reduzido;
  const u = abrir(t);
  const a = limitar((1 - t) * 2.6);
  const fase = q.reduzido ? 0 : TAU * t;
  const s = porte[f.corpo] * (f.escala ?? 1);
  const k = q.iso ? 0.44 : 0.82;
  const ang = Math.atan2(em.y - de.y, em.x - de.x);
  const raio = Math.min(148, Math.max(23, (q.raio ?? 0.8) * CELULA_PX + 8));
  const radial = f.trajetoria === 'radial';
  const escala = radial && f.contrair ? 1 - 0.9 * u : 0.1 + 0.9 * u;
  if (q.fase === 'veste') { casca(p, f, q, cor, luz, 0.78); return; }
  const maos = f.textura === 'mao_ossea' && (f.origem === 'sob_alvo' || f.origem === 'chao');
  if (f.origem === 'selo' || f.origem === 'sob_alvo' || f.marca === 'chao' || figura === 'duo' || figura === 'arm') {
    glifo(p, piso, raio, k, cor, luz, fase, maos ? a * 0.48 : a, false, true);
  }
  if (f.trajetoria === 'varredura' || motivos?.includes('corte')) {
    const redor = figura === 'anel' || figura === 'onda';
    const giro = redor ? u * TAU * 1.2 - 0.86 : ang - 1.05 + u * 2.19;
    varrer(p, em, giro, raio, redor ? k : 1, cor, luz, a, simples);
    if (redor && !simples) varrer(p, em, giro + Math.PI, raio * 0.84, k, luz, cor, a * 0.68, true);
  }
  if (radial || figura === 'onda' || figura === 'anel' || motivos?.includes('onda')) {
    const r = raio * escala;
    p.desenhar('orla', piso.x, piso.y, { sx: r / 14, sy: k * r / 14, cor, alpha: a, aditivo: true });
    if (!maos) for (let i = 0; i < (simples ? 2 : 4); i++) {
      const b = i * Math.PI / 2 + fase * 0.34;
      const no = polar(piso, b, r, k);
      p.desenhar(f.textura, no.x, no.y - 4, { cor: i % 2 ? cor : luz, sx: 0.36 * s, alpha: a, rot: b + (f.contrair ? Math.PI : 0) });
    }
  }
  if (maos) {
    // Evita empilhar clarões sobre as mãos quando vários servos nascem juntos.
    maosDaCova(p, q, raio, s, f.visual?.tinta === 'osso' ? cor : luz, figura === 'bicho');
    return;
  }
  if (figura === 'prisao' || motivos?.includes('prisao') || figura === 'arm') {
    prender(p, f, em, piso, t, cor, a);
  } else if (figura === 'parede') {
    p.desenhar(f.visual?.tinta === 'terra' ? 'estalagmite' : 'dente', piso.x, piso.y - u * 16, { sx: 1.34, sy: u * 1.32, alpha: a, cor });
  } else if (figura === 'pilar' || f.origem === 'ceu' || f.permanencia === 'erupcao') {
    const deCima = f.origem === 'ceu' || motivos?.includes('chuva');
    const topo = soma(piso, 0, -(deCima ? 1 - u : u) * 74 - 12);
    p.esticar('cauda', deCima ? topo : piso, deCima ? piso : topo, 32 * s, { cor, alpha: a, aditivo: true });
    p.desenhar('estrela', topo.x, topo.y, { cor: luz, sx: 0.67, alpha: a, aditivo: true });
  } else if (figura === 'casca' || motivos?.includes('guarda')) {
    casca(p, f, q, cor, luz, a);
  } else if (!radial && f.trajetoria !== 'varredura' && !motivos?.includes('corte')) {
    const r = f.trajetoria === 'convergente' ? (1 - u) * 24 : u * 17;
    for (let i = 0; i < (simples ? 2 : 3); i++) {
      const b = ang + i * TAU / 3 + (f.trajetoria === 'espiral' || f.trajetoria === 'orbita' ? fase : 0);
      const no = polar(em, b, r, 0.72);
      p.desenhar(f.textura, no.x, no.y, { sx: s * (1 - t * 0.48), rot: b, cor: i === 0 ? luz : cor, alpha: a });
    }
  }
  if (figura === 'mira' || motivos?.includes('olho') || motivos?.includes('sinal')) {
    p.desenhar(figura === 'mira' || motivos?.includes('olho') ? 'iris' : 'prisma', em.x, em.y - 27 - 5 * u, {
      sx: figura === 'mira' ? 1.06 - 0.39 * u : 0.48, cor: luz, alpha: a, aditivo: true,
    });
  }
  if (f.visual?.tinta === 'trevas' || f.visual?.tinta === 'psiquico') return;
  p.desenhar('clarao', em.x, em.y, { cor, sx: 1.95 * s, alpha: a * (1 - u * 0.73), aditivo: true });
  if (!simples) p.desenhar('estrela', em.x, em.y, { cor: luz, sx: 0.85 * (1 - u), alpha: a, aditivo: true });
}
