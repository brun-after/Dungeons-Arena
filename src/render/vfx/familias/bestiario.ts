import type { ASSINATURAS_CRIATURAS } from '../../../combat/assinaturas-criaturas';
import type { Acerto, AreaVfx, CenaVfx, DefAssinatura } from '../cena';
import { arcoDeGolpe, brotar, ondaDeChoque, tween } from '../blocos';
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
  c.tocar({ ms: 300, desenhar: (t, _ms, p) => {
    const ini = c.tela(de), fim = c.tela(a.ate);
    const metade = (1 - Math.max(0, (t - 0.34) / 0.66)) * 0.5;
    const dx = (fim.x - ini.x) * metade, dy = (fim.y - ini.y) * metade;
    const quebraA = { x: ini.x + dx, y: ini.y + dy }, quebraB = { x: fim.x - dx, y: fim.y - dy };
    for (const [a, b] of [[ini, quebraA], [quebraB, fim]] as const) {
      p.esticar('feixe', a, b, 8, { cor: 0x3d243f, alpha: 1 - t*t });
      p.esticar('feixe', a, b, 4, { cor: 0xffecfd, alpha: 1 - t*t });
    }
  } });
}

function incisoes(n: number, curtinhas: boolean): DefAssinatura {
  return { familia: 'fisico', aoAcertar: (c, a) => {
    c.tocar({ ms: curtinhas ? 210 : 290, desenhar: (t, _ms, p) => {
      const q = c.tela(a.ate);
      for (let i = 0; i < n; i++) {
        const dx = curtinhas ? Math.cos(i * 2.4) * 7 : (i - 1) * 5;
        const dy = curtinhas ? Math.sin(i * 2.4) * 5 : 0;
        const x = q.x + (curtinhas ? -8 : 9) + dx, y = q.y + dy - 2;
        if (!curtinhas) {
          const inicio = { x: x + 6, y: y - 9 }, fim = { x: x - 3, y: y + 4 };
          p.esticar('feixe', inicio, fim, 7.5, { cor: 0x4b2830, alpha: 1 - t*t });
          p.esticar('feixe', inicio, fim, 3.6, { cor: 0xfff0d2, alpha: 1 - t*t, aditivo: true });
          continue;
        }
        p.desenhar('espinho', x, y + 1, { sx: 0.34, sy: 0.24, rot: i*1.8, cor: 0x493533, alpha: 1 - t*t });
        p.desenhar('espinho', x, y, { sx: 0.29, sy: 0.19, rot: i*1.8, cor: 0xf6d364, alpha: 1 - t*t });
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
  for (const cel of a.celulas) {
    tween(c, { textura: 'rachadura', de: cel, noChao: true, s: [.65, .9], a: [1, 0], cor: 0x3c302b, ms: 340 });
    tween(c, { textura: 'rachadura', de: cel, noChao: true, s: [.4, .62], a: [.87, 0], cor: 0xf4ce99, ms: 300 });
  }
  brotar(c, a.mira, 'rachadura', 0x8b6f58, 1, 230);
  c.particulas.emitirLista([poeira(6)], a.mira.x, a.mira.y, 0xbba386);
}

function convergir(c: CenaVfx, a: AreaVfx): void {
  const pontas = [{ x: -1.2, y: -1.3 }, { x: 1.1, y: -1.2 }, { x: 0.1, y: -1.8 }];
  for (const [i, d] of pontas.entries()) {
    c.tocar({ ms: 255, atrasoMs: i * 26, desenhar: (t, _ms, p) => {
      const fim = c.chao(a.mira), ini = c.chao({ x: a.mira.x + d.x, y: a.mira.y + d.y });
      const dx = fim.x - ini.x, dy = fim.y - ini.y + 22;
      const k = Math.min(1, t / 0.82);
      p.desenhar('flecha', ini.x + dx * k, ini.y - 22 + dy * k, { rot: Math.atan2(dy, dx), sx: 0.98, sy: 0.61, alpha: 1 - k * 0.18, cor: 0xffe2a6 });
    } });
  }
}

export const BESTIARIO = {
  inspiracao_de_cinzas: { familia: 'vento', naArea: inspirar },
  giz_do_runista: noResultado,
  fungo_de_esporos: noResultado,
  bocejo_lento: { familia: 'vento', conjuracao: [em({ textura: 'fumaca2', quantidade: 1, cor: 0xcdcadf, raio: 4, alturaInicial: 12, vidaMs: [150, 220], escala: [0.13, 0.25], alpha: [0.42, 0] })], naArea: (c, a) => {
    for (let i = 0; i < (c.reduzido ? 3 : 8); i++) {
      const ang = i * 2 * Math.PI / (c.reduzido ? 3 : 8);
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const boca = { x: a.origem.x + dx * 0.3, y: a.origem.y + dy * 0.3 };
      tween(c, { textura: 'fumaca2', de: boca, para: { x: a.origem.x + dx * a.raio, y: a.origem.y + dy * a.raio }, cor: 0xc5d2d4, s: [0.22, 0.72], a: [0.50, 0], ms: 680 });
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
    c.tocar({ ms: 285, desenhar: (t, _ms, p) => {
      const q = c.tela(a.ate);
      const abertura = 4 + Math.max(0, 1 - t * 1.8) * 15;
      for (const lado of [-1, 1]) {
        const y = q.y + lado * (abertura + 2);
        const esquerda = { x: q.x - 23, y: y - lado*3 }, meio = { x: q.x - 10, y: y + lado*3 }, direita = { x: q.x + 2, y: y - lado*3 };
        p.esticar('feixe', esquerda, meio, 7, { cor: 0xe8c19b, alpha: 1 - t*t });
        p.esticar('feixe', meio, direita, 7, { cor: 0xe8c19b, alpha: 1 - t*t });
        for (const x of [esquerda.x + 4, direita.x - 4]) {
          p.esticar('feixe', { x, y }, { x: x + 1, y: y - lado*6 }, 4, { cor: 0xffeed2, alpha: 1 - t*t, aditivo: true });
        }
      }
    } });
  } },
  chicote: { familia: 'fisico', aoAcertar: (c, a) => {
    if (!a.de) return;
    const de = a.de;
    c.tocar({ ms: 295, desenhar: (t, _ms, p) => {
      const l = c.tela(de), r = c.tela(a.ate);
      const cotovelo = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 - (1 - t) * 22 };
      p.esticar('feixe', l, cotovelo, 9, { cor: 0x512e24, alpha: 1 - t*t });
      p.esticar('feixe', l, cotovelo, 5, { cor: 0xd89863, alpha: 1 - t*t });
      p.esticar('feixe', cotovelo, r, 6, { cor: 0xffc898, alpha: 1 - t*t });
    } });
  } },
  bafo_de_pluma: { familia: 'vento', conjuracao: [em({ textura: 'pena', quantidade: 1, raio: 3, alturaInicial: 8, escala: [0.18, 0.08], vidaMs: [120, 160], cor: VENTO })], aoAcertar: (c, a) => {
    c.particulas.emitirLista([fragmentos('pena', VENTO, 3)], a.ate.x, a.ate.y, VENTO);
    if (a.de) for (const d of [-0.16, 0.06, 0.21]) {
      tween(c, { textura: 'pena', de: { x:a.de.x+d, y:a.de.y }, para: { x:a.ate.x+d, y:a.ate.y }, s: [0.33,0.6], a: [1,0.35], cor: 0xf5ffeb, ms: 210 });
    }
    tween(c, { textura: 'fumaca3', de: a.de ?? a.ate, para: a.ate, cor: VENTO, s: [0.2, 0.85], ms: 210 });
  } },
  lufada_em_voo: { familia: 'vento', corpo: [corpo('onda_som', VENTO, 0.65)], rastro: [nevoa(1, { escala: [0.26, 0.45] })], impacto: [fragmentos('folha', VENTO, 3)] },
  flecha_de_vento: { familia: 'vento', corpo: [corpo('flecha', VENTO, 0.65)], rastro: [nevoa(1, { escala: [0.1, 0.21] })],
    aoAcertar: (c, a) => {
      c.tocar({ ms: 245, desenhar: (t, _ms, pincel) => {
        const q = c.tela(a.ate);
        for (const lado of [-1, 1]) {
          const x = q.x + lado * (6 + 9 * t), y = q.y - 4 - 3*t;
          pincel.desenhar('arco_golpe', x, y, { sx: lado * .26, sy: .16, rot: lado*(.7+t*.5),
            cor: 0xccffe5, alpha: 1-t, aditivo: true });
        }
      } });
    } },
  halo_de_placas: { familia: 'luz', naArea: (c, a) => { ondaDeChoque(c, a.origem, GIZ, a.raio, 340, 'choque'); } },
  pupila_do_obelisco: { familia: 'arcano',
    conjuracao: [em({ textura: 'olho', quantidade: 1, raio: 1, cor: 0xcab483, alturaInicial: 13, escala: [0.33, 0.43], alpha: [0.9, 0.55], vidaMs: [105, 145] })],
    corpo: [corpo('olho', 0xf1da9a, 0.6), corpo('gota_viva', 0x5c446c, 0.18)], rastro: [fragmentos('cintilar', GIZ, 1)] },
  pavio: { familia: 'fogo', conjuracao: [em({ textura: 'chama0', quantidade: 1, cor: 0xffcc67, raio: 3, alturaInicial: 12, vidaMs: [100, 150], escala: [0.17, 0.09], alpha: [0.95, 0] })],
    corpo: [corpo('brasa', 0xfab447, 0.7), corpo('chama0', 0xfff5ce, 0.29)], rastro: [fragmentos('cinza', 0xffebb5, 1)], impacto: [fragmentos('brasa', 0xffd86f, 4)] },
  pedra_de_funda: { familia: 'terra', corpo: [corpo('rocha', 0xa28a6a, 0.9)], rastro: [poeira(1, { escala: [0.16, 0.3] })], impacto: [fragmentos('rocha', 0x9c8874, 4)] },
  leitura_estouro: { familia: 'arcano', naArea: (c, a) => { ondaDeChoque(c, a.mira, a.cor, Math.max(0.45, a.raio), 175); } },
  leitura_golpe_area: { familia: 'terra', naArea: golpeDaLeitura },
  leitura_onda_runa: { familia: 'arcano', naArea: (c, a) => {
    c.tocar({ms:420, desenhar(t, _ms, pincel) {
      const limite = Math.max(1, a.raio) * Math.min(1, t * 1.18);
      const alpha = Math.min(1, (1-t)*4);
      for (let i = 0; i < 20; i++) {
        const ponta = (n: number) => c.chao({x:a.origem.x + Math.cos(n*Math.PI/10)*limite, y:a.origem.y + Math.sin(n*Math.PI/10)*limite});
        const de = ponta(i), ate = ponta(i+.79);
        pincel.esticar('feixe', de, ate, 5, {cor:0x41334e,alpha});
        pincel.esticar('feixe', de, ate, 2, {cor:0xd9a7ef,alpha});
      }
    }});
  } },
  leitura_golpe_ceifador: { familia: 'trevas', naArea: (c, a) => {
    arcoDeGolpe(c, a.origem, a.mira, 0x402f48, 1.55, -1, 315, 'arco_golpe');
    arcoDeGolpe(c, a.origem, a.mira, 0xccdec7, 1.25, -1, 300, 'arco_golpe');
  } },
  leitura_hesitacao: noResultado, leitura_medo: noResultado, leitura_provocar: noResultado, leitura_revelar: noResultado,
  leitura_contagio: noResultado, leitura_detonar: noResultado, leitura_atrair: noResultado, leitura_armadilha: noResultado,
  leitura_feras_voltam: noResultado, leitura_sombra: noResultado,
  combo_saraivada_central: { familia: 'arqueiro', naArea: convergir },
  combo_missil_do_orbe: { familia: 'arcano', naArea: (c, a) => {
    tween(c, { textura: 'runa2', de: a.origem, para: a.mira, s: [.46,.28], a: [1,.82], rot: [0,1.4], cor: a.cor, ms: 160 });
  } },
  combo_pulso_orbe: { familia: 'arcano', naArea: (c, a) => { ondaDeChoque(c, a.mira, a.cor, Math.max(0.54, a.raio), 260); } },
} satisfies Record<(typeof ASSINATURAS_CRIATURAS)[number], DefAssinatura>;
