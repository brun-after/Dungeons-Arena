import { fogo as chamaDoGiro } from './reacao';
import type { P } from '../cena';
import type { TexturaRica } from '../texturas';
import type { Tinta } from './arte';
import type { Forma } from './formas';
import { polar, soma, TAU, tons, type Tela } from './tracos';

// Matéria em movimento. A forma da arma continua sendo a silhueta da cabeça.
const FRAGMENTO: Record<Tinta, TexturaRica> = {
  fogo: 'labareda', gelo: 'faceta', raio: 'voltaico', vento: 'rajada_de_ar',
  terra: 'basalto', veneno: 'bolha', trevas: 'espectro', psiquico: 'dobra',
  sagrado: 'sol', fisico: 'lamina', verde: 'folha', arco: 'pena',
  sangue: 'gota_viva', prata: 'gota_viva', lua: 'runa2', osso: 'osso', cura: 'folha',
};

export function particula(f: Forma): TexturaRica {
  return f.visual ? FRAGMENTO[f.visual.tinta] : f.textura;
}

/** Descarga ramificada. A textura bifurcada muda de polaridade em três
 * estágios, sem trocar de direção quando o jogo está pausado. */
export function descarga(p: Tela, de: P, ate: P, t: number, alfa: number, simples: boolean): void {
  const largura = Math.min(80, Math.max(31, Math.hypot(ate.x - de.x, ate.y - de.y) * 0.58));
  const lado = simples || Math.floor(t * 11) % 2 === 0 ? 1 : -1;
  p.esticar('voltaico', de, ate, lado * largura, { cor: 0xf1ce50, alpha: alfa });
  if (!simples) p.esticar('voltaico', de, ate, lado * largura, { cor: 0xffed99, alpha: alfa * 0.62, aditivo: true });
}

export function eletricidade(p: Tela, f: Forma, em: P, piso: P, t: number, simples: boolean, iso: boolean): void {
  const figura = f.visual?.figura;
  const a = Math.min(1, (1 - t) * 3);
  const passo = simples ? 0 : Math.floor(t * 9) * 1.76;
  const k = iso ? 0.46 : 0.9;
  const n = simples ? 2 : 5;
  if (f.origem === 'ceu' || figura === 'pilar') {
    const chuva = f.cadencia === 'salva';
    for (let i = 0; i < (chuva ? n : 1); i++) {
      const base = chuva ? polar(piso, i * 2.4, 33 * i / n, k) : piso;
      const topo = soma(base, Math.sin(passo + i) * 24, -(f.corpo === 'grande' ? 154 : 105));
      descarga(p, topo, base, t + i, a, simples || chuva);
    }
  } else if (figura === 'onda' || figura === 'anel' || figura === 'area') {
    const r = (f.contrair ? 1 - t : 1 - (1 - t) ** 3) * 44 + 8;
    for (let i = 0; i < n; i++) {
      const b = passo + i * TAU / n;
      descarga(p, figura === 'area' ? piso : polar(piso, b - TAU / n, r, k), polar(piso, b, r, k), t, a, true);
    }
  } else if (figura === 'mira' || figura === 'arm') {
    for (const lado of [-1, 1]) descarga(p, soma(em, lado * 29, 12), soma(em, 0, -25), t, a, simples);
  } else {
    for (let i = 0; i < n; i++) {
      const no = polar(em, passo + i * TAU / n, i % 2 ? 26 : 38);
      descarga(p, em, no, t, a, true);
    }
  }
}

/** Duas frentes de corte e o material arrastado à altura da cintura.
 * A projeção encurta o eixo vertical depois da rotação, como no piso. */
export function redemoinho(p: Tela, f: Forma, centro: P, t: number, raio: number, iso: boolean,
  preparo: boolean, simples: boolean, reduzido: boolean): void {
  const [cor, luz] = tons(f, 0xffba70);
  const tinta = f.visual?.tinta;
  const k = iso ? 0.4 : 0.91;
  const s = preparo ? 22 + 18 * t : 40 + (Math.max(48, raio) - 40) * (1 - (1 - t) ** 4);
  const giro = reduzido ? 0 : TAU * (preparo ? t * 0.75 : 0.75 + t * 1.35);
  const alpha = preparo ? 0.47 + 0.5 * t : Math.min(1, (1 - t) * 3.2);
  const n = simples ? 2 : 4;
  for (const lado of [0, Math.PI]) {
    const b = giro + lado;
    if (tinta === 'psiquico' && !simples) {
      const no = polar(centro, b, s, k);
      p.espaco?.lente(no.x, no.y, 45, alpha);
    }
    p.desenhar('arco_luz', centro.x, centro.y, { sx: s / 14, rot: b, plano: k, cor, alpha });
    if (!simples) p.desenhar('arco_luz', centro.x, centro.y, {
      sx: s / 15.6, rot: b - 0.24, plano: k, cor: luz, alpha: alpha * 0.67, aditivo: true,
    });
    for (let j = 0; j < n; j++) {
      const ang = b - j * 0.48;
      const no = polar(centro, ang, s, k);
      const escala = (1.12 - j * 0.14) * (0.93 + 0.18 * Math.sin(ang));
      if (tinta === 'raio') {
        descarga(p, polar(centro, ang - 0.79, s - 8, k), no, t, alpha, true);
        continue;
      }
      const fogo = tinta === 'fogo';
      const rot = fogo ? 0 : Math.atan2(Math.cos(ang) * k, -Math.sin(ang));
      const materia = fogo && j > 0 && !reduzido ? chamaDoGiro(t + j * 0.1) :
        tinta === 'fisico' && j === 1 ? 'soco' : particula(f);
      const altura = fogo ? 10 : tinta === 'trevas' ? 5 + 7 * j + 16 * t : tinta === 'veneno' ? -j * j * 0.84 : 0;
      p.desenhar(materia, no.x, no.y - altura, {
        sx: escala * (tinta === 'trevas' ? 1.43 : 1), sy: fogo ? escala * (1.42 + Math.sin(giro * 4 + j) * 0.25) : escala,
        cor: j === 2 ? luz : cor, alpha: alpha * (0.83 + 0.17 * Math.sin(ang)), rot,
      });
    }
  }
}

/** O controle é lido pela maneira de segurar o alvo. Só o túmulo
 * glacial precisa da coroa de pontas fincadas no chão. */
export function prender(p: Tela, f: Forma, em: P, piso: P, t: number, cor: number, a: number): void {
  const u = 1 - (1 - t) ** 3;
  const tinta = f.visual?.tinta;
  const sobe = Math.min(1, t * 6);
  if (f.textura === 'teia' || f.textura === 'cipo') {
    p.desenhar(f.textura, em.x, em.y, { sx: 2.7 - 0.74 * u, sy: 2.16 * sobe, cor, alpha: a });
  } else if (f.visual?.figura === 'arm') {
    p.desenhar('mandibula', piso.x, piso.y - 5, { sx: 1.9 - u, sy: 0.91, cor, alpha: a });
  } else if (tinta === 'gelo' && f.tumulo) {
    p.desenhar('coroa', piso.x, piso.y - 26 * sobe, { sx: 2.15 - 0.48 * u, sy: 2.16 * sobe, alpha: a, cor });
  } else {
    const nome = tinta === 'terra' || f.textura === 'blocos' ? 'blocos' : tinta === 'verde' ? 'cipo' :
      tinta === 'trevas' || tinta === 'osso' ? 'grilhoes' :
        tinta === 'fisico' || tinta === 'sangue' ? 'atordoado' :
          tinta === 'vento' ? 'tufao' : tinta === 'raio' ? 'voltaico' : 'orbital';
    p.desenhar(nome, em.x, em.y - (nome === 'atordoado' ? 29 : 0), {
      sx: 2.5 - u * 0.83, sy: nome === 'atordoado' ? 0.9 : 1.93 * sobe,
      rot: nome === 'orbital' ? u * Math.PI : 0, cor, alpha: a, aditivo: nome === 'orbital',
    });
  }
}
