// Marco 40 (13/11/2026, D-164): o que o movimento da classe deixa no mundo, desenhado à mão (sem brilho aditivo nem
// tremor de tela):
// - a Forma de névoa (D-170; D-181 em 16/11/2026): o Necromante e os servos viram uma nuvem só, sem forma, que se
//   desfaz em cinzas da cor das afinidades (nuvem-nevoa.ts);
// - a Âncora Rúnica (D-168): o totem rúnico no ponto de volta e, para o Mago e os aliados, a linha azul fina do alcance
//   (D-170); na volta, o símbolo de conjuração nas duas pontas e o rastro da ponta entre elas;
// - o Acelerar (D-170): o círculo à frente do Mago, que se forma traçado e depois gira as divisas da pressa;
// - o companheiro que desmonta com o marco elemental: o círculo da ponta embaixo dele e a aura subindo;
// - a Troca de corpo e o Posto dos Mortos: a escuridão estoura nos dois lugares; o servo no posto marca o chão e, para o
//   Necromante e os aliados, a linha roxa fina do limite (D-170);
// - o Salto de Guerra: a poeira em anel e as rachaduras na queda;
// - a Arremetida: o rastro no ar e a poeira de onde saiu; a Marcha e a montaria levantam poeira;
// - a Chegada (D-170): a corda esticada do alto até as mãos, no pêndulo do corpo; a camuflagem solta folhas.
// D-170: o que fica no chão está em chao-movimento.ts (nas coordenadas do plano); aqui, o que sobe no ar (projetado).

import { graoDesfeito } from './desconexao';
import { usaVazio } from '../skin-vazio';
import { escaladaNoQuadro, tempoNaBorda, rampa } from './travessia-visual';
import { RotulosDeViagem } from './rotulo-viagem';
import { Graphics, type Container } from 'pixi.js';
import { ENVOLVER_POSTO_MS } from '../../combat/posto-dos-mortos';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { DT_MS } from '../../core/loop';
import type { Entidade, PontoVisual } from '../../entities/entidade';
import type { PontaElemental } from '../../progression/vinculo';
import { centroDaCelula, centroNoChao, type Projecao } from '../projecao';
import { anelDePoeira, baseDoTotem, circuloAcelerar, COR_ARCANA, linhaDeAlcance, marcaDoPosto, rachaduras, sigilo } from './chao-movimento';
import { KINGMACHINA } from '../vivos/kingmachina';
import { chaveDaSkin } from '../vivos/classes-vivas';
import { espacoDo } from '../vfx/grimorio/espaco';
import { desenharVortice, JatosDoAtlas } from './vortice-artifice';
import { propulsao, instanteVortice } from './voo-artifice';
import { NuvemDaNevoa, type NuvemNoQuadro, type TrevasNoQuadro } from './nuvem-nevoa';
import { TrilhasDeslize, VERDE_DESLIZE, reflexoDeslize } from './trilhas-deslize';
import { ARCO_DO_BALANCO, balancoDaCorda, MAOS_PX, naNevoa, pendulo, PIVO_PX, type CorpoEmMovimento } from './corpo-movimento';

type Efemero =
  | { t: 'sigilo'; x: number; y: number; inicio: number; dur: number; abre: boolean; cor: number }
  | { t: 'treva'; x: number; y: number; inicio: number; dur: number }
  | { t: 'pouso'; x: number; y: number; inicio: number; dur: number; semente: number }
  | { t: 'risco'; x: number; y: number; x2: number; y2: number; inicio: number; dur: number }
  | { t: 'poeira'; x: number; y: number; inicio: number; dur: number; dx: number }
  | { t: 'folha'; x: number; y: number; inicio: number; dur: number; dx: number }
  | { t: 'faisca'; x: number; y: number; x2: number; y2: number; inicio: number; dur: number; cor: number }
  // Marco 60 (05/12/2026, D-215): a ondulação do Véu (Vestir Filo).
  | { t: 'ondula'; x: number; y: number; inicio: number; dur: number; dx: number };

type Ponto = { x: number; y: number };

const TREVA = 0x050407;
const POEIRA = 0x8a7a66;
/** D-181: as cinzas de quem não tem afinidade nenhuma. */
const CINZA = 0x77707e;
const LIMITE = 160;
/** Quanto cada rastro de passo dura (ms). */
const DURACAO_DO_RASTRO = { poeira: 560, folha: 900, ondula: 700 } as const;

export interface OpcoesRastros {
  retorta3d?: () => boolean;
  borda2d?: (e: Entidade) => boolean;
  projecao: () => Projecao;
  posicao: (e: Entidade) => PontoVisual;
  reduzido: () => boolean;
  /** D-168: a cor de cada ponta do eneágono e quem o jogador local vê como aliado (ele mesmo incluído). */
  corDaPonta: (p: PontaElemental) => number;
  aliadoDoLocal: (e: Entidade) => boolean;
  /** D-181: a cor da mistura das afinidades de quem tem ficha (null: nenhuma), para as cinzas da névoa. */
  corDasAfinidades?: (e: Entidade) => number | null;
  /** D-170: quanto o círculo do Acelerar leva para se formar e o limite do Posto dos Mortos (células). */
  formarAcelerarMs: number;
  limitePosto: number;
}

export class RastrosDeMovimento {
  private readonly jatos: JatosDoAtlas;
  private readonly espaco;
  private readonly chao = new Graphics();
  private readonly ar = new Graphics();
  private readonly adornos = new Graphics();
  private efemeros: Efemero[] = [];
  private readonly solto = { dx: 0, dy: 0, alto: 0, tamanho: 0 };
  private readonly nevoa: NuvemDaNevoa;
  private readonly chegadasDoPosto = new Map<string, { aliadoId: string; inicio: number }>();
  private readonly deslizes = new TrilhasDeslize();
  private readonly ultimaPoeira = new Map<string, { x: number; y: number; ms: number }>();
  private readonly rotulos: RotulosDeViagem;

  constructor(camadaChao: Container, camadaAr: Container, private readonly corpo: CorpoEmMovimento, private readonly o: OpcoesRastros) {
    this.jatos = new JatosDoAtlas(camadaAr);
    this.espaco = espacoDo(camadaAr.parent ?? camadaAr);
    camadaChao.addChild(this.chao);
    camadaAr.addChild(this.ar, this.adornos);
    this.rotulos = new RotulosDeViagem(camadaAr);
    this.nevoa = new NuvemDaNevoa(camadaAr);
  }

  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    bus.on('deslocado', (ev) => {
      if (ev.causa === 'teleporte' && ev.habilidadeId === 'posto_dos_mortos' && ev.origemId !== ev.id) {
        this.chegadasDoPosto.set(ev.origemId, { aliadoId: ev.id, inicio: agora() });
        return;
      }
      if (ev.origemId !== ev.id || ev.habilidadeId === 'vortice_espacial') return;
      if (ev.habilidadeId === 'recuo_fisico' || ev.habilidadeId === 'recuo_gelo' || ev.habilidadeId === 'recuo_psiquico') return;
      const ms = agora();
      const quem = estado().entidades.find((e) => e.id === ev.id);
      if (ev.causa === 'teleporte') {
        // O Necromante troca de lugar pela escuridão; o Mago, pelo símbolo de conjuração. O Alquimista se desfaz e se
        // refaz (marco 60, D-215): o desenho é do gesto do movimento (render/vfx/gestos-movimento-alquimista.ts).
        if ((quem?.classeId ?? quem?.bolsa?.classeId) === 'alquimista') return;
        if (quem?.bolsa?.classeId === 'necromante') {
          this.por({ t: 'treva', x: ev.deX, y: ev.deY, inicio: ms, dur: 700 });
          this.por({ t: 'treva', x: ev.paraX, y: ev.paraY, inicio: ms + 60, dur: 700 });
        } else {
          this.por({ t: 'sigilo', x: ev.deX, y: ev.deY, inicio: ms, dur: 1100, abre: false, cor: COR_ARCANA });
          this.por({ t: 'sigilo', x: ev.paraX, y: ev.paraY, inicio: ms, dur: 1100, abre: true, cor: COR_ARCANA });
        }
      } else if (ev.causa === 'avanco' && quem?.bolsa?.classeId !== 'aventureiro') {
        this.por({ t: 'risco', x: ev.deX, y: ev.deY, x2: ev.paraX, y2: ev.paraY, inicio: ms, dur: 500 });
        for (let i = 0; i < 3; i++) this.por({ t: 'poeira', x: ev.deX, y: ev.deY, inicio: ms + i * 40, dur: 600, dx: (i - 1) * 0.25 });
      } else if (ev.causa === 'recuo') {
        for (let i = 0; i < 2; i++) this.por({ t: 'poeira', x: ev.deX, y: ev.deY, inicio: ms + i * 50, dur: 520, dx: (i - 0.5) * 0.3 });
        for (let i = 0; i < 3; i++) this.por({ t: 'poeira', x: ev.paraX, y: ev.paraY, inicio: ms + 500 + i * 40, dur: 520, dx: (i - 1) * 0.3 });
      }
    });
    bus.on('movimentoClasse', (ev) => {
      const ms = agora();
      const quem = estado().entidades.find((e) => e.id === ev.id);
      if (!quem) return;
      const l = this.corpo.lances.get(ev.id);
      // D-168: o rastro da ponta na volta à Âncora, entre onde o Mago estava e onde chegou (com o eco, só para os aliados).
      if (ev.fase === 'inicio' && l?.tipo === 'ancora' && ev.ponta && (!ev.eco || this.o.aliadoDoLocal(quem))) {
        const cor = this.o.corDaPonta(ev.ponta);
        for (let i = 0; i < 7; i++) this.por({ t: 'faisca', x: l.de.x, y: l.de.y, x2: quem.px, y2: quem.py, inicio: ms + i * 25, dur: 900 + i * 60, cor });
      }
      if (ev.fase === 'fim' && l?.tipo === 'salto' && ev.mov !== 'salto_druida' && ev.mov !== 'vestir_filo') {
        this.por({ t: 'pouso', x: quem.px, y: quem.py, inicio: ms, dur: 1400, semente: (ms % 997) / 997 });
        for (let i = 0; i < 5; i++) this.por({ t: 'poeira', x: quem.px, y: quem.py, inicio: ms, dur: 700, dx: (i - 2) * 0.35 });
      }
    });
  }

  private por(e: Efemero): void {
    this.efemeros.push(e);
    if (this.efemeros.length > LIMITE) this.efemeros.splice(0, this.efemeros.length - LIMITE);
  }

  /**
   * 12/12/2026: o ponto no plano, erguido até o chão daquela célula (como a telegrafia e os círculos do Alquimista). O
   * anel do alcance, os círculos e os sigilos ficavam na altura zero: em terreno alto, desenhados longe do totem e de
   * quem os usa.
   */
  private noChao(x: number, y: number): Ponto {
    return centroNoChao(this.o.projecao(), x, y);
  }

  /** O ponto projetado na tela (a camada do ar). */
  private tela(x: number, y: number): Ponto {
    const c = centroDaCelula(x, y);
    return this.o.projecao().projetar(c.x, c.y); 
  }

  /** Amostra fora da tela com os mesmos traços da queda, camuflagem, âncora e névoa. */
  preparar(classe?: string): void {
    const p = { x: 8, y: 8 };
    this.nuvemDePoeira(this.adornos, p, 0.3, 0);
    this.folha(this.adornos, p, 0.3, 0);
    this.faisca(this.adornos, p, { x: 24, y: 16 }, 0.3, COR_ARCANA, 1);
    this.estouroDeTreva(this.ar, p, 0.3);
    sigilo(this.chao, p, 0.5, 1, COR_ARCANA, 0);
    anelDePoeira(this.chao, p, 0.3);
    rachaduras(this.chao, p, 0.5, 0.5);
    this.nevoa.quadro([{ id: 'amostra', membros: [p], cor: CINZA }], 0, false);
    if (classe === 'mago') {
      circuloAcelerar(this.chao, p, 2, COR_ARCANA, 1, 1, 300);
      this.totemDaAncora(this.chao, this.ar, { x: 0, y: 0, raio: 8 }, 300, false, true);
    } else if (classe === 'necromante') {
      marcaDoPosto(this.chao, p, 300);
      linhaDeAlcance(this.chao, p, this.o.limitePosto, true);
    } else if (classe === 'alquimista') {
      this.ondula(this.chao, p, 0.5);
      this.rioDePrata(this.chao, [p, { x: 10, y: 8 }], false, 1, 300);
    } else if (classe === 'arqueiro') {
      this.cordaDoBalanco(this.ar, 'amostra', p, { restante: 0.5, rumoX: 1 });
    }
  }

  quadro(estado: EstadoJogo, agoraMs: number, detalhes = true, convite?: (e: Entidade) => string | null): void {
    this.jatos.limpar();
    const { chao, ar, adornos } = this;
    if (detalhes && adornos.context.instructions.length) adornos.clear();
    if (chao.context.instructions.length) chao.clear();
    if (ar.context.instructions.length) ar.clear();
    const reduzido = this.o.reduzido();
    const giro = reduzido ? 0 : agoraMs;
    if (!this.o.retorta3d?.()) this.deslizes.quadro(estado, ({ pontos, resina }, f) => {
      this.rioDePrata(chao, pontos.map(c => this.noChao(c.x, c.y)), resina, f, giro);
    }, this.o.posicao);
    const nuvens: NuvemNoQuadro[] = [];
    const travessias: TrevasNoQuadro[] = [];
    if (this.corpo.trevasDoPosto.size) this.corpo.trevasDoPosto.clear();
    for (const e of estado.entidades) {
      if (e.morto) continue;
      const classe = e.bolsa?.classeId ?? e.classeId;
      const posBorda = classe ? this.o.posicao(e) : null;
      const s = posBorda && escaladaNoQuadro(e, posBorda);
      if (s && this.o.borda2d?.(e)) {
        const t = tempoNaBorda(s, posBorda);
        const de = this.tela(s.deX, s.deY), para = this.tela(s.paraX, s.paraY);
        if (classe === 'mago') sigilo(chao, this.noChao(s.paraX, s.paraY), .58, Math.sin(Math.PI * t), giro, COR_ARCANA);
        if (classe === 'arqueiro') {
          const alto = s.tipo === 'subir' ? para : de;
          const k = rampa(.2, .94, t);
          ar.moveTo(de.x + (para.x - de.x) * k, de.y + (para.y - de.y) * k - 32).lineTo(alto.x, alto.y).stroke({ width: 1.5, color: 0xebc38d });
        }
        const po = classe === 'alquimista';
        if (po || classe === 'necromante') {
          for (let i = 0; i < (reduzido ? 8 : 22); i++) {
            const f = 2.4 * i + t * 5, k = rampa(.1 + i * .008, .7 + i * .008, t);
            ar.circle(de.x + (para.x - de.x) * k + 10 * Math.cos(f), de.y + (para.y - de.y) * k - 24 + Math.sin(f) * 18, po ? 1.8 : 9).fill({ color: po ? 0xffbd58 : TREVA, alpha: .72 * Math.sin(Math.PI * t) });
          }
        }
      }
      const mc = e.movimentoClasse;
      if (!mc?.ancora && !mc?.circulo && !mc?.modo && !e.invocacao?.posto) continue;
      const aliado = this.o.aliadoDoLocal(e);
      if (mc?.ancora && mc.ancora.ateTick > estado.tick) this.totemDaAncora(chao, ar, mc.ancora, agoraMs, reduzido, aliado);
      const c = mc?.circulo;
      if (c && c.ateTick > estado.tick) {
        const formar = Math.min(1, ((estado.tick - c.desdeTick) * DT_MS) / Math.max(1, this.o.formarAcelerarMs));
        const fim = Math.min(1, ((c.ateTick - estado.tick) * DT_MS) / 800);
        circuloAcelerar(chao, this.noChao(c.x, c.y), c.raio, c.ponta ? this.o.corDaPonta(c.ponta) : COR_ARCANA, formar, fim, giro);
      }
      const posto = e.invocacao?.posto;
      if (aliado && (posto || mc?.modo?.tipo === 'nevoa')) {
        const legenda = convite?.(e);
        if (legenda) {
          const p = this.o.posicao(e);
          this.rotulos.mostrar(legenda, this.tela(p.x, p.y));
        }
      }
      if (posto) {
        const centro = this.noChao(posto.x, posto.y);
        marcaDoPosto(chao, centro, giro);
        if (aliado) linhaDeAlcance(chao, centro, this.o.limitePosto, true);
        if (posto.aliadoId && posto.travessiaTick !== undefined) {
          const t = 1 - (posto.travessiaTick - estado.tick) * DT_MS / ENVOLVER_POSTO_MS;
          this.travessiaDoPosto(travessias, e, buscarEntidade(estado, posto.aliadoId), t, false);
        }
      }
      const m = mc?.modo;
      if (!m || (m.tipo === 'camuflado' && !aliado)) continue;
      const pos = this.o.posicao(e);
      if (m.tipo === 'vortice') {
        desenharVortice(this.espaco, this.tela(pos.x, pos.y), instanteVortice(m, estado.tick), chaveDaSkin(e.aparencia?.skin, 'tecnoartifice') === 'skin:' + KINGMACHINA, reduzido);
      } else if (m.jetpack && this.o.borda2d?.(e)) {
        const motor = propulsao(m, estado.tick, agoraMs, reduzido);
        this.jatos.desenhar(this.tela(pos.x, pos.y), motor, chaveDaSkin(e.aparencia?.skin, 'tecnoartifice') === 'skin:' + KINGMACHINA);
      } else if (m.tipo === 'nevoa') {
        const membros = [this.tela(pos.x, pos.y)];
        for (const s of estado.entidades) {
          if (s.morto || (s.movimentoClasse?.passageiroDe ?? s.invocacao?.donoId) !== e.id || !naNevoa(s, estado)) continue;
          const q = this.o.posicao(s);
          membros.push(this.tela(q.x, q.y));
        }
        const cor = this.o.corDasAfinidades?.(e) ?? (m.ponta ? this.o.corDaPonta(m.ponta) : CINZA);
        nuvens.push({ id: e.id, membros, cor, vazio: usaVazio(classe ?? '', e.aparencia?.skin), entrada: rampa(0, 300, (estado.tick - m.desdeTick) * DT_MS) });
      } else if (m.tipo === 'vestido') {
        // D-215: vestido do chão, só a ondulação por onde escorre (para todos: no PvP é o que se vê dele).
        if (!reduzido) this.levantar(e, pos, agoraMs, 'ondula', 150, this.ultimaPoeira.get(e.id) ?? { x: pos.x, y: pos.y, ms: 0 });
      } else if (m.tipo === 'tirolesa' && !m.prata) {
        this.cordaDoBalanco(ar, e.id, pos, m);
      } else if (!reduzido && !m.astral && (m.tipo === 'marcha' || m.tipo === 'camuflado')) {
        const ultima = this.ultimaPoeira.get(e.id) ?? { x: pos.x, y: pos.y, ms: 0 };
        this.levantar(e, pos, agoraMs, m.tipo === 'camuflado' ? 'folha' : 'poeira', m.forma ? 70 : 110, ultima);
      }
    }
    for (const [id, chegada] of this.chegadasDoPosto) {
      const t = (agoraMs - chegada.inicio) / 650;
      const servo = buscarEntidade(estado, id);
      // Online, o evento pode preceder o estado com as novas posições. Se ainda
      // vemos a reserva antiga, mantenha o manto fechado até o próximo pacote.
      const posto = servo?.invocacao?.posto;
      if (t >= 1 || (posto && posto.aliadoId !== chegada.aliadoId)) this.chegadasDoPosto.delete(id);
      else if (servo && !posto) this.travessiaDoPosto(travessias, servo, buscarEntidade(estado, chegada.aliadoId), Math.max(0, t), true);
    }
    this.desfeitos(ar, estado, agoraMs, reduzido);
    this.nevoa.quadro(nuvens, agoraMs, reduzido, travessias);
    this.rotulos.fimDoQuadro();
    if (!this.efemeros.length) return;
    this.efemeros = this.efemeros.filter((f) => agoraMs - f.inicio < f.dur);
    for (const f of this.efemeros) {
      const u = Math.max(0, (agoraMs - f.inicio) / f.dur);
      if (agoraMs < f.inicio) continue;
      if (f.t === 'ondula') this.ondula(chao, this.noChao(f.x, f.y), u);
      else if (f.t === 'sigilo') sigilo(chao, this.noChao(f.x, f.y), u, f.abre ? 0.55 + 0.55 * Math.min(1, u * 3) : 1.05 - 0.6 * u, f.cor, giro, 1 - u);
      else if (f.t === 'pouso') {
        const c = this.noChao(f.x, f.y);
        rachaduras(chao, c, 1 - u, f.semente);
        anelDePoeira(chao, c, u);
      } else {
        if (!detalhes && (f.t === 'poeira' || f.t === 'folha' || f.t === 'faisca')) continue;
        const p = this.tela(f.x, f.y);
        if (f.t === 'treva') this.estouroDeTreva(ar, p, u);
        else if (f.t === 'risco') this.risco(ar, p, this.tela(f.x2, f.y2), u);
        else if (f.t === 'poeira') this.nuvemDePoeira(this.adornos, p, u, f.dx);
        else if (f.t === 'folha') this.folha(this.adornos, p, u, f.dx);
        else this.faisca(this.adornos, p, this.tela(f.x2, f.y2), u, f.cor, f.inicio);
      }
    }
  }

  /** 23/12/2026 (D-231): quem se desconecta, na cena 2D (em 3D, os grãos são de cena3d/passagens3d.ts). */
  private desfeitos(ar: Graphics, estado: EstadoJogo, agoraMs: number, reduzido: boolean): void {
    for (const e of this.corpo.desconexoes.visiveis(estado)) {
      if (!this.o.borda2d?.(e)) continue;
      const v = this.corpo.desconexoes.travessia(e, this.o.posicao(e), agoraMs, reduzido);
      if (!v) continue;
      const p = this.tela(v.x, v.y);
      for (let i = 0; i < (reduzido ? 14 : 44); i++) {
        const g = graoDesfeito(i, v.t, reduzido, this.solto);
        if (g.tamanho > .02) ar.circle(p.x + 44 * g.dx, p.y + 18 * g.dy - 40 * g.alto, 2.4 * g.tamanho).fill({ color: i % 4 ? 0xffbd58 : 0xfff4c9, alpha: .85 });
      }
    }
  }

  /** O mesmo instante guia a fumaça e os dois corpos. A partida vem da reserva,
   * portanto o cancelamento a interrompe e somente o teleporte confirmado abre a saída. */
  private travessiaDoPosto(lista: TrevasNoQuadro[], servo: Entidade, aliado: Entidade | undefined, t: number, chegada: boolean): void {
    if (!aliado || aliado.morto || servo.morto) return;
    const a = this.o.posicao(aliado), s = this.o.posicao(servo);
    lista.push({ servo: this.tela(s.x, s.y), aliado: this.tela(a.x, a.y), t, chegada });
    const u = chegada ? 1 - t : t;
    this.corpo.trevasDoPosto.set(servo.id, rampa(.06, .38, u));
    this.corpo.trevasDoPosto.set(aliado.id, rampa(.54, .94, u));
  }

  /** Poeira (ou folhas) a cada passo de quem corre. */
  private levantar(e: Entidade, pos: PontoVisual, agoraMs: number, t: 'poeira' | 'folha' | 'ondula', intervalo: number, ultima: { x: number; y: number; ms: number }): void {
    const andou = Math.hypot(pos.x - ultima.x, pos.y - ultima.y) > 0.05;
    if (!andou || agoraMs - ultima.ms < intervalo) {
      if (!andou) this.ultimaPoeira.set(e.id, { ...ultima, x: pos.x, y: pos.y });
      return;
    }
    this.ultimaPoeira.set(e.id, { x: pos.x, y: pos.y, ms: agoraMs });
    this.por({ t, x: pos.x, y: pos.y, inicio: agoraMs, dur: DURACAO_DO_RASTRO[t], dx: (Math.random() - 0.5) * 0.4 });
  }

  /**
   * D-168: o totem rúnico da Âncora: uma pedra alta e estreita com as runas acesas descendo por ela (diferente da
   * armadilha baixa dos monstros). D-170: a base e a linha azul do alcance ficam no chão, no plano.
   */
  private totemDaAncora(chao: Graphics, ar: Graphics, a: { x: number; y: number; raio: number }, agoraMs: number, reduzido: boolean, mostraAlcance: boolean): void {
    const base = this.noChao(a.x, a.y);
    const pulso = reduzido ? 0.5 : 0.5 + 0.5 * Math.sin(agoraMs / 500);
    if (mostraAlcance) linhaDeAlcance(chao, base, a.raio + 0.5, false);
    baseDoTotem(chao, base, pulso);
    const p = this.tela(a.x, a.y);
    const cor = COR_ARCANA;
    ar.poly([p.x - 6, p.y, p.x - 4, p.y - 30, p.x, p.y - 35, p.x + 4, p.y - 30, p.x + 6, p.y]).fill({ color: 0x3b3848, alpha: 0.95 }).stroke({ color: 0x1a1822, width: 1, alpha: 0.9 });
    ar.poly([p.x + 1, p.y, p.x + 3, p.y - 30, p.x, p.y - 35, p.x + 6, p.y]).fill({ color: 0x2a2836, alpha: 0.8 });
    for (let i = 0; i < 3; i++) {
      const y = p.y - 8 - i * 9;
      const brilho = 0.55 + 0.45 * (reduzido ? 0.5 : Math.max(0, Math.sin(agoraMs / 300 - i * 0.9)));
      ar.moveTo(p.x - 2, y - 2).lineTo(p.x + 2, y + 2).moveTo(p.x + 2, y - 2).lineTo(p.x - 2, y + 2).stroke({ color: cor, width: 1.3, alpha: brilho });
    }
    ar.circle(p.x, p.y - 37, 2.2 + pulso).fill({ color: cor, alpha: 0.5 + 0.3 * pulso });
  }

  /** D-168: o rastro da ponta da Âncora: as faíscas que correm de onde o Mago estava até onde chegou e se apagam. */
  private faisca(g: Graphics, a: Ponto, b: Ponto, u: number, cor: number, semente: number): void {
    const f = 1 - u;
    const s = (semente % 97) / 97;
    for (let i = 0; i < 4; i++) {
      const t = Math.min(1, u * 1.6 + i * 0.08) * (0.25 + 0.75 * ((s + i * 0.31) % 1));
      const x = a.x + (b.x - a.x) * t + Math.sin((s + i) * 9) * 5;
      const y = a.y + (b.y - a.y) * t - 18 - Math.cos((s + i) * 7) * 8 - 6 * u;
      g.circle(x, y, 2.2 * f + 0.6).fill({ color: cor, alpha: 0.8 * f });
    }
    g.moveTo(a.x, a.y - 18).lineTo(b.x, b.y - 18).stroke({ color: cor, width: 1.2, alpha: 0.25 * f });
  }

  private estouroDeTreva(g: Graphics, p: Ponto, u: number): void {
    const f = 1 - u;
    for (let i = 0; i < 10; i++) {
      const ang = i * 0.63;
      const r = 4 + 22 * Math.sqrt(u);
      g.circle(p.x + Math.cos(ang) * r, p.y - 14 + Math.sin(ang) * r * 0.55 - u * 10, 7 + 5 * u).fill({ color: TREVA, alpha: 0.45 * f });
    }
    g.ellipse(p.x, p.y - 14, 12 * f + 2, 16 * f + 2).fill({ color: 0x020203, alpha: 0.55 * f });
  }

  private risco(g: Graphics, a: Ponto, b: Ponto, u: number): void {
    const f = 1 - u;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const n = Math.hypot(dx, dy) || 1;
    const px = -dy / n;
    const py = dx / n;
    for (const [off, alt] of [[-5, 10], [0, 18], [5, 26], [-2, 22]] as const) {
      const ini = 0.15 + u * 0.6;
      g.moveTo(a.x + dx * ini + px * off, a.y + dy * ini + py * off - alt).lineTo(b.x - dx * 0.08 + px * off, b.y - dy * 0.08 + py * off - alt).stroke({ color: 0xe8e0d0, width: 1.4, alpha: 0.35 * f });
    }
  }

  private nuvemDePoeira(g: Graphics, p: Ponto, u: number, dx: number): void {
    const f = 1 - u;
    g.circle(p.x + dx * 28 * u, p.y - 3 - 8 * u, 3 + 7 * u).fill({ color: POEIRA, alpha: 0.32 * f });
  }

  /** Um único traço para o líquido, sem acumular opacidade nas emendas. */
  private rioDePrata(g: Graphics, pontos: Ponto[], resina: boolean, f: number, ms: number): void {
    const largura = (resina ? 28 : 24)*f;
    for (const lado of [0, -1, 1]) {
      let distancia = 0;
      for (let i = 0; i < pontos.length; i++) {
        const p = pontos[i];
        if (!p) continue;
        const a = pontos[i-1] ?? p, b = pontos[i+1] ?? p;
        distancia += Math.hypot(p.x-a.x, p.y-a.y);
        const dx = b.x-a.x, dy = b.y-a.y;
        const d = largura*lado*(.37 + .035*Math.sin(ms/260 - distancia*.12 + lado))/(Math.hypot(dx, dy) || 1);
        if (i === 0) g.moveTo(p.x-dy*d, p.y+dx*d);
        else g.lineTo(p.x-dy*d, p.y+dx*d);
      }
      g.stroke({ color: lado ? reflexoDeslize(resina) : VERDE_DESLIZE,
        width: lado ? 1.5*f : largura, alpha: (lado ? .39 : .24)*f, cap: 'round', join: 'round' });
    }
  }

  /** D-215: a ondulação do Véu no chão: um anel cor de terra que abre e some. */
  private ondula(g: Graphics, c: Ponto, u: number): void {
    g.ellipse(c.x, c.y, 6 + 14 * u, 3 + 6 * u).stroke({ color: 0x9a8a6a, width: 1.4, alpha: 0.45 * (1 - u) });
  }

  private folha(g: Graphics, p: Ponto, u: number, dx: number): void {
    const f = 1 - u;
    const x = p.x + dx * 30 * u + Math.sin(u * 9) * 4;
    const y = p.y - 26 + 26 * u;
    g.ellipse(x, y, 2.6, 1.2).fill({ color: 0x6f8a4a, alpha: 0.6 * f });
  }

  /**
   * D-170: a corda do balanço, esticada. A cada arco, a flecha crava no alto (`PIVO_PX`), no meio do arco; a corda vai
   * reta dela até as mãos, que seguem o pêndulo do corpo (corpo-movimento.ts). No começo do arco, ainda esticando, ela
   * vibra um pouco.
   */
  private cordaDoBalanco(g: Graphics, id: string, pos: PontoVisual, m: { restante?: number; rumoX?: number; rumoY?: number }): void {
    const l = this.corpo.lances.get(id);
    const b = balancoDaCorda(m, l?.corda?.total ?? 1);
    const rx = m.rumoX ?? l?.corda?.rumoX ?? 1;
    const ry = m.rumoY ?? l?.corda?.rumoY ?? 0;
    const falta = (0.5 - b.u) * ARCO_DO_BALANCO;
    const preso = this.tela(pos.x + rx * falta, pos.y + ry * falta);
    const topo = { x: preso.x, y: preso.y - PIVO_PX };
    const p = this.tela(pos.x, pos.y);
    const maos = { x: p.x, y: p.y - pendulo(b.u).alturaPx - MAOS_PX };
    if (b.impulso) {
      g.moveTo(topo.x, topo.y).lineTo(maos.x, maos.y).stroke({ color: 0xffc742, width: 5, alpha: 0.38 });
      g.circle(topo.x, topo.y, 5).fill({ color: 0xffda63, alpha: 0.92 });
    }
    const vibra = 6 * Math.max(0, 1 - b.u * 6) * Math.sin(b.u * 80);
    g.moveTo(topo.x, topo.y).quadraticCurveTo((topo.x + maos.x) / 2 + vibra, (topo.y + maos.y) / 2, maos.x, maos.y).stroke({ color: 0xd8d0c0, width: 1.6, alpha: 0.9 });
    g.circle(topo.x, topo.y, 2.4).fill({ color: 0x6b4a2a, alpha: 0.9 });
  }

  limpar(): void {
    this.ar.clear();
    this.chao.clear();
    this.adornos.clear();
    this.efemeros = [];
    this.jatos.limpar();
    this.nevoa.limpar();
    this.chegadasDoPosto.clear();
    this.corpo.trevasDoPosto.clear();
    this.ultimaPoeira.clear();
    this.rotulos.fimDoQuadro();
    this.deslizes.limpar();
  }

  destruir(): void {
    this.chao.destroy();
    this.ar.destroy();
    this.adornos.destroy();
    this.rotulos.destruir();
    this.jatos.destruir();
    this.nevoa.destruir();
  }
}
