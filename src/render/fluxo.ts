// Camada dos efeitos de fluxo próprio (§2.8, §2.11). Marco 8A-2 (14/10/2026). Só lê o estado:
// células de rastro na cor do efeito, armadilhas só do jogador local (invisíveis para os outros)
// e um anel de contagem sobre quem tem efeito atrasado a caminho.

import { Graphics, type Container } from 'pixi.js';
import { REGISTRO_EFEITOS } from '../combat/registro-efeitos';
import type { EstadoJogo } from '../core/estado';
import { centroNoChao } from './projecao';
import { posicaoNoPasso, type Entidade, type PontoVisual } from '../entities/entidade';
import { CELULA_PX } from './camera-calculo';
import { desenharArmadilhaEspecial } from './bestiario-chao';
import { anelDoDesarme, armadilhaExposta, circuloDeConjuracao, ehArmadilhaDeLivro, graficosDoChao, RunasDePe } from './armadilhas-visual';
import type { OpcoesEmPe } from './objetos';
import type { Habilidade } from '../combat/habilidades';
import { CirculosNoAr, circulosDoNecromante } from './circulos-necromante';
import { desenharCirculosAlquimicos } from './circulos-alquimicos';

const cor = (hex: string) => Number.parseInt(hex.slice(1), 16);
/** Marco 24 (D-099): o anel da espera na porta de fase. */
const COR_PORTA = 0x9cf0b0;

export class CamadaFluxo {
  private readonly g = new Graphics();
  /** 06/11/2026 (D-135): os círculos de conjuração das armadilhas (o traço e o brilho aditivo) e as runas de pé. */
  private readonly armadilhas: { g: Graphics; brilho: Graphics };
  private readonly runas: RunasDePe;
  private readonly noAr: CirculosNoAr;
  private readonly disparos: { x: number; y: number; tick: number }[] = [];

  disparou(x: number, y: number, tick: number): void {
    if (this.disparos.length >= 24) this.disparos.shift();
    this.disparos.push({ x, y, tick });
  }

  /** Marco 11A (D-066): com partículas, os rastros são partícula (efeitos-habilidade.ts) e não quadrados. */
  constructor(
    camada: Container,
    private readonly comParticulas: () => boolean = () => false,
    /** Marco 18: duração do desarme em ticks (para o anel de progresso). */
    private readonly ticksDesarme: () => number = () => 90,
    /** Marco 24 (D-099): a espera na porta de fase, em ticks. */
    private readonly ticksPorta: () => number = () => 180,
    /** 06/11/2026 (D-135): onde a runa de pé do armadilheiro fica (a camada das entidades, no isométrico). */
    private readonly emPe: OpcoesEmPe | null = null,
    /** 07/11/2026 (D-136): a skill de uma chave (os círculos da Lanças da escuridão e do Dardo funesto). */
    private readonly habilidade: (chave: string) => Habilidade | undefined = () => undefined,
    /** Marco 60 (D-215): o dono de um círculo do Alquimista é hostil a quem vê (a borda vermelha). */
    private readonly hostil: (donoId: string) => boolean = () => false,
  ) {
    camada.addChild(this.g);
    this.armadilhas = graficosDoChao(camada);
    this.runas = new RunasDePe(emPe);
    this.noAr = new CirculosNoAr(emPe);
  }

  desenhar(estado: EstadoJogo, idLocal: string, reduzido = false, posicao: (e: Entidade) => PontoVisual = posicaoNoPasso): void {
    const proj = this.emPe?.projecao();
    const g = this.g.clear();
    while (this.disparos[0] && estado.tick - this.disparos[0].tick > 54) this.disparos.shift();
    for (const d of this.disparos) {
      const idade = Math.max(0, estado.tick - d.tick) / 54;
      const { x: cx, y: cy } = centroNoChao(proj, d.x, d.y);
      const raio = CELULA_PX * (reduzido ? 0.56 : 0.32 + idade * 0.5);
      g.circle(cx, cy, raio).fill({ color: 0xff5c2c, alpha: (1 - idade) * 0.3 });
      g.circle(cx, cy, raio).stroke({ width: 4, color: 0xffc86b, alpha: 1 - idade });
      for (let i = 0; i < 6; i++) {
        const angulo = Math.PI * i / 3;
        const x = cx + Math.cos(angulo) * 12, y = cy + Math.sin(angulo) * 12;
        g.poly([x - 4, y + 5, x, y - 10, x + 4, y + 5]).fill({ color: 0xffe4b8, alpha: 1 - idade });
      }
    }
    const semParticulas = !this.comParticulas();
    for (const r of estado.rastros) {
      if (r.ateTick <= estado.tick) continue;
      if (!semParticulas && r.habilidadeId !== 'rastro_gelo' && r.interno?.tipo !== 'cura' && r.interno?.tipo !== 'enraizado') continue;
      const {x,y} = centroNoChao(proj,r.x,r.y);
      const alpha = Math.min(1, (r.ateTick-estado.tick)/12);
      if (r.habilidadeId === 'rastro_gelo') {
        for (const lado of [-1,1]) {
          const cx = x + lado*8, cy = y + lado*3;
          g.poly([cx-8,cy+2,cx+3,cy-4,cx+9,cy-2,cx-3,cy+4]).fill({ color:0x65a8bb, alpha:.76*alpha });
          g.moveTo(cx-7,cy+2).lineTo(cx+5,cy-2).lineTo(cx+5,cy-4).stroke({color:0xe5f6f0, width:1.4, alpha});
        }
        continue;
      }
      if (r.interno?.tipo === 'cura') {
        g.moveTo(x - 5, y).lineTo(x + 5, y).moveTo(x, y - 5).lineTo(x, y + 5).stroke({ color: 0x8edfb7, width: 2 });
      } else if (r.interno?.tipo === 'enraizado') {
        for (const lado of [-1, 1]) g.moveTo(x + lado * 8, y - 5).lineTo(x + lado * 4, y).lineTo(x + lado * 8, y + 5).stroke({ color: 0xd6b278, width: 2 });
      } else if (semParticulas) {
        const brasa = r.tipo === 'rastro_dano' && !r.interno;
        const tom = cor(REGISTRO_EFEITOS[r.interno?.tipo ?? r.tipo].cor);
        const fase = r.x*2.3 + r.y*4.9;
        for (let i=0; i<3; i++) {
          const ang = fase + i*2.18, raio = 6 + i*2.6;
          const px = x + Math.cos(ang)*raio, py = y + Math.sin(ang)*raio;
          if (brasa) {
            g.poly([px-6,py+1,px-3,py-3,px+2,py-2,px+5,py+1,px+1,py+4,px-4,py+3]).fill({color:0x39302e,alpha:.87*alpha});
            g.moveTo(px-3,py+1).lineTo(px,py).lineTo(px+2,py-1.5).stroke({color:0xfb9a52,width:1.6,alpha});
          } else {
            g.ellipse(px,py,4+i*.5,2.6).fill({color:tom,alpha:.56*alpha});
            g.ellipse(px-1,py-.9,1.4,.65).fill({color:0xffedc9,alpha:.62*alpha});
          }
        }
      }
    }
    // 06/11/2026 (D-135): a armadilha exposta (sua, da equipe, revelada pela Sabedoria ou a runa de pé) é um círculo
    // de conjuração no chão, na cor do elemento (ou de brasa, a de explosão). O desarme em curso mostra o progresso.
    const p = CELULA_PX;
    const local = estado.entidades.find((e) => e.id === idLocal);
    const tMs = reduzido ? 0 : performance.now();
    const traco = this.armadilhas.g.clear();
    const brilho = this.armadilhas.brilho.clear();
    for (const a of estado.armadilhas) {
      const exposta = armadilhaExposta(a, idLocal, local);
      const idDaArmadilha = a.habilidadeId;
      const giz = idDaArmadilha === 'runa_do_medroso' || idDaArmadilha === 'leitura_armadilha';
      if (!exposta && a.habilidadeId !== 'runa_do_medroso') continue;
      if (giz) desenharArmadilhaEspecial(traco, centroNoChao(proj, a.x, a.y), idDaArmadilha, a.inerteAteTick > estado.tick);
      else if (a.habilidadeId !== 'armar_teia') circuloDeConjuracao(traco, brilho, a, tMs, exposta === 'propria', a.inerteAteTick > estado.tick, 1, proj,
        ehArmadilhaDeLivro(a.habilidadeId) && !a.permanente ? Math.min(1, (a.ateTick - estado.tick) / 7) : 1);
      const i = local?.interacao;
      if (exposta === 'hostil' && i?.tipo === 'desarme' && i.objetoId === String(a.id)) {
        anelDoDesarme(traco, a, Math.max(0, Math.min(1, 1 - (i.ateTick - estado.tick) / Math.max(1, this.ticksDesarme()))), proj);
      }
    }
    this.runas.desenhar(estado, tMs);
    circulosDoNecromante(traco, brilho, estado, this.habilidade, tMs);
    // Marco 60 (05/12/2026, D-215): os círculos de transmutação do Alquimista.
    desenharCirculosAlquimicos(traco, brilho, { estado, idLocal, hostil: this.hostil, proj, tMs: reduzido ? 0 : performance.now() });
    this.noAr.desenhar(estado, this.habilidade, tMs);
    // Marco 24 (25/10/2026, D-099): parado na porta de fase, o anel enche até sair.
    if (local?.naPortaDesdeTick !== undefined) {
      const fracao = Math.max(0, Math.min(1, (estado.tick - local.naPortaDesdeTick) / Math.max(1, this.ticksPorta())));
      const ponto = posicao(local);
      const { x: cx, y: cy } = centroNoChao(proj, ponto.x, ponto.y);
      const inicio = -Math.PI / 2;
      g.circle(cx, cy, p * 0.5).stroke({ width: 3, color: COR_PORTA, alpha: 0.3 });
      g.moveTo(cx + Math.cos(inicio) * p * 0.5, cy + Math.sin(inicio) * p * 0.5);
      g.arc(cx, cy, p * 0.5, inicio, inicio + Math.PI * 2 * fracao).stroke({ width: 5, color: COR_PORTA, alpha: 0.95 });
    }
    for (const a of estado.atrasados) {
      const alvo = estado.entidades.find((e) => e.id === a.alvoId);
      if (!alvo) continue;
      const fracao = Math.max(0, Math.min(1, (a.disparaTick - estado.tick) / 90));
      const ponto = posicao(alvo);
      const { x: cx, y: cy } = centroNoChao(proj, ponto.x, ponto.y);
      g.circle(cx, cy, p * 0.45).stroke({ width: 2, color: cor(REGISTRO_EFEITOS.efeito_atrasado.cor), alpha: 0.4 });
      // Ajuste de 16/10/2026: moveTo antes do arco (sem ele, o Pixi liga o ponto anterior ao arco com uma linha).
      const inicio = -Math.PI / 2;
      g.moveTo(cx + Math.cos(inicio) * p * 0.45, cy + Math.sin(inicio) * p * 0.45);
      g.arc(cx, cy, p * 0.45, inicio, inicio + Math.PI * 2 * fracao).stroke({ width: 4, color: cor(REGISTRO_EFEITOS.efeito_atrasado.cor) });
    }
  }

  destruir(): void {
    this.g.destroy();
    this.armadilhas.g.destroy();
    this.armadilhas.brilho.destroy();
    this.runas.destruir();
    this.noAr.destruir();
  }
}
