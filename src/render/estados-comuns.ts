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

function desenharGrilhoes(g: Graphics, p: P): void {
  for (let i = 0; i < 4; i++) {
    const x = p.x + 2 + i * 3.3, y = p.y - 4 + i * .8;
    const rx = i % 2 === 0 ? 3.6 : 1.7, ry = i % 2 === 0 ? 1.8 : 3.1;
    g.ellipse(x, y, rx, ry).stroke({ color: 0x32283e, width: 2.8 });
    g.ellipse(x, y, rx, ry).stroke({ color: 0xcab1da, width: 1.3 });
  }
  g.poly([p.x+12,p.y+1,p.x+15,p.y-4,p.x+17,p.y+1,p.x+14,p.y+3]).fill(0x665876).stroke({ color: 0xb9a7bf, width: 1 });
}

export function desenharEstadosComuns(g: Graphics, estado: EstadoJogo, tela: (e: Entidade) => P, visivel: (e: Entidade) => boolean, chao: (e: Entidade) => P = tela, projetar?: (x: number, y: number) => P): void {
  for (const e of estado.entidades) {
    if (e.morto || !visivel(e)) continue;
    if (e.canal?.habilidadeId === 'fio_fogo' && e.canal.brasas) {
      const n = e.canal.brasas, p = tela(e);
      for (let i = 0; i < n; i++) g.circle(p.x + (i - (n - 1) / 2) * 4, p.y - 21, 1.6)
        .fill(n >= 3 ? 0xffd58a : 0xbf6939);
    }
    const materia = e.invocacao?.materiaDoLivro;
    if (materia === 'fogo') {
      const p = tela(e);
      for (const lado of [-1, 1]) {
        const x = p.x + lado * 7.5, y = p.y - 6;
        const alta = Math.sin(estado.tick * 0.14 + lado) * 2;
        g.poly([x-3,y+2, x-2,y-2, x+1,y-7+alta, x+1,y-1, x+3,y-3, x+3,y+2]).fill(0xc45629);
        g.poly([x-1,y+1, x+1,y-3, x+2,y+1]).fill(0xf0b759);
      }
    }
    for (const f of e.efeitos) {
      const id = f.habilidadeId;
      if (id?.startsWith('escudo_') && f.tipo === 'escudo' && f.valor > 0 && f.ateTick > estado.tick) {
        const p = tela(e);
        for (const lado of [-1, 1]) {
          const x = p.x + lado * 10, y = p.y - 5;
          if (id === 'escudo_terra') {
            g.poly([x-lado*2,y-7, x+lado*3,y-11, x+lado*6,y-5, x+lado*5,y+3, x,y+5])
              .fill({ color: 0x9b856c, alpha: .92 }).stroke({ color: 0x514742, width: 1 });
            g.moveTo(x-lado,y-6).lineTo(x+lado*3,y-4).lineTo(x+lado*4,y-1).stroke({ color: 0xe8dbb1, width: 1 });
          } else if (id === 'escudo_gelo') {
            g.poly([x,y-10,x+lado*4,y-4,x+lado*2,y+5,x-lado*2,y+2]).fill({ color: 0x86ceed, alpha: .65 }).stroke({ color: 0xd7efff, width: 1 });
          } else if (id === 'escudo_raio') {
            g.moveTo(x,y-9).lineTo(x+lado*3,y-4).lineTo(x,y-3).lineTo(x+lado*3,y+3).stroke({ color: 0xf4db63, width: 1.3 });
          } else if (id === 'escudo_trevas') {
            g.moveTo(x,y-9).quadraticCurveTo(x+lado*8,y-1,x,y+6).quadraticCurveTo(x+lado*4,y-1,x,y-9)
              .fill({ color: 0x856798, alpha: .85 }).stroke({ color: 0xc6a1db, width: .8 });
          } else if (id === 'escudo_sagrado') {
            g.moveTo(x,y-8).lineTo(x+lado*3,y-3).lineTo(x,y+4).lineTo(x-lado*3,y-3).closePath().stroke({ color: 0xffde88, width: 1.2 });
          }
        }
      }
      const sinal = id && ESTADOS[id];
      if (!sinal || sinal[0] !== f.tipo || f.ateTick <= estado.tick) continue;
      if (id === 'prisao_trevas') {
        desenharGrilhoes(g, chao(e));
        continue;
      }
      const p = tela(e);
      const cabeca = id.startsWith('marca_') || id.startsWith('maldicao_') || id === 'prisao_psiquico';
      const y = p.y + (cabeca ? -15 : 6);
      if (id === 'prisao_terra' || id === 'amarra_terra') {
        const pe = chao(e);
        for (const lado of [-1,1]) {
          const x = pe.x + 2*lado;
          g.moveTo(x+lado*15,pe.y+3).quadraticCurveTo(x+lado*9,pe.y+5,x+lado*6,pe.y-.8)
            .quadraticCurveTo(x+lado*2,pe.y-5,x-lado,pe.y-9).stroke({color:0x564433,width:2.9});
          g.moveTo(x+lado*13,pe.y+3).quadraticCurveTo(x+lado*8,pe.y+3,x+lado*5,pe.y-1.2)
            .quadraticCurveTo(x+lado*2,pe.y-3,x,pe.y-7).stroke({color:0xb09a69,width:1});
          g.moveTo(x+lado*8,pe.y+1.4).quadraticCurveTo(x+lado*8,pe.y-2,x+lado*11,pe.y-4).stroke({color:0x88744f,width:1.2});
        }
      } else if (id === 'amarra_gelo') {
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
    // A borda acompanha o portador e delimita as mesmas cinco células
    // de largura do teste de distância da detonação.
    if (projetar) {
      const cantos = [[-2.5,-2.5], [2.5,-2.5], [2.5,2.5], [-2.5,2.5]] as const;
      g.poly(cantos.flatMap(([dx,dy]) => {
        const q = projetar(alvo.x + dx, alvo.y + dy);
        return [q.x, q.y];
      })).stroke({ color: 0xed944f, alpha: .35 + .5 * (1 - fracao), width: 1.5 });
    }
    const x = p.x + 6, y = p.y - 13;
    g.moveTo(x,y).lineTo(x + 9 * fracao,y - 5 * fracao).stroke({ color: 0xdcb17b, width: 1.6 });
    g.circle(x + 9 * fracao,y - 5 * fracao, 2).fill({ color: 0xff9c31 });
  }
}
