import { SAIDA_MERCADOR } from './partida-mercador';
// Marco 54 (26/11/2026, D-207): a hibernação do Mundo contínuo. Com as 24 regiões numa sala só, o estado teria ~6 mil
// monstros e ~1 mil objetos; o tique (`simular`, a cópia do estado público e o recorte por interesse) ficaria do
// tamanho do atlas. Aqui o que está longe de todo jogador sai do estado para um depósito por bloco e volta quando
// alguém chega perto, antes de entrar na área de interesse:
// - dorme: o monstro sem dono (nem invocação, nem com ficha), longe de todo jogador e sem alvo; o objeto longe; o
//   respawn pendente longe;
// - acorda: o bloco inteiro, quando um jogador chega a `raioAcordar` dele (menor que `raioDormir`: não pisca);
// - o tempo para enquanto dorme (o respawn que venceu dormindo acontece ao acordar).
// Clone explícito: o depósito guarda os próprios objetos, tirados do estado. Puro.

import type { Balance } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo, RespawnPendente } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { PREFIXO_FOCO } from './focos';
import { ID_CHEFE_NOTURNO, PREFIXO_SAQUE_NOTURNO } from './noite';
import { REF_NOTURNO } from './vila-noite';

type Regras = Balance['mundo']['hibernacao'];

interface Bloco {
  entidades: Entidade[];
  objetos: ObjetoNoMundo[];
  respawns: RespawnPendente[];
}

/** A sala controla o prazo desses objetos. Uma ponta adormecida seria recriada a cada sincronização. */
const SEMPRE_ACORDADOS: ReadonlySet<string> = new Set(['tumulo', 'portal_temporario']);

export class Hibernacao {
  private readonly blocos = new Map<number, Bloco>();

  constructor(private readonly regras: Regras, private readonly prefixoAtivo?: string) {}

  /** Uma partida pode copiar os monstros da região sem acordar o atlas compartilhado. */
  populacoes(): Iterable<Pick<Bloco, 'entidades' | 'respawns'>> {
    return this.blocos.values();
  }

  /** Quantos estão dormindo (para as métricas e os testes). */
  dormindo(): { entidades: number; objetos: number; respawns: number } {
    let entidades = 0;
    let objetos = 0;
    let respawns = 0;
    for (const b of this.blocos.values()) {
      entidades += b.entidades.length;
      objetos += b.objetos.length;
      respawns += b.respawns.length;
    }
    return { entidades, objetos, respawns };
  }

  /** Confere quem dorme e quem acorda (a sala chama a cada tique; só age a cada `aCadaTicks`). */
  conferir(estado: EstadoJogo, forcar = false): void {
    if (!forcar && estado.tick % this.regras.aCadaTicks !== 0) return;
    const jogadores = [...estado.entidades.filter(e => e.controlador !== 'ia'), ...estado.objetos.filter(o => o.tipo === 'fogueira' && o.ref?.startsWith('acampamento:'))];
    this.acordar(estado, jogadores);
    this.adormecer(estado, jogadores);
  }

  private chave(x: number, y: number): number {
    const b = this.regras.bloco;
    return Math.floor(y / b) * 65_536 + Math.floor(x / b);
  }

  private bloco(x: number, y: number): Bloco {
    const k = this.chave(x, y);
    let b = this.blocos.get(k);
    if (!b) {
      b = { entidades: [], objetos: [], respawns: [] };
      this.blocos.set(k, b);
    }
    return b;
  }

  private acordar(estado: EstadoJogo, jogadores: readonly { x: number; y: number }[]): void {
    const { bloco: lado, raioAcordar } = this.regras;
    for (const [k, b] of this.blocos) {
      const bx = (k % 65_536) * lado;
      const by = Math.floor(k / 65_536) * lado;
      // Chebyshev do jogador ao retângulo do bloco.
      const perto = jogadores.some((j) => Math.max(bx - j.x, j.x - (bx + lado - 1), 0) <= raioAcordar && Math.max(by - j.y, j.y - (by + lado - 1), 0) <= raioAcordar);
      if (!perto) continue;
      estado.entidades.push(...b.entidades);
      estado.objetos.push(...b.objetos);
      estado.respawns.push(...b.respawns);
      this.blocos.delete(k);
    }
  }

  private adormecer(estado: EstadoJogo, jogadores: readonly { x: number; y: number }[]): void {
    const { raioDormir } = this.regras;
    const longe = (p: { x: number; y: number }) => jogadores.every((j) => Math.max(Math.abs(j.x - p.x), Math.abs(j.y - p.y)) > raioDormir);
    const ficam: Entidade[] = [];
    for (const e of estado.entidades) {
      const objetivo = this.prefixoAtivo && e.id.startsWith(this.prefixoAtivo);
      const temporario = e.id.startsWith('sino-') || e.quedaPortal || e.bonecoAte || e.arvore || e.id.startsWith(PREFIXO_FOCO) || e.id.startsWith(ID_CHEFE_NOTURNO) || e.id.startsWith('encontro-');
      const dorme = !objetivo && !temporario && e.controlador === 'ia' && !e.invocacao && !e.bolsa && !e.ia?.alvoId && !e.acao && longe(e);
      if (dorme) this.bloco(e.x, e.y).entidades.push(e);
      else ficam.push(e);
    }
    estado.entidades = ficam;
    const objetos: ObjetoNoMundo[] = [];
    for (const o of estado.objetos) {
      const objetivo = this.prefixoAtivo && o.objetoId.startsWith(this.prefixoAtivo);
      const temporario = o.objetoId.startsWith('saque-party-') || o.ref === 'ultimo_sino' || o.ref?.startsWith('acampamento:') || o.ref === 'errante' || o.objetoId.startsWith('encontro_') || o.objetoId.startsWith('evento-mercador:') || o.ref === SAIDA_MERCADOR || o.ref === REF_NOTURNO;
      const saqueDaMorte = o.tipo === 'item' && o.objetoId.startsWith(PREFIXO_SAQUE_NOTURNO);
      if (!objetivo && !temporario && !saqueDaMorte && !SEMPRE_ACORDADOS.has(o.tipo) && longe(o)) this.bloco(o.x, o.y).objetos.push(o);
      else objetos.push(o);
    }
    estado.objetos = objetos;
    const respawns: RespawnPendente[] = [];
    for (const r of estado.respawns) {
      if (longe(r)) this.bloco(r.x, r.y).respawns.push(r);
      else respawns.push(r);
    }
    estado.respawns = respawns;
  }
}
