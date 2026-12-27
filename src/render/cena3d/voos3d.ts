// As skills que voam, na cena 3D (27/12/2026, D-255): a matéria se junta na mão enquanto se conjura, o corpo nasce dela, a mão o
// segura com tensão e solta; no ar ele verga, gira e deixa rastro; no alvo crava, treme e se parte. Vale para as skills comuns,
// as de livro, as fusões e a Lança Errante do Mago. Antes era uma estampa do atlas do Pixi, pronta na mão, que deslizava.

import * as THREE from 'three';
import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo, Projetil } from '../../core/estado';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import { resolverHabilidade } from '../../combat/compilar-habilidade';
import { pontosDeOrigem } from '../../combat/entrega/projetil';
import { pontoEm } from '../../combat/entrega/rota';
import type { Habilidade } from '../../combat/habilidades';
import type { Entidade } from '../../entities/entidade';
import { vooDoArqueiro } from '../arqueiro/quadro';
import { golpeDoGuerreiro } from '../guerreiro-visual';
import type { P } from '../vfx/cena';
import { atira, conjuraNo3d, voaNo3d } from '../voo-no-3d';
import type { AlturaDoChao3d } from './chao-elemental3d';
import type { Destrocos3d } from './destrocos3d';
import { COS_ELEVACAO } from './escala';
import { Bancada, entre, sorte } from './guerreiro/bancada';
import type { CorpoNoMundo } from './guerreiro/posturas3d';
import { bater, boca, faisca, soltura, type Obra } from './voo/batidas';
import { Corpos } from './voo/corpos';
import { deixarRastro, perder, reunir, rumoEntre, vestir } from './voo/esteiras';
import { feitioDoVoo, type FeitioDoVoo } from './voo/feitios';
import { Haste, ligar, reta, soma, unidade, type P3 } from './voo/fisica';
import { Guia } from './voo/guia';
import { CorposTomados } from './voo/corpo-tomado3d';
import { LancasErrantes } from './voo/lanca-errante3d';

const MARGEM = 4;
/** O corpo se forma à frente da palma: a mão fica a esta fração dele, contada da ponta. */
const PEGADA = 0.84;
/** Quem não teve conjuração nasce neste tempo, já saindo. */
const NASCE_MS = 95;
/** Os tiros da salva que esperam a vez se formam neste tempo. */
const ESPERA_MS = 260;
/** A altura do voo, do peito de um ao do outro (células). */
const ALTO_DO_VOO = 0.82;
const ALTO_DO_CEU = 4.3;
const ALTO: P3 = { x: 0, y: 1, z: 0 };
const NADA: P3 = { x: 0, y: 0, z: 0 };

type Quem = Pick<Entidade, 'id' | 'x' | 'y'> & Partial<Pick<Entidade, 'px' | 'py'>>;

interface Formando {
  x: FeitioDoVoo;
  corpos: { haste: Haste; giro: number; semente: number; usado: boolean }[];
  /** A mão em relação aos pés, sem os trancos da troca de pose; parada quando a soltura já vem. */
  mao: P3 | null;
  /** A brasa na mão de quem puxa algo do céu ou do chão. */
  brasa?: Haste;
  mira: P;
  tick: number;
}

interface Voando {
  x: FeitioDoVoo;
  h: Habilidade;
  donoId: string;
  haste: Haste;
  guia: Guia;
  giro: number;
  semente: number;
  nasceuMs: number;
  /** Onde a ponta estava quando a mão soltou e quanto ela já ia à frente do tiro da simulação: a diferença some no caminho. */
  de: P3;
  adiante: P;
  /** Onde a rota dele termina (o tiro sem rota anda até bater). */
  fim: P | null;
  /** De onde o tiro saiu e quanto anda até o alvo (células). */
  saida: P;
  longe: number;
  rumo: P3;
  chao: number;
  vitimas: number;
  tick: number;
  /** Volta do alvo para quem lançou. */
  volta?: boolean;
}

export class Voos3d {
  private readonly f: Bancada;
  private readonly corpos: Corpos;
  private readonly obra: Obra;
  private readonly lancas: LancasErrantes;
  private readonly tomados: CorposTomados;
  private readonly formando = new Map<number, Formando>();
  private readonly voando = new Map<number, Voando>();
  private readonly fins = new Map<number, 'acertou' | 'parede' | 'expirou'>();
  private readonly v = new THREE.Vector3();
  private readonly soltar: (() => void)[] = [];
  private saltos: { de: string; em: string; chave: string }[] = [];
  /** Os que saíram e ainda não apareceram num quadro: à queima-roupa, o tiro acerta antes de ser visto. */
  private readonly lancados = new Map<number, { acaoId: number; donoId: string; chave: string; tick: number }>();
  private readonly acertos = new Map<number, string>();
  private rapidos: { donoId: string; alvoId: string; chave: string }[] = [];
  private antesMs = 0;
  private tick = -1;
  private tickMs = 0;

  constructor(cena: THREE.Object3D, altura: AlturaDoChao3d, private readonly ctx: ContextoSimulacao, private readonly corpo: CorpoNoMundo, destrocos: Pick<Destrocos3d, 'desenhar'>) {
    this.f = new Bancada(cena, altura, destrocos);
    this.corpos = new Corpos(cena, this.f.relogio);
    this.obra = { f: this.f, corpos: this.corpos };
    this.lancas = new LancasErrantes(this.obra, corpo.pes);
    this.tomados = new CorposTomados(this.obra, ctx, corpo.pes);
  }

  /** Como cada tiro acabou e para quem o golpe saltou: o estado só diz que ele sumiu. */
  ligar(bus: Barramento<EventosDaSimulacao>): void {
    this.desligar();
    this.soltar.push(
      bus.on('projetilLancado', (ev) => { this.lancados.set(ev.projetilId, { acaoId: ev.acaoId, donoId: ev.donoId, chave: ev.chave, tick: ev.tick }); }),
      bus.on('projetilFim', (ev) => {
        if (this.voando.has(ev.projetilId)) this.fins.set(ev.projetilId, ev.interceptadoPor ? 'parede' : ev.motivo);
        const l = this.lancados.get(ev.projetilId), alvoId = l && this.acertos.get(l.acaoId);
        if (l && alvoId && ev.motivo === 'acertou' && !ev.interceptadoPor && this.rapidos.length < 12) this.rapidos.push({ donoId: l.donoId, alvoId, chave: l.chave });
        this.lancados.delete(ev.projetilId);
      }),
      bus.on('impacto', (ev) => {
        if (ev.falha) return;
        if (this.acertos.size > 60) this.acertos.clear();
        this.acertos.set(ev.acaoId, ev.alvoId);
        if (ev.saltoDeId && this.saltos.length < 24) this.saltos.push({ de: ev.saltoDeId, em: ev.alvoId, chave: ev.chave });
      }),
    );
  }

  /** `vista`: o retângulo à mostra, em células. Vem antes de os destroços se fecharem. */
  quadro(estado: EstadoJogo, agoraMs: number, vista: readonly number[], reduzido: boolean, escuro: number): void {
    const { f } = this, dt = Math.min(0.1, Math.max(0, (agoraMs - this.antesMs) / 1000));
    this.antesMs = agoraMs;
    if (estado.tick !== this.tick) {
      this.tick = estado.tick;
      this.tickMs = agoraMs;
    }
    f.comecar(agoraMs, reduzido, escuro);
    const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = vista;
    const aVista = (p: P) => p.x > x0 - MARGEM && p.x < x1 + MARGEM && p.y > y0 - MARGEM && p.y < y1 + MARGEM;
    for (const e of estado.entidades) if (e.acao && !e.morto && aVista(e)) this.formar(estado, e, dt);
    for (const pr of estado.projeteis) if (!pr.invisivel && aVista(pr)) this.voar(estado, pr, dt);
    this.encerrar(estado);
    this.aQueimaRoupa();
    this.saltar();
    this.lancas.quadro(estado, aVista, dt);
    this.tomados.quadro(estado, aVista, dt);
    f.terminar();
    this.corpos.quadro();
  }

  /** O tique com a fração que o quadro já andou dentro dele. */
  private agora(estado: EstadoJogo): number {
    return estado.tick + Math.min(1, (this.f.agora - this.tickMs) / DT_MS);
  }

  /** Quem não aparece não entrega o lugar pelo efeito. */
  private visivel(e: Quem): boolean {
    return !!this.corpo.pes(e.id);
  }

  /** Os pés de quem tem corpo 3D ou, nos monstros em placa, o ponto que o jogo já interpola. */
  private onde(e: Quem): P {
    return this.corpo.pes(e.id) ?? { x: e.px ?? e.x, y: e.py ?? e.y };
  }

  /** A mão que está mais à frente no rumo do alvo: é ela que o gesto estende. */
  private mao(e: Quem, rumo: P): P3 {
    let melhor: P3 | null = null, frente = -Infinity;
    for (const nome of ['hand_r', 'hand_l']) {
      const p = this.corpo.osso(e.id, nome, this.v), k = p ? p.x * rumo.x + p.z * rumo.y : 0;
      if (p && k > frente) [melhor, frente] = [{ x: p.x, y: p.y, z: p.z }, k];
    }
    if (melhor) return melhor;
    const pes = this.onde(e);
    return { x: pes.x + 0.5, y: this.f.chao(pes.x, pes.y) + 0.95, z: pes.y + 0.5 };
  }

  private peito(e: Quem): P3 {
    const pes = this.onde(e), chao = this.f.chao(pes.x, pes.y), y = this.corpo.osso(e.id, 'spine_03', this.v)?.y;
    return { x: pes.x + 0.5, y: Math.min(chao + 1.5, Math.max(chao + 0.5, y ?? chao + 0.85)), z: pes.y + 0.5 };
  }

  /** O céu fica do lado de quem conjurou: o corpo cai inclinado, não num prumo. */
  private queda(para: P, dono: P, chao: number): { alto: P3; rumo: P3 } {
    const d = Math.hypot(para.x - dono.x, para.y - dono.y) || 1, k = 1.5;
    const alto = { x: para.x + 0.5 - ((para.x - dono.x) / d) * k, y: chao + ALTO_DO_CEU, z: para.y + 0.5 - ((para.y - dono.y) / d) * k };
    return { alto, rumo: rumoEntre(alto, { x: para.x + 0.5, y: chao, z: para.y + 0.5 }) };
  }

  /** A conjuração: a matéria corre para a mão (ou para o céu, ou para os portais) e o corpo nasce dela. */
  private formar(estado: EstadoJogo, e: Entidade, dt: number): void {
    const a = e.acao;
    if (!a || !this.visivel(e) || golpeDoGuerreiro(a.habilidadeId, e)) return;
    const total = a.lancamentoTick - a.inicioTick, h = resolverHabilidade(this.ctx, a.chave);
    if (!h || total < 6 || estado.tick > a.lancamentoTick || !conjuraNo3d(this.ctx, h)) return;
    const { f } = this, k = Math.min(1, Math.max(0, (this.agora(estado) - a.inicioTick) / total)), alvo = a.alvoId ? estado.entidades.find((x) => x.id === a.alvoId) : undefined;
    const mira: P = alvo ? this.onde(alvo) : { x: a.alvoX, y: a.alvoY }, pes = this.onde(e), chao = f.chao(pes.x, pes.y);
    const voa = atira(h), origem = voa ? h.entrega?.origem ?? 'mao' : 'mao';
    let fo = this.formando.get(a.acaoId);
    if (!fo) {
      const base = feitioDoVoo(h);
      // Quem não atira nada junta uma esfera: a matéria que a área vai gastar.
      const x: FeitioDoVoo = voa ? base : { ...base, forma: 'esfera', comprimento: 0.44, raio: 0.12, gira: 5, tomba: 0 };
      this.formando.set(a.acaoId, (fo = { x, corpos: [], mao: null, mira, tick: estado.tick }));
    }
    fo.tick = estado.tick;
    fo.mira = mira;
    const viva = this.mao(e, { x: mira.x - pes.x, y: mira.y - pes.y }), solta = { x: viva.x - pes.x, y: viva.y - chao, z: viva.z - pes.y };
    fo.mao = !fo.mao ? solta : k > 0.93 ? fo.mao : soma(fo.mao, { x: solta.x - fo.mao.x, y: solta.y - fo.mao.y, z: solta.z - fo.mao.z }, 1 - Math.exp(-16 * dt));
    const mao = { x: pes.x + fo.mao.x, y: chao + fo.mao.y, z: pes.y + fo.mao.z };
    const { x } = fo, lugares: { em: P3; rumo: P3 }[] = [], peito = { x: mira.x + 0.5, y: f.chao(mira.x, mira.y) + 0.85, z: mira.y + 0.5 };
    if (origem === 'ceu') {
      const q = this.queda(mira, e, f.chao(mira.x, mira.y));
      lugares.push({ em: q.alto, rumo: q.rumo });
    } else if (origem === 'sob_alvo') {
      // Sobe por baixo do alvo: o chão se abre e só o bico aparece antes da hora.
      const piso = f.chao(mira.x, mira.y);
      lugares.push({ em: { x: mira.x + 0.5, y: piso + 0.22 * k - x.comprimento * PEGADA, z: mira.y + 0.5 }, rumo: ALTO });
    } else if (origem === 'circulos_atras' || origem === 'circulos_frente') {
      for (const p of h.entrega ? pontosDeOrigem(h.entrega, this.ctx.balance.entrega, e, mira) : []) {
        const em = { x: p.x + 0.5, y: chao + 1.25, z: p.y + 0.5 };
        lugares.push({ em, rumo: rumoEntre(em, peito) });
      }
    } else lugares.push({ em: mao, rumo: voa ? rumoEntre(mao, peito) : ALTO });
    const nasce = entre(0.06, 0.8, k), tenso = entre(0.62, 0.97, k);
    for (const [i, l] of lugares.entries()) {
      const c = fo.corpos[i] ??= { haste: new Haste(soma(l.em, l.rumo, x.comprimento * PEGADA), l.rumo, x), giro: 0, semente: sorte(`${a.acaoId}/${i}`), usado: false };
      // A mão puxa para trás e o corpo treme: vai sair.
      const s = f.agora / 1000, treme = f.reduzido ? 0 : 0.014 * tenso, em = voa ? soma(l.em, l.rumo, -0.2 * tenso) : soma(l.em, ALTO, 0.12);
      em.y += treme * Math.sin(s * 71);
      em.x += treme * Math.sin(s * 57 + 1);
      c.haste.seguir(soma(em, l.rumo, x.comprimento * PEGADA), l.rumo, dt);
      c.giro += dt * (x.gira * (0.4 + tenso) + 7 * (1 - nasce));
      if (origem === 'circulos_atras' || origem === 'circulos_frente') boca(this.obra, l.em, l.rumo, x.materia, 0.12 + 0.26 * entre(0, 0.4, k), 0.9, c.semente);
      const boca3d = origem === 'sob_alvo' ? { x: l.em.x, y: f.chao(mira.x, mira.y) + 0.15, z: l.em.z } : l.em;
      reunir(this.obra, `f${a.acaoId}/${i}`, boca3d, origem === 'mao' ? chao : boca3d.y - 0.9, x, k);
      vestir(this.obra, x, this.pose(x, c.haste, l.rumo, 0), c.semente, { nasce, calor: 0.25 + 0.75 * tenso, giro: c.giro });
    }
    // O que nasce longe (no céu, sob o alvo) ainda é puxado daqui: a mão guarda a brasa dele.
    if (voa && (origem === 'ceu' || origem === 'sob_alvo')) this.puxar(fo, mao, x, a.acaoId, k, dt);
    // A área gasta a matéria no instante em que sai.
    if (!voa && k > 0.96 && f.primeira(`gasta/${a.acaoId}`)) soltura(this.obra, soma(mao, ALTO, 0.12), ALTO, x.materia, 0.9, `${a.acaoId}`);
  }

  private puxar(fo: Formando, mao: P3, base: FeitioDoVoo, acaoId: number, k: number, dt: number): void {
    const x: FeitioDoVoo = { ...base, forma: 'esfera', comprimento: 0.36, raio: 0.085, rigidez: 300, freio: 13, tomba: 0, fios: Math.min(1, base.fios) }, em = soma(mao, ALTO, 0.12);
    fo.brasa ??= new Haste(soma(em, ALTO, 0.3), ALTO, x);
    fo.brasa.seguir(soma(em, ALTO, 0.3), ALTO, dt);
    reunir(this.obra, `m${acaoId}`, em, em.y - 0.8, x, k);
    vestir(this.obra, x, fo.brasa.nos, sorte(`m${acaoId}`), { nasce: entre(0.05, 0.6, k), calor: 0.3 + 0.7 * k, giro: this.f.agora * 0.005, desfaz: entre(0.9, 1, k) });
    if (k > 0.95 && this.f.primeira(`puxa/${acaoId}`)) soltura(this.obra, em, ALTO, x.materia, 0.8, `m${acaoId}`);
  }

  /** A lâmina atirada tomba de ponta-cabeça; o resto vai na pose da haste. */
  private pose(x: FeitioDoVoo, haste: Haste, rumo: P3, voou: number): readonly P3[] {
    if (!x.tomba || !voou) return haste.nos;
    const a = voou * x.tomba, p = haste.nos[0] ?? NADA, meio = soma(p, rumo, -x.comprimento / 2);
    const d = unidade({ x: rumo.x * Math.cos(a), y: Math.sin(a), z: rumo.z * Math.cos(a) });
    return reta(soma(meio, d, -x.comprimento / 2), d, x.comprimento);
  }

  /** Onde a simulação diz que a ponta está, na altura do mundo. */
  private lugar(pr: Projetil, vo: Voando, dono: Quem): { em: P3; rumo: P3 | null } {
    const chao = this.f.chao(pr.x, pr.y), t = pr.t ?? 0, r = pr.rota;
    if (pr.traz) {
      // O que volta sai do peito do ferido e entra na mão de quem o tirou.
      const pes = this.onde(dono), mao = this.mao(dono, { x: pr.x - pes.x, y: pr.y - pes.y }), u = entre(0, 1, t), arco = 0.35 * Math.sin(Math.PI * t);
      return { em: { x: pr.x + 0.5 + (mao.x - pes.x - 0.5) * u, y: vo.de.y + (mao.y - vo.de.y) * u + arco, z: pr.y + 0.5 + (mao.z - pes.y - 0.5) * u }, rumo: null };
    }
    if (r?.tipo === 'queda') {
      const q = this.queda({ x: r.dx, y: r.dy }, dono, chao), k = Math.min(1, t * t * 0.6 + t * 0.4);
      return { em: { x: q.alto.x + (r.dx + 0.5 - q.alto.x) * k, y: q.alto.y + (chao + 0.12 - q.alto.y) * k, z: q.alto.z + (r.dy + 0.5 - q.alto.z) * k }, rumo: q.rumo };
    }
    if (r?.tipo === 'coluna') return { em: { x: pr.x + 0.5, y: chao + 1.15 * t, z: pr.y + 0.5 }, rumo: ALTO };
    const u = r ? Math.min(1, t) : Math.min(1, Math.hypot(pr.x - vo.saida.x, pr.y - vo.saida.y) / Math.max(0.5, vo.longe)), resta = 1 - entre(0, 1, u);
    const base = vo.de.y + (chao + ALTO_DO_VOO - vo.de.y) * entre(0, 1, u);
    const arco = r ? (pontoEm(r, t).z * 0.6) / COS_ELEVACAO : vo.x.peso * Math.min(0.75, 0.085 * vo.longe) * 4 * u * (1 - u);
    return { em: { x: pr.x + 0.5 + vo.adiante.x * resta, y: Math.max(chao + 0.12, base + arco), z: pr.y + 0.5 + vo.adiante.y * resta }, rumo: null };
  }

  private voar(estado: EstadoJogo, pr: Projetil, dt: number): void {
    const { f } = this;
    let vo = this.voando.get(pr.id);
    if (!vo) {
      const h = resolverHabilidade(this.ctx, pr.chave);
      if (!h || vooDoArqueiro(pr, h) || !voaNo3d(this.ctx, h) || (pr.var?.esperaAte ?? 0) > estado.tick) return;
      vo = this.sair(estado, pr, h);
      this.voando.set(pr.id, vo);
      this.lancados.delete(pr.id);
    }
    vo.tick = estado.tick;
    const { x } = vo, chave = `v${pr.id}`, dono = estado.entidades.find((e) => e.id === pr.donoId) ?? { id: pr.donoId, x: pr.x, y: pr.y };
    if (pr.perm) {
      this.rondar(pr, vo, dt);
      return;
    }
    const falta = (pr.saiEm ?? 0) - this.agora(estado);
    if (falta > 0) {
      this.esperar(pr, vo, dono, falta * DT_MS, dt);
      return;
    }
    const { em, rumo } = this.lugar(pr, vo, dono), nasce = Math.min(1, (f.agora - vo.nasceuMs) / NASCE_MS);
    if (nasce <= 0) return;
    if (!pr.traz && f.primeira(`${chave}/sai`)) {
      vo.nasceuMs = Math.min(vo.nasceuMs, f.agora);
      const q = vo.rumo;
      soltura(this.obra, vo.haste.nos[1] ?? em, q, x.materia, Math.min(1.5, x.raio / 0.1), chave);
      const origem = (pr.entrega ?? vo.h.entrega)?.origem, em0 = { ...(vo.haste.nos[2] ?? em) }, s0 = vo.semente;
      if (origem === 'circulos_atras' || origem === 'circulos_frente') f.eco(280, (t) => { boca(this.obra, em0, q, x.materia, 0.38 * (1 - 0.6 * t), 0.9 * (1 - t), s0); });
      vo.haste.sacudir({ x: -q.z, y: 0.35, z: q.x }, (vo.semente < 0.5 ? 1 : -1) * 3);
    }
    const p = vo.guia.seguir(em, dt), vai = Math.hypot(vo.guia.v.x, vo.guia.v.z);
    vo.rumo = unidade(soma({ x: vo.rumo.x, y: vo.rumo.y, z: vo.rumo.z }, rumo ?? vo.guia.rumo({ x: pr.dirX, y: 0, z: pr.dirY }), Math.min(1, dt * 26)), vo.rumo);
    vo.chao = f.chao(pr.x, pr.y);
    vo.haste.seguir(p, vo.rumo, dt);
    vo.giro += dt * x.gira;
    if (pr.atingidos.length > vo.vitimas) {
      vo.vitimas = pr.atingidos.length;
      const ferido = estado.entidades.find((e) => e.id === pr.atingidos.at(-1)), em0 = ferido && this.visivel(ferido) ? soma(this.peito(ferido), vo.rumo, -0.12) : { ...p };
      bater(this.obra, { em: em0, rumo: vo.rumo, materia: x.materia, forca: 0.75, semente: `${chave}/${vo.vitimas}` });
      vo.haste.sacudir({ x: -vo.rumo.z, y: 0.4, z: vo.rumo.x }, 7);
    }
    deixarRastro(this.obra, chave, x, vo.haste, vo.rumo, vai, vo.chao, vo.semente);
    vestir(this.obra, x, this.pose(x, vo.haste, vo.rumo, (f.agora - vo.nasceuMs) / 1000), vo.semente, { nasce: Math.max(0.3, nasce), calor: 0.55 + 0.2 * (pr.pulso ?? 0), giro: vo.giro, daPonta: nasce < 1 });
  }

  /** O tiro sai: leva o corpo que a mão formou ou, sem conjuração, nasce dela já andando. */
  private sair(estado: EstadoJogo, pr: Projetil, h: Habilidade): Voando {
    const { f } = this, x = feitioDoVoo(h), dono = estado.entidades.find((e) => e.id === pr.donoId), fo = this.formando.get(pr.acaoId), pronto = fo?.corpos.find((c) => !c.usado);
    if (pr.traz) return this.voltar(estado, pr, h, x, pronto);
    const daMao = !!dono && Math.hypot(pr.x - dono.x, pr.y - dono.y) < 1.6, chao = f.chao(pr.x, pr.y);
    const mao = daMao ? this.mao(dono, { x: pr.dirX, y: pr.dirY }) : { x: pr.x + 0.5, y: chao + ALTO_DO_VOO, z: pr.y + 0.5 }, rumo = unidade({ x: pr.dirX, y: 0, z: pr.dirY });
    const alvo = fo?.mira ?? (pr.rota ? { x: pr.rota.dx, y: pr.rota.dy } : { x: pr.x + pr.dirX * 4, y: pr.y + pr.dirY * 4 });
    if (pronto) pronto.usado = true;
    const v0 = pr.rota?.tipo === 'queda' || pr.rota?.tipo === 'coluna' || (pr.saiEm ?? 0) > estado.tick ? NADA : soma(NADA, rumo, pr.velocidade);
    const haste = pronto?.haste ?? new Haste(soma(mao, rumo, x.comprimento * PEGADA), rumo, x), ponta = haste.nos[0] ?? mao;
    return { x, h, donoId: pr.donoId, haste, guia: new Guia(ponta, v0), giro: pronto?.giro ?? 0, semente: pronto?.semente ?? sorte(`p${pr.id}`), nasceuMs: pronto ? f.agora - NASCE_MS : f.agora,
      de: { ...ponta }, adiante: { x: ponta.x - pr.x - 0.5, y: ponta.z - pr.y - 0.5 }, saida: { x: pr.x, y: pr.y }, fim: pr.rota ? { x: pr.rota.dx, y: pr.rota.dy } : null, longe: Math.hypot(alvo.x - pr.x, alvo.y - pr.y), rumo: haste.rumo(), chao, vitimas: pr.atingidos.length, tick: estado.tick };
  }

  /** O golpe que volta já acertou: o corpo da mão dá o bote até o alvo, e do alvo sai o que ele tirou. */
  private voltar(estado: EstadoJogo, pr: Projetil, h: Habilidade, base: FeitioDoVoo, pronto: Formando['corpos'][number] | undefined): Voando {
    const { f } = this, alvo = this.maisPerto(estado, { x: pr.x + 0.5, y: pr.y + 0.5 }, pr.donoId, 1.6), peito = this.peito(alvo ?? { id: '', x: pr.x, y: pr.y }), semente = sorte(`t${pr.id}`), BOTE = 120;
    if (pronto) {
      pronto.usado = true;
      const nos = pronto.haste.nos.map((n) => ({ ...n })), ponta = nos[0] ?? peito, vai = { x: peito.x - ponta.x, y: peito.y - ponta.y, z: peito.z - ponta.z }, rumo = unidade(vai);
      soltura(this.obra, nos[1] ?? ponta, rumo, base.materia, 1, `b${pr.id}`);
      f.eco(BOTE, (t) => { vestir(this.obra, base, nos.map((n, i) => soma(n, vai, Math.max(0, t ** 1.6 - 0.05 * i))), pronto.semente, { nasce: 1, calor: 0.8, giro: pronto.giro + t * 4 }); });
      f.eco(1, () => { bater(this.obra, { em: soma(peito, rumo, -0.12), rumo, materia: base.materia, forca: 0.9, semente: `b${pr.id}` }); }, BOTE - 10);
    }
    const x: FeitioDoVoo = { ...base, forma: 'alma', comprimento: 0.8, raio: base.raio * 1.1, rigidez: 150, freio: 9, gira: 2, tomba: 0 }, rumo = unidade({ x: pr.dirX, y: 0.5, z: pr.dirY });
    return { x, h, donoId: pr.donoId, volta: true, haste: new Haste(peito, rumo, x), guia: new Guia(peito), giro: 0, semente, nasceuMs: f.agora + BOTE, de: { ...peito }, adiante: { x: 0, y: 0 }, saida: { x: pr.x, y: pr.y }, fim: null,
      longe: 1, rumo, chao: f.chao(pr.x, pr.y), vitimas: pr.atingidos.length, tick: estado.tick };
  }

  private maisPerto(estado: EstadoJogo, p: P, menos: string, raio: number): Entidade | undefined {
    let melhor: Entidade | undefined, perto = raio;
    for (const e of estado.entidades) {
      const d = Math.hypot(e.x + 0.5 - p.x, e.y + 0.5 - p.y);
      if (e.id !== menos && d < perto && this.visivel(e)) [melhor, perto] = [e, d];
    }
    return melhor;
  }

  /** Os outros da salva: cada um se forma no lugar dele enquanto espera a vez. */
  private esperar(pr: Projetil, vo: Voando, dono: Quem, falta: number, dt: number): void {
    vo.nasceuMs = this.f.agora - NASCE_MS;
    if (falta > ESPERA_MS) return;
    const { x } = vo, k = 1 - falta / ESPERA_MS, { em, rumo } = this.lugar(pr, vo, dono), noAr = pr.rota?.tipo === 'queda' || pr.rota?.tipo === 'coluna';
    const longeDaMao = Math.hypot(pr.x - dono.x, pr.y - dono.y) > 0.9, base = noAr || longeDaMao ? em : this.mao(dono, { x: pr.dirX, y: pr.dirY }), d = rumo ?? unidade({ x: pr.dirX, y: 0, z: pr.dirY });
    const ponta = noAr ? base : soma(base, d, x.comprimento * PEGADA);
    vo.rumo = d;
    vo.haste.seguir(ponta, d, dt);
    vo.guia = new Guia(ponta, noAr ? NADA : soma(NADA, d, pr.velocidade));
    vo.de = { ...ponta };
    vo.adiante = { x: ponta.x - pr.x - 0.5, y: ponta.z - pr.y - 0.5 };
    vo.saida = { x: pr.x, y: pr.y };
    vo.giro += dt * x.gira;
    reunir(this.obra, `v${pr.id}`, base, base.y - 0.8, x, k);
    vestir(this.obra, x, vo.haste.nos, vo.semente, { nasce: k, calor: 0.6 * k, giro: vo.giro });
  }

  /** Preso ao alvo: ronda em volta dele, deitado na própria volta. */
  private rondar(pr: Projetil, vo: Voando, dt: number): void {
    const centro = pr.perm && this.corpo.pes(pr.perm.alvoId);
    if (!pr.perm || !centro) return;
    const { f } = this, s = f.agora / 1000, a = s * 4.2 + vo.semente * 6.283, r = 0.74, y = f.chao(centro.x, centro.y) + 0.8 + 0.12 * Math.sin(s * 3);
    const p = { x: centro.x + 0.5 + Math.cos(a) * r, y, z: centro.y + 0.5 + Math.sin(a) * r }, d = { x: -Math.sin(a), y: 0.1 * Math.cos(s * 3), z: Math.cos(a) };
    vo.haste.seguir(p, d, dt);
    vo.rumo = d;
    vo.giro += dt * vo.x.gira;
    vo.vitimas = pr.atingidos.length;
    deixarRastro(this.obra, `v${pr.id}`, vo.x, vo.haste, d, 3, y - 0.8, vo.semente);
    vestir(this.obra, vo.x, vo.haste.nos, vo.semente, { nasce: 1, calor: 0.4, giro: vo.giro });
  }

  private encerrar(estado: EstadoJogo): void {
    const { f } = this;
    for (const [id, fo] of this.formando) if (estado.tick - fo.tick > 30) this.formando.delete(id);
      else if (estado.tick > fo.tick && f.primeira(`fim/${id}`)) this.largar(fo);
    for (const [id, vo] of this.voando) {
      if (vo.tick === estado.tick) continue;
      this.voando.delete(id);
      const motivo = this.fins.get(id);
      // Quem saiu da vista não acabou: só não se vê.
      if (motivo) this.chegar(estado, id, vo, motivo);
      f.fitas.largar(`v${id}`);
    }
    this.fins.clear();
  }

  /** A conjuração acabou: o que ninguém levou (cancelada, ou a área que saiu) se desfaz na mão. */
  private largar(fo: Formando): void {
    for (const c of fo.corpos) {
      if (c.usado) continue;
      const nos = c.haste.nos.map((n) => ({ ...n }));
      this.f.eco(200, (t) => { vestir(this.obra, fo.x, nos.map((n) => soma(n, ALTO, -0.12 * t)), c.semente, { nasce: 1, calor: 0.5 * (1 - t), desfaz: t, giro: c.giro }); });
    }
  }

  private chegar(estado: EstadoJogo, id: number, vo: Voando, motivo: 'acertou' | 'parede' | 'expirou'): void {
    const { f } = this, p = vo.guia.p, { x } = vo, area = vo.h.politicaImpacto === 'area';
    if (vo.volta) {
      // Entra na mão: a cauda ainda chega, e o corpo de quem lançou bebe.
      const nos = vo.haste.nos.map((n) => ({ ...n })), ponta = nos[0] ?? p;
      f.eco(170, (t) => { vestir(this.obra, { ...x, raio: x.raio * (1 - 0.6 * t) }, nos.map((n) => soma(n, { x: ponta.x - n.x, y: ponta.y - n.y, z: ponta.z - n.z }, t)), vo.semente, { nasce: 1, calor: 1, desfaz: t * 0.8, giro: vo.giro }); });
      f.sopros.rajada(ponta.x, ponta.y, ponta.z, x.materia, f.reduzido ? 2 : 4, 0.5, 0.26, 380, 0.7);
      return;
    }
    // O fim da rota é uma chegada (o que carrega um estado até o alvo termina ali), não um tiro perdido.
    const chegou = vo.fim !== null && Math.hypot(p.x - vo.fim.x - 0.5, p.z - vo.fim.y - 0.5) < 1.3;
    if (motivo !== 'acertou' && !area && !(chegou && motivo === 'expirou')) {
      perder(this.obra, x, vo.haste.nos.map((n) => ({ ...n })), vo.guia.v, vo.chao, vo.giro, vo.semente, motivo === 'parede');
      return;
    }
    const vitima = this.maisPerto(estado, { x: p.x, y: p.z }, vo.donoId, 1.5);
    const peito = vitima && !area ? this.peito(vitima) : { x: p.x, y: Math.max(vo.chao + 0.2, p.y), z: p.z }, tam = Math.min(1.5, 0.55 + 0.45 * (x.raio / 0.1));
    const em = soma(peito, vo.rumo, -0.12), cauda = soma(em, vo.rumo, -x.comprimento * 0.8);
    // A fita acompanha o corpo até onde ele entra: não acaba cortada no ar.
    if (x.esteira > 0) f.fitas.puxar(`v${id}`, this.v.set(cauda.x, cauda.y, cauda.z), x.materia, x.esteira, x.esteiraMs, vo.semente);
    bater(this.obra, { em, rumo: vo.rumo, materia: x.materia, forca: area ? Math.min(2.2, 0.8 + 0.55 * vo.h.raioArea) : tam, semente: `fim/${id}` });
    if (x.liga) bater(this.obra, { em, rumo: vo.rumo, materia: x.liga, forca: tam * 0.6, semente: `liga/${id}` });
    this.cravar(vo, em, vitima);
  }

  /** O corpo entra no alvo e fica: a cauda chicoteia, ele racha e se desfaz. O que é bola se abre e some. */
  private cravar(vo: Voando, em: P3, vitima: Entidade | undefined): void {
    const { f } = this, { x, haste, rumo } = vo;
    if (x.forma === 'esfera' || x.forma === 'alma') {
      f.eco(130, (t) => { vestir(this.obra, { ...x, raio: x.raio * (1 + 0.7 * t), fios: 0 }, reta(soma(em, rumo, -x.comprimento * (0.8 - 0.4 * t)), rumo, x.comprimento * (0.9 - 0.4 * t)), vo.semente, { nasce: 1, calor: 1.2, desfaz: t, giro: vo.giro }); });
      return;
    }
    const pes0 = vitima && this.onde(vitima), solido = x.materia === 'gelo' || x.materia === 'terra' || x.materia === 'fisico', vida = solido ? 720 : 430;
    let antes = f.agora;
    haste.sacudir({ x: -rumo.z * 0.7, y: 0.7, z: rumo.x * 0.7 }, 11);
    f.eco(vida, (t, ms) => {
      const pes = vitima && this.onde(vitima), dx = pes && pes0 ? pes.x - pes0.x : 0, dz = pes && pes0 ? pes.y - pes0.y : 0;
      haste.seguir(soma({ x: em.x + dx, y: em.y, z: em.z + dz }, rumo, Math.min(0.3, 0.3 * (ms / 45))), rumo, (f.agora - antes) / 1000);
      antes = f.agora;
      vestir(this.obra, { ...x, fios: solido ? 0 : x.fios }, haste.nos, vo.semente, { nasce: 1, calor: 0.9 * (1 - t), giro: vo.giro, desfaz: entre(solido ? 0.55 : 0.25, 1, t) });
    });
    if (solido) f.eco(1, () => { const no = haste.nos[2]; if (no) f.sopros.estilhacos(no.x, no.y, no.z, x.materia, f.reduzido ? 3 : 8, 1.6); }, vida * 0.6);
  }

  /** O tiro que acertou antes de qualquer quadro o mostrar ainda bate. */
  private aQueimaRoupa(): void {
    for (const r of this.rapidos) {
      const h = resolverHabilidade(this.ctx, r.chave), a = this.corpo.pes(r.donoId), b = this.corpo.pes(r.alvoId);
      if (!h || !a || !b || h.politicaImpacto !== 'projetil' || !voaNo3d(this.ctx, h) || !!h.arremesso) continue;
      const x = feitioDoVoo(h), em = this.peito({ id: r.alvoId, ...b }), rumo = rumoEntre(this.mao({ id: r.donoId, ...a }, { x: b.x - a.x, y: b.y - a.y }), em);
      bater(this.obra, { em: soma(em, rumo, -0.12), rumo, materia: x.materia, forca: 0.9, semente: `r${this.f.agora}/${r.alvoId}` });
    }
    this.rapidos = [];
    for (const [id, l] of this.lancados) if (this.tick - l.tick > 600) this.lancados.delete(id);
  }

  /** O golpe que salta de um para o outro: o raio liga os dois; o resto corre entre eles. */
  private saltar(): void {
    const { f } = this;
    for (const s of this.saltos) {
      const h = resolverHabilidade(this.ctx, s.chave), a = this.corpo.pes(s.de), b = this.corpo.pes(s.em);
      if (!h || !a || !b || h.politicaImpacto !== 'projetil' || !voaNo3d(this.ctx, h)) continue;
      const x = feitioDoVoo(h), de = this.peito({ id: s.de, ...a }), em = this.peito({ id: s.em, ...b }), rumo = rumoEntre(de, em), semente = sorte(`${s.de}/${s.em}/${f.agora}`);
      if (x.materia === 'raio') f.eco(260, (t) => { for (let i = 0; i < 2; i++) faisca(this.obra, de, em, semente + i * 0.31 + Math.floor(t * 5) * 0.17, 0.045 * (1 - 0.6 * t), 1 - t * t); });
      else f.eco(170, (t) => {
        const cabeca = soma(de, { x: em.x - de.x, y: em.y - de.y, z: em.z - de.z }, t), cauda = soma(de, { x: em.x - de.x, y: em.y - de.y, z: em.z - de.z }, Math.max(0, t - 0.45));
        vestir(this.obra, { ...x, comprimento: 0.6 }, ligar(cauda, cabeca, { x: 0, y: 0.18, z: 0 }), semente, { nasce: 1, calor: 0.7, giro: t * 9 });
      });
      f.eco(1, () => { bater(this.obra, { em: soma(em, rumo, -0.1), rumo, materia: x.materia, forca: 0.6, semente: `s${semente}` }); }, x.materia === 'raio' ? 0 : 165);
    }
    this.saltos = [];
  }

  private desligar(): void {
    for (const s of this.soltar.splice(0)) s();
  }

  destruir(): void {
    this.desligar();
    this.voando.clear();
    this.formando.clear();
    this.corpos.destruir();
    this.f.destruir();
  }
}
