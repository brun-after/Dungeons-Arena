import { describe, expect, it, vi } from 'vitest';
import { resolverHabilidade } from '../../src/combat/compilar-habilidade';
import type { Acerto, AreaVfx, CenaVfx, P } from '../../src/render/vfx/cena';
import { anunciarCinzas, areaGerada, contatoGerado, prepararGerada } from '../../src/render/vfx/geradas';
import type { Pincel } from '../../src/render/vfx/pincel';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx=contexto(faseDeTexto(SALA_ABERTA));
const obter=(id:string)=>{
  const h=resolverHabilidade(ctx,id);
  if(!h)throw Error('Semente inválida '+id);
  return h;
};
function palco(reduzido=false){
  const tocar=vi.fn<CenaVfx['tocar']>(), emitirLista=vi.fn(), desenhar=vi.fn(), esticar=vi.fn();
  const projetar=(p:P)=>({x:p.x*40,y:p.y*40});
  const c={tocar,reduzido,tela:projetar,chao:projetar,ondeEsta:()=>({x:3,y:2}),particulas:{emitirLista}} as unknown as CenaVfx;
  const render=()=>{for(const [a] of tocar.mock.calls)a.desenhar(.5,a.ms/2,{desenhar,esticar} as unknown as Pincel);};
  return {c,tocar,emitirLista,desenhar,esticar,render};
}
const area:AreaVfx={chave:'prova',atorId:'m',origem:{x:1,y:1},centro:{x:3,y:1},mira:{x:3,y:1},
  celulas:[{x:1,y:1},{x:2,y:1},{x:3,y:1}],cor:0xffc638,escala:1,tipoArea:'linha',raio:2};
const acerto:Acerto={chave:'prova',fonteId:'m',alvoId:'a',de:{x:1,y:1},ate:{x:3,y:2},cor:0xbbeedd,escala:1,critico:false,indice:0};

describe('forma e matéria nas habilidades procedurais',()=>{
  it('prepara a seta de memória com um único sinal pequeno fora da face',()=>{
    const p=palco(), h=obter('g_4w55oa_4');
    expect(prepararGerada(p.c,h,{x:1,y:1},acerto.cor)).toBe(true);
    p.render();
    expect(p.desenhar).toHaveBeenCalledExactlyOnceWith('olho',49,33,expect.objectContaining({sx:.31,sy:.22}));
    expect(p.emitirLista).not.toHaveBeenCalled();
  });
  it.each(['g_1selg63_4','g_6ekos5_4','g_n686af_4'])('mantém a mão visível e as três garras de %s na vítima',id=>{
    const p=palco(true), h=obter(id);
    expect(prepararGerada(p.c,h,{x:1,y:1},acerto.cor)).toBe(true);
    expect(p.emitirLista).toHaveBeenCalledTimes(1);
    expect(contatoGerado(p.c,h,acerto)).toBe(true);
    p.render();
    const inicios=p.esticar.mock.calls.map(([,de])=>de as P).filter(de=>de.y===60);
    expect(new Set(inicios.map(de=>de.x)).size).toBe(3);
  });
  it('a linha elétrica chega ao extremo real da forma',()=>{
    const p=palco();
    areaGerada(p.c,obter('g_1kpj5az_4'),area);
    p.render();
    expect(p.esticar.mock.calls.some(([, , ate])=>(ate as P).x===120 && (ate as P).y===35)).toBe(true);
  });
  it('as cinzas têm matéria descendente na mira mesmo no modo reduzido',()=>{
    const p=palco(true);
    anunciarCinzas(p.c,area.mira);
    p.render();
    expect(p.desenhar.mock.calls.filter(([nome])=>nome==='cinza')).toHaveLength(2);
    const yInicial=p.desenhar.mock.calls[0]?.[2] as number;
    p.desenhar.mockClear();
    for(const [a] of p.tocar.mock.calls)a.desenhar(.8,a.ms*.8,{esticar:p.esticar,desenhar:p.desenhar} as unknown as Pincel);
    expect(p.desenhar.mock.calls[0]?.[2]).toBeGreaterThan(yInicial);
  });
});
