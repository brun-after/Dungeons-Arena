import { particula } from './materia';
import type { Habilidade } from '../../../combat/habilidades';
import type { TexturaRica } from '../texturas';
import type { P } from '../cena';
import type { Forma } from './formas';
import { glifo, polar, soma, TAU, tons, type Tela } from './tracos';

/** Símbolos da própria matéria do palco. A forma corporal do personagem
 * fica a cargo da cena, inclusive na transformação e nos enxertos. */
const animais: Readonly<Partial<Record<string, TexturaRica>>> = {
  lobo: 'lobo_lunar', urso: 'urso_lunar', tatu: 'tatu_lunar', cervo: 'cervo_lunar',
  sapo: 'sapo_lunar', falcao: 'falcao_lunar', revoada: 'falcao_lunar',
};

export interface Identidade {
  fagulhas?: boolean;
  animal?: TexturaRica;
  bando?: boolean;
  ponta?: TexturaRica;
  rastro?: TexturaRica;
}

export function identidade(h: Habilidade): Identidade | undefined {
  const v = h.variacao;
  const animal = /^(?:forma|peca|fera)_([a-z]+)/.exec(h.id)?.[1];
  if (animal && animais[animal]) return { animal: animais[animal], bando: animal === 'revoada' };
  if (h.politicaImpacto !== 'projetil') return undefined;
  if (v?.retorna) {
    if (v.ricochetes) return { ponta: 'disco', rastro: 'lamina' };
    if (v.orbita) return { ponta: 'shuriken' };
    if (v.puxaNaVolta) return { ponta: 'gancho', rastro: 'elo' };
    if (v.voltaAoFalcao) return { ponta: 'asa', rastro: 'pena' };
    if (v.rastro) return { ponta: 'disco', rastro: 'fatia_aro' };
    if (v.guiado) return { ponta: 'machado' };
    if (v.divisor) return { ponta: 'lamina', rastro: 'lamina' };
    if (v.ricocheteParede) return { ponta: 'lamina', rastro: 'caco' };
    return { ponta: 'bumerangue' };
  }
  if (v?.estilhacos) return { rastro: 'estilhaco' };
  if (v?.cravarMs) return { rastro: 'prisma' };
  if (h.id === 'projetil_raio') return { ponta: 'dardo', rastro: 'pena' };
  if (h.id === 'raio_em_cadeia') return { ponta: 'runa2', rastro: 'orbital' };
  if (h.id === 'flecha_de_vento') return { rastro: 'onda_som' };
  if (h.id === 'flecha_arcana') return { rastro: 'runa2' };
  if (h.id === 'flecha_perfurante') return { ponta: 'lamina' };
  if (h.id === 'flecha_herdeira') return { ponta: 'lamina', rastro: 'pena' };
  if (h.id === 'basico_espada') return { ponta: 'lamina' };
  if (h.id === 'basico_besta') return { ponta: 'dardo', rastro: 'lamina' };
  if (h.id === 'dardo_arcano') return { ponta: 'prisma', rastro: 'runa2' };
  if (h.id === 'agulha_mental') return { ponta: 'lamina', rastro: 'olho' };
  if (h.id === 'toque_funesto') return { rastro: 'mao_ossea' };
  if (h.id === 'faisca_da_bobina') return { rastro: 'orla' };
  return undefined;
}

export function totem(p: Tela, f: Forma, em: P, t: number, simples: boolean): void {
  const animal = f.identidade?.animal;
  if (!animal) return;
  const [cor, luz] = tons(f, 0xffffff);
  const n = f.identidade?.bando && !simples ? 5 : 1;
  const a = Math.sin(Math.PI * Math.sqrt(t));
  for (let i = 0; i < n; i++) {
    const centro = soma(em, 0, -13 - (simples ? 9 : t * 33));
    const no = n === 1 ? centro : polar(centro, i * TAU / n + t * 3, 25, 0.62);
    const s = (n === 1 ? 1.7 : 0.74) * (0.88 + a * 0.21);
    if (!simples) p.desenhar('clarao', no.x, no.y, { sx: 1.4 * s, alpha: 0.46 * a, cor, aditivo: true });
    p.desenhar(animal, no.x, no.y, { sx: s, rot: animal === 'tatu_lunar' ? t * TAU : 0, cor: luz, alpha: a });
  }
}

/** A cauda acompanha o trecho já percorrido. Os adornos orbitam esse
 * trecho sem antecipar destino, colisão ou ponto de ricochete. */
export function esteira(p: Tela, f: Forma, pontos: readonly P[], ang: number, fase: number, simples: boolean): void {
  const b = pontos.at(-1), a = pontos[0];
  if (!a || !b) return;
  const [cor, luz] = tons(f, 0xffffff);
  const forma = f.visual?.figura;
  const lado = ang + Math.PI / 2;
  const cauda = f.identidade?.rastro;
  // O míssil carrega um núcleo rúnico entre dois satélites da mesma matéria.
  // A descarga só une os satélites quando a runa vigente é elétrica.
  if (cauda === 'orbital') {
    const angulo = simples ? ang : fase * 2;
    p.desenhar('orbital', b.x, b.y, { sx: 1.6, rot: angulo, cor, alpha: 0.86 });
    for (const sentido of [-1, 1]) {
      const satelite = polar(b, angulo, 21 * sentido, 0.75);
      p.desenhar(particula(f), satelite.x, satelite.y, { sx: 0.79, rot: angulo, cor: luz });
      if (!simples) p.esticar(f.visual?.tinta === 'raio' ? 'voltaico' : 'cauda', a, satelite, 18, { cor });
    }
    return;
  }
  if (cauda) for (const s of [-1, 1]) {
    const no = polar(polar(b, ang, -16), lado, 6 * s);
    p.desenhar(cauda, no.x, no.y, { sx: 0.51, rot: ang + s * 0.48, cor: luz, aditivo: true });
  }
  if (forma === 'linha') p.esticar('cauda', a, b, 29, { cor: luz, alpha: 0.78, aditivo: true });
  if (forma === 'rede' || f.trajetoria === 'convergente') {
    for (const s of [-1, 1]) {
      const no = polar(a, lado, s * 12);
      p.esticar(f.visual?.tinta === 'raio' ? 'voltaico' : 'cauda', no, b, 16, { cor: luz, aditivo: true });
    }
  }
  if (forma === 'cone') {
    for (const s of [-1, 1]) p.esticar('feixe', polar(a, lado, 6 * s), b, 6, { cor, aditivo: true });
  }
  if (f.trajetoria === 'orbita' || f.trajetoria === 'espiral') {
    for (const s of [-1, 1]) {
      const no = polar(b, fase * 3 + s * Math.PI / 2, f.trajetoria === 'orbita' ? 15 : 9, 0.68);
      p.desenhar(f.textura, no.x, no.y, { sx: 0.44, rot: fase, cor: luz, aditivo: true });
      if (!simples) p.esticar('cauda', a, no, 11, { cor, aditivo: true });
    }
  } else if (f.trajetoria === 'perseguicao') {
    p.desenhar('iris', b.x, b.y, { sx: 1.32, rot: ang, cor: luz, alpha: 0.81, aditivo: true });
  } else if (f.trajetoria === 'ricochete') {
    p.desenhar('arco_luz', b.x, b.y, { sx: 0.87, rot: fase * 3, cor: luz, aditivo: true });
  } else if (f.trajetoria === 'radial') {
    glifo(p, b, 14, 0.78, cor, luz, fase, 0.8, false, simples);
  } else if (f.trajetoria === 'varredura') {
    p.desenhar('arco_luz', b.x, b.y, { sx: 1.36, rot: ang + 0.84, cor, aditivo: true });
  }
}
