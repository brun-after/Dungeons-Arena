import { poderesEquipamento } from '../../src/progression/poderes-equipamento';
import { arteDaObra } from '../../src/ui/arte-oficios';
import dados from '../../src/data/obras-forja.json';
import { expect, it } from 'vitest';
import { desenharPoder, assinaturasDaForja } from '../../src/render/efeitos-oficios';
import type { Emissao } from '../../src/render/presets-particula';

it('distingue as assinaturas e limita o custo de cada ativação mesmo com trilhas extensas', () => {
  const pontos = Array.from({length:48},(_,i) => ({x:i+1,y:1}));
  const vistos = new Set<string>();
  for (const familia of assinaturasDaForja) {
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
  for (const [id] of Object.values(poderesEquipamento)) expect(assinaturasDaForja).toContain(id);
  expect(vistos.size).toBe(116 + Object.keys(poderesEquipamento).length);
});

it('entrega uma ilustração vetorial por peça e reutiliza o resultado',()=>{
  const urls=new Set<string>();
  for (const p of dados.pecas) {
    const url=arteDaObra(p.id);
    expect(url).toBe(arteDaObra(p.id));
    if (!url) throw Error(p.id);
    expect(decodeURIComponent(url)).toContain('</svg>');
    urls.add(url);
  }
  expect(urls.size).toBe(60);
});
