import type { BuscaHabilidade } from '../../../combat/habilidades';
import { pontoEm } from '../../../combat/entrega/rota';
import type { EstadoJogo } from '../../../core/estado';
import type { CenaVfx, P } from '../cena';
import type { Pincel } from '../pincel';
import { corDe, ficha } from './cena';
import { formaDe } from './formas';
import { pintar } from './pintar';

interface Amostra {
  tick: number;
  quinas: number;
  acendeu: number;
  posicoes: P[];
}

/** Não projeta um próximo alvo. As posições são do mundo, para que o rastro
 * continue no lugar mesmo ao rolar ou trocar a câmera. */
export class Continuos {
  private readonly rastros = new Map<number, Amostra>();

  quadro(c: CenaVfx, p: Pincel, estado: EstadoJogo, buscar: BuscaHabilidade): void {
    const tick = estado.tick;
    for (const e of estado.entidades) {
      if (e.morto || !e.efeitos.length) continue;
      const pos = c.ondeEsta(e.id);
      if (!pos) continue;
      for (const ef of e.efeitos) {
        if (!ef.habilidadeId || ef.ateTick <= tick) continue;
        const h = buscar(ef.habilidadeId);
        if (!h || formaDe(h).permanencia !== 'revestimento') continue;
        const em = c.tela(pos);
        pintar(p, ficha(h), { fase: 'veste', de: em, em, piso: c.chao(pos), t: tick % 90 / 90,
          iso: c.iso, reduzido: c.reduzido, cor: corDe(h) });
        break; // Só um par de ombreiras mesmo com vários bônus.
      }
    }
    for (const pr of estado.projeteis) {
      if (pr.invisivel || (pr.saiEm ?? 0) > tick || (pr.var?.esperaAte ?? 0) > tick || !c.ondeEsta(pr.donoId)) continue;
      const h = buscar(pr.chave);
      if (!h) continue;
      const f = formaDe(h);
      // A ponta segue a altura da rota. A coreografia nunca retifica uma
      // parábola nem desloca um projétil teleguiado em direção ao próximo alvo.
      if (pr.rota && !pr.perm && !c.reduzido && (f.corpo !== 'graos' || pr.id % 3 === 0)) {
        const altura = pontoEm(pr.rota, pr.t ?? 0).z;
        const centro = c.tela(c.particulas.elevar(pr.x, pr.y, altura));
        const proximo = c.tela({ x: pr.x + pr.dirX, y: pr.y + pr.dirY });
        const base = c.tela(pr);
        const rot = Math.atan2(proximo.y - base.y, proximo.x - base.x);
        const escala = f.corpo === 'graos' ? 0.24 : f.corpo === 'grande' ? 0.67 : 0.41;
        p.desenhar(ficha(h).textura, centro.x, centro.y, { cor: corDe(h), sx: escala, rot, aditivo: true, alpha: 0.78 });
      }
      const guiado = f.trajetoria === 'perseguicao';
      if (!guiado && f.trajetoria !== 'ricochete' && !pr.ricochetes && !pr.var?.paredes && !pr.var?.ricochetes && !this.rastros.has(pr.id)) continue;
      const quinas = (pr.var?.paredes ?? 0) + (pr.var?.ricochetes ?? 0) + (pr.ricochetes ?? 0);
      let a = this.rastros.get(pr.id);
      if (!a || tick < a.tick || tick - a.tick > 8) {
        a = { tick: -1, quinas, acendeu: -10, posicoes: [] };
        this.rastros.set(pr.id, a);
      }
      if (tick !== a.tick) {
        const no = pr.rota ? c.particulas.elevar(pr.x, pr.y, pontoEm(pr.rota, pr.t ?? 0).z) : pr;
        a.posicoes.push({ x: no.x, y: no.y });
        if (a.posicoes.length > (c.reduzido ? 3 : 6)) a.posicoes.shift();
        if (quinas < a.quinas) a.acendeu = tick;
        a.quinas = quinas;
        a.tick = tick;
      }
      const cor = corDe(h);
      let anterior: P | undefined;
      for (const [i, no] of a.posicoes.entries()) {
        const atual = c.tela(no);
        if (anterior) p.esticar('feixe', anterior, atual, guiado ? 6 : 4, { cor, alpha: i / a.posicoes.length, aditivo: true });
        anterior = atual;
      }
      if (anterior && tick - a.acendeu < 6) p.desenhar('cintilar', anterior.x, anterior.y, { cor, sx: 0.85, alpha: 1 - (tick - a.acendeu) / 6, aditivo: true });
    }
    for (const [id, amostra] of this.rastros) if (amostra.tick !== tick) this.rastros.delete(id);
  }
}
