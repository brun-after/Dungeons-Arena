// O que os círculos do Alquimista mostram em cada momento (marco 60, 05/12/2026, D-215), feito à mão pelo evento
// `circulo` da simulação. Só desenho; o aro que fica no chão é de render/circulos-alquimicos.ts.
// - inscrito: o giz risca o aro (o traço gira e assenta) e as runas sobem; na Transposição, o fio de prata até o par;
// - frasco: o frasco mirado no círculo voa em arco e quebra no centro, na hora em que a alimentação chega;
// - alimentado: o aro acende na cor do golpe; o eco fraco (passagem ou de dentro) é um brilho tênue que corre ao centro;
// - liberado: o efeito final, um por tipo, mais forte quanto mais carga, nas cores da mistura (cada parte, na proporção);
//   o círculo vazio só estala e se apaga (liberar cedo quase não faz nada);
// - sumiu: o aro se desfaz em pó cinza; bloqueou: o mercúrio ondula onde segurou o tiro; trocou: o redemoinho de prata.

import type { TipoCirculo } from '../../combat/circulos/tipos';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import type { PontoVisual } from '../../entities/entidade';
import { raioVisual } from '../circulos-alquimicos';
import { COR_DA_RUNA } from './manifestacao-runa';
import { cair, circuloNoChao, clarao, feixe, ondaDeChoque, orbitar, tween } from './blocos';
import type { CenaVfx, P } from './cena';
import { emVolta, estourar, fechar, subir, type Gesto } from './gestos-base';
import { sai } from './pincel';

type EventoCirculo = Extract<EventoSimulacao, { t: 'circulo' }>;

/** A cor de cada tipo (a mesma do aro no chão). */
const COR: Readonly<Record<TipoCirculo, number>> = {
  refracao: 0xd8e8ff, condensacao: 0x7ac8e8, petrificacao: 0xb08a5a, inversao: 0xe0a8f0, transposicao: 0xc8d3dc, espelho: 0xb8c4cc, natureza: 0x8fd16a,
};
const PRATA = 0xdfe8f0;
/** As cores do prisma da Refração (a luz que se parte), do vermelho ao violeta. */
const PRISMA = [0xff7a6b, 0xffc86b, 0xf4f08a, 0x8df0a0, 0x7ad8ff, 0xb59bff] as const;
/** A pedra da Petrificação: o cinza claro do golpe que fecha em estátua. */
const PEDRA = 0xb8b8b4;
const NEUTRO = 0x9a9488;
/** A carga que conta como "cheio" no desenho (a maior `cargaMax` dos círculos). */
const CHEIO = 6;

const corDe = (ev: EventoCirculo): number => (ev.elemento ? COR_DA_RUNA[ev.elemento] : COR[ev.tipo]);
/** As cores da mistura, cada uma repetida na proporção dela (para sortear as peças do Liberar). */
function paleta(ev: EventoCirculo): number[] {
  const out: number[] = [];
  for (const { parte, pct } of ev.partes ?? []) for (let i = 0; i < Math.max(1, Math.round(pct * 10)); i++) out.push(parte === 'neutro' ? NEUTRO : COR_DA_RUNA[parte]);
  return out.length > 0 ? out : [corDe(ev)];
}
const tinta = (cores: readonly number[], i: number): number => cores[i % cores.length] ?? 0xffffff;

/** Uma peça que voa em arco de `de` a `para` (o frasco, o caco), com a sombra e o giro. */
function emArco(c: CenaVfx, de: P, para: P, textura: 'frasco' | 'caco' | 'rocha' | 'gota_viva', cor: number, ms: number, altura = 1.2, aoChegar?: () => void, tamanho = 0.55): void {
  c.tocar({
    ms,
    ...(aoChegar ? { aoFim: aoChegar } : {}),
    desenhar: (t, _ms, p) => {
      const chao = { x: de.x + (para.x - de.x) * t, y: de.y + (para.y - de.y) * t };
      const s = c.chao(chao);
      const ar = c.tela(chao);
      const h = altura * 48 * 4 * t * (1 - t);
      p.desenhar('ponto', s.x, s.y, { sx: 0.35, sy: 0.15, alpha: 0.35, cor: 0x1c1a14 });
      p.desenhar(textura, ar.x, ar.y - h, { sx: tamanho, sy: tamanho, alpha: 1, rot: t * 9, cor });
    },
  });
}

/** O giz que risca o aro e assenta; as runas sobem da borda. */
const inscrever = (ev: EventoCirculo): Gesto => (c, g) => {
  const r = ev.raio * 2 + 1;
  tween(c, { textura: 'circulo_alquimico', de: g.em, s: [0.3 * r, r], a: [0, 0.9], rot: [2.4, 0], cor: COR[ev.tipo], aditivo: true, ms: 420, curva: sai, noChao: true });
  emVolta(g.em, ev.raio + 0.4, 6, Math.random()).forEach((p, i) => {
    tween(c, { textura: 'runa1', de: p, s: [0.25, 0.35], a: [1, 0], cor: COR[ev.tipo], aditivo: true, ms: 600, atrasoMs: i * 50, subir: -18 });
  });
  if (ev.deX !== undefined && ev.deY !== undefined) feixe(c, { x: ev.deX, y: ev.deY }, g.em, PRATA, 0.25, 420);
};

/** O frasco no círculo: o arco, o vidro que quebra no centro e o aro que acende. */
const frascoNoCirculo = (ev: EventoCirculo, ms: number): Gesto => (c, g) => {
  if (!g.de) return;
  const cor = corDe(ev);
  emArco(c, g.de, g.em, 'frasco', cor, ms, 1.4, () => {
    estourar(c, g.em, 'caco', 0xe8f4f0, 6, 0.7, 280, 0.35);
    clarao(c, g.em, cor, 1, 160);
  });
};

/** A alimentação: o aro pulsa; a fraca (o eco) é um fio tênue que corre ao centro. */
const alimentar = (ev: EventoCirculo): Gesto => (c, g) => {
  const cor = corDe(ev);
  const forte = (ev.peso ?? 0) >= 1;
  const r = ev.raio * 2 + 1;
  tween(c, { textura: 'circulo_runico', de: g.em, s: [r * 0.9, r * 1.02], a: [forte ? 0.8 : 0.35, 0], cor, aditivo: true, ms: forte ? 360 : 260, noChao: true });
  if (!forte) fechar(c, g.em, 'cintilar', cor, 4, ev.raio + 0.5, 320, 0.25);
};

/**
 * A Refração responde (05/12/2026): o golpe entra no centro, o prisma gira e se parte; cada fragmento é um respingo do
 * que foi lançado (a gota do líquido, na cor do golpe) que sai do centro em arco e respinga no hostil no tick em que o
 * núcleo fere (`chegaEm`), com um caco de vidro que brilha junto.
 */
function refratar(ev: EventoCirculo, pos: (id: string) => PontoVisual | null): Gesto {
  return (c, g) => {
    const cor = corDe(ev);
    // O prisma no centro: o losango de luz que gira e o clarão que se abre.
    tween(c, { textura: 'hexagono', de: g.em, s: [0.3, 0.75], a: [1, 0], rot: [0, 2.6], cor: 0xffffff, aditivo: true, ms: 300, curva: sai });
    clarao(c, g.em, cor, 0.9, 140);
    emVolta(g.em, 0.5, 6, Math.random()).forEach((p, i) => {
      tween(c, { textura: 'cintilar', de: g.em, para: p, s: [0.35, 0.1], a: [1, 0], cor: PRISMA[i % PRISMA.length] ?? cor, aditivo: true, ms: 220, curva: sai });
    });
    const ids = ev.alvos ?? [];
    ids.forEach((id, i) => {
      const p = pos(id);
      if (!p) return;
      const ms = Math.max(80, ((ev.chegaEm?.[i] ?? ev.tick + 6) - ev.tick) * DT_MS);
      const brilho = PRISMA[(i * 2) % PRISMA.length] ?? cor;
      emArco(c, g.em, p, 'gota_viva', cor, ms, 0.7, () => {
        estourar(c, p, 'gota_viva', cor, 6, 0.55, 300, 0.25);
        estourar(c, p, 'cintilar', brilho, 3, 0.4, 220, 0.2);
        c.marca('poca_veneno', p.x, p.y, cor, 0.35, 500, true);
      }, 0.42);
      emArco(c, g.em, p, 'caco', brilho, ms, 0.9, undefined, 0.3);
    });
  };
}

/** O efeito final, um por tipo; `k` vai de 0 (vazio) a 1 (cheio). */
function liberar(ev: EventoCirculo, pos: (id: string) => PontoVisual | null): Gesto {
  return (c, g) => {
    const k = Math.min(1, (ev.peso ?? 0) / CHEIO);
    const cores = paleta(ev);
    const cor = tinta(cores, 0);
    const r = ev.raio * 2 + 1;
    const alvos = (ev.alvos ?? []).map((id) => pos(id)).filter((p): p is PontoVisual => !!p);
    // O aro se ergue e se desfaz (todo Liberar); vazio, só um estalo curto.
    tween(c, { textura: 'circulo_alquimico', de: g.em, s: [r, r * (1.05 + 0.35 * k)], a: [1, 0], rot: [0, -1.2 - k], cor: COR[ev.tipo], aditivo: true, ms: 380 + 320 * k, curva: sai, noChao: true });
    if (k <= 0) {
      estourar(c, g.em, 'cintilar', NEUTRO, 4, ev.raio * 0.6, 260, 0.25);
      return;
    }
    clarao(c, g.em, cor, 1.2 + 1.6 * k, 200 + 120 * k);
    if (k > 0.6) c.tremor(k > 0.9 ? 'forte' : 'leve');
    // As runas da mistura sobem do aro, uma cor por parte (mais quanto mais cheio).
    emVolta(g.em, ev.raio + 0.3, Math.round(4 + 8 * k), Math.random()).forEach((p, i) => {
      tween(c, { textura: i % 2 ? 'runa2' : 'runa3', de: p, s: [0.3, 0.45], a: [1, 0], cor: tinta(cores, i), aditivo: true, ms: 700, atrasoMs: i * 30, subir: -26 - 20 * k });
    });
    switch (ev.tipo) {
      case 'refracao': {
        // O prisma grande gira, se carrega e estoura: os fragmentos guardados saem todos de uma vez, em volta, nas
        // faixas do prisma alternadas com as cores da mistura, e os que têm alvo voam até ele deixando o fio de luz.
        tween(c, { textura: 'hexagono', de: g.em, s: [0.6, 1.4 + k], a: [1, 0], rot: [0, 5], cor: 0xffffff, aditivo: true, ms: 380, curva: sai });
        const n = Math.round(6 + 14 * k);
        emVolta(g.em, ev.raio + 1.5 + 1.5 * k, n, Math.random()).forEach((p, i) => {
          const faixa = i % 2 ? (PRISMA[i % PRISMA.length] ?? cor) : tinta(cores, i);
          tween(c, { textura: 'estilhaco', de: g.em, para: p, s: [0.55, 0.25], a: [1, 0], rot: [0, 8], cor: faixa, aditivo: true, ms: 320, atrasoMs: 120 + (i % 4) * 25, curva: sai });
        });
        alvos.forEach((p, i) => {
          const faixa = PRISMA[i % PRISMA.length] ?? cor;
          tween(c, { textura: 'feixe', de: g.em, para: p, s: [0.3, 0.1], a: [0.7, 0], cor: faixa, aditivo: true, ms: 260, atrasoMs: 120 + i * 35 });
          tween(c, { textura: 'estilhaco', de: g.em, para: p, s: [0.65, 0.45], a: [1, 0.8], rot: [0, 6], cor: faixa, aditivo: true, ms: 200, atrasoMs: 120 + i * 35, aoFim: () => { estourar(c, p, 'cintilar', faixa, 5, 0.5, 260, 0.3); } });
        });
        break;
      }
      case 'condensacao': {
        // O círculo se fecha num ponto e a gota densa cai no mais forte.
        fechar(c, g.em, 'gota_viva', cor, Math.round(6 + 6 * k), ev.raio + 1, 340, 0.4, () => {
          const em = alvos[0] ?? g.em;
          cair(c, em, 'gota_viva', cor, { altura: 3.5, ms: 260, tamanho: 1 + k, aoChegar: () => { ondaDeChoque(c, em, cor, 1.2 + 1.4 * k, 420); estourar(c, em, 'gota_viva', cor, 8, 1, 360, 0.35); } });
        });
        break;
      }
      case 'petrificacao': {
        // 05/12/2026: sem a terra; quem estava dentro vira estátua (o corpo fica cinza pelo tempo do estado,
        // render/circulos-alquimicos.ts > pedraDe). Aqui, só o lampejo cinza que fecha a pedra e o pó claro que assenta.
        for (const p of alvos) {
          clarao(c, p, PEDRA, 1 + 0.5 * k, 220);
          estourar(c, p, 'cinza', PEDRA, 6, 0.5, 420, 0.3);
        }
        break;
      }
      case 'inversao': {
        // Dois aros giram em sentidos opostos e trocam de cor; os estados saem de quem está dentro.
        for (const [lado, cr] of [[1, cor], [-1, tinta(cores, 1)]] as const) {
          tween(c, { textura: 'circulo_runico', de: g.em, s: [r * 0.6, r * (1 + 0.3 * k)], a: [0.9, 0], rot: [0, lado * (3 + 3 * k)], cor: cr, corFim: lado > 0 ? tinta(cores, 1) : cor, aditivo: true, ms: 620, noChao: true });
        }
        for (const p of alvos) subir(c, p, 'cintilar', tinta(cores, 1), 3, 1, 600, 0.3);
        break;
      }
      case 'transposicao': {
        // O redemoinho de prata nos dois círculos e o fio entre eles.
        const outro = ev.deX !== undefined && ev.deY !== undefined ? { x: ev.deX, y: ev.deY } : null;
        for (const em of outro ? [g.em, outro] : [g.em]) orbitar(c, () => em, 'gota_viva', PRATA, { n: Math.round(4 + 4 * k), raio: ev.raio + 0.4, ms: 620, voltas: 0.8, tamanho: 0.4, aditivo: true });
        if (outro) feixe(c, g.em, outro, PRATA, 0.4 + 0.4 * k, 360);
        break;
      }
      case 'espelho': {
        // A parede de mercúrio desaba para fora em onda e respinga.
        ondaDeChoque(c, g.em, PRATA, ev.raio + 1 + 1.5 * k, 460, 'onda_som');
        estourar(c, g.em, 'gota_viva', PRATA, Math.round(8 + 8 * k), ev.raio + 1.4, 420, 0.4);
        break;
      }
      case 'natureza': {
        // O glifo do elemento novo se grava em cada um e fica girando.
        for (const [i, p] of alvos.entries()) {
          tween(c, { textura: 'runa3', de: p, s: [1.4, 0.6], a: [0, 1], rot: [0.8, 0], cor: tinta(cores, i), aditivo: true, ms: 420, subir: -16 });
          orbitar(c, () => p, 'runa2', tinta(cores, i), { n: 3, raio: 0.5, ms: 900, voltas: 1, tamanho: 0.35, aditivo: true });
        }
        if (alvos.length === 0) circuloNoChao(c, () => g.em, 'circulo_runico', cor, r, 600, 1.5);
        break;
      }
    }
  };
}

/**
 * 06/12/2026: a ultimate entrou no círculo: o clarão na cor dela, o aro novo que fecha de fora para dentro e as runas
 * que descem ao centro. O Liberar dele é o espetáculo da ultimate (render/efeitos-habilidade.ts); aqui, só o aro que sobe.
 */
const converter = (ev: EventoCirculo): Gesto => (c, g) => {
  const cor = corDe(ev);
  const r = ev.raio * 2 + 1;
  clarao(c, g.em, cor, 1.6, 260);
  tween(c, { textura: 'circulo_alquimico', de: g.em, s: [r * 1.8, r], a: [0, 1], rot: [-2, 0], cor, aditivo: true, ms: 520, curva: sai, noChao: true });
  fechar(c, g.em, 'runa2', cor, 8, ev.raio + 1.5, 520, 0.4);
  c.tremor('leve');
};
const liberarUltimate = (ev: EventoCirculo): Gesto => (c, g) => {
  const r = ev.raio * 2 + 1;
  tween(c, { textura: 'circulo_alquimico', de: g.em, s: [r, r * 1.5], a: [1, 0], rot: [0, -2], cor: corDe(ev), aditivo: true, ms: 600, curva: sai, noChao: true });
};

/** O gesto do evento do círculo (o frasco chega no `chegaTick`, contado do tick do evento). */
export function gestoDoCirculo(bruto: EventoCirculo, pos: (id: string) => PontoVisual | null): Gesto | undefined {
  // 06/12/2026: o desenho usa o raio de agora (o círculo nasce menor e cresce com a carga; o jogo, não).
  const ev = { ...bruto, raio: raioVisual(bruto.raio, bruto.cheio ?? 0) };
  if (ev.fase === 'convertido') return converter(ev);
  if (ev.fase === 'liberado' && ev.ultimateId) return liberarUltimate(ev);
  switch (ev.fase) {
    case 'inscrito': return inscrever(ev);
    case 'frasco': return frascoNoCirculo(ev, Math.max(120, ((ev.chegaTick ?? ev.tick) - ev.tick) * DT_MS));
    case 'alimentado': return alimentar(ev);
    case 'liberado': return liberar(ev, pos);
    case 'sumiu': return (c, g) => {
      estourar(c, g.em, 'cinza', NEUTRO, 8, ev.raio + 0.4, 520, 0.3);
      tween(c, { textura: 'circulo_alquimico', de: g.em, s: [ev.raio * 2 + 1, ev.raio * 2 + 1], a: [0.5, 0], cor: NEUTRO, ms: 500, noChao: true });
    };
    case 'bloqueou': return (c) => {
      if (ev.deX === undefined || ev.deY === undefined) return;
      const em = { x: ev.deX, y: ev.deY };
      tween(c, { textura: 'onda_som', de: em, s: [0.3, 0.9], a: [0.9, 0], cor: PRATA, aditivo: true, ms: 260 });
      estourar(c, em, 'gota_viva', PRATA, 4, 0.5, 260, 0.25);
    };
    case 'trocou': return (c, g) => { orbitar(c, () => g.em, 'gota_viva', PRATA, { n: 6, raio: ev.raio + 0.5, ms: 500, voltas: 1, tamanho: 0.35, aditivo: true }); };
    case 'resposta': if (ev.tipo === 'refracao') return refratar(ev, pos);
      return (c, g) => { tween(c, { textura: 'circulo_runico', de: g.em, s: [ev.raio * 1.6, ev.raio * 2.2 + 1], a: [0.5, 0], cor: corDe(ev), aditivo: true, ms: 240, noChao: true }); };
  }
}
