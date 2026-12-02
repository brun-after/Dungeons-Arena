import type { ASSINATURAS_CRIATURAS } from '../../../combat/assinaturas-criaturas';
import type { Acerto, AreaVfx, CenaVfx, DefAssinatura } from '../cena';
import { arcoDeGolpe, brotar, feixe, ondaDeChoque, tween } from '../blocos';
import { em, nevoa, poeira } from '../emissoes';
import type { NomeTextura } from '../pincel';

const GIZ = 0xe3d6b6;
const ESPELHO = 0xffe7ef;
const COBRE = 0xe09260;
const SEIVA = 0xabce55;
const VENTO = 0xd8f1de;

/** A silhueta deste lançamento é desenhada pelo objeto ou pelo resultado confirmado da simulação. */
const noResultado: DefAssinatura = { familia: 'fisico', naArea: () => {}, emSi: () => {} };
const corpo = (textura: NomeTextura, cor: number, tamanho: number) =>
  em({ textura, cor, quantidade: 1, vidaMs: [40, 65], escala: [tamanho, tamanho], alpha: [1, 0.7], direcao: 'orientada' });
const fragmentos = (textura: NomeTextura, cor: number, n: number) =>
  em({ textura, cor, quantidade: n, vidaMs: [170, 340], velocidade: [24, 80], escala: [0.3, 0.09], giro: [-4, 4], gravidade: 110 });

/** Um fio em duas metades, inicialmente contínuo, que estala no ponto médio e recua para as pontas. */
function romperFio(c: CenaVfx, a: Acerto): void {
  if (!a.de) return;
  const de = a.de;
  c.tocar({ ms: 210, desenhar: (t, _ms, p) => {
    const ini = c.tela(de), fim = c.tela(a.ate);
    const metade = (1 - Math.max(0, (t - 0.34) / 0.66)) * 0.5;
    const dx = (fim.x - ini.x) * metade, dy = (fim.y - ini.y) * metade;
    const largura = t < 0.34 ? 1.8 : 1;
    p.esticar('feixe', ini, { x: ini.x + dx, y: ini.y + dy }, largura, { cor: 0xffdfbc, alpha: 1 - t });
    p.esticar('feixe', { x: fim.x - dx, y: fim.y - dy }, fim, largura, { cor: 0xffdfbc, alpha: 1 - t });
  } });
}

function incisoes(n: number, curtinhas: boolean): DefAssinatura {
  return { familia: 'fisico', aoAcertar: (c, a) => {
    c.tocar({ ms: curtinhas ? 135 : 230, desenhar: (t, _ms, p) => {
      const q = c.tela(a.ate);
      for (let i = 0; i < n; i++) {
        const dx = curtinhas ? Math.cos(i * 2.4) * 7 : (i - 1) * 5;
        const dy = curtinhas ? Math.sin(i * 2.4) * 5 : 0;
        p.desenhar('garra', q.x + dx, q.y + dy, { sx: curtinhas ? 0.21 : 0.49, sy: curtinhas ? 0.14 : 0.24, rot: curtinhas ? i * 1.8 : -0.45, cor: 0xf3e6ce, alpha: 1 - t });
      }
    } });
  } };
}

/** As células do anel de alcance mandam a cinza para dentro; a barriga é a última a receber as partículas. */
function inspirar(c: CenaVfx, a: AreaVfx): void {
  const borda = a.celulas.filter(q => Math.max(Math.abs(q.x - a.origem.x), Math.abs(q.y - a.origem.y)) === a.raio);
  const passo = Math.max(1, Math.ceil(borda.length / (c.reduzido ? 4 : 12)));
  for (let i = 0; i < borda.length; i += passo) {
    const q = borda[i];
    if (!q) continue;
    tween(c, { textura: i % 2 ? 'cinza' : 'fumaca3', de: q, para: a.origem, cor: i % 2 ? 0xe9daca : 0x968676, s: [0.44, 0.14], a: [0.72, 0.16], ms: 280, subir: -6 });
  }
}

function golpeDaLeitura(c: CenaVfx, a: AreaVfx): void {
  brotar(c, a.mira, 'rachadura', 0x8b6f58, 1, 230);
  c.particulas.emitirLista([poeira(6)], a.mira.x, a.mira.y, 0xbba386);
}

function convergir(c: CenaVfx, a: AreaVfx): void {
  const v = [{ x: -0.6, y: -1 }, { x: 0.65, y: -0.9 }, { x: 0.2, y: -1.5 }];
  for (const d of v) tween(c, { textura: 'flecha', de: { x: a.mira.x + d.x, y: a.mira.y + d.y }, para: a.mira, s: [0.65, 0.28], cor: 0xf7d584, ms: 180 });
}

export const BESTIARIO = {
  inspiracao_de_cinzas: { familia: 'vento', naArea: inspirar },
  giz_do_runista: noResultado,
  fungo_de_esporos: noResultado,
  bocejo_lento: { familia: 'vento', naArea: (c, a) => {
    for (let i = 0; i < (c.reduzido ? 3 : 8); i++) {
      const ang = i * 2 * Math.PI / (c.reduzido ? 3 : 8);
      tween(c, { textura: 'fumaca2', de: a.origem, para: { x: a.origem.x + Math.cos(ang) * a.raio, y: a.origem.y + Math.sin(ang) * a.raio }, cor: 0xc5d2c0, s: [0.35, 1.1], a: [0.76, 0], ms: 680 });
    }
  } },
  mola_de_cobre: { familia: 'fisico', naArea: (c, a) => {
    for (const q of a.celulas) tween(c, { textura: 'onda_som', de: q, noChao: true, cor: COBRE, s: [0.3, 0.65], sy: [0.2, 0.3], a: [0.65, 0], ms: 240 });
  } },
  escultura_glacial: noResultado,
  marca_de_seiva: { familia: 'veneno', corpo: [corpo('gota_viva', SEIVA, 0.53)], rastro: [fragmentos('folha', SEIVA, 1)] },
  fio_tenso: { familia: 'fisico', corpo: [corpo('feixe', 0xf2d7b1, 0.35)], rastro: [], aoAcertar: romperFio },
  caco_de_vidro: { familia: 'fisico', corpo: [corpo('estilhaco', 0xb7eee4, 0.6)], rastro: [], impacto: [fragmentos('estilhaco', 0xc6e9df, 3)] },
  lasca_de_espelho: { familia: 'arcano', corpo: [corpo('estilhaco', ESPELHO, 0.6)], rastro: [], impacto: [fragmentos('cintilar', ESPELHO, 3)] },
  toque_abafado: { familia: 'arcano', aoAcertar: (c, a) => { arcoDeGolpe(c, a.de, a.ate, 0xb5a3bb, 0.5); } },
  toque_de_geada: { familia: 'gelo', aoAcertar: (c, a) => { arcoDeGolpe(c, a.de, a.ate, 0xcae8ec, 0.5); } },
  toque_da_iris: { familia: 'trevas', aoAcertar: (c, a) => { arcoDeGolpe(c, a.de, a.ate, 0xaa9bb5, 0.5); } },
  picadas_do_enxame: incisoes(5, true),
  garras_paralelas: incisoes(3, false),
  mandibulas: { familia: 'fisico', aoAcertar: (c, a) => {
    c.tocar({ ms: 235, desenhar: (t, _ms, p) => {
      const q = c.tela(a.ate);
      const abertura = Math.max(0, 1 - t * 2.8) * 13;
      for (const lado of [-1, 1]) p.desenhar('garra', q.x, q.y + lado * abertura, { sx: 0.65, sy: 0.45, rot: lado * 1.57, cor: 0xebd3a7, alpha: 1 - t });
    } });
  } },
  chicote: { familia: 'fisico', aoAcertar: (c, a) => {
    if (!a.de) return;
    const de = a.de;
    c.tocar({ ms: 200, desenhar: (t, _ms, p) => {
      const l = c.tela(de), r = c.tela(a.ate);
      const cotovelo = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 - (1 - t) * 22 };
      p.esticar('feixe', l, cotovelo, 3.2, { cor: 0xae8264, alpha: 1 - t });
      p.esticar('feixe', cotovelo, r, 1.7, { cor: 0xf3b68c, alpha: 1 - t });
    } });
  } },
  bafo_de_pluma: { familia: 'vento', aoAcertar: (c, a) => {
    c.particulas.emitirLista([fragmentos('pena', VENTO, 3)], a.ate.x, a.ate.y, VENTO);
    tween(c, { textura: 'fumaca3', de: a.de ?? a.ate, para: a.ate, cor: VENTO, s: [0.2, 0.85], ms: 210 });
  } },
  lufada_em_voo: { familia: 'vento', corpo: [corpo('onda_som', VENTO, 0.65)], rastro: [nevoa(1, { escala: [0.26, 0.45] })], impacto: [fragmentos('folha', VENTO, 3)] },
  flecha_de_vento: { familia: 'vento', corpo: [corpo('flecha', VENTO, 0.65)], rastro: [nevoa(1, { escala: [0.12, 0.3] })], impacto: [nevoa(4, { escala: [0.28, 0.75] })] },
  halo_de_placas: { familia: 'luz', naArea: (c, a) => { ondaDeChoque(c, a.origem, GIZ, a.raio, 340, 'choque'); } },
  pupila_do_obelisco: { familia: 'arcano', corpo: [corpo('espinho', 0xe5d1a8, 0.6)], rastro: [fragmentos('cintilar', GIZ, 1)] },
  pavio: { familia: 'fogo', corpo: [corpo('brasa', 0xffc35b, 0.39)], rastro: [fragmentos('cinza', 0xffebb5, 1)], impacto: [fragmentos('brasa', 0xffd86f, 4)] },
  pedra_de_funda: { familia: 'terra', corpo: [corpo('rocha', 0xa28a6a, 0.9)], rastro: [poeira(1, { escala: [0.16, 0.3] })], impacto: [fragmentos('rocha', 0x9c8874, 4)] },
  leitura_estouro: { familia: 'arcano', naArea: (c, a) => { ondaDeChoque(c, a.mira, a.cor, Math.max(0.45, a.raio), 175); } },
  leitura_golpe_area: { familia: 'terra', naArea: golpeDaLeitura },
  leitura_onda_runa: { familia: 'arcano', naArea: (c, a) => {
    for (const escala of [1, 1.6]) tween(c, { textura: 'runa1', de: a.origem, noChao: true, cor: a.cor, s: [0.45, escala], a: [0.85, 0], rot: [0, 0.35], ms: 350 * escala });
  } },
  leitura_golpe_ceifador: { familia: 'trevas', naArea: (c, a) => { arcoDeGolpe(c, a.origem, a.mira, 0xacc6af, 1.3, -1, 270, 'lamina'); } },
  leitura_hesitacao: noResultado, leitura_medo: noResultado, leitura_provocar: noResultado, leitura_revelar: noResultado,
  leitura_contagio: noResultado, leitura_detonar: noResultado, leitura_atrair: noResultado, leitura_armadilha: noResultado,
  leitura_feras_voltam: noResultado, leitura_sombra: noResultado,
  combo_saraivada_central: { familia: 'arqueiro', naArea: convergir },
  combo_missil_do_orbe: { familia: 'arcano', naArea: (c, a) => { feixe(c, a.origem, a.mira, a.cor, 0.42, 180); } },
  combo_pulso_orbe: { familia: 'arcano', naArea: (c, a) => { ondaDeChoque(c, a.mira, a.cor, Math.max(0.54, a.raio), 260); } },
} satisfies Record<(typeof ASSINATURAS_CRIATURAS)[number], DefAssinatura>;
