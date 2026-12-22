import { gesto } from './gestos';
import { particula } from './materia';
import type { P } from '../cena';
import { CELULA_PX } from '../../camera-calculo';
import type { Forma } from './formas';
import { glifo, polar, soma, TAU, tons, varrer, type Tela } from './tracos';

/** Ornamentos do desfecho da receita. Os pontos adicionais vêm das células
 * atingidas, já recortadas pelo mapa, nunca de uma segunda mira inventada. */
export function acabamento(p: Tela, f: Forma, de: P, em: P, piso: P, fase: number, corBase: number,
  pontos: readonly P[], simples: boolean, iso: boolean): void {
  const [cor, luz] = tons(f, corBase);
  const v = f.visual;
  const alfa = 1 - fase ** 2;
  const cresce = Math.min(1, fase * 5);
  const a = fase * TAU;
  const r = CELULA_PX * 0.59;
  const k = iso ? 0.44 : 0.84;
  const n = simples ? 4 : 12;
  const muralha = v?.figura === 'parede';
  const passo = Math.max(1, Math.ceil(pontos.length / n));
  for (let i = 0; i < pontos.length; i += passo) {
    const no = pontos[i];
    if (!no) continue;
    if (muralha) p.desenhar(v.tinta === 'terra' ? 'estalagmite' : 'dente', no.x, no.y - r * cresce, { sx: 1.24, sy: 1.84 * cresce, alpha: alfa, cor });
    else {
      const peso = 0.55 + 0.33 * Math.cos(a - i * 1.71);
      const base = v?.tinta === 'terra' ? 'rachadura' : v?.tinta === 'gelo' ? 'geada' :
        v?.tinta === 'veneno' ? 'poca_veneno' : v?.tinta === 'fogo' ? 'queimado' : 'orla';
      p.desenhar(base, no.x, no.y, { sx: 1.36, sy: 1.36 * k, cor, alpha: peso * alfa, aditivo: base === 'orla' });
      if (!simples) p.desenhar(particula(f), no.x, no.y - 19 * fase, { sx: 0.65, cor, rot: v?.tinta === 'fogo' ? 0 : i, alpha: alfa });
    }
  }
  for (const detalhe of v?.motivos ?? []) {
    switch (detalhe) {
      case 'troca':
        glifo(p, de, r, k, cor, luz, a, alfa, false, simples);
        glifo(p, em, r, k, luz, cor, a, alfa, false, simples);
        break;
      case 'salto':
        if (Math.hypot(de.x - em.x, de.y - em.y) > 5) p.esticar('cauda', de, em, 29, { cor, alpha: alfa, aditivo: true });
        break;
      case 'elo':
        for (const lado of [-1, 1]) {
          const b = soma(em, -r, lado * 15);
          const c = soma(em, r, -lado * 15);
          p.esticar('feixe', b, c, 8, { cor, alpha: alfa });
          for (let i = -1; i <= 1; i++) p.desenhar('elo', em.x + i * r * 0.6, em.y - i * lado * 9, {
            cor: luz, rot: -lado * 0.52, sx: 0.61, alpha: alfa,
          });
        }
        break;
      case 'fissura':
        p.desenhar('rachadura', piso.x, piso.y, { cor, sx: 2.8 * cresce, sy: 2.8 * k * cresce, alpha: alfa });
        break;
      case 'raio':
        if (v?.tinta !== 'raio') break;
        for (const lado of [-1, 1]) p.esticar('fenda', em, soma(em, lado * r, -r), 28, { cor: luz, alpha: alfa, aditivo: true });
        break;
      case 'cura':
      case 'flores':
        for (let i = -1; i <= 1; i++) {
          const b = soma(em, i * 13, -fase * 34 - i * 5);
          p.desenhar(detalhe === 'cura' ? 'estrela' : 'folha', b.x, b.y, { cor: luz, sx: 0.48, alpha: alfa, aditivo: true });
        }
        break;
      case 'espiral':
        varrer(p, em, a, r * (1.4 - fase), 1, luz, cor, alfa, simples);
        break;
      case 'chuva':
        for (let i = -1; i <= 1; i++) {
          const b = soma(piso, i * 12, -Math.max(0, 1 - fase * 2.6) * (61 + 12 * i));
          p.desenhar(v?.tinta === 'arco' ? 'dardo' : particula(f), b.x, b.y, { cor, rot: v?.tinta === 'fogo' ? 0 : Math.PI / 2, sx: 0.92, alpha: Math.max(0, 1 - fase * 2.6) });
        }
        break;
      case 'vigia':
        p.desenhar('iris', piso.x, piso.y - 11, { cor: luz, sx: 0.64, alpha: alfa, aditivo: true });
        break;
      case 'asas':
        if (v?.figura !== 'casca') for (const l of [-1, 1]) p.desenhar('asa', em.x + l * 18, em.y - 12,
          { sx: l * 1.26, sy: 1.26, alpha: alfa, rot: l * fase, cor: luz });
        break;
      default: break; // Corte, prisão, olho, sinal, guarda, costelas e onda são a figura principal.
    }
  }
  if (f.gesto) {
    gesto(p, f, f.gesto, de, em, fase, simples);
    return;
  }
  if (simples || v?.tinta === 'trevas' || v?.tinta === 'psiquico' || f.textura === 'mao_ossea') return;
  // A matéria determina tanto a silhueta quanto o movimento depois do contato.
  const sobe = v?.tinta === 'fogo';
  for (let i = 0; i < 7; i++) {
    const b = polar(em, i * 2.4, (17 + 11 * Math.sin(i * 73)) * (1 - (1 - fase) ** 3), 0.68);
    const y = b.y - (sobe ? (29 + i * 4) * fase : 53 * fase * (1 - fase));
    p.desenhar(i % 3 ? particula(f) : 'estrela', b.x, y, {
      sx: i % 3 ? 0.48 : 0.21, sy: 0.45, rot: sobe ? 0 : i + fase, cor: i % 3 ? cor : luz, alpha: alfa, aditivo: i % 3 === 0,
    });
  }
}
