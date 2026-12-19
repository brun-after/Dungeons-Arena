import { describe, expect, it } from 'vitest';
import { BALANCE_PADRAO } from '../../src/core/contexto';
import { criarInimigo } from '../../src/entities/fabrica';
import { reinoDoConteudo, type RegiaoDoMundo } from '../../src/mundo/reino';
import { distanciasDasCidades, estimativaDaRegiao, mediasRegionais } from '../../src/mundo/viagem-cidade';
import { lerAcaoDoMundo } from '../../src/mundo/acoes';
import { CONTEUDO } from '../apoio/fases';

const reino = reinoDoConteudo(CONTEUDO);
function cidade() {
  const r = reino.regioes.find(r=>r.vila);
  if (!r) throw new Error('Cidade ausente');
  return r;
}

describe('viagem pelo relógio do Mundo', () => {
  it('segue as passagens dos dois lados e não atravessa uma borda fechada', () => {
    const r = cidade();
    const regiao = (id:string,gx:number,gy:number):RegiaoDoMundo=>({ ...r, id,gx,gy,passagens:['norte','sul','leste','oeste'] });
    const regioes:RegiaoDoMundo[] = [regiao('a',0,0),{ ...regiao('b',1,0), passagens:['sul'] },
      regiao('c',0,1),regiao('d',1,1),regiao('e',5,1)];
    const distancias = distanciasDasCidades({ ...reino, regioes },'regiao:a');
    expect(distancias.get('a')).toBe(0);
    expect(distancias.get('b')).toBe(3);
    expect(distancias.get('c')).toBe(1);
    expect(distancias.has('e')).toBe(false);
  });
  it('considera as faixas igualmente prováveis para a estimativa',()=>{
    const r = cidade();
    expect(estimativaDaRegiao({ ...r, faixas:[[1,5],[10,10]] })).toBe(6.5);
    expect(estimativaDaRegiao({ ...r, faixas:[], nivel:[1,4] })).toBe(2.5);
  });
  it('conta monstros acordados e adormecidos sem incluir mortos ou aliados',()=>{
    const r = cidade();
    const preset = CONTEUDO.presets.get('slime');
    if (!preset) throw new Error('Slime ausente');
    const a = criarInimigo(preset,'a',2,3,BALANCE_PADRAO);
    const b = criarInimigo(preset,'b',4,3,BALANCE_PADRAO);
    a.nivel = 5;
    b.nivel = 12;
    const fontes = [{ entidades:[a,{ ...a,morto:true },{ ...a,controlador:'local' as const }] },{ entidades:[b] }];
    expect(mediasRegionais(fontes,()=>r)).toEqual([{ regiao:r.id, nivel:8.5, quantidade:2 }]);
    expect(mediasRegionais(fontes,()=>null)).toEqual([]);
    expect(lerAcaoDoMundo({ a:'niveisCidades' })).toEqual({ a:'niveisCidades' });
  });
});
