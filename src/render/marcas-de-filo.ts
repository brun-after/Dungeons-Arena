// Marco 45 (16/11/2026, D-182): as marcas de Filo no chão. Só lê o estado (como a telegrafia, que a desenha):
// - a fenda: quando uma criatura de Filo aparece (nasce na noite, renasce, é posta pelo chefe), o chão racha por um
//   instante na cor da fenda da dimensão dela, no jeito dela (os cacos de vidro de Ignárea, os espinhos de Hiemália,
//   os pulsos de Fulgúria...); a primeira leva que já estava lá ao abrir a cena não racha;
// - as marcas dos chefes (as zonas do estado da criatura): o silêncio, o bombardeio, a coluna que vai desabar, o mergulho
//   da Harpia e o sonho, cada uma na sua cor, enchendo até o fim.

import type { Graphics } from 'pixi.js';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { CELULA_PX } from './camera-calculo';
import { centroNoChao, type Projecao } from './projecao';

const FENDA_MS = 1400;
const ABRE_MS = 220;
/** Quantos braços tem a rachadura de cada jeito de fenda, e quanto eles se quebram. */
const JEITOS: Readonly<Record<string, { bracos: number; quebra: number }>> = {
  vidro: { bracos: 7, quebra: 0.5 }, espinhos: { bracos: 9, quebra: 0.15 }, pulsos: { bracos: 5, quebra: 0.8 },
  bolhas: { bracos: 6, quebra: 0.3 }, breu: { bracos: 4, quebra: 0.2 }, espelho: { bracos: 8, quebra: 0.05 },
  geodo: { bracos: 6, quebra: 0.35 }, coro: { bracos: 12, quebra: 0.05 }, sopro: { bracos: 5, quebra: 0.6 },
};
const ZONAS: Readonly<Record<string, number>> = {
  silencio: 0xbfe4f8, bombardeio: 0xff6a3a, coluna: 0xa98f6a, mergulho: 0xeef9ff, sonho: 0xd79bff,
};

const cor = (hex: string): number => Number.parseInt(hex.replace('#', ''), 16) || 0xffffff;

/** As marcas de chefe são avisos de combate. Os cantos guardam o alcance quadrado mesmo no instante mais fraco. */
function marcarZona(g: Graphics, tipo: string, x: number, y: number, r: number, falta: number): void {
  const c = ZONAS[tipo] ?? 0xffffff;
  const iminente = 1 - falta;
  g.roundRect(x-r, y-r, r*2, r*2, Math.min(12,r*0.14)).fill({ color: c, alpha: 0.065 })
    .stroke({ color: c, width: 1.3, alpha: 0.34 + iminente * 0.2 });
  for (const dx of [-1,1]) for (const dy of [-1,1]) {
    g.moveTo(x+dx*r*0.72,y+dy*r*0.97).lineTo(x+dx*r*0.91,y+dy*r*0.97)
      .lineTo(x+dx*r*0.97,y+dy*r*0.91).lineTo(x+dx*r*0.97,y+dy*r*0.72).stroke({ color: c, width: 2.4, alpha: 0.82 });
  }
  if (tipo === 'coluna') {
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7, d = r * (0.48 + iminente*0.42);
      g.moveTo(x+Math.cos(a)*8,y+Math.sin(a)*8).lineTo(x+Math.cos(a+0.21)*d*0.48,y+Math.sin(a+0.21)*d*0.48)
        .lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d).stroke({ color: c, width: 1.8, alpha: 0.8 });
    }
  } else if (tipo === 'mergulho') {
    // Duas asas em V convergem sobre o ponto onde a Harpia pousa.
    for (const lado of [-1,1]) {
      const d = r * (0.45 + falta*0.48);
      g.moveTo(x+lado*4,y+5).quadraticCurveTo(x+lado*d*0.55,y-d*0.65,x+lado*d,y-d*0.58)
        .lineTo(x+lado*d*0.65,y-d*0.12).lineTo(x+lado*d*0.52,y-d*0.22).lineTo(x+lado*10,y+8)
        .fill({ color: c, alpha: 0.45 + iminente*0.24 });
    }
  } else if (tipo === 'bombardeio') {
    const alvo = r * (0.29 + falta * 0.55);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI/2;
      g.moveTo(x+Math.cos(a+0.13)*alvo,y+Math.sin(a+0.13)*alvo).arc(x,y,alvo,a+0.13,a+1.23).stroke({ color: c, alpha: 0.86, width: 2.2 });
      g.moveTo(x+Math.cos(a)*alvo*0.92,y+Math.sin(a)*alvo*0.92).lineTo(x+Math.cos(a)*alvo*0.64,y+Math.sin(a)*alvo*0.64).stroke({ color: c, alpha: 0.83, width: 2 });
    }
  } else if (tipo === 'sonho') {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4, d = r * Math.sqrt((i+1)/6) * 0.82;
      const px = x + Math.cos(a)*d, py = y + Math.sin(a)*d, s = 3 + i*0.6;
      g.poly([px,py-s*2,px+s*0.4,py-s*0.3,px+s*1.5,py,px+s*0.4,py+s*0.3,px,py+s*2,px-s*0.4,py+s*0.3,px-s*1.5,py,px-s*0.4,py-s*0.3]).fill({color:c,alpha:0.75});
    }
  } else {
    // No silêncio a oscilação amortece em direção ao centro.
    for (const lado of [-1,1]) for (let i = 1; i <= 4; i++) {
      const px = x + lado*i*r*0.17, h = 2 + i*i*0.95;
      g.moveTo(px,y-h).quadraticCurveTo(px+lado*2,y,px,y+h).stroke({color:c,width:1.7,alpha:0.8});
    }
  }
}

interface Fenda { x: number; y: number; cor: number; borda: number; jeito: string; desde: number; semente: number }

export class MarcasDeFilo {
  private readonly vistos = new Map<string, boolean>();
  private primeiraLeva = true;
  private fendas: Fenda[] = [];

  desenhar(g: Graphics, estado: EstadoJogo, ctx: ContextoSimulacao, agora: number, proj?: Projecao): void {
    this.notarChegadas(estado, ctx, agora);
    this.fendas = this.fendas.filter((f) => agora - f.desde < FENDA_MS);
    for (const f of this.fendas) this.rachar(g, f, agora, proj);
    const tick = estado.tick;
    for (const e of estado.entidades) {
      for (const z of e.criatura?.zonas ?? []) {
        if (z.ateTick <= tick) continue;
        // 12/12/2026: no chão da célula (erguido pelo relevo, como a telegrafia), não na altura zero.
        const { x: cx, y: cy } = centroNoChao(proj, z.x, z.y);
        const r = (z.raio + 0.5) * CELULA_PX;
        // Os avisos de impacto convergem nos últimos 2 s.
        const falta = Math.max(0, Math.min(1, (z.ateTick - tick) / 120));
        marcarZona(g, z.tipo, cx, cy, r, falta);
      }
    }
  }

  /** As criaturas de Filo que acabaram de aparecer (novas ou de volta da morte). */
  private notarChegadas(estado: EstadoJogo, ctx: ContextoSimulacao, agora: number): void {
    if (this.vistos.size > 4000) this.vistos.clear();
    for (const e of estado.entidades) {
      const dim = ctx.conteudo.presets.get(e.preset)?.dimensao;
      if (!dim) continue;
      const antes = this.vistos.get(e.id);
      this.vistos.set(e.id, e.morto);
      if (this.primeiraLeva || e.morto || antes === false) continue;
      const d = ctx.conteudo.dimensoes.get(dim);
      if (!d) continue;
      this.fendas.push({ x: e.x, y: e.y, cor: cor(d.fenda.cor), borda: cor(d.fenda.borda), jeito: d.fenda.jeito, desde: agora, semente: e.id.length * 31 + Math.round(e.x * 7 + e.y * 13) });
    }
    this.primeiraLeva = false;
  }

  /** A rachadura em estrela: a borda escura por baixo e a luz da dimensão por cima; abre rápido e some devagar. */
  private rachar(g: Graphics, f: Fenda, agora: number, proj?: Projecao): void {
    const t = (agora - f.desde) / FENDA_MS;
    const abre = Math.min(1, (agora - f.desde) / ABRE_MS);
    const alpha = 1 - Math.max(0, (t - 0.45) / 0.55);
    const j = JEITOS[f.jeito] ?? { bracos: 6, quebra: 0.3 };
    const { x: cx, y: cy } = centroNoChao(proj, f.x, f.y);
    const raio = CELULA_PX * 0.95 * abre;
    let s = f.semente;
    const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    g.ellipse(cx, cy, raio * 0.55, raio * 0.4).fill({ color: f.borda, alpha: 0.55 * alpha });
    for (let i = 0; i < j.bracos; i++) {
      const a = (i / j.bracos) * Math.PI * 2 + r() * 0.5;
      const compr = raio * (0.6 + r() * 0.6);
      const meio = compr * 0.5;
      const desvio = (r() - 0.5) * j.quebra;
      const mx = cx + Math.cos(a + desvio) * meio;
      const my = cy + Math.sin(a + desvio) * meio;
      const px = cx + Math.cos(a) * compr;
      const py = cy + Math.sin(a) * compr;
      g.moveTo(cx, cy).lineTo(mx, my).lineTo(px, py).stroke({ width: 4, color: f.borda, alpha: 0.8 * alpha });
      g.moveTo(cx, cy).lineTo(mx, my).lineTo(px, py).stroke({ width: 1.6, color: f.cor, alpha: alpha });
    }
    g.ellipse(cx, cy, raio * 0.22, raio * 0.16).fill({ color: f.cor, alpha: 0.8 * alpha });
  }
}
