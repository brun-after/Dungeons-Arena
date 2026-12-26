// O Arqueiro na tela, quadro a quadro (26/12/2026, D-251): lê do estado as linhas de mira, os tiros, as pontas, o Feixe
// polar, a Linha do Espelho e as marcas, e desenha cada um com o pincel da cena (a malha do mundo 3D, em
// cena3d/arqueiro3d.ts, ou o Pixi na cena 2D, em render/telegrafia.ts). Só desenho: guarda de onde cada tiro saiu e o que
// ainda está sumindo.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo, Projetil } from '../../core/estado';
import { DT_MS } from '../../core/loop';
import { ticksDe } from '../../core/tempo';
import { resolverHabilidade } from '../../combat/compilar-habilidade';
import { PAVIO_MS, ONDA_MS } from '../../combat/flechas-impacto';
import type { FlechaCravada } from '../../combat/flechas-impacto';
import type { Ponta } from '../../combat/flechas';
import type { Habilidade } from '../../combat/habilidades';
import { alcanceDaMira, cargaDaMira, precisaoDe } from '../../combat/mira-de-precisao';
import { habilidadeDoAtor } from '../../combat/perfil';
import { armaPorBasico } from '../../data/basicos-do-arsenal';
import type { Entidade } from '../../entities/entidade';
import type { P } from '../vfx/cena';
import { esteiraDaAura, flechaDoTomo } from './arsenal';
import { ALTURA_DO_VOO, eixoDe, elementoDaHabilidade, materiaDe, tintaDe, type Traco } from './base';
import { desenharMarca, desenharPavio, type Marca } from './marcas';
import type { Materia } from './materia';
import { desenharDobra, desenharEspelho, noArco, type VeuDoEspelho } from './espelho';
import { desenharEstalo, desenharMira } from './mira';
import type { PincelDoArqueiro } from './pincel';
import { adorno, desenharTiro, feixe, flor, type Voo } from './tiros';

/** A batida no espelho e a onda que ela deixa no véu. */
const DOBRA_MS = 420, ONDA_NO_VEU_MS = 1000;
const RESTO_DO_FEIXE_MS = 260, FLOR_MS = 900;
/** O rumo do mouse chega 20 vezes por segundo: a linha desenhada desliza até ele neste tempo. */
const DESLIZE_DA_MIRA_MS = 40;

export interface VistaDoArqueiro {
  estado: EstadoJogo;
  ctx: ContextoSimulacao;
  idLocal: string | null;
  /** Onde o corpo está na tela agora, em células (o desenhado, já suavizado). */
  onde: (e: Entidade) => P;
  tempoMs: number;
  simples: boolean;
  reduzido: boolean;
  /** Só o que está na vista é desenhado. */
  naVista: (p: P, folga: number) => boolean;
  /** A cena 3D desenha o véu do espelho com o shader dela (cena3d/veu-do-espelho3d.ts). */
  veu3d?: boolean;
}

interface Saida { x: number; y: number; feixe: { materia: Materia; raio: number } | null; ultimo: P; ang: number }
interface Sumindo { de: P; ate: P; ang: number; materia: Materia; raio: number; desdeMs: number; semente: number }

/** É o desenho daqui que o mostra (e não o voo do grimório, render/vfx/grimorio/continuos.ts)? */
export const vooDoArqueiro = (p: Pick<Projetil, 'pontaArqueiro'>, h: Pick<Habilidade, 'arremesso' | 'estouro'>): boolean =>
  !!p.pontaArqueiro?.tiro || !!h.arremesso || !!h.estouro;

export class QuadroDoArqueiro {
  private readonly saidas = new Map<number, Saida>();
  private sumindo: Sumindo[] = [];
  private readonly dobrados = new Set<number>();
  private dobras: { em: P; ang: number; desdeMs: number; veu: string | null; x: number }[] = [];
  private readonly rumos = new Map<string, { ang: number; em: number }>();
  /** Os véus de pé neste quadro, para a cena 3D. */
  veus: VeuDoEspelho[] = [];

  desenhar(m: PincelDoArqueiro, v: VistaDoArqueiro): void {
    const tr: Traco = { m, t: v.reduzido ? 0 : v.tempoMs / 1000, simples: v.simples || v.reduzido };
    this.linhas(tr, v);
    this.projeteis(tr, v);
    this.restos(tr, v);
    this.marcas(tr, v);
  }

  /** As miras, o estalo da corda e os espelhos de pé. */
  private linhas(tr: Traco, v: VistaDoArqueiro): void {
    this.veus = [];
    const { estado, ctx } = v, { tick } = estado, regras = ctx.balance.ajustesClasses.arqueiro.precisao;
    for (const e of estado.entidades) {
      const linha = e.movimentoClasse?.linha;
      if (linha && linha.ateTick > tick && v.naVista(linha, linha.celulas)) {
        const chave = `${e.id}:${linha.desdeTick}`, ondas = this.dobras.filter((d) => d.veu === chave).map((d) => ({ x: d.x, h: ALTURA_DO_VOO, u: (v.tempoMs - d.desdeMs) / ONDA_NO_VEU_MS }));
        const veu: VeuDoEspelho = { chave, meio: linha, dirX: linha.dirX, dirY: linha.dirY, celulas: linha.celulas, ondas,
          idade: ((tick - linha.desdeTick) * DT_MS) / 1000, falta: ((linha.ateTick - tick) * DT_MS) / 1000 };
        desenharEspelho(tr, veu, !v.veu3d);
        this.veus.push(veu);
      }
      const mira = e.miraPrecisao, tiro = e.acao?.tiro;
      if ((!mira && !tiro) || e.morto) continue;
      const id = mira?.habilidadeId ?? e.acao?.habilidadeId ?? '', p = precisaoDe(ctx, e, id);
      if (!p) continue;
      const em = v.onde(e), tinta = tintaDe(p.forma, materiaDe(p.forma, elementoDaHabilidade(habilidadeDoAtor(ctx, e, id, tick))));
      if (mira) {
        const alvo = mira.guia === 'alvo' ? estado.entidades.find((o) => o.id === mira.alvoId) : undefined, para = alvo && v.onde(alvo);
        desenharMira(tr, {
          em, ang: para ? Math.atan2(para.y - em.y, para.x - em.x) : this.rumoDaLinha(e.id, Math.atan2(mira.rumoY, mira.rumoX), mira.guia === 'mouse' && !v.reduzido, v.tempoMs), tinta, inteira: e.id === v.idLocal,
          alcance: alcanceDaMira(mira, tick), ate: mira.ate, carga: cargaDaMira(mira, tick), largura: regras.largura, alvo: para ?? null,
          contas: (e.flechasProntas ?? []).filter((f) => f.id !== id).map((f) => this.tintaDaPronta(v, f.chave)),
        });
      } else if (tiro && e.acao) {
        const dura = Math.max(1, e.acao.lancamentoTick - e.acao.inicioTick);
        desenharEstalo(tr, em, Math.atan2(tiro.rumoY, tiro.rumoX), tiro.alcance, regras.largura, tinta, Math.min(1, Math.max(0, (tick - e.acao.inicioTick) / dura)));
      }
    }
  }

  /** D-253: com o mouse, a linha desliza entre um rumo e o seguinte em vez de pular. */
  private rumoDaLinha(id: string, alvo: number, desliza: boolean, agoraMs: number): number {
    const antes = this.rumos.get(id), dt = antes ? agoraMs - antes.em : Infinity;
    const falta = antes ? Math.atan2(Math.sin(alvo - antes.ang), Math.cos(alvo - antes.ang)) : 0;
    const ang = antes && desliza && dt < 200 ? antes.ang + falta * (1 - Math.exp(-dt / DESLIZE_DA_MIRA_MS)) : alvo;
    if (this.rumos.size > 60) this.rumos.clear();
    this.rumos.set(id, { ang, em: agoraMs });
    return ang;
  }

  private tintaDaPronta(v: VistaDoArqueiro, chave: string) {
    const h = resolverHabilidade(v.ctx, chave), forma = h?.precisao?.forma ?? 'arremesso';
    return tintaDe(forma, materiaDe(forma, elementoDaHabilidade(h)));
  }

  private materiaDaPonta(v: VistaDoArqueiro, p: Ponta): Materia | null {
    return materiaDe(p.forma, p.elemento ?? elementoDaHabilidade(resolverHabilidade(v.ctx, p.chave)));
  }

  private projeteis(tr: Traco, v: VistaDoArqueiro): void {
    const { estado, ctx } = v, vistos = new Set<number>();
    for (const pr of estado.projeteis) {
      if (pr.invisivel || pr.perm || (pr.saiEm ?? 0) > estado.tick || (pr.var?.esperaAte ?? 0) > estado.tick) continue;
      const h = resolverHabilidade(ctx, pr.chave);
      if (!h) continue;
      if (pr.espelhado !== undefined && !this.dobrados.has(pr.id)) this.dobrou(pr, v);
      const daqui = vooDoArqueiro(pr, h);
      if (!daqui && !pr.pontaArqueiro) continue;
      vistos.add(pr.id);
      const ang = Math.atan2(pr.dirY, pr.dirX), em = { x: pr.x, y: pr.y };
      let s = this.saidas.get(pr.id);
      if (!s) {
        const dono = estado.entidades.find((e) => e.id === pr.donoId), mao = dono && v.onde(dono);
        // O par da Linha do Espelho e o tiro visto já no meio do caminho nascem onde estão.
        const eFeixe = !!h.estouro && !h.arremesso && !pr.pontaArqueiro?.tiro, longe = mao ? Math.hypot(em.x - mao.x, em.y - mao.y) : Infinity;
        // O feixe é uma linha só: mesmo visto tarde (quadros lentos), ele se liga à mão se vem dela.
        const daMao = mao && longe > 0 && ((em.x - mao.x) * Math.cos(ang) + (em.y - mao.y) * Math.sin(ang)) / longe > 0.97;
        const de = mao && pr.espelhado === undefined && longe < (eFeixe && daMao ? 12 : 2.5) ? mao : em;
        s = { x: de.x, y: de.y, feixe: eFeixe ? { materia: (elementoDaHabilidade(h) ?? 'gelo') as Materia, raio: h.raioArea } : null, ultimo: em, ang };
        this.saidas.set(pr.id, s);
      }
      s.ultimo = em;
      s.ang = ang;
      if (!v.naVista(em, s.feixe || pr.pontaArqueiro?.tiro ? 12 : 3)) continue;
      const voo: Voo = { no: tr.m.no(em, ALTURA_DO_VOO), origem: eixoDe(tr.m.no(s, ALTURA_DO_VOO + 0.08), ang)(0.3), ang, percorrido: Math.hypot(em.x - s.x, em.y - s.y) };
      const mistura = pr.pontaArqueiro;
      if (s.feixe) feixe(tr, voo, s.feixe.materia, 1);
      else if (mistura?.tiro) desenharTiro(tr, voo, mistura.tiro.forma, this.materiaDaPonta(v, mistura.tiro), mistura.cheia);
      else if (h.arremesso) {
        const arma = armaPorBasico.get(pr.habilidadeId);
        if (arma?.voo === 'flecha') flechaDoTomo(tr, voo.no, ang, arma.id);
        else if (arma?.voo === 'aura') esteiraDaAura(tr, voo.no, ang, arma, voo.percorrido);
      }
      const ordem = mistura?.tiro ? 2 : 0;
      mistura?.pontas.forEach((ponta, i) => { adorno(tr, voo, ponta.forma, this.materiaDaPonta(v, ponta), i + ordem); });
    }
    for (const [id, s] of this.saidas) {
      if (vistos.has(id)) continue;
      this.saidas.delete(id);
      if (s.feixe) this.sumindo.push({ de: { x: s.x, y: s.y }, ate: s.ultimo, ang: s.ang, ...s.feixe, desdeMs: v.tempoMs, semente: id });
    }
    if (this.dobrados.size > 400) this.dobrados.clear();
  }

  /** Uma batida por par, no ponto do véu por onde o tiro passou. */
  private dobrou(pr: Projetil, v: VistaDoArqueiro): void {
    const par = pr.espelhado ?? pr.id;
    this.dobrados.add(pr.id);
    if (this.dobrados.has(par)) return;
    this.dobrados.add(par);
    const ang = Math.atan2(pr.dirY, pr.dirX);
    for (const e of v.estado.entidades) {
      const l = e.movimentoClasse?.linha;
      if (!l) continue;
      const dx = pr.x - l.x, dy = pr.y - l.y, frente = dx * l.dirX + dy * l.dirY;
      // O tiro visto um pouco depois (quadros lentos) volta pelo próprio rumo até a linha.
      const corre = pr.dirX * l.dirX + pr.dirY * l.dirY, volta = Math.abs(corre) > 0.2 ? frente / corre : 0;
      const x = (dy - pr.dirY * volta) * l.dirX - (dx - pr.dirX * volta) * l.dirY;
      if (Math.abs(frente) > 2.5 || Math.abs(x) > l.celulas / 2 + 0.3) continue;
      this.dobras.push({ em: noArco({ meio: l, dirX: l.dirX, dirY: l.dirY, celulas: l.celulas }, x), ang, desdeMs: v.tempoMs, veu: `${e.id}:${l.desdeTick}`, x });
      return;
    }
    this.dobras.push({ em: { x: pr.x, y: pr.y }, ang, desdeMs: v.tempoMs, veu: null, x: 0 });
  }

  private restos(tr: Traco, v: VistaDoArqueiro): void {
    const { m } = tr, agora = v.tempoMs;
    this.dobras = this.dobras.filter((d) => agora - d.desdeMs < ONDA_NO_VEU_MS);
    for (const d of this.dobras) if (agora - d.desdeMs < DOBRA_MS && v.naVista(d.em, 2)) desenharDobra(tr, m.no(d.em, ALTURA_DO_VOO), d.ang, (agora - d.desdeMs) / DOBRA_MS);
    this.sumindo = this.sumindo.filter((s) => agora - s.desdeMs < FLOR_MS);
    for (const s of this.sumindo) {
      if (!v.naVista(s.ate, 12)) continue;
      const ms = agora - s.desdeMs;
      if (ms < RESTO_DO_FEIXE_MS) {
        feixe(tr, { no: m.no(s.ate, ALTURA_DO_VOO), origem: eixoDe(m.no(s.de, ALTURA_DO_VOO + 0.08), s.ang)(0.3), ang: s.ang, percorrido: 9 }, s.materia, 0.98 * (1 - ms / RESTO_DO_FEIXE_MS));
      }
      flor(tr, m.no(s.ate, 0.05), s.raio, s.materia, ms / FLOR_MS, s.semente);
    }
  }

  private marcas(tr: Traco, v: VistaDoArqueiro): void {
    const { estado } = v, { tick } = estado, naPresa = new Map<string, number>();
    for (const f of estado.flechasCravadas ?? []) {
      if (!v.naVista(f, f.raio + 4)) continue;
      const dono = estado.entidades.find((e) => e.id === f.donoId), alvo = f.alvoId ? estado.entidades.find((e) => e.id === f.alvoId) : undefined;
      const em = alvo ? v.onde(alvo) : f, de = dono ? v.onde(dono) : null, ang = de ? Math.atan2(em.y - de.y, em.x - de.x) : 0;
      const marca: Marca = { em, para: f.paraX !== undefined && f.paraY !== undefined ? { x: f.paraX, y: f.paraY } : null, forma: f.ponta.forma,
        materia: this.materiaDaPonta(v, f.ponta), raio: f.raio, cheia: f.cheia, semente: f.ponta.acaoId, ang };
      if (f.explodiu) {
        desenharMarca(tr, marca, Math.min(1, Math.max(0, (tick - f.tick) / ticksDe(ONDA_MS))));
        continue;
      }
      const chave = f.alvoId ?? `${f.x},${f.y}`, ordem = naPresa.get(chave) ?? 0;
      naPresa.set(chave, ordem + 1);
      const falta = Math.min(1, Math.max(0, (f.tick - tick) / ticksDe(PAVIO_MS)));
      desenharPavio(tr, marca, falta, alvo ? 0.85 : 0.12, ordem, this.empurrao(f, dono, v));
    }
  }

  /** Para onde a explosão vai jogar o corpo: longe de quem atirou. Só quem atirou vê. */
  private empurrao(f: FlechaCravada, dono: Entidade | undefined, v: VistaDoArqueiro): number | null {
    if (!dono || dono.id !== v.idLocal || !f.raio) return null;
    const dx = Math.sign(f.x - dono.x), dy = Math.sign(f.y - dono.y);
    return dx || dy ? Math.atan2(dy, dx) : null;
  }
}

