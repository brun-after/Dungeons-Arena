import { numeroDePortais, portal } from './origens';
import { reacao } from './reacao';
import { eletricidade } from './materia';
import { totem } from './identidade';
import type { P } from '../cena';
import type { Forma } from './formas';
import { glifo, polar, ponta, porte, rastro, soma, TAU, tons, varrer, type Tela } from './tracos';

const interpolar = (a: P, b: P, t: number): P => soma(a, (b.x - a.x) * t, (b.y - a.y) * t);

/** A geometria da figura é independente do elemento. Para um cone ou linha,
 * as extremidades vêm da área confirmada ou do par de pontos do golpe.
 * Nunca desenha outra viagem depois de o projétil acertar. */
export function figura(p: Tela, f: Forma, de: P, em: P, piso: P, t: number, pontos: readonly P[],
  simples: boolean, iso: boolean, viajou: boolean): void {
  const v = f.visual;
  if (!v) return;
  const [cor, luz] = tons(f, 0xffffff);
  const k = iso ? 0.47 : 0.86;
  const ang = Math.atan2(em.y - de.y, em.x - de.x);
  const u = 1 - (1 - t) ** 3;
  const a = 1 - t * t;
  const giro = simples ? 0 : TAU * t;
  const portais = numeroDePortais(f);
  const dist = Math.hypot(em.x - de.x, em.y - de.y);
  const forte = porte[f.corpo] * (f.escala ?? 1);
  reacao(p, f, em, piso, t, simples, iso);
  totem(p, f, em, t, simples);
  if (v.tinta === 'raio') eletricidade(p, f, em, piso, t, simples, iso);
  if (!viajou && dist > (portais ? 0 : 18) && (f.cadencia === 'feixe' || v.figura === 'linha' || v.figura === 'rede')) {
    const eletrico = v.tinta === 'raio';
    const n = portais || 1;
    for (let i = 0; i < n; i++) {
      const inicio = portal(f, de, em, i);
      const origem = f.origem === 'ceu' ? soma(em, i * 9, -115) : inicio;
      const fim = interpolar(origem, em, Math.min(1, 0.45 + t * 6));
      p.esticar(eletrico ? 'voltaico' : 'feixe', origem, fim, (eletrico ? 47 : 28) * forte, { cor, alpha: a, aditivo: true });
      if (!simples) p.esticar('feixe', origem, fim, 6, { cor: luz, alpha: a, aditivo: true });
    }
  }
  switch (v.figura) {
    case 'cone': {
      const n = simples ? 3 : 7;
      for (let i = 0; i < n; i++) {
        const b = ang + (i / (n - 1) - 0.5) * 1.36;
        const destino = pontos[Math.floor((pontos.length - 1) * i / (n - 1))] ?? polar(de, b, Math.max(36, dist));
        const inicio = portal(f, de, em, Math.round(i * (portais - 1) / (n - 1)));
        const no = interpolar(inicio, destino, u);
        rastro(p, inicio, no, cor, luz, forte, a, true);
        ponta(p, f, no, Math.atan2(no.y - inicio.y, no.x - inicio.x), cor, luz, forte * 0.69, a, true);
      }
      break;
    }
    case 'arco':
      if (f.trajetoria !== 'varredura' && !v.motivos?.includes('corte')) {
        varrer(p, polar(em, ang, -18), ang - 0.9 + u * 2.4, 36 * forte, 1, cor, luz, a, simples);
      }
      break;
    case 'bicho': {
      // O par já saiu do piso em pintar. Não sobrepor outras mãos no ar.
      if (f.textura === 'mao_ossea' && f.origem === 'sob_alvo') break;
      const r = 28 * u;
      glifo(p, piso, r + 12, k, cor, luz, giro, a, false, simples);
      for (const lado of [-1, 1]) {
        const no = soma(em, lado * (13 + r * 0.48), -24 * u);
        p.desenhar(f.textura, no.x, no.y, { sx: lado * 1.19, sy: 1.19, rot: lado * (0.28 + t), cor: luz, alpha: a });
      }
      break;
    }
    case 'duo':
      if (dist > 9 && !v.motivos?.includes('troca')) {
        glifo(p, de, 28 * (1 - t), k, luz, cor, -giro, a, false, simples);
        p.esticar('cauda', de, em, 16, { cor, alpha: a, aditivo: true });
      }
      break;
    case 'rede':
      for (let i = 0; i < 3; i++) {
        const no = polar(em, i * TAU / 3 + giro * 0.12, 36 * u);
        p.esticar(v.tinta === 'raio' ? 'voltaico' : 'cauda', em, no, 21, { cor: luz, alpha: a, aditivo: true });
      }
      break;
    case 'area':
    case 'onda':
    case 'anel': {
      if (f.contrair) {
        const centro = soma(em, 0, -20);
        p.desenhar('clarao', centro.x, centro.y, { sx: 3.7 * a, cor, alpha: a * 0.88, aditivo: true });
        p.desenhar(f.textura, centro.x, centro.y, { sx: 1.26 * a, cor: luz, rot: giro, alpha: a });
      }
      if (f.trajetoria === 'orbita' || f.trajetoria === 'espiral') {
        for (let i = 0; i < 3; i++) {
          const b = i * TAU / 3 + giro;
          const no = polar(em, b, 37 + 12 * u, k);
          p.desenhar(f.textura, no.x, no.y, { cor, rot: b, sx: 0.81, alpha: a });
        }
      }
      break;
    }
  }
}
