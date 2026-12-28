import { PX } from './vfx/blocos';
import { TELECINESE } from '../combat/telecinese-catalogo';
import { formulaDe } from '../combat/alquimista/tipos';
import { fenomenoDe } from '../combat/alquimista/ultimates-tipos';
import { tierDaArma } from './solos-visual';
// Um único emissor de habilidades. A simulação continua sendo a fonte dos
// tempos de lançamento, posições, células, desvios e interrupções.
import { areaVoa } from '../combat/entrega/tipos';
import { celulasDaForma } from '../combat/formas';
import { efeitoDaPostura } from '../combat/posturas-elementais';
import { encarnacaoDe, type ElementoEncarnado } from '../combat/encarnacao';
import type { BuscaHabilidade } from '../combat/habilidades';
import { REGISTRO_EFEITOS } from '../combat/registro-efeitos';
import type { Elemento } from '../combat/elementos';
import type { EstadoJogo } from '../core/estado';
import type { Barramento } from '../core/events';
import type { EventosDaSimulacao } from '../core/eventos-simulacao';
import type { Entidade, PontoVisual } from '../entities/entidade';
import type { Fase } from '../world/fase';
import type { ParticulaClima } from '../world/temas';
import type { ControladorImpacto } from './impacto';
import type { SistemaParticulas } from './particulas';
import type { NomePreset } from './presets-particula';
import type { PresetQualidade } from './qualidade';
import type { DiretorVfx } from './vfx/diretor';
import type { NomeTextura } from './vfx/pincel';
import { assinaturaDe } from './vfx/resolver';
import { ligarGestos } from './vfx/gestos';
import { ligarExtraordinarias } from './vfx/extraordinarias';
import { corDe, ficha, ligarFormas, resolver } from './vfx/grimorio/cena';
import { Continuos } from './vfx/grimorio/continuos';
import { formaEspectralAtiva } from './forma-espectral';
import { sinalDoEstado } from './estados-bestiario';
import { AURA_DO_ESTADO } from './materiais';
import { viradoNevoa } from './movimento/corpo-movimento';
import { particulasDaVeste } from './veste-elemental';
import { visualDe } from './visual-habilidade';

const INTERVALO_AURA_MS = 320;
/** Marco 26 (D-122): marca de aura mais velha que isto já não decide nada (os intervalos são de segundos). */
const LIMPEZA_MS = 10_000;
/** Ajuste de 24/10/2026 (D-091): a encarnação do Mago, andando (trilha) e parado (respiro). */
const INTERVALO_TRILHA_MS = 70;
const INTERVALO_RESPIRO_MS = 1400;
const INTERVALO_POEIRA_MS = 220;
const INTERVALO_CLIMA_MS = 140;
const INTERVALO_AFINIDADE_MS = 420;
const INTERVALO_CHAO_MS = 160;


const cor = (hex: string) => Number.parseInt(hex.slice(1), 16);
const ENCARNACAO: Record<ElementoEncarnado, { textura: NomeTextura; cor: number }> = {
  fogo: { textura: 'chama2', cor: 0xff6b3d },
  gelo: { textura: 'gelo', cor: 0x85c1e9 },
  raio: { textura: 'arco', cor: 0xefd16a },
  terra: { textura: 'rocha', cor: 0xb08d57 },
  veneno: { textura: 'bolha', cor: 0x58d68d },
  trevas: { textura: 'fumaca2', cor: 0x6c3483 },
  sagrado: { textura: 'runa2', cor: 0xf7dc6f },
};

export interface OpcoesEfeitos {
  retorta3d?: () => boolean;
  fase: Fase;
  particulas: SistemaParticulas;
  impacto: ControladorImpacto;
  habilidades: BuscaHabilidade;
  idLocal: string;
  visivel: (e: Entidade, estado: EstadoJogo, local?: Entidade) => boolean;
  qualidade: () => PresetQualidade;
  clima?: ParticulaClima | null;
  corElemento?: (e: Elemento) => number;
  /** 27/12/2026 (D-255): o mundo é a cena 3D; a matéria da encarnação do Mago sai de lá (cena3d/voo/corpo-tomado3d.ts). */
  mundo3d?: boolean;
  diretor: DiretorVfx;
  estilo?: (id: string) => string | undefined;
}

interface Area {
  chave: string;
  atorId: string;
  preset?: string;
  origem: PontoVisual;
  mira: PontoVisual;
  ate: number;
  raio?: number;
}

export class EfeitosDeHabilidade {
  private readonly continuos = new Continuos();
  private readonly areas = new Map<number, Omit<Area, 'origem'>>();
  private readonly chegadas = new Map<number, Area & { acaoId: number }>();
  private readonly acertos = new Map<number, number>();
  private readonly ultimaAura = new Map<string, number>();
  private ultimaPoeira = 0;
  private ultimoChao = 0;
  private readonly posicoes = new Map<string, PontoVisual>();
  private readonly ultimaPosicao = new Map<string, PontoVisual>();

  constructor(private readonly o: OpcoesEfeitos) {}

  // O frasco e a ultimate têm preparo, percurso e impacto na cena 3D. A
  // câmera de impacto, o áudio e os golpes comuns ainda usam a ficha real.
  private readonly formaNaTela = (chave: string, autorId?: string) => {
    const h = this.o.habilidades(chave);
    if (h && this.o.retorta3d?.() && (formulaDe(h.id) || fenomenoDe(h.id))) return;
    if (h && this.o.diretor.jaNo3d(h.id, autorId)) return; // 26/12/2026 (D-254)
    return h;
  };

  ligar(bus: Barramento<EventosDaSimulacao>, estado: () => EstadoJogo, agora: () => number): void {
    const pos = (id: string): Pick<Entidade, 'x' | 'y' | 'preset'> | null => {
      const st = estado();
      const e = st.entidades.find(x => x.id === id);
      return e && this.o.visivel(e, st) ? { x: e.x, y: e.y, preset: e.preset } : null;
    };
    const { habilidades, diretor } = this.o;
    ligarFormas(bus, diretor, pos, this.formaNaTela, {
      tier: id => tierDaArma(estado().entidades.find(e => e.id === id)),
      estilo: id => this.o.estilo?.(id),
    });
    ligarGestos(bus, diretor, pos);
    ligarExtraordinarias(bus, diretor, estado, this.o.retorta3d);
    bus.on('acaoIniciada', ev => {
      const h = this.formaNaTela(ev.chave, ev.atorId);
      if (!h || !pos(ev.atorId) || h.circulo || h.passiva || h.fenomeno || h.tags.includes('ultimate')) return;
      // A própria reserva desenha a coleta e o disparo. Evita antecipar uma segunda área genérica.
      if (TELECINESE.has(h.id)) return;
      if (h.politicaImpacto !== 'area' && h.politicaImpacto !== 'proprio') return;
      if (h.entrega && (areaVoa(h.entrega) || h.entrega.cadencia === 'feixe' || h.entrega.cadencia === 'rajada')) return;
      if (/^(armadilha_|campo_|invocar_|forma_|postura_|investida_|recuo_)/.test(h.id)) return;
      this.areas.set(ev.acaoId, { chave: ev.chave, atorId: ev.atorId, ate: ev.lancamentoTick,
        mira: { x: ev.alvoX, y: ev.alvoY }, ...(ev.raioCombo && { raio: ev.raioCombo }) });
    });
    bus.on('acaoCancelada', ev => { this.areas.delete(ev.acaoId); });
    // A área explicitada no evento tem precedência sobre a reconstrução local.
    bus.on('faseLancada', ev => { this.areas.delete(ev.acaoId); });
    bus.on('projetilLancado', ev => {
      const h = this.formaNaTela(ev.chave);
      if (!h?.entrega || !areaVoa(h.entrega) || h.politicaImpacto !== 'area' || h.fenomeno) return;
      const pr = estado().projeteis.find(x => x.id === ev.projetilId);
      if (!pr?.rota || pr.perm || pr.traz) return;
      this.chegadas.set(pr.id, { chave: pr.chave, atorId: pr.donoId, acaoId: pr.acaoId, ate: ev.tick,
        origem: { x: pr.rota.ox, y: pr.rota.oy }, mira: { x: pr.rota.dx, y: pr.rota.dy } });
    });
    bus.on('projetilFim', ev => {
      const voo = this.chegadas.get(ev.projetilId);
      this.chegadas.delete(ev.projetilId);
      if (!voo || ev.motivo === 'parede' || ev.interceptadoPor || this.acertos.has(voo.acaoId)) return;
      this.acertos.set(voo.acaoId, ev.tick);
      this.area(voo, true);
    });
    bus.on('impacto', ev => {
      if (!pos(ev.alvoId) || ev.falha || ev.absorveu || ev.imune || ev.indice > 0) return;
      const h = habilidades(ev.chave);
      if (!h) return;
      const camera = visualDe(h).camera;
      if (ev.critico || camera === 'forte') this.o.impacto.pedir('forte', agora(), ev.fonteId, ev.alvoId);
      else if (camera === 'leve') this.o.impacto.pedir('leve', agora(), ev.fonteId, ev.alvoId);
      if (ev.alvoId !== this.o.idLocal) return;
      const local = estado().entidades.find(e => e.id === this.o.idLocal);
      if (local && ev.dano >= local.hpMax * 0.2) this.o.impacto.pedir('dano', agora(), ev.alvoId);
    });
    bus.on('efeitoResultado', ev => {
      if (ev.tipo !== 'marca_runica' || ev.dano <= 0) return;
      const alvo = pos(ev.alvoId);
      if (alvo) this.o.particulas.emitir('runas', alvo.x, alvo.y, cor(REGISTRO_EFEITOS.marca_runica.cor));
    });
    bus.on('deslocado', ev => {
      const h = ev.habilidadeId ? habilidades(ev.habilidadeId) : undefined;
      const causa = h?.id.startsWith('recuo_') ? 'recuo' : ev.causa;
      diretor.deslocado(ev.id, { x: ev.deX, y: ev.deY }, { x: ev.paraX, y: ev.paraY }, causa, h ? assinaturaDe(h) : null, ev.ms);
    });
    bus.on('armadilhaDisparou', ev => {
      if (!ev.protegido && ev.alvoId === this.o.idLocal) this.o.impacto.pedir('forte', agora(), ev.alvoId);
    });
    bus.on('explodiu', ev => {
      const eu = pos(this.o.idLocal);
      if (eu && Math.max(Math.abs(eu.x - ev.x), Math.abs(eu.y - ev.y)) <= ev.raio) this.o.impacto.pedir('forte', agora(), ev.id, this.o.idLocal);
    });
    // A posição vem no evento porque a árvore já saiu do mundo quando as folhas aparecem.
    bus.on('redemoinhoDeFolhas', ev => {
      const c = diretor.cena();
      const n = c.reduzido ? 9 : 30;
      const cores = [0x97d449, 0x5cab53, 0xffc856, 0xdaf599];
      c.tocar({
        ms: c.reduzido ? 650 : 1050,
        desenhar: (t, _ms, p) => {
          const centro = c.chao(ev);
          for (let i = 0; i < n; i++) {
            const f = i / n;
            const a = i * 2.4 + t * (c.reduzido ? 2 : 10 + f * 3);
            const r = PX * (.26 + f * .59) * (1 + .4 * Math.sin(Math.PI * t) - t * .58);
            const x = centro.x + r * Math.cos(a);
            const y = centro.y + r * Math.sin(a) * (c.iso ? .5 : 1) - PX * (t * 1.65 + f * .88);
            p.desenhar('folha', x, y, { rot: a + Math.PI / 2, sx: .29 + f * .24,
              alpha: Math.min(1, (1 - t) * 3), cor: cores[i % cores.length] ?? 0x97d449 });
          }
        },
      });
    });
    bus.on('morreu', (ev) => {
      const e = estado().entidades.find((x) => x.id === ev.id);
      const p = pos(ev.id);
      if (p) this.o.particulas.emitir('fumaca', p.x, p.y, 0x777777);
      if (e?.arquetipo === 'boss') this.o.impacto.pedir('forte', agora(), ev.porId ?? undefined, ev.creditado);
    });
    bus.on('subiuNivel', (ev) => {
      const p = pos(ev.id);
      if (p) this.o.particulas.emitir('estrelas', p.x, p.y, 0xf1c40f);
    });
  }

  private area(a: Area, viajou = false): void {
    const h = this.formaNaTela(a.chave, a.atorId);
    if (!h) return;
    const proprio = h.politicaImpacto === 'proprio' || h.tipoArea === 'ao_redor';
    const de = viajou ? a.origem : this.posicoes.get(a.atorId) ?? a.origem;
    const em = proprio ? de : a.mira;
    const celulas = h.politicaImpacto === 'proprio' ? [] :
      celulasDaForma(a.raio ? { ...h, raioArea: a.raio } : h, a.origem, a.mira, this.o.fase);
    if (h.politicaImpacto !== 'proprio' && !celulas.length) return;
    const centro = proprio || celulas.some(no => no.x === em.x && no.y === em.y) ? em : celulas.at(-1) ?? em;
    resolver(this.o.diretor.cena(assinaturaDe(h), a.atorId), ficha(h, a.preset), de, centro, corDe(h), a.raio ?? h.raioArea, celulas, 0, viajou, a.atorId);
  }

  quadro(estado: EstadoJogo, agoraMs: number, posicao: (e: Entidade) => PontoVisual): void {
    const q = this.o.qualidade();
    const p = this.o.particulas;
    this.posicoes.clear();
    const local = estado.entidades.find(e => e.id === this.o.idLocal);
    for (const e of estado.entidades) {
      if (this.o.visivel(e, estado, local)) this.posicoes.set(e.id, posicao(e));
    }
    this.o.diretor.definirPosicoes(id => this.posicoes.get(id) ?? null);
    for (const [id, area] of this.areas) if (area.ate <= estado.tick) {
      this.areas.delete(id);
      // A área sem evento próprio (ou vinda de servidor anterior) sai da
      // célula ocupada agora. A chegada de um projétil usa sempre a rota.
      const ator = estado.entidades.find(e => e.id === area.atorId);
      if (ator && this.posicoes.has(ator.id)) this.area({ ...area, preset: ator.preset, origem: { x: ator.x, y: ator.y } });
    }
    for (const [id, tick] of this.acertos) if (estado.tick - tick > 90) this.acertos.delete(id);
    for (const [id, pr] of this.chegadas) if (estado.tick - pr.ate > 1800) this.chegadas.delete(id);
    this.o.diretor.quadro(agoraMs, (c, pincel) => { this.continuos.quadro(c, pincel, estado, this.formaNaTela, (h, fase) => this.o.diretor.no3d(h, fase)); });
    if (this.ultimaAura.size > 4 * estado.entidades.length + 64) {
      for (const [chave, ms] of this.ultimaAura) if (agoraMs - ms > LIMPEZA_MS) this.ultimaAura.delete(chave);
    }
    if (this.ultimaPosicao.size > 2 * estado.entidades.length + 32) {
      for (const id of this.ultimaPosicao.keys()) if (!this.posicoes.has(id)) this.ultimaPosicao.delete(id);
    }
    if (q.auras) this.auras(estado, agoraMs);
    // Marco 11A: os rastros no chão são partícula na cor do efeito (não quadrados pintados).
    if (agoraMs - this.ultimoChao >= INTERVALO_CHAO_MS) {
      this.ultimoChao = agoraMs;
      for (const r of estado.rastros) {
        if (r.habilidadeId !== 'rastro_gelo') p.emitir('chao', r.x, r.y, cor(REGISTRO_EFEITOS[r.tipo].cor));
      }
    }
    const clima = this.o.clima;
    if (clima ? q.auras : q.poeira) {
      if (agoraMs - this.ultimaPoeira > (clima ? INTERVALO_CLIMA_MS : INTERVALO_POEIRA_MS)) {
        this.ultimaPoeira = agoraMs;
        const eu = this.posicoes.get(this.o.idLocal);
        if (eu && clima) p.emitir(`clima_${clima}`, eu.x, eu.y, 0xffffff, undefined, { x: 1, y: 0.25 });
        else if (eu) p.emitir('poeira', eu.x, eu.y, 0xd8cfb8);
      }
    }
  }

  /** Parado: um respiro a cada `INTERVALO_RESPIRO_MS`. Andando: a trilha a cada `INTERVALO_TRILHA_MS`, onde ele passou. */
  private encarnacaoVisual(id: string, pos: PontoVisual, cor: number, agoraMs: number): void {
    const antes = this.ultimaPosicao.get(id);
    this.ultimaPosicao.set(id, { x: pos.x, y: pos.y });
    const rastro = antes && Math.hypot(pos.x - antes.x, pos.y - antes.y) > 0.01 ? antes : null;
    const chave = `encarnacao:${id}`;
    if (agoraMs - (this.ultimaAura.get(chave) ?? 0) < (rastro ? INTERVALO_TRILHA_MS : INTERVALO_RESPIRO_MS)) return;
    this.ultimaAura.set(chave, agoraMs);
    if (rastro) this.o.particulas.emitir('trilha_elemental', rastro.x, rastro.y, cor);
    else this.o.particulas.emitir('aura_sutil', pos.x, pos.y, cor);
  }

  private auras(estado: EstadoJogo, agoraMs: number): void {
    // 02/11/2026: a cor está na energia em volta das escamas negras, sem tingir o corpo.
    const dragoes: Readonly<Record<string, NomePreset>> = { dragao_das_ruinas: 'aura_dragao_fogo', dragao_fogo: 'aura_dragao_fogo', dragao_gelo: 'aura_dragao_gelo', dragao_raio: 'aura_dragao_raio', dragao_veneno: 'aura_dragao_veneno' };
    for (const e of estado.entidades) {
      const aura = dragoes[e.preset];
      if (e.morto || !aura) continue;
      const chave = `dragao:${e.id}`;
      if (agoraMs - (this.ultimaAura.get(chave) ?? -Infinity) < 360) continue;
      this.ultimaAura.set(chave, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir(aura, pos.x, pos.y, 0xffffff);
    }
    for (const e of estado.entidades) {
      // Marco 40 (13/11/2026): quem virou névoa não pisca aura (a nuvem de escuridão é o corpo dele).
      if (e.morto || viradoNevoa(e, estado)) continue;
      const emForma = formaEspectralAtiva(e, estado.tick);
      const primeiro = e.efeitos.find(f => f.tipo !== 'frenesi' && f.ateTick > estado.tick && REGISTRO_EFEITOS[f.tipo].ehStatus
        && !sinalDoEstado(f)
        && !efeitoDaPostura(f.habilidadeId, f.tipo)
        && !(emForma && (f.tipo === 'fantasma' || (f.tipo === 'esquiva' && f.habilidadeId === 'postura_trevas'))));
      if (!primeiro || agoraMs - (this.ultimaAura.get(e.id) ?? 0) < INTERVALO_AURA_MS) continue;
      this.ultimaAura.set(e.id, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir(AURA_DO_ESTADO[primeiro.tipo] ?? 'aura', pos.x, pos.y, cor(REGISTRO_EFEITOS[primeiro.tipo].cor));
    }
    // Marco 22 (D-089): a encarnação do Mago e o brilho do Arqueiro com a Mira firme cheia. Ajuste de 24/10/2026
    // (D-091): a encarnação é sutil com o Mago parado e vira uma trilha elegante quando ele anda.
    for (const e of estado.entidades) {
      if (e.morto) continue;
      const pos = this.posicoes.get(e.id);
      if (!pos) continue;
      const el = e.sobrecarga ? encarnacaoDe(e) : null;
      if (el && !this.o.mundo3d) {
        this.encarnacaoVisual(e.id, pos, ENCARNACAO[el].cor, agoraMs);
        continue;
      }
      // Marco 25 (25/10/2026, D-103): a mira cheia do Arqueiro não solta mais o pulso de brilho; o arco fica branco
      // (render/sprites.ts, `armaBranca`).
    }
    // Marco 23 (D-092): o inimigo afim solta o elemento dele.
    for (const e of estado.entidades) {
      const a = e.afinidade;
      if (e.morto || !a || dragoes[e.preset] || !this.o.corElemento) continue;
      const chave = `afinidade:${e.id}`;
      if (agoraMs - (this.ultimaAura.get(chave) ?? 0) < INTERVALO_AFINIDADE_MS) continue;
      this.ultimaAura.set(chave, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir(a.extrema ? 'aura_afinidade_extrema' : 'aura_afinidade', pos.x, pos.y, this.o.corElemento(a.elemento));
    }
    // Marco 18 (D-069): quem veste Lendária solta fagulhas âmbar; a Última, uma aura carmim (partículas, nunca forma).
    for (const e of estado.entidades) {
      const forma = e.aparencia?.formaMaxima;
      if (e.morto || (forma !== 'lendaria' && forma !== 'ultima')) continue;
      const chave = `forma:${e.id}`;
      if (agoraMs - (this.ultimaAura.get(chave) ?? 0) < (forma === 'ultima' ? INTERVALO_AURA_MS : INTERVALO_AURA_MS * 2)) continue;
      this.ultimaAura.set(chave, agoraMs);
      const pos = this.posicoes.get(e.id);
      if (pos) this.o.particulas.emitir('aura_forma', pos.x, pos.y, forma === 'ultima' ? COR_ULTIMA : COR_LENDARIA);
    }
    // Marco 46 (16/11/2026, D-189): a camada elemental da armadura (o vínculo e as reações aos estados).
    for (const e of estado.entidades) {
      const pos = this.posicoes.get(e.id);
      if (pos) particulasDaVeste(e, estado.tick, agoraMs, this.ultimaAura, (preset, dx, dy, cor) => { this.o.particulas.emitir(preset, pos.x + dx, pos.y + dy, cor); });
    }
  }
}

const COR_LENDARIA = 0xf39c12;
const COR_ULTIMA = 0xff4d6d;
