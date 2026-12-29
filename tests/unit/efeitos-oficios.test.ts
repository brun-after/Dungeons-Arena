import { expect, it } from 'vitest';
import { desenharPoder } from '../../src/render/efeitos-oficios';
import type { Emissao } from '../../src/render/presets-particula';

it('distingue as assinaturas e limita o custo de cada ativação mesmo com trilhas extensas', () => {
  const pontos = Array.from({length:48},(_,i) => ({x:i+1,y:1}));
  const vistos = new Set<string>();
  for (const familia of [...Array.from({length:16},(_,i) => i),19,45,48,51,57,59,103,110]) {
    for (const [limite, reduzido, max] of [[0,false,0],[150,false,10],[300,false,40],[300,true,6]] as const) {
      let total = 0;
      const visual: string[] = [];
      const emitirLista = (lista: readonly Emissao[]) => {
        for (const e of lista) {
          total += e.quantidade;
          visual.push(e.textura + '/' + (e.forma ?? '') + '/' + String(e.cor));
        }
      };
      desenharPoder({limite,reduzido,emitirLista},{t:'poderItem',tick:0,id:'j',familia,x:0,y:1,pontos});
      expect(total).toBeLessThanOrEqual(max);
      if (limite) expect(total).toBeGreaterThan(0);
      if (max === 40) vistos.add(visual.join(','));
    }
  }
  expect(vistos.size).toBe(24);
});
