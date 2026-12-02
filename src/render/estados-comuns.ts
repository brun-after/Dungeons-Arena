import type { Graphics } from 'pixi.js';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { desenharFormaCombo } from './desenhos-combo';

type P = { x: number; y: number };
const ESTADOS: Readonly<Record<string, readonly [string, string, number]>> = {
  prisao_gelo: ['congelado', 'cristais', 0xadf0ff], prisao_terra: ['enraizado', 'raizes', 0xb68b51],
  prisao_trevas: ['sem_movimento', 'elos', 0x9875c4], prisao_psiquico: ['atordoar', 'constelacao', 0xe99cf6],
  amarra_gelo: ['resfriado', 'cristais', 0x93e3ff], amarra_terra: ['enraizado', 'raizes', 0x8da754],
  amarra_vento: ['sem_movimento', 'aneis', 0x9de5cb], marca_trevas: ['marcado', 'eclipse', 0xb585ce],
  marca_psiquico: ['exposto', 'triangulo', 0xe49acf], marca_raio: ['eletrizado', 'fio', 0xffed80],
  maldicao_psiquico: ['cego', 'eclipse', 0xd184e0], maldicao_trevas: ['exposto', 'eclipse', 0xb488cf],
  maldicao_veneno: ['envenenado', 'gota', 0x90ca72], maldicao_sagrado: ['marcado', 'selo', 0xf8dc8c],
};

export function desenharEstadosComuns(g: Graphics, estado: EstadoJogo, tela: (e: Entidade) => P, visivel: (e: Entidade) => boolean): void {
  for (const e of estado.entidades) {
    if (e.morto || !visivel(e)) continue;
    for (const f of e.efeitos) {
      const id = f.habilidadeId;
      const sinal = id && ESTADOS[id];
      if (!sinal || sinal[0] !== f.tipo || f.ateTick <= estado.tick) continue;
      const p = tela(e);
      const cabeca = id.startsWith('marca_') || id.startsWith('maldicao_') || id === 'prisao_psiquico';
      const y = p.y + (cabeca ? -15 : 6);
      if (id === 'amarra_gelo') {
        for (const dx of [-9, 9]) g.poly([p.x+dx,y,p.x+dx+2,y-6,p.x+dx+4,y]).stroke({ color: sinal[2], alpha: .8, width: 1.2 });
      } else desenharFormaCombo(g, sinal[1], p.x, y, cabeca ? 6 : 11, 0, sinal[2], .77);
    }
  }
  for (const a of estado.atrasados) {
    if (a.habilidadeId !== 'marca_fogo' || a.disparaTick <= estado.tick) continue;
    const alvo = estado.entidades.find(e => e.id === a.alvoId && !e.morto);
    if (!alvo || !visivel(alvo)) continue;
    const p = tela(alvo);
    const fracao = Math.min(1, (a.disparaTick - estado.tick) / Math.max(1, a.disparaTick - (a.inicioTick ?? estado.tick)));
    const x = p.x + 6, y = p.y - 13;
    g.moveTo(x,y).lineTo(x + 9 * fracao,y - 5 * fracao).stroke({ color: 0xdcb17b, width: 1.6 });
    g.circle(x + 9 * fracao,y - 5 * fracao, 2).fill({ color: 0xff9c31 });
  }
}
