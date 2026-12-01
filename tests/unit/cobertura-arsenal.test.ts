import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import catalogo from '../../src/data/itens.json';
import bases from '../../src/data/itens-formas.json';
import legadas from '../../src/data/itens-base.json';
import armas from '../../src/data/armas.json';
import habilidades from '../../src/data/skills.json';
import { gestoDoPedido } from '../../src/render/vivos/gesto-da-arma';
import { RASTROS_DO_ARSENAL } from '../../src/render/vfx/familias/rastros-do-arsenal';
import { desenhoEquipado, estiloDoEquipamento } from '../../src/data/desenho-equipado';
import { formaDoDesenho } from '../../src/data/formas-visuais';
import { FORMAS_ITEM, idItemBase } from '../../src/progression/gerar-item-base';
import { idItemGerado } from '../../src/progression/gerar-item';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const itens = contexto(faseDeTexto(SALA_ABERTA)).conteudo.itens;
const arte = (id: string) => existsSync(new URL('../../src/assets/inventario/'+id+'.webp',import.meta.url));
function conferir(id: string) {
  const item=itens.get(id);
  if (!item) throw Error(id);
  const desenho=desenhoEquipado(item), forma=formaDoDesenho(desenho);
  expect(arte(forma.id),id).toBe(true);
  if(item.forma) {
    if(item.forma!=='comum') expect(forma.motivo,id).toBeDefined();
    const versao=item.forma==='comum'?desenho+'~comum':desenho;
    const nome=desenho.startsWith('arma-')?versao+'~'+estiloDoEquipamento(item):versao;
    expect(arte('formas/'+nome),nome).toBe(true);
  }
  return forma;
}
describe('cobertura do inventário e dos modelos equipados',()=>{
  it('resolve os equipamentos fixos e as bases dos itens antigos pelo catálogo real',()=>{
    for(const item of catalogo.itens.filter(i=>i.tipo==='equipamento')) conferir(item.id);
    for(const b of legadas.bases) conferir(idItemGerado(b.base,1,'comum',1));
  });
  it('distingue as quatro construções de cada base, com miniatura para a direção sorteada',()=>{
    for(const b of bases.bases) {
      const motivos=FORMAS_ITEM.map(f=>conferir(idItemBase(b.base,f,null,1,29)).motivo);
      expect(new Set(motivos).size,b.base).toBe(FORMAS_ITEM.length);
    }
  });
  it('atribui um gesto a cada básico e uma esteira aos projéteis das armas com forma',()=>{
    for(const arma of Object.values(armas.armas)) {
      const h=habilidades.habilidades.find(h=>h.id===arma.basico);
      expect(gestoDoPedido({id:'teste',modelo:'guerreiro',estado:'golpe',arma:null,secundaria:null,pecas:{},fracao:0.5,tempoMs:0,angulo:0,
        golpe:{habilidade:arma.basico,variacao:0,preparo:null,desdeMs:20,comPreparo:true}}),arma.basico).toBeDefined();
      const assinatura=h?.visual?.assinatura;
      if(h?.politicaImpacto==='projetil' && assinatura?.startsWith('arma_'))
        expect(RASTROS_DO_ARSENAL[assinatura]?.length,arma.basico).toBeGreaterThan(0);
    }
  });
});
