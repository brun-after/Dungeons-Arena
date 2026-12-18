// A entrega na tela acompanha a posição, a altura e o contato da simulação. Cada canal mostra sua matéria
// até a ponta confirmada. Projéteis ascendentes, quedas e retornos usam a altura real da rota.

import { Container, Graphics } from 'pixi.js';
import { arcoEletrico, desenharPecaDoLivro } from './materia-da-entrega';
import { desenharCanalDeMateria, desenharLacoDeAr, desenharMateria, vooDeMateria } from './materia-em-voo';
import { pontoEm } from '../combat/entrega/rota';
import type { Habilidade } from '../combat/habilidades';
import type { EstadoJogo, Projetil } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { CELULA_PX } from './camera-calculo';
import { crescimentoDoFungo, desenharFungo, ehFungo } from './bestiario-chao';
import { desenharFlechaEmVoo } from './flecha-em-voo';
import { corpoLeveDoLivro, desenharCorpoLeveDoLivro } from './corpos-livros-comuns';
import { desenharEstadosComuns } from './estados-comuns';
import { ehArmadilhaDeLivro } from './armadilhas-visual';
import { ChaoDaEntrega } from './chao-da-entrega';
import type { SistemaParticulas } from './particulas';
import { centroNoChao, type Projecao } from './projecao';
import { desenharEstadosDoBestiario } from './estados-bestiario';
import { visualDe } from './visual-habilidade';

interface Opcoes {
  /** Com diretor, os projéteis e canais pertencem ao Grimório. */
  vooNoGrimorio?: boolean;
  chao: Container;
  ar: Container;
  particulas: SistemaParticulas;
  habilidades: (chave: string) => Habilidade | undefined;
  reduzido: () => boolean;
  projecao?: () => Projecao;
  /** 14/12/2026 (D-226): a cena 3D desenha o chão das entregas. */
  no3d?: () => boolean;
}

type Ponto = { x: number; y: number };

const clarear = (c: number, k: number): number => {
  const f = (v: number) => Math.round(v + (255 - v) * k);
  return (f((c >> 16) & 0xff) << 16) | (f((c >> 8) & 0xff) << 8) | f(c & 0xff);
};

export class EntregaNaTela {
  private readonly chao = new Graphics();
  private readonly ar = new Graphics();
  private readonly ultimaFagulha = new Map<string, number>();

  private readonly chaoDaEntrega: ChaoDaEntrega;

  constructor(private readonly o: Opcoes) {
    o.chao.addChild(this.chao);
    o.ar.addChild(this.ar);
    this.chaoDaEntrega = new ChaoDaEntrega({ ...o, chao: this.chao, ar: this.ar });
  }

  destruir(): void {
    this.chaoDaEntrega.destruir();
    this.chao.destroy();
    this.ar.destroy();
  }

  /** O ponto na tela de uma célula, erguido `z` células acima do voo comum. */
  private noAr(x: number, y: number, z: number): Ponto {
    const p = this.o.particulas.naTela(x, y);
    return { x: p.x, y: p.y - z * CELULA_PX * 0.6 };
  }

  private cor(chave: string): { h: Habilidade; cor: number } | null {
    const h = this.o.habilidades(chave);
    return h ? { h, cor: visualDe(h).cor } : null;
  }

  quadro(estado: EstadoJogo, agoraMs: number, posicao: (e: Entidade) => Ponto, visivel: (e: Entidade) => boolean): void {
    this.chao.clear();
    this.ar.clear();
    const chao = (e: Entidade) => { const p = posicao(e); return this.o.particulas.noChao(p.x, p.y); };
    desenharEstadosDoBestiario(this.ar, estado, chao, visivel, this.o.reduzido() ? 0 : agoraMs);
    desenharEstadosComuns(this.ar, estado, e => { const p = posicao(e); return this.noAr(p.x, p.y, 0); }, visivel, chao,
      (x, y) => this.o.particulas.noChao(x, y));
    if (!this.o.vooNoGrimorio) {
      for (const p of estado.projeteis) if (p.rota) this.projetil(p, estado, agoraMs);
      for (const e of estado.entidades) if (e.canal) this.canal(e, estado, agoraMs, posicao);
    }
    // 21/11/2026: o chão da entrega com a matéria do elemento (cristais, brasa, bolhas), não um clarão chapado.
    const vivos = new Set<number>();
    for (const s of estado.solos ?? []) {
      if (ehFungo(s.habilidadeId)) {
        const solo = this.o.habilidades(s.chave)?.variacao?.solo;
        if (solo) desenharFungo(this.ar, this.chao, this.o.particulas.noChao(s.x, s.y), centroNoChao(this.o.projecao?.(), s.x, s.y), s.raio, crescimentoDoFungo(s.proximoTick, estado.tick, solo.atrasoMs));
        continue;
      }
      if (!s.entrega) continue;
      const c = this.cor(s.chave);
      if (!c) continue;
      vivos.add(s.id);
      this.chaoDaEntrega.desenhar(s, c.h.runa ?? c.h.elemento, c.cor, agoraMs, this.o.reduzido());
    }
    this.chaoDaEntrega.limpar(vivos);
    if (this.ultimaFagulha.size > 64) this.ultimaFagulha.clear();
  }

  private projetil(p: Projetil, estado: EstadoJogo, agoraMs: number): void {
    const r = p.rota;
    const c = this.cor(p.chave);
    if (!r || !c || ehArmadilhaDeLivro(c.h.id)) return;
    const e = p.entrega ?? c.h.entrega;
    const z = pontoEm(r, p.t ?? 0).z;
    const esperando = (p.saiEm ?? 0) > estado.tick;
    // Os círculos atrás e à frente aparecem antes do tiro sair e logo depois.
    if ((e?.origem === 'circulos_atras' || e?.origem === 'circulos_frente') && (esperando || (p.t ?? 0) < 0.25)) {
      const a = this.noAr(r.ox, r.oy, 0.15);
      this.ar.circle(a.x, a.y, CELULA_PX * 0.38).stroke({ width: 2, color: clarear(c.cor, 0.5), alpha: 0.9 });
      this.ar.circle(a.x, a.y, CELULA_PX * 0.24).stroke({ width: 1, color: c.cor, alpha: 0.7 });
      this.ar.circle(a.x, a.y, CELULA_PX * 0.12).fill({ color: clarear(c.cor, 0.7), alpha: 0.5 + 0.3 * Math.sin(agoraMs / 80) });
    }
    if (esperando) return;
    if (p.habilidadeId === 'amarra_vento') {
      const ponta = this.noAr(p.x, p.y, z);
      const anterior = this.noAr(p.x - p.dirX * .2, p.y - p.dirY * .2, z);
      desenharLacoDeAr(this.ar, ponta, anterior, this.o.reduzido() ? 0 : agoraMs / 170, c.cor);
      return;
    }
    if (p.habilidadeId === 'explosao_fisico') {
      const a = centroNoChao(this.o.projecao?.(), p.x, p.y);
      for (const lado of [-1,1]) this.chao.poly([a.x-4,a.y+lado*4,a.x+3,a.y+lado*7,a.x+9,a.y+lado*3])
        .stroke({ color:0x93785f, width:2.2 });
      return;
    }
    if (['prisao_terra', 'chuva_fisico', 'lance_raio', 'lance_gelo', 'lance_terra'].includes(p.habilidadeId)) {
      const ultimo = pontoEm(r, Math.max(0, (p.t ?? 0) - 0.03));
      desenharPecaDoLivro(this.ar, p.habilidadeId, this.noAr(p.x, p.y, z), this.noAr(ultimo.x, ultimo.y, ultimo.z), Math.floor(agoraMs / 55));
      return;
    }
    if (corpoLeveDoLivro(p.habilidadeId)) {
      const pos = this.noAr(p.x, p.y, z);
      const ultima = pontoEm(r, Math.max(0, (p.t ?? 0) - .02));
      const anterior = this.noAr(ultima.x, ultima.y, ultima.z);
      desenharCorpoLeveDoLivro(this.ar, p.habilidadeId, pos, { x: pos.x-anterior.x, y: pos.y-anterior.y }, agoraMs / 120);
      return;
    }
    // A sombra do que voa alto localiza sua projeção no chão.
    if (r.tipo === 'queda' || (r.tipo === 'parabola' && z > 0.05)) {
      const chao = centroNoChao(this.o.projecao?.(), p.x, p.y);
      const k = r.tipo === 'queda' ? 1 - (p.t ?? 0) : z / Math.max(0.1, r.altura);
      const raio = e?.corpo === 'graos' ? 4.8 : CELULA_PX * .25;
      this.chao.circle(chao.x, chao.y, raio * (1 - .55*k)).fill({ color: 0x231f1a, alpha: .27 - .15*k });
    }
    if (r.tipo === 'queda') {
      if (p.habilidadeId === 'chuva_de_flechas') {
        const ponto = this.noAr(p.x, p.y, z);
        const chao = centroNoChao(this.o.projecao?.(), r.dx, r.dy);
        this.chao.circle(chao.x, chao.y, CELULA_PX * .36).stroke({ color: 0xc7ab78, width: 1, alpha: .55 });
        for (const lado of [-1, 0, 1]) desenharFlechaEmVoo(this.ar, ponto.x + lado * 10 - z * 2, ponto.y - Math.abs(lado) * 6, 1.32, 'madeira');
        return;
      }
      if (c.h.id === 'chuva_raio' || c.h.id === 'explosao_raio') {
        const topo = this.noAr(p.x, p.y, z);
        arcoEletrico(this.ar, { x: topo.x - 6, y: topo.y - 20 }, topo, c.cor, Math.floor(agoraMs/55) + p.id);
        return;
      }
    }
    // O que fica no alvo: o anel que gira e a onda que pulsa.
    if (p.perm) {
      const alvo = estado.entidades.find((x) => x.id === p.perm?.alvoId);
      if (alvo) {
        const centro = this.noAr(alvo.x, alvo.y, 0);
        if (c.h.id.startsWith('maldicao_')) {
          const fase = this.o.reduzido() ? 0 : agoraMs / 260;
          const giro = e?.permanencia === 'gira';
          desenharMateria(this.ar, c.h.runa ?? c.h.elemento, {
            x: centro.x + (giro ? Math.cos(fase)*8 : 0), y: centro.y - 9 + (giro ? Math.sin(fase)*3 : 0),
          }, 3.3 + (giro ? 0 : .8*Math.cos(fase)), fase);
          return;
        }
        if (e?.permanencia === 'gira') this.ar.ellipse(centro.x, centro.y, CELULA_PX * 0.8, CELULA_PX * 0.4).stroke({ width: 1.5, color: c.cor, alpha: 0.45 });
        else {
          const fase = (agoraMs % 650) / 650;
          this.ar.circle(centro.x, centro.y, CELULA_PX * (0.2 + 0.6 * fase)).stroke({ width: 3 * (1 - fase) + 0.5, color: clarear(c.cor, 0.4), alpha: 0.8 * (1 - fase) });
        }
      }
    }
    // O corpo: a peça grande e pesada; a nuvem de grãos; o retorno que traz vida.
    const aqui = this.noAr(p.x, p.y, z);
    if (vooDeMateria(p)) {
      const elemento = c.h.runa ?? c.h.elemento;
      const tamanho = e?.corpo === 'graos' ? 3.4 : e?.corpo === 'grande' || c.h.id === 'chuva_fogo' ? 8 : 5.4;
      const fase = this.o.reduzido() ? p.id : agoraMs / 190 + p.id;
      desenharMateria(this.ar, elemento, aqui, tamanho, fase);
      if (p.traz && p.traz.valor > 0) this.ar.ellipse(aqui.x, aqui.y, 1.5, 2).fill(p.traz.tipo === 'vida' ? 0xb1dcaa : 0xa1c2dc);
      if (c.h.id === 'chuva_fogo') desenharMateria(this.ar, 'terra', {x:aqui.x+1,y:aqui.y+2}, tamanho*.57, fase);
      return;
    }
    if (c.h.id === 'fragmentos_gelo') {
      const antes = this.noAr(p.x - p.dirX * 0.4, p.y - p.dirY * 0.4, z);
      const angulo = Math.atan2(aqui.y - antes.y, aqui.x - antes.x);
      const dx = Math.cos(angulo), dy = Math.sin(angulo);
      this.ar.poly([aqui.x + dx*6, aqui.y + dy*6, aqui.x - dx*4 - dy*1.6, aqui.y - dy*4 + dx*1.6, aqui.x - dx*5 + dy, aqui.y - dy*5 - dx]).fill(0x9ed9ee);
      this.ar.moveTo(aqui.x - dx*3, aqui.y - dy*3).lineTo(aqui.x + dx*5, aqui.y + dy*5).stroke({ width: 0.8, color: 0xedfcff });
      return;
    }
    if (e?.corpo === 'grande') {
      this.ar.circle(aqui.x, aqui.y, CELULA_PX * 0.42).fill({ color: c.cor, alpha: 0.35 });
      this.ar.circle(aqui.x, aqui.y, CELULA_PX * 0.28).fill({ color: clarear(c.cor, 0.35), alpha: 0.85 });
      this.ar.circle(aqui.x - 4, aqui.y - 4, CELULA_PX * 0.1).fill({ color: 0xffffff, alpha: 0.6 });
    } else if (e?.corpo === 'graos') {
      this.ar.circle(aqui.x, aqui.y, 2.4).fill({ color: clarear(c.cor, 0.5), alpha: 0.95 });
    }
  }

  /** O feixe vivo (de quem canaliza até o alvo) e a boca da rajada. */
  private canal(e: Entidade, estado: EstadoJogo, agoraMs: number, posicao: (e: Entidade) => Ponto): void {
    const c = e.canal;
    const k = c ? this.cor(c.chave) : null;
    if (!c || !k) return;
    const de = posicao(e);
    const a = this.noAr(de.x, de.y, 0.1);
    if (c.tipo === 'rajada') {
      this.ar.circle(a.x, a.y, CELULA_PX * (0.28 + 0.05 * Math.sin(agoraMs / 60))).stroke({ width: 2, color: clarear(k.cor, 0.5), alpha: 0.8 });
      return;
    }
    if (!c.ponta) return;
    const alvo = c.ponta.alvoId ? estado.entidades.find((x) => x.id === c.ponta?.alvoId) : undefined;
    const ate = alvo && alvo.x === c.ponta.x && alvo.y === c.ponta.y ? posicao(alvo) : c.ponta;
    const b = this.noAr(ate.x, ate.y, 0.1);
    const exposicao = alvo ? (c.exposicao[alvo.id] ?? 0) / 60 : 0;
    if (desenharCanalDeMateria(this.ar, k.h.runa ?? k.h.elemento, a, b, this.o.reduzido() ? 0 : agoraMs, exposicao, !!alvo, k.h.entrega?.sentido === 'volta')) return;
    const respira = 1 + 0.18 * Math.sin(agoraMs / 70);
    const largura = (k.h.id.startsWith('fio_') ? 2 + 2 * exposicao : 5 + 4 * exposicao) * respira;
    this.ar.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: largura * 2.2, color: k.cor, alpha: 0.18 });
    this.ar.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: largura, color: k.cor, alpha: 0.55 });
    this.ar.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: Math.max(1.5, largura * 0.3), color: clarear(k.cor, 0.8), alpha: 0.95 });
    this.ar.circle(b.x, b.y, largura * 0.9).fill({ color: clarear(k.cor, 0.5), alpha: 0.5 });
    // As fagulhas do elemento correm pelo feixe (a matéria da viagem da skill), sem passar do teto de partículas.
    const v = visualDe(k.h);
    const ultima = this.ultimaFagulha.get(e.id) ?? 0;
    if (!this.o.reduzido() && v.viagem && agoraMs - ultima > 90) {
      this.ultimaFagulha.set(e.id, agoraMs);
      this.o.particulas.emitir(v.viagem, de.x, de.y, k.cor, ate);
    }
  }
}
