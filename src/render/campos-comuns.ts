import type { Graphics } from 'pixi.js';
import type { CampoTatico } from '../combat/estado-tatico';
import { desenharFormaCombo } from './desenhos-combo';

export function aspectoDoCampo(c: Pick<CampoTatico, 'tipo' | 'habilidadeId' | 'efeito'>) {
  if (c.tipo === 'cura') return { forma: 'selo', cor: 0x70cfa8 };
  if (c.habilidadeId === 'muro_fogo' || c.habilidadeId === 'campo_fogo' || c.efeito?.tipo === 'queimando') return { forma: 'fissuras', cor: 0xfa753e };
  if (c.habilidadeId === 'campo_gelo' || c.efeito?.tipo === 'resfriado') return { forma: 'cristais', cor: 0x92d9ff };
  if (c.habilidadeId === 'campo_trevas') return { forma: 'espiral', cor: 0xae7ce1 };
  return { forma: 'bolhas', cor: 0x73ad66 };
}

export function desenharMuralha(g: Graphics, id: string | undefined, x: number, y: number): void {
  if (id === 'muro_gelo') {
    g.poly([x-19,y+6,x-16,y-16,x-5,y-25,x+2,y-16,x+12,y-28,x+19,y+5]).fill({ color: 0x4e91b7, alpha: .82 }).stroke({ color: 0xbbebff, width: 2 });
    g.moveTo(x-5,y-23).lineTo(x-1,y-9).lineTo(x-6,y+4).stroke({ color: 0xe0f7ff, width: 1.5 });
  } else if (id === 'muro_sagrado') {
    g.poly([x-18,y+6,x-18,y-15,x,y-27,x+18,y-15,x+18,y+6]).fill({ color: 0xe4ba62, alpha: .43 }).stroke({ color: 0xffe29b, width: 2 });
    desenharFormaCombo(g, 'selo', x, y-10, 9, 0, 0xffedba, .9);
  } else {
    g.poly([x-19,y+6,x-19,y-19,x+17,y-23,x+19,y+6]).fill({ color: 0x786657, alpha: .9 }).stroke({ color: 0xc2a78b, width: 2 });
    g.moveTo(x-17,y-5).lineTo(x+17,y-7).stroke({ color: 0xc2a78b, alpha: .7, width: 1 });
  }
}
