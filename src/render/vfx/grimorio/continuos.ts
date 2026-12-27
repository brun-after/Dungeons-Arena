import { numeroDePortais, portal } from './origens';
import { passagem } from './reacao';
import { descarga, particula } from './materia';
import { esteira } from './identidade';
import { ehArmadilhaDeLivro } from '../../armadilhas-visual';
import { CELULA_PX } from '../../camera-calculo';
import type { BuscaHabilidade, Habilidade } from '../../../combat/habilidades';
import type { FaseDoVoo } from '../../voo-no-3d';
import { vooDoArqueiro } from '../../arqueiro/quadro';
import { pontoEm } from '../../../combat/entrega/rota';
import { fracaoDoArco } from '../../../combat/projeteis-variacoes';
import type { EstadoJogo, Projetil } from '../../../core/estado';
import type { CenaVfx, P } from '../cena';
import type { Pincel } from '../pincel';
import { alturaDoArco, ehFrasco, fracaoDoVoo } from '../../frasco-em-voo';
import { ficha } from './cena';
import type { Forma } from './formas';
import { pintar, puxarMao } from './pintar';
import { glifo, polar, ponta, porte, rastro, soma, TAU, tons, type Tela } from './tracos';

interface Amostra {
  tick: number;
  quinas: number;
  acendeu: number;
  total: number;
  posicoes: { no: P; altura: number }[];
}

const entre = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** A chama cresce com o peso real do pulso, inclusive em efeitos reduzidos. */
export function formaDoPulso(f: Forma, id: string, pulso: number): Forma {
  return id === 'feixe_fogo' ? { ...f, escala: (f.escala ?? 1) * (0.83 + 0.2 * pulso) } : f;
}

export function avisoDeQueda(p: Tela, em: P, restantes: number): void {
  p.desenhar('orla', em.x, em.y, { sx: 3.1, sy: 1.55, cor: 0xda873a, alpha: 0.72 });
  for (let i = 0; i < restantes; i++) {
    p.desenhar('brasa', em.x + (i - (restantes - 1) / 2) * 10, em.y - 8, { sx: 0.48, cor: 0xffac51, alpha: 0.95 });
  }
}

/** A mesma peça em voo na galeria e na partida. O último ponto é sempre a cabeça. */
export function voo(p: Tela, f: Forma, pontos: readonly P[], fase: number, simples: boolean, acendeu = false): void {
  const b = pontos.at(-1), a = pontos.at(-2);
  if (!b || !a) return;
  const [cor, luz] = tons(f, 0xffe8a4);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const escala = porte[f.corpo] * (f.escala ?? 1);
  const suave = f.visual?.tinta === 'trevas' || f.visual?.tinta === 'psiquico' || f.visual?.tinta === 'veneno';
  passagem(p, f, pontos[0] ?? a, b, fase / TAU, simples);
  for (let i = 1; !suave && i < pontos.length; i++) {
    const de = pontos[i - 1], para = pontos[i];
    if (de && para) {
      const t = i / (pontos.length - 1);
      if (pontos.length === 2) rastro(p, de, para, cor, luz, escala, 1, simples);
      else p.esticar('feixe', de, para, (simples ? 9 : 15) * t * escala, { cor, alpha: t, aditivo: true });
    }
  }
  if (f.visual?.tinta === 'raio') {
    const inicio = pontos[0] ?? a;
    descarga(p, inicio, b, fase / TAU, 1, simples);
    if (f.identidade?.ponta === 'dardo') {
      // A haste condutora e duas aletas deixam a ponta legível contra a descarga.
      const base = polar(b, ang, -30);
      p.esticar('feixe', base, b, 12, { cor: luz });
      for (const l of [-1, 1]) {
        const aleta = polar(base, ang + Math.PI / 2, l * 11);
        p.esticar('cauda', aleta, b, 9, { cor });
      }
    } else if (f.origem === 'ceu' && f.cadencia === 'salva') {
      // Cada projétil da tempestade leva uma frente de nuvens e faíscas.
      p.desenhar('fumaca1', inicio.x, inicio.y, { sx: 2.6, sy: 1.1, cor: 0x473835, alpha: 0.88 });
      for (const lado of [-1, 1]) descarga(p, soma(inicio, lado * 19, 0), b, fase / TAU, 0.88, true);
    } else if (f.origem === 'ceu' && f.corpo === 'grande') {
      p.desenhar('sol', b.x, b.y, { sx: 1.72, cor, rot: fase });
    }
  }
  if (!simples) {
    if (!suave) p.desenhar('clarao', b.x, b.y, { sx: 2.15 * escala, cor, alpha: 0.73, aditivo: true });
    if (f.textura === 'elo') {
      for (const [i, no] of pontos.entries()) {
        p.desenhar(i % 2 ? 'elo' : 'elo_lado', no.x, no.y, { sx: 0.58, rot: ang, cor: luz });
      }
    }
    const n = suave ? 0 : f.corpo === 'graos' ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const centro = pontos[Math.floor(i * pontos.length / n)] ?? a;
      const no = polar(centro, fase + i * 2.4, f.corpo === 'graos' ? 7 : 4);
      p.desenhar(f.visual?.tinta === 'gelo' ? 'gelo' : particula(f), no.x, no.y, { sx: 0.32, sy: 0.37, rot: ang, cor: luz, aditivo: true });
    }
  }
  esteira(p, f, pontos, ang, fase, simples);
  const gira = f.textura === 'frasco' || (f.identidade?.ponta && ['disco', 'machado', 'shuriken', 'bumerangue'].includes(f.identidade.ponta));
  ponta(p, f, b, gira ? ang + fase * 2 : ang, cor, luz, escala, 1, simples);
  if (acendeu) p.desenhar('estrela', b.x, b.y, { sx: 1.42, cor: luz, aditivo: true });
}

export function canal(p: Tela, f: Forma, a: P, b: P, t: number, simples: boolean, exposicao = 0): void {
  const [cor, luz] = tons(f, 0xffe8a4);
  const k = porte[f.corpo] + Math.min(exposicao, 1) * 0.38;
  const luzViva = f.visual?.tinta === 'raio';
  const portais = numeroDePortais(f);
  for (let i = 0; i < (portais || 1); i++) {
    const inicio = portal(f, a, b, i);
    if (portais) glifo(p, inicio, 18, 0.58, cor, luz, t * TAU, 0.78, true, simples);
    passagem(p, f, inicio, b, t, simples);
    p.esticar('feixe', inicio, b, 29 * k, { cor, aditivo: true, alpha: 0.74 });
    if (luzViva) descarga(p, inicio, b, t, 1, simples);
    else p.esticar('feixe', inicio, b, 8 * k, { cor: luz, aditivo: true });
  }
  if (f.visual?.tinta === 'psiquico' && !simples) p.espaco?.lente(a.x, a.y, 35, 0.58);
  if (!simples) for (let i = 0; i < 7; i++) {
    const u = (t + i / 7) % 1;
    const inicio = portal(f, a, b, i % (portais || 1));
    const no = polar(entre(inicio, b, f.sentido === 'volta' ? 1 - u : u), i * 2.4 + t * TAU, 5);
    p.desenhar(particula(f), no.x, no.y, { sx: 0.44, cor: luz, aditivo: true });
  }
  p.desenhar('estrela', b.x, b.y, { cor: luz, sx: 0.78, aditivo: true });
}

/** Os selos se apagam junto com a cauda, na posição em que cada tiro nasceu. */
export function seloDeSaida(p: Tela, f: Forma, no: P, t: number, simples: boolean): void {
  if (f.origem !== 'circulos_atras' && f.origem !== 'circulos_frente') return;
  const [cor, luz] = tons(f, 0xffffff);
  const alpha = Math.min(1, (1 - t) * 2.1);
  if (alpha > 0) glifo(p, no, 16 + 6 * alpha, 0.58, cor, luz, t * TAU, alpha, true, simples);
}

function altura(pr: Projetil, a: Amostra): number {
  if (pr.rota) return pontoEm(pr.rota, pr.t ?? 0).z * CELULA_PX * 0.6;
  if (ehFrasco(pr.habilidadeId)) return alturaDoArco(a.total) * Math.sin(Math.PI * fracaoDoVoo(pr.restante, a.total));
  const d = pr.var?.distanciaDoArco;
  return d ? Math.min(48, 11 * d) * Math.sin(Math.PI * (fracaoDoArco(pr) ?? 0)) : 0;
}

export class Continuos {
  // O efeito persistente guarda o id simples. Conserve a chave compilada
  // ao observá-lo para que o próximo ataque não troque sua matéria.
  private readonly revestimentos = new WeakMap<object, Forma>();
  private readonly rastros = new Map<number, Amostra>();

  quadro(c: CenaVfx, p: Pincel, estado: EstadoJogo, buscar: BuscaHabilidade, no3d: (h: Habilidade, fase: FaseDoVoo) => boolean = () => false): void {
    const tick = estado.tick;
    const minimo = c.particulas.limite === 0;
    const simples = minimo || c.reduzido || estado.projeteis.length > 15;
    const tempo = c.reduzido ? 0 : tick / 60;
    const fase = tempo * TAU;
    const quedas = new Map<number, { ponto: P; n: number }>();
    for (const pr of estado.projeteis) {
      if (pr.habilidadeId === 'fragmentos_fogo' && !pr.invisivel) {
        const aviso = quedas.get(pr.acaoId);
        if (aviso) aviso.n++;
        else quedas.set(pr.acaoId, { ponto: c.tela(pr), n: 1 });
      }
      if (pr.invisivel || ehArmadilhaDeLivro(pr.habilidadeId) || (pr.saiEm ?? 0) > tick || (pr.var?.esperaAte ?? 0) > tick) continue;
      const h = buscar(pr.chave);
      // D-251 (26/12/2026): os tiros de precisão, a aura das armas e o Feixe polar têm desenho próprio (render/arqueiro/).
      if (!h || vooDoArqueiro(pr, h) || no3d(h, 'voo')) continue;
      const f = ficha(h);
      const [cor, luz] = tons(f, 0xffffff);
      if (pr.perm) {
        const alvo = c.ondeEsta(pr.perm.alvoId);
        if (!alvo || pr.perm.ateTick <= tick) continue;
        const centro = c.tela(alvo);
        const gira = f.permanencia === 'gira';
        const pos = gira ? polar(centro, fase, 23, 0.45) : centro;
        const u = tempo % 1;
        p.desenhar('orla', centro.x, centro.y, { sx: gira ? 1.65 : 0.4 + u * 2, sy: gira ? 0.78 : 0.2 + u,
          cor, alpha: gira ? 0.69 : 1 - u, aditivo: true });
        ponta(p, f, pos, fase, cor, luz, 0.51, 1, simples);
        continue;
      }
      const quinas = (pr.var?.paredes ?? 0) + (pr.var?.ricochetes ?? 0) + (pr.ricochetes ?? 0);
      let a = this.rastros.get(pr.id);
      if (!a || tick < a.tick || tick - a.tick > 12) {
        a = { tick: -1, quinas, acendeu: -10, posicoes: [], total: pr.restante };
        this.rastros.set(pr.id, a);
      }
      if (tick !== a.tick) {
        a.posicoes.push({ no: { x: pr.x, y: pr.y }, altura: altura(pr, a) });
        if (a.posicoes.length > (simples ? 2 : 6)) a.posicoes.shift();
        if (quinas < a.quinas) a.acendeu = tick;
        a.quinas = quinas;
        a.tick = tick;
      }
      const pontos: P[] = [];
      const r = pr.rota;
      if (r && pr.t && !pr.traz && !pr.perseguirId) {
        // Inclusive em baixa taxa de quadros, a cauda repassa a curva já percorrida.
        const n = simples ? 1 : 5;
        for (let i = n; i > 0; i--) {
          const ant = pontoEm(r, pr.t - Math.min(pr.t, 0.32) * i / n);
          pontos.push(soma(c.tela(ant), 0, -ant.z * CELULA_PX * 0.6));
        }
        const no = soma(c.tela(pr), 0, -altura(pr, a));
        pontos.push(no);
        if (h.entrega?.origem === 'circulos_atras' || h.entrega?.origem === 'circulos_frente') {
          seloDeSaida(p, f, c.tela({ x: r.ox, y: r.oy }), pr.t, simples);
        }
      } else {
        for (const am of a.posicoes) pontos.push(soma(c.tela(am.no), 0, -am.altura));
        if (pontos.length < 2) pontos.unshift(c.tela({ x: pr.x - pr.dirX * 0.25, y: pr.y - pr.dirY * 0.25 }));
      }
      voo(p, formaDoPulso(f, h.id, pr.pulso ?? 1), pontos, fase, simples, tick - a.acendeu < 5);
    }
    for (const aviso of quedas.values()) avisoDeQueda(p, aviso.ponto, aviso.n);
    for (const e of estado.entidades) {
      if (e.morto || (!e.efeitos.length && !e.canal)) continue;
      const pos = c.ondeEsta(e.id);
      if (!pos) continue;
      const em = c.tela(pos);
      const ch = e.canal;
      if (ch) {
        const h = buscar(ch.chave);
        if (h) {
          const f = ficha(h);
          const [cor, luz] = tons(f, 0xffffff);
          if (ch.tipo === 'rajada') glifo(p, em, 16, 0.67, cor, luz, fase, 1, true, simples);
          else if (ch.ponta) {
            const alvo = ch.ponta.alvoId;
            const ate = alvo ? c.ondeEsta(alvo) : ch.ponta;
            const carga = alvo ? (ch.exposicao[alvo] ?? 0) : 0;
            if (ate) canal(p, f, em, c.tela(ate), tempo, simples, carga / 60);
            if (ate && h.id === 'feixe_gelo') {
              const ponto = c.tela(ate);
              for (let i = 0; i < Math.min(4, Math.floor(carga / 8)); i++) {
                p.desenhar('faceta', ponto.x + (i - 1.5) * 7, ponto.y - 22, { sx: 0.36, cor: luz, alpha: 0.9 });
              }
            }
          }
        }
      }
      for (const ef of e.efeitos) {
        if (!ef.habilidadeId || ef.ateTick <= tick) continue;
        let f = this.revestimentos.get(ef);
        if (!f) {
          const h = buscar(ef.habilidadeId);
          if (!h || ficha(h).permanencia !== 'revestimento') continue;
          const origem = e.id === ef.origemId ? e : estado.entidades.find(o => o.id === ef.origemId);
          const ultima = origem?.ultimaHabilidade;
          const usada = ultima?.id === h.id ? buscar(ultima.chave) : undefined;
          f = ficha(usada ?? h);
          this.revestimentos.set(ef, f);
        }
        pintar(p, f, { fase: 'veste', de: em, em, piso: c.chao(pos), t: tempo / 1.5,
          iso: c.iso, reduzido: c.reduzido, minimo, cor: 0xffffff });
        break;
      }
    }
    for (const s of estado.circulos ?? []) {
      if (tick < s.desdeTick || tick >= s.ateTick) continue;
      const h = buscar(s.chave);
      if (!h) continue;
      const f = ficha(h);
      const [cor, luz] = tons(f, 0xffffff);
      const chao = c.chao(s);
      const carga = Math.min(1, s.carga / Math.max(1, s.cargaMax));
      const k = c.iso ? 0.46 : 0.86;
      glifo(p, chao, (s.raio + 0.38) * CELULA_PX, k, cor, luz, fase / 6, 0.52 + carga * 0.37, false, simples);
      const no = polar(chao, fase / 3, 14 + 13 * carga, k);
      p.desenhar(f.textura, no.x, no.y - 6, { sx: 0.64, cor: luz, rot: fase / 2 });
    }
    for (const s of estado.solos ?? []) {
      if (s.entrega || s.pulsosRestantes <= 0) continue;
      const h = buscar(s.chave);
      if (!h || h.circulo || h.fenomeno) continue;
      const f = ficha(h);
      const [cor, luz] = tons(f, 0xffffff);
      const centro = c.chao(s);
      if (h.variacao?.solo?.forma !== 'cone') glifo(p, centro, (s.raio + 0.35) * CELULA_PX, c.iso ? 0.44 : 0.84, cor, luz, fase * 0.17, 0.57, false, simples);
      if (f.textura === 'mao_ossea') {
        puxarMao(p, centro.x, centro.y + 3, 1, 0.74, luz, 0.81, c.reduzido ? 0 : tempo * 1.55 + s.id * 0.37);
      } else {
        p.desenhar(f.textura, centro.x, centro.y - 7 - Math.sin(fase) * 4, { sx: 0.74, cor, alpha: 0.81 });
      }
    }
    for (const [id, amostra] of this.rastros) if (amostra.tick !== tick) this.rastros.delete(id);
  }
}
