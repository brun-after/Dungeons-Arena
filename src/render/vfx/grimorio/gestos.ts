import type { P } from '../cena';
import type { TexturaRica } from '../texturas';
import { particula } from './materia';
import type { Forma } from './formas';
import { polar, soma, TAU, tons, type Tela } from './tracos';

// O acerto dá continuidade à arma e ao movimento de quem bateu.
// O traço ocupa o lugar dos fragmentos genéricos, inclusive no modo econômico.
type Movimento = 'talho' | 'pinça' | 'leque' | 'órbita' | 'queda' | 'bote' | 'sopro' | 'erguer' | 'puxar';
type Gesto = readonly [Movimento, TexturaRica, number, number?];
export const GESTOS: Readonly<Partial<Record<string, Gesto>>> = {
  corte_dilacerante: ['talho', 'garra', 3, -0.9], presa_dupla: ['pinça', 'garra', 2],
  basico_mangual: ['puxar', 'bola_ferro', 1], basico_rapieira: ['bote', 'lamina', 1],
  fio_cortante: ['talho', 'lamina', 1, 1.2], garra_de_harpia: ['queda', 'garra', 3],
  basico_estelar: ['órbita', 'estrela', 5], bola_de_fogo: ['erguer', 'labareda', 5],
  tiro: ['bote', 'pena', 2], flecha_arcana: ['órbita', 'runa2', 4],
  basico_besta: ['bote', 'dardo', 1], basico_elfico: ['pinça', 'mira_alvo', 2],
  basico_chifre: ['leque', 'dardo', 3], flecha_de_vento: ['sopro', 'rajada_de_ar', 3],
  dardo_toxico: ['leque', 'bolha', 5], punhal_das_sombras: ['bote', 'lamina', 2],
  dizimo_vital: ['puxar', 'gota_viva', 4], leitura_sombra: ['sopro', 'espectro', 2],
  basico_praga: ['erguer', 'bolha', 5], contragolpe: ['pinça', 'lamina', 2],
  pressagio: ['erguer', 'iris', 1], bocejo: ['sopro', 'onda_som', 3],
  leitura_armadilha: ['talho', 'elo', 5, 1.57], leitura_onda_runa: ['órbita', 'runa3', 3],
  leitura_medo: ['erguer', 'cranio', 1], leitura_provocar: ['leque', 'onda_som', 3],
  basico_adaga: ['pinça', 'lamina', 2, 0.6], basico_espectro: ['órbita', 'espectro', 3],
  basico_serrilhado: ['talho', 'shuriken', 3, 0.72], leitura_golpe_area: ['queda', 'choque', 3],
  leitura_detonar: ['leque', 'brasa', 5], frasco_oricalco: ['órbita', 'circulo_alquimico', 2],
  frasco_latao: ['leque', 'caco', 5],
  fera_falcao_1: ['bote', 'pena', 1], fera_falcao_2: ['talho', 'garra', 3, -1.2],
  fera_falcao_3: ['queda', 'asa', 2], fera_lobo_1: ['bote', 'mandibula', 1],
  fera_lobo_2: ['talho', 'garra', 3, 0.9], fera_lobo_3: ['pinça', 'mandibula', 2],
  peca_lobo: ['erguer', 'garra', 5], fera_urso_1: ['queda', 'garra', 3],
  fera_urso_2: ['erguer', 'gancho', 1], peca_urso: ['talho', 'garra', 1, -0.45],
  fera_sapo_1: ['bote', 'gota_viva', 1], fera_sapo_3: ['puxar', 'gota_viva', 1],
  peca_sapo: ['puxar', 'elo', 4], fera_tatu_1: ['erguer', 'rocha', 4],
  fera_tatu_3: ['bote', 'disco', 1], peca_tatu: ['órbita', 'blocos', 3],
  fera_revoada_1: ['queda', 'pena', 5], fera_revoada_3: ['pinça', 'iris', 2],
  peca_revoada: ['órbita', 'asa', 4], fera_cervo_1: ['pinça', 'garra', 2, 1.57],
  fera_cervo_2: ['leque', 'choque', 2],
  garras_basico_ferro: ['talho', 'garra', 3, 0.3], garras_basico_serrilhadas: ['talho', 'shuriken', 4, -1],
  garras_basico_espinho: ['leque', 'espinho', 5], garras_basico_gemeas: ['pinça', 'garra', 2, 0.8],
  garras_basico_vento: ['sopro', 'rajada_de_ar', 3],
  ult_tiro_de_contencao: ['pinça', 'algema', 2], ult_ceu_calado: ['queda', 'pena', 5],
  ult_mil_olhos: ['órbita', 'iris', 6], ult_matilha_de_flechas: ['leque', 'lobo_lunar', 3],
  ult_balanca_invertida: ['pinça', 'frasco', 2, 1.57],
};

export function gesto(p: Tela, f: Forma, g: Gesto, de: P, em: P, t: number, simples: boolean): void {
  const [modo, textura, total, inclinacao = 0] = g;
  const [cor, luz] = tons(f, 0xffffff);
  const ang = Math.atan2(em.y - de.y, em.x - de.x) + inclinacao;
  const u = 1 - (1 - t) ** 3;
  const n = simples ? Math.min(total, 2) : total;
  const alpha = 1 - t * t;
  for (let i = 0; i < n; i++) {
    const j = i - (n - 1) / 2;
    let b = ang, no: P, escala = 1.35;
    switch (modo) {
      case 'talho':
        no = polar(polar(em, b + Math.PI / 2, j * 10), b, 65 * (u - 0.5));
        p.esticar('cauda', polar(no, b, -58), no, 13, { cor, alpha });
        break;
      case 'pinça':
        b += i * Math.PI;
        no = polar(em, b, 45 * u - 54);
        break;
      case 'leque':
        b += j * 1.93 / n;
        no = polar(em, b, 40 * u);
        break;
      case 'órbita':
        b = i * TAU / n + (simples ? 0 : t * 4);
        no = polar(em, b, 21 + u * 20, 0.65);
        escala = 1; b = 0;
        break;
      case 'queda':
        no = soma(em, j * 13, (u - 1) * (60 + 12 * i));
        b = Math.PI / 2;
        break;
      case 'bote':
        no = polar(polar(em, b + Math.PI / 2, j * 15), b, u * 49 - 41);
        p.esticar('feixe', polar(no, b, -34), no, 12, { cor: luz, alpha });
        break;
      case 'sopro':
        no = polar(em, b, (u - 0.5) * 45 + j * 23);
        escala = 1.4 + 0.4 * j;
        break;
      case 'erguer':
        no = soma(em, j * 12, 11 - (47 - 9 * Math.abs(j)) * t);
        b = j * 0.18; escala = 1.9 - Math.abs(j) * 0.36;
        break;
      case 'puxar':
        no = soma(em, (de.x - em.x) * u, (de.y - em.y) * u + j * 8);
        p.esticar('cauda', em, no, 12, { cor, alpha });
        break;
    }
    p.desenhar(textura, no.x, no.y, { sx: escala, rot: b, cor: i % 2 ? luz : cor, alpha });
    if (!simples) p.desenhar(particula(f), no.x, no.y - 9 * t, { sx: 0.65, cor, alpha });
  }
}
