// A tecnomagia na cena 3D (marco 63, 23/12/2026, D-239): os construtos vestidos e plantados e as máquinas das ultimates.
// A camada das entidades pede (`pedir`, uma vez por quadro e por corpo) e aqui cada pedido vira uma cópia de um modelo
// assado. Duas malhas por cópia, nenhuma luz própria e nenhum programa novo: vários Artífices na vista custam poucos
// desenhos. Os modelos que ainda não existem são assados aos poucos (forno.ts), sem parar o quadro de ninguém.

import * as THREE from 'three';
import type { EntidadeId } from '../../../core/comandos';
import type { ContextoSimulacao } from '../../../core/contexto';
import { CARCACA, semBraco, semPlacas } from '../../vivos/carcaca-kingmachina';
import { origensDasPlacas } from './obra-kingmachina';
import { KINGMACHINA } from '../../vivos/kingmachina';
import { buscarEntidade, type EstadoJogo } from '../../../core/estado';
import { msDe } from '../../../core/tempo';
import type { PecaMontada } from '../../../combat/artifice/tipos';
import type { Peca } from '../../../combat/artifice/dados';
import type { Entidade } from '../../../entities/entidade';
import type { PontaElemental } from '../../../progression/vinculo';
import { CELULA_PX } from '../../camera-calculo';
import type { Ator } from '../../vivos/elenco-vivo';
import { COS_ELEVACAO } from '../escala';
import { Copia } from './copia';
import { emOrdem, forno, idDaFundida, idDaPeca, variante } from './forno';
import type { Assento, ModeloDeMaquina } from './maquina';
import { parDaObra } from './obras';
import type { Modo } from './pecas';
import { casaDaRuna } from './tinta';

/** Onde está o corpo que leva a tecnomagia, como a camada das entidades o desenha neste quadro. */
export interface LugarDaTecnomagia {
  x: number;
  y: number;
  /** Para onde ele olha, no plano das células. */
  angulo: number;
  escala: number;
  dobra?: number;
  alturaPx: number;
  visivel: boolean;
  local: boolean;
  /** O tick com a fração do quadro. */
  tick: number;
  agoraMs: number;
  ctx: Pick<ContextoSimulacao, 'conteudo' | 'balance'>;
  cor: (p: PontaElemental) => number;
}
interface Pedido { e: Entidade; l: LugarDaTecnomagia; ator: Ator | undefined }

/** Quantas cópias mudam de pose em todo quadro; das outras, metade por vez. */
const POSE_CHEIA = 5;
const CAI_MS = 1000;
const ALTO_DO_SALTO = 1.15;
/** Quanto o forno pode gastar por quadro, com e sem alguém esperando o modelo. */
const FORNO_MS = 3;
const PSIQUICO = 0xe07adf;

const giroDe = (angulo: number): number => Math.atan2(Math.cos(angulo), Math.sin(angulo));

export class Tecnomagia3d {
  private readonly copias = new Map<string, Copia>();
  private readonly livres = new Map<string, Copia[]>();
  private readonly fios: THREE.InstancedMesh;
  private pedidos: Pedido[] = [];
  private n = 0;
  private agoraMs = 0;
  private vistos = new Set<string>();
  private readonly topos = new Map<EntidadeId, number>();
  /** 26/12/2026 (D-249): o que cada corpo veste neste quadro (as peças ou a máquina), para o contorno tomar por corpo. */
  private readonly vestes = new Map<EntidadeId, THREE.Object3D[]>();
  private readonly conhecidos = new Set<string>();
  private aquecer: string[] = [];
  private quente: Copia | null = null;
  private readonly v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  private readonly q = new THREE.Quaternion();
  private readonly inteiras = new Map<THREE.Mesh, THREE.BufferGeometry>();
  private readonly retraidos: THREE.Object3D[] = [];
  private readonly m4 = new THREE.Matrix4();
  private readonly tinta = new THREE.Color();

  constructor(private readonly cena: THREE.Scene, private readonly camera: THREE.Camera, private readonly altura: (x: number, y: number) => number,
    private readonly atorVisivel?: (id: EntidadeId) => Ator | undefined) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, 0.5);
    this.fios = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 48);
    this.fios.setColorAt(0, this.tinta);
    this.fios.frustumCulled = false;
    this.fios.renderOrder = 4;
    this.fios.count = 0;
    cena.add(this.fios);
  }

  /** Pede a tecnomagia deste corpo. Devolve a altura do topo em px, para o nome e as barras (null: o corpo decide). */
  pedir(e: Entidade, l: LugarDaTecnomagia, ator?: Ator): number | null {
    if (!e.tecno?.maquina && !e.tecno?.pecas?.length) return null;
    this.pedidos.push({ e, l, ator });
    const alto = this.topos.get(e.id);
    return alto === undefined ? null : alto * COS_ELEVACAO * CELULA_PX;
  }

  /** As peças e a máquina que `id` veste, à vista neste quadro. */
  vestidas(id: EntidadeId): readonly THREE.Object3D[] { return this.vestes.get(id) ?? []; }
  private vestiu(id: EntidadeId, c: Copia): void {
    const v = this.vestes.get(id);
    if (v) v.push(c.raiz);
    else this.vestes.set(id, [c.raiz]);
  }

  /** O que um Artífice pode mostrar a qualquer momento, assado quando houver folga. */
  conhecer(pecas: readonly Peca[], obra?: string, king = false): void {
    const ids = modelosDe(pecas, obra, king).filter((id) => !this.conhecidos.has(id));
    if (!ids.length) return;
    for (const id of ids) this.conhecidos.add(id);
    this.aquecer.push(...ids);
    forno.encomendar(ids);
  }
  /**
   * Um modelo assado por vez vai à placa de vídeo antes de ser preciso: uma cópia com os ossos em zero, que não pinta nada,
   * passa um quadro na cena. Sem isso, a malha inteira subia no quadro em que a máquina aparecia para quem está perto.
   */
  private aquecerUma(): void {
    if (this.quente) {
      this.guardar('quente', this.quente);
      this.quente = null;
    }
    const i = this.aquecer.findIndex((id) => forno.temPronto(id));
    if (i < 0) return;
    const [id = ''] = this.aquecer.splice(i, 1);
    if (this.livres.get(id)?.length || [...this.copias.values()].some((c) => c.id === id)) return;
    const c = this.copia('quente', id);
    if (!c) return;
    this.copias.delete('quente');
    c.raiz.visible = true;
    this.quente = c;
  }

  private copia(chave: string, id: string): Copia | null {
    const c = this.copias.get(chave);
    if (c?.id === id) return c;
    const assado = forno.pegar(id);
    if (!assado) return null;
    if (c) this.guardar(chave, c);
    const nova = this.livres.get(id)?.pop() ?? new Copia(id, assado, this.cena);
    nova.recomecar(chave);
    this.copias.set(chave, nova);
    return nova;
  }
  private guardar(chave: string, c: Copia): void {
    c.raiz.visible = false;
    this.copias.delete(chave);
    const l = this.livres.get(c.id) ?? [];
    // Duas sobras de cada modelo bastam para trocar de lugar sem alocar.
    if (l.length < 2) { l.push(c); this.livres.set(c.id, l); } else c.destruir();
  }

  /**
   * Antes de desenhar: os atores já estão na pose deste quadro. `calmo`: o jogo está fluindo (D-244); no meio de um
   * travamento, nenhum modelo novo sobe para a placa.
   */
  quadro(estado: EstadoJogo | null, calmo = true): void {
    this.n++;
    this.agoraMs = this.pedidos[0]?.l.agoraMs ?? performance.now();
    if (forno.ocupado) forno.trabalhar(FORNO_MS);
    if (this.quente || (calmo && this.aquecer.length)) this.aquecerUma();
    this.fios.count = 0;
    this.vistos.clear();
    this.topos.clear();
    this.vestes.clear();
    this.restaurarBracos();
    const cheias = this.copias.size <= POSE_CHEIA;
    for (const p of this.pedidos) {
      const t = p.e.tecno;
      if (t?.maquina) this.maquina(p, cheias, estado);
      else if (t?.pecas) this.pecas(p, t.pecas, cheias, estado);
    }
    this.pedidos = [];
    if (this.fios.count > 0) {
      this.fios.instanceMatrix.needsUpdate = true;
      if (this.fios.instanceColor) this.fios.instanceColor.needsUpdate = true;
    }
    this.recolher(estado, this.agoraMs);
  }

  private recolher(estado: EstadoJogo | null, agoraMs: number): void {
    let vivas: Set<string> | null = null;
    for (const [chave, c] of [...this.copias]) {
      if (this.vistos.has(chave)) continue;
      if (c.caiMs === null) {
        // Quem só saiu da vista (ou mudou de lugar no corpo) some; quem deixou de existir desaba.
        vivas ??= chavesVivas(estado);
        const [tipo = '', dono = ''] = chave.split('|'), donoAqui = estado?.entidades.some((e) => e.id === dono);
        if (!c.raiz.visible || !donoAqui || chave.split('|')[2]?.split('+').some((p) => vivas?.has(`${tipo}|${dono}|${p}`))) { this.guardar(chave, c); continue; }
        c.caiMs = agoraMs;
        c.u.vida.value = 0;
      }
      const f = (agoraMs - c.caiMs) / CAI_MS;
      if (f >= 1) { this.guardar(chave, c); continue; }
      c.u.forca.value = Math.max(0, 1 - f * 2);
      c.posar(agoraMs, this.camera);
      c.escrever(undefined, agoraMs);
    }
  }

  private cores(c: Copia, l: LugarDaTecnomagia, a: PontaElemental, b: PontaElemental, vida: number): void {
    const cor = (p: PontaElemental) => (p === 'psiquico' ? PSIQUICO : l.cor(p));
    c.u.corA.value.setHex(cor(a));
    c.u.corB.value.setHex(cor(b));
    c.u.vida.value = vida;
    c.u.forca.value = 1 + 0.6 * c.pose.tranco;
  }
  private chao(l: LugarDaTecnomagia): number { return this.altura(l.x, l.y) + l.alturaPx / (CELULA_PX * COS_ELEVACAO); }
  /** Este corpo refaz a pose neste quadro? (longe e com muitos na vista, um quadro sim e outro não) */
  private vez(c: Copia, l: LugarDaTecnomagia, cheias: boolean): boolean { return cheias || l.local || (this.n + c.raiz.id) % 2 === 0 || !c.raiz.visible; }

  // ---------- a máquina ----------
  private maquina({ e, l, ator }: Pedido, cheias: boolean, estado: EstadoJogo | null): void {
    const m = e.tecno?.maquina;
    if (!m) return;
    const chave = `m|${m.donoId}|${m.obra}`;
    const dono = m.donoId===e.id ? e : estado && buscarEntidade(estado,m.donoId);
    const origem = m.donoId===e.id ? ator : this.atorVisivel?.(m.donoId);
    const base = origem?.base;
    const king = dono?.aparencia?.skin === KINGMACHINA || base?.nome === 'skin:'+KINGMACHINA
      || (!dono && this.copias.get(chave)?.id === variante(m.obra,true));
    const c = this.copia(chave,variante(m.obra,king));
    this.vistos.add(chave);
    if (!c) return;
    const monta = msDe(l.tick - m.desdeTick) / 1000, s = m.salto, { obras } = l.ctx.conteudo.artifice, obra = obras.get(m.obra);
    this.golpeDaMaquina(c, e, l, obra ? [obra.basico[0] ?? '', obra.golpes[0], obra.golpes[1]] : []);
    const ar = c.saltar(s && l.tick < s.ateTick ? (l.tick - s.desdeTick) / Math.max(1, s.ateTick - s.desdeTick) : null, ALTO_DO_SALTO * (s?.tipo === 2 ? 1.25 : 1), l.agoraMs);
    const chao = this.altura(l.x, l.y);
    c.por(l.x + 0.5, chao + ar, l.y + 0.5, giroDe(l.angulo), l.agoraMs);
    const [a, b] = m.cores ?? [m.runa, m.runa], par = parDaObra(m.obra);
    c.u.runas.value.set(casaDaRuna(par[0]), casaDaRuna(par[1]));
    this.cores(c, l, a, b, (ehVazia(e) ? e.hp : m.vida) / Math.max(1, m.vidaMax));
    if (king) {
      if (a==='psiquico') c.u.corA.value.setHex(0x7edcff);
      if (b==='psiquico') c.u.corB.value.setHex(0xff78bb);
    }
    const corpo = king && origem ? this.recolherArmadura(origem,true) : undefined;
    const antes = c.raiz.visible;
    c.raiz.visible = l.visivel;
    this.topos.set(e.id, c.assado.modelo.alto + ar);
    if (!l.visivel) return;
    if (!antes || king) c.raiz.updateMatrixWorld(true);
    if (this.vez(c, l, cheias) || monta < 1.4 || ator) {
      c.posar(l.agoraMs, this.camera);
      if (ator) {
        this.vestiu(e.id, c);
        const assento = (c.assado.modelo as ModeloDeMaquina).assento;
        assento.no.updateWorldMatrix(true,false);
        this.sentar(c,ator,assento,chao+ar);
      }
      if (corpo && origem && monta < 1.4) {
        origem.raiz.updateMatrixWorld(true);
        const mao = origem.esqueleto.getBoneByName('hand_r')?.getWorldPosition(new THREE.Vector3());
        const ombro = origem.esqueleto.getBoneByName('upperarm_r')?.getWorldPosition(new THREE.Vector3());
        if (mao && ombro) {
          mao.lerp(ombro,Math.min(1,Math.max(0,monta*1.8)));
          if (monta < .8) this.fio(ombro,mao,0xff93cf,l.agoraMs);
          c.raiz.worldToLocal(mao);
        }
        c.escrever(monta*1.35,l.agoraMs,mao,origensDasPlacas(corpo,c.raiz));
        if (mao && monta < .8) {
          c.raiz.localToWorld(mao);
          c.ligarPlacas(p=>{ this.fio(mao,p,0x9ceaff,l.agoraMs); });
        }
      } else c.escrever(monta < 1.4 ? monta * 1.35 : undefined, l.agoraMs);
    }
  }

  private recolherArmadura(ator: Ator, maquina: boolean) {
    const corpo = ator.raiz.getObjectByName(CARCACA);
    if (!(corpo instanceof THREE.SkinnedMesh)) return;
    const malha = corpo as THREE.SkinnedMesh;
    const completa = this.inteiras.get(malha) ?? malha.geometry;
    const curta = maquina ? semPlacas(completa) : semBraco(completa);
    if (!curta) return;
    this.inteiras.set(malha,completa);
    malha.geometry = curta;
    for (const parte of ator.doCorpo) {
      if (parte.visible && parte.name === 'braco-kingmachina') {
        parte.visible = false;
        this.retraidos.push(parte);
      }
    }
    return malha;
  }
  /** Quem veste a máquina vai para o assento dela. */
  private sentar(c: Copia, ator: Ator, a: Assento, chao: number): void {
    const [p] = this.v, corpo = ator.raiz;
    // O Núcleo de quem veste está ligado no coração da máquina: não flutua do lado de fora.
    for (const g of ator.extras) if (g.name.startsWith('nucleo-flutuante-')) g.visible = false;
    if (a.aPe) { corpo.position.y = chao; return; }
    c.raiz.updateMatrixWorld();
    a.no.matrixWorld.decompose(p, this.q, this.v[1]);
    corpo.position.copy(p.applyMatrix4(c.raiz.matrixWorld));
    corpo.quaternion.copy(c.raiz.quaternion);
    if (!a.reto) corpo.quaternion.multiply(this.q);
  }
  private golpeDaMaquina(c: Copia, e: Entidade, l: LugarDaTecnomagia, golpes: readonly string[]): void {
    const ac = e.acao, i = ac ? golpes.indexOf(ac.habilidadeId) : -1;
    if (ac && i >= 0) c.armar(ac.acaoId, i as 0 | 1 | 2, (l.tick - ac.inicioTick) / Math.max(1, ac.lancamentoTick - ac.inicioTick), Math.min(9, Math.hypot(ac.alvoX - l.x, ac.alvoY - l.y)), duracaoDoGolpe(l.ctx, ac.habilidadeId, i > 0));
    else c.soltar(l.agoraMs);
  }

  // ---------- as peças ----------
  private pecas({ e, l, ator }: Pedido, pecas: readonly PecaMontada[], cheias: boolean, estado: EstadoJogo | null): void {
    const modo: Modo = e.invocacao?.tecno === 'peca' ? 'plantado' : 'vestido', [p0, p1] = pecas;
    if (!p0 || (modo === 'vestido' && !ator)) return;
    const vida = pecas.reduce((s, p) => s + p.integridade, 0) / Math.max(1, pecas.reduce((s, p) => s + p.max, 0)), viva = modo === 'plantado' ? e.hp / Math.max(1, e.hpMax) : vida;
    const [a, b] = p1 ? emOrdem(p0.peca, p1.peca) : [p0.peca, p0.peca], runaDe = (q: Peca) => pecas.find((p) => p.peca === q)?.runa ?? p0.runa;
    // Quem está perto já vê as peças: a máquina delas fica pronta antes de ser conjurada.
    const dono = p0.donoId === e.id ? e : estado && buscarEntidade(estado, p0.donoId);
    const origem = p0.donoId === e.id ? ator : this.atorVisivel?.(p0.donoId);
    const base = origem?.base;
    const king = dono?.aparencia?.skin === KINGMACHINA || base?.nome === 'skin:' + KINGMACHINA;
    const par = p1 ? `ult_ob_${a}_${b}` : a;
    const grupo = king ? 'king:' + par : par;
    if (!l.local && !this.conhecidos.has(grupo)) {
      this.conhecer(p1 ? [a, b] : [a], p1 && par, king);
      this.conhecidos.add(grupo);
    }
    const fundida = p1 ? idDaFundida(a, b, modo) : null, lista = fundida ? [{ id: fundida, nome: `${a}+${b}`, desde: Math.max(p0.desdeTick, p1?.desdeTick ?? 0) }] : pecas.map((p) => ({ id: idDaPeca(p.peca, modo), nome: p.peca, desde: p.desdeTick }));
    const selos: { v: THREE.Vector3; cor: number }[] = [];
    lista.forEach((q, i) => {
      const chave = `p|${p0.donoId}|${q.nome}`, c = this.copia(chave, variante(q.id, king));
      this.vistos.add(chave);
      if (!c) return;
      if (modo === 'plantado') this.plantada(c, e, l, i, lista.length);
      else if (ator) this.vestida(c, e, l, ator, king && c.assado.modelo.onde === 'braco' ? 0 : i, king);
      const so = pecas[i]?.peca ?? a;
      c.u.runas.value.set(casaDaRuna(a), casaDaRuna(b));
      this.cores(c, l, fundida ? runaDe(a) : runaDe(so), fundida ? runaDe(b) : runaDe(so), viva);
      if (king) {
        if (runaDe(fundida ? a : so) === 'psiquico') c.u.corA.value.setHex(0xc57597);
        if (runaDe(fundida ? b : so) === 'psiquico') c.u.corB.value.setHex(0xc57597);
      }
      c.raiz.visible = l.visivel;
      // A runa fica abaixo do nome e das barras: vestida, a altura conta a partir do ponto do corpo onde a peça está.
      const alto = c.assado.modelo.alto + (modo === 'vestido' ? c.raiz.position.y - (ator?.raiz.position.y ?? 0) : 0);
      this.topos.set(e.id, Math.max(this.topos.get(e.id) ?? 0, alto));
      if (!l.visivel) return;
      if (modo === 'vestido') this.vestiu(e.id, c);
      const monta = msDe(l.tick - q.desde) / 1000;
      if (king && modo === 'vestido' && ator && monta >= .35 && (q.nome === 'braco' || q.nome === 'canhao+braco')) {
        this.recolherArmadura(ator,false);
      }
      if (this.vez(c, l, cheias) || monta < 1) {
        c.posar(l.agoraMs, this.camera);
        let mao: THREE.Vector3 | undefined;
        if (king && monta < 1 && origem?.raiz.visible) {
          mao = origem.esqueleto.getBoneByName('hand_r')?.getWorldPosition(new THREE.Vector3());
          if (mao) {
            if (monta < .62) this.fio(mao,c.raiz.localToWorld(c.assado.modelo.boca.clone()),0xe6a7c6,l.agoraMs);
            c.raiz.worldToLocal(mao);
          }
        }
        c.escrever(monta < 1 ? monta : undefined, l.agoraMs, mao);
      }
      if (lista.length > 1) selos.push({ v: c.raiz.localToWorld(c.assado.modelo.boca.clone()), cor: c.u.corA.value.getHex() });
    });
    // Duas peças sem corpo comum ficam ligadas por um fio da luz delas.
    const [s0, s1] = selos;
    if (s0 && s1 && l.visivel) this.fio(s0.v, s1.v, s0.cor, l.agoraMs);
  }
  private plantada(c: Copia, e: Entidade, l: LugarDaTecnomagia, i: number, n: number): void {
    const t = e.tecno, giro = giroDe(t?.rumo ?? l.angulo), lado = n > 1 ? (i ? 0.55 : -0.55) : 0, bate = t?.bate;
    if (bate && l.tick < bate.saiTick) c.armar(bate.desdeTick, bate.golpe.endsWith('chao') ? 2 : 1, (l.tick - bate.desdeTick) / Math.max(1, bate.saiTick - bate.desdeTick), Math.hypot(bate.x - l.x, bate.y - l.y), 420);
    else c.soltar(l.agoraMs);
    // Recém-plantado, o rumo já vem pronto; depois, a torre vira aos poucos para o alvo.
    c.por(l.x + 0.5 + Math.cos(giro) * lado, this.chao(l), l.y + 0.5 - Math.sin(giro) * lado, giro, l.agoraMs);
  }
  private vestida(c: Copia, e: Entidade, l: LugarDaTecnomagia, ator: Ator, i: number, king: boolean): void {
    const ac = e.acao, chao = ator.raiz.position, { onde } = c.assado.modelo, golpe = ac?.habilidadeId ?? '';
    if (ac) c.armar(ac.acaoId, golpe.endsWith('chao') || golpe.endsWith('estaca') ? 2 : 1, (l.tick - ac.inicioTick) / Math.max(1, ac.lancamentoTick - ac.inicioTick), 3, 420);
    else c.soltar(l.agoraMs);
    if (ac && !golpe.startsWith('tec_')) c.pose.k = 1; // o golpe é da skill dele, não da peça: ela só treme
    c.por(chao.x, chao.y, chao.z, ator.raiz.rotation.y, l.agoraMs);
    // O ajuste do antebraço pode deixar rotações em X e Z. Refaça os três eixos
    // a cada quadro para a peça não inverter de lado quando o portador vira de costas.
    c.giro = ator.raiz.rotation.y;
    c.raiz.rotation.set(0, c.giro, 0);
    ator.raiz.updateMatrixWorld(true);
    const osso = (n: string, v: THREE.Vector3) => ator.esqueleto.getBoneByName(n)?.getWorldPosition(v) ?? v.copy(chao);
    const [p, r, s] = this.v, giro = c.raiz.quaternion;
    c.raiz.scale.setScalar((l.dobra ?? 1) * (king && onde === 'braco' ? .76 : 1));
    if (onde === 'olho') {
      const cabeca = ator.esqueleto.getBoneByName('Head');
      if (cabeca) {
        const inv = ator.esqueleto.boneInverses[ator.esqueleto.bones.indexOf(cabeca)];
        if (inv) c.raiz.quaternion.setFromRotationMatrix(this.m4.extractRotation(this.m4.multiplyMatrices(cabeca.matrixWorld,inv)));
      }
      c.raiz.position.copy(osso('Head',p)).add(s.set(-.027,.057,.062).applyQuaternion(giro));
    } else if (onde === 'braco') {
      const l2 = i > 0 ? 'l' : 'r';
      osso(`lowerarm_${l2}`, p);
      osso(`hand_${l2}`, r);
      s.copy(r).sub(p).normalize().applyQuaternion(this.q.copy(giro).invert());
      c.raiz.position.copy(p).lerp(r, 0.62);
      c.raiz.quaternion.multiply(this.q.setFromUnitVectors(FRENTE, s));
    } else if (onde === 'costas') {
      osso('spine_03', p);
      c.raiz.position.copy(p).add(s.set(0, 0.02 + i * 0.12, -0.15 - i * 0.08).applyQuaternion(giro));
    } else {
      c.raiz.updateMatrixWorld();
      c.pose.ombro = c.raiz.worldToLocal(osso('upperarm_r', (c.pose.ombro ?? new THREE.Vector3())));
      c.pose.costas = c.raiz.worldToLocal(osso('spine_03', (c.pose.costas ?? new THREE.Vector3())));
    }
  }
  private fio(a: THREE.Vector3, b: THREE.Vector3, cor: number, agoraMs: number): void {
    const i = this.fios.count;
    if (i >= this.fios.instanceMatrix.count) return;
    const [d, s] = this.v, longe = d.copy(b).sub(a).length();
    if (longe < 0.05) return;
    this.q.setFromUnitVectors(FRENTE, d.divideScalar(longe));
    const r = 0.014 + 0.004 * Math.sin(agoraMs / 90);
    this.fios.setMatrixAt(i, this.m4.compose(a, this.q, s.set(r, r, longe)));
    this.fios.setColorAt(i, this.tinta.setHex(cor));
    this.fios.count = i + 1;
  }

  /** Depois de compilar: uma cópia de um modelo pequeno, desenhada uma vez, aquece os dois programas. */
  async amostrar(ids: readonly string[], desenhar: () => void): Promise<void> {
    await forno.adiantar(ids);
    for (const id of ids) {
      const c = this.copia('amostra', id);
      if (!c) continue;
      c.raiz.position.set(0.5, 0, 0.5);
      c.raiz.visible = true;
      c.posar(0, this.camera);
      c.escrever(undefined, 0);
      desenhar();
      this.guardar('amostra', c);
    }
  }
  contagem(): number { return this.copias.size; }
  private restaurarBracos(): void {
    for (const parte of this.retraidos) parte.visible = true;
    this.retraidos.length = 0;
    for (const [malha, geometria] of this.inteiras) malha.geometry = geometria;
    this.inteiras.clear();
  }

  destruir(): void {
    this.restaurarBracos();
    this.quente?.destruir();
    this.quente = null;
    for (const c of this.copias.values()) c.destruir();
    for (const l of this.livres.values()) for (const c of l) c.destruir();
    this.copias.clear();
    this.livres.clear();
    this.fios.removeFromParent();
    this.fios.geometry.dispose();
    (this.fios.material as THREE.Material).dispose();
    this.fios.dispose();
  }
}
const FRENTE = new THREE.Vector3(0, 0, 1);
const ehVazia = (e: Entidade): boolean => e.invocacao?.tecno === 'maquina';

/** Os modelos que estas peças (e a obra delas) podem pedir: vestidas, plantadas e encaixadas. */
export function modelosDe(pecas: readonly Peca[], obra?: string, king = false): string[] {
  const l = pecas.flatMap((p) => [idDaPeca(p, 'vestido'), idDaPeca(p, 'plantado')]), [a, b] = pecas;
  if (a && b) for (const modo of ['vestido', 'plantado'] as const) { const f = idDaFundida(a, b, modo); if (f) l.push(f); }
  const ids = king ? l.map(id => variante(id, true)) : l;
  return obra ? [...ids, variante(obra,king)] : ids;
}
/** Tudo o que existe de tecnomagia no estado, para saber o que sumiu da vista e o que desabou. */
function chavesVivas(estado: EstadoJogo | null): Set<string> {
  const s = new Set<string>();
  for (const e of estado?.entidades ?? []) {
    if (e.tecno?.maquina) s.add(`m|${e.tecno.maquina.donoId}|${e.tecno.maquina.obra}`);
    for (const p of e.tecno?.pecas ?? []) s.add(`p|${p.donoId}|${p.peca}`);
  }
  return s;
}
/** Quanto dura na tela a parte do golpe depois de sair (ms). */
export function duracaoDoGolpe(ctx: Pick<ContextoSimulacao, 'conteudo'>, id: string, tecla: boolean): number {
  const op = ctx.conteudo.artifice.operacoes.get(id), serie = op?.serie;
  let total = 0, passo = serie?.intervaloMs ?? 0;
  for (let i = 0; i < (serie?.vezes ?? 0); i++) { total += passo; passo *= serie?.acelera ?? 1; }
  return Math.max(tecla ? 900 : 520, op?.zona?.ms ?? 0, op?.postura?.ms ?? 0, total && total + 350);
}
