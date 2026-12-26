import type { RitualVisual } from '../../combat/fusao/rituais';
import type { P } from './cena';
import type { QuadroExtraordinario } from './extraordinarias';
import { entre, polar, TAU } from './formas-extraordinarias';
import { entalhe, type ritmo } from './rito';

type Ritmo = ReturnType<typeof ritmo>;
interface Ponto extends P { h: number }
interface PincelRitual {
  fio(a: Ponto, b: Ponto, largura: number, cor: number): void;
  lamina(a: Ponto, b: Ponto, largura: number): void;
  brilho(a: Ponto, tamanho: number): void;
}

// Posições em células e alturas acima do solo. O círculo de alcance fica
// fixo em ambos os palcos, independente do movimento dentro dele.
export function desenharGesto(q: QuadroExtraordinario, r: RitualVisual, f: Ritmo, p: PincelRitual) {
  const { tempo: t, impacto, abertura, esmalte: e, detalhe: d, giro } = f;
  const raio = q.raio || .62;
  const n = q.simples ? 4 : f.cortes;
  const ponto = (a: number, dist: number, h: number): Ponto => ({ ...polar(q.ate, a, dist * raio), h });
  const eixo = (h: number) => ponto(0, 0, h);
  const arco = (a: number, volta: number, dist: number, h: number, subida: number, cor: number) => {
    const passos = Math.ceil(Math.abs(volta) * (q.simples ? 1.7 : 3.6));
    let anterior = ponto(a, dist, h);
    for (let i = 1; i <= passos; i++) {
      const u = i / passos;
      const v = ponto(a + u * volta, dist, h + subida * u);
      p.fio(anterior, v, .024 + .044 * u, cor);
      anterior = v;
    }
    return anterior;
  };
  // Eventos antigos sem gesto ainda distinguem a família de origem.
  const gesto = r.gesto ?? (r.familia === 'selo' ? 'marca' : 'explosao');
  switch (gesto) {
    case 'chuva': {
      const vento = q.angulo + f.sinal * .38;
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n;
        const a = i * 2.4 + entalhe(r.semente, 5) * TAU;
        const h = impacto ? 0 : (1 - t) * (.52 + 1.54 * entalhe(r.semente, i + 16));
        const alvo = ponto(a, .83 * Math.sqrt(u), h);
        const l = impacto ? .53 * (1 - t) : .59 + .42 * entalhe(r.semente, i + 9);
        const cauda = { ...polar(alvo, vento, -.34 * l), h: h + l };
        p.lamina(cauda, alvo, .15);
        p.fio(cauda, alvo, .029, e.luz);
        if (impacto) p.brilho(alvo, .15);
      }
      break;
    }
    case 'nova': {
      // Duas frentes concêntricas percorrem o disco e rompem na borda.
      for (const s of [-1, 1]) {
        const dist = impacto ? .74 + .22 * t : .19 + .55 * t;
        const a = giro + s * Math.PI / 2;
        const ponta = arco(a, 2.91, dist, .05, .24 * abertura, e.ouro);
        arco(a + .27, 2.43, dist * .72, .04, .09, e.luz);
        p.brilho(ponta, .13);
      }
      break;
    }
    case 'leque':
      for (let i = 0; i < n; i++) {
        const a = q.angulo + (i / (n - 1) - .5) * 1.7;
        const ponta = ponto(a, impacto ? .93 : .45 + .41 * t, .19 + .29 * Math.sin(i * Math.PI / (n - 1)));
        p.lamina(ponto(a, .12, .12), ponta, .19);
      }
      break;
    case 'explosao':
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + giro * .18;
        const dist = (.56 + entalhe(r.semente, 31 + i) * .36) * (impacto ? 1 : .54 + .34 * t);
        const h = (.28 + entalhe(r.semente, 47 + i) * 1.11) * (impacto ? 1 - t : abertura);
        const ponta = ponto(a, dist, h);
        const meio = ponto(a + .21, dist * .52, h * .49);
        p.fio(eixo(.13), meio, .096, e.corpo);
        p.fio(meio, ponta, .045, e.luz);
        p.lamina(meio, ponta, .18);
      }
      p.brilho(eixo(.18), .37);
      break;
    case 'detonar': {
      // A carga converge para o pavio. O impacto dispara uma coluna.
      const h = impacto ? 2.15 * (1 - t * t) : .46 + .91 * t;
      for (const s of [-1, 1]) {
        const a = giro + s * Math.PI / 2;
        arco(a, 4.82, impacto ? .22 + .66 * t : .84 - .61 * t, .07, h * .36, e.ouro);
        p.lamina(ponto(a, .16, .06), eixo(h), .29);
      }
      p.fio(eixo(0), eixo(h), .083, e.luz);
      p.brilho(eixo(h), .21);
      break;
    }
    case 'prisao': {
      const dist = impacto ? .67 - .35 * t : .91 - .24 * t;
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n + giro * .14;
        const h = (.99 + .44 * entalhe(r.semente, 9 + i)) * abertura;
        const topo = ponto(a, dist * .78, h);
        p.lamina(ponto(a, dist, 0), topo, .23);
        p.fio(topo, ponto(a, dist * .39, h + .19), .045, e.luz);
      }
      arco(0, TAU, dist * .87, .61 * abertura, 0, d.ouro);
      break;
    }
    case 'amarra':
      for (const s of [-1, 1]) {
        const a = giro + s * Math.PI / 2;
        const ponta = arco(a, 5.6, impacto ? .56 - .32 * t : .92 - .36 * t, .04, 1.14 * abertura, e.ouro);
        p.fio(ponta, ponto(a + 5.6, .22, .62), .052, e.luz);
        p.brilho(ponta, .11);
      }
      break;
    case 'marca': {
      const dist = impacto ? .47 - .29 * t : .84 - .37 * t;
      for (let i = 0; i < 4; i++) {
        const a = q.angulo + i * Math.PI / 2;
        const canto = ponto(a, dist, .09);
        for (const s of [-1, 1]) p.fio(canto, ponto(a + s * .61, dist * .73, .09), .074, e.luz);
      }
      const h = impacto ? .11 : .11 + (1 - t) * 1.07;
      p.lamina(eixo(h + .71), eixo(h), .38);
      p.brilho(eixo(h), .14);
      break;
    }
    case 'maldicao': {
      // Olho suspenso, visto de frente na projeção isométrica.
      const h = .94 + .14 * f.pulso;
      const lado = (x: number, y: number) => ponto(-Math.PI / 4, x, h + y);
      for (const s of [-1, 1]) {
        let anterior = lado(-.84, 0);
        for (let i = 1; i <= 8; i++) {
          const x = i / 4 - 1;
          const v = lado(x * .84, s * (1 - x * x) * .37 * abertura);
          p.fio(anterior, v, .062, e.ouro);
          anterior = v;
        }
        p.lamina(lado(s * .76, 0), lado(s * .55, -.66), .12);
      }
      p.lamina(eixo(h + .31), eixo(h - .31), .24);
      p.brilho(eixo(h), .12);
      break;
    }
  }
}

// A contribuição do segundo ingrediente também ocupa o espaço do golpe,
// em vez de se resumir ao pequeno emblema central.
export function materiaDoRitual(q: QuadroExtraordinario, r: RitualVisual, f: Ritmo, i: number, n: number) {
  const u = (i + .5) / n;
  let a = f.giro + u * TAU;
  const t = f.tempo;
  let dist = .74 + .11 * Math.sin(i * 2.4);
  let h = 0;
  switch (r.gestoDoado ?? r.doacao) {
    case 'chuva':
      dist = .83 * Math.sqrt(u);
      h = f.impacto ? 0 : (1 - t) * u * 1.42;
      break;
    case 'nova': case 'onda': dist = f.impacto ? .84 : .31 + .53 * t; break;
    case 'detonar': dist = .81 - t * .57; h = u * .69; break;
    case 'explosao': case 'leque': dist = .41 + .47 * entalhe(r.semente, 42 + i); break;
    case 'marca': case 'selo': dist = .93 - t * .51; break;
    case 'amarra': case 'fio': h = .82 * u; break;
    case 'prisao': case 'terreno': dist = .86; break;
    case 'guarda': h = .71 * Math.sin(u * Math.PI); break;
    case 'maldicao': case 'espirito': h = .42 + .33 * Math.sin(a); break;
    case 'passo': case 'dardo': dist = i % 2 ? .46 : .84; break;
  }
  // A resolução acompanha a regra do pulso. As mesmas trevas podem
  // drenar inimigos ou fortalecer aliados, por exemplo.
  if (f.impacto) {
    if (r.aliados) {
      h += (r.runa === 'terra' || r.runa === 'gelo' ? .45 : 1.15) * t;
      if (r.runa === 'vento') a += f.sinal * t * Math.PI;
    } else if (r.runa === 'trevas' || r.runa === 'psiquico') {
      dist *= 1 - .86 * t;
      h += .47 * t;
    } else if (r.runa === 'fogo' || r.runa === 'raio') {
      dist += (.94 - dist) * t;
    }
  }
  if (r.familia === 'passo' || r.familia === 'fio') {
    const pos = entre(q.de, q.ate, u, .19 * dist * Math.cos(a));
    return { ...pos, h: h + .065, ang: q.angulo + Math.PI / 2 };
  }
  return { ...polar(q.ate, a, dist * (q.raio || .62)), h, ang: a };
}
