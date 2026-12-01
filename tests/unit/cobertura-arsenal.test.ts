import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import catalogo from '../../src/data/itens.json';
import bases from '../../src/data/itens-formas.json';
import legadas from '../../src/data/itens-base.json';
import armas from '../../src/data/armas.json';
import habilidades from '../../src/data/skills.json';
import { gestoDoPedido } from '../../src/render/vivos/gesto-da-arma';
import { ASSINATURAS } from '../../src/render/vfx/assinaturas';
import type { AssinaturaVisual } from '../../src/combat/assinaturas-visuais';
import { estadoDoPersonagem } from '../../src/render/quadros-personagem';
import type { Golpe } from '../../src/render/caminhada';
import { RARIDADES } from '../../src/modos/modo';
import { idFundido } from '../../src/progression/fusao-elemental';
import { idEngastado } from '../../src/progression/engaste';
import { desenhoEquipado, estiloDoEquipamento } from '../../src/data/desenho-equipado';
import { formaDoDesenho } from '../../src/data/formas-visuais';
import { FORMAS_ITEM, idItemBase, variacoesDeItem } from '../../src/progression/gerar-item-base';
import { idItemGerado } from '../../src/progression/gerar-item';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const conteudo = contexto(faseDeTexto(SALA_ABERTA)).conteudo;
const itens = conteudo.itens;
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
    for(const b of legadas.bases) for (const raridade of RARIDADES) conferir(idItemGerado(b.base,1,raridade,1));
  });
  it('distingue as quatro construções de cada base, com miniatura para a direção sorteada',()=>{
    for(const b of bases.bases) {
      const motivos=FORMAS_ITEM.map(f=>conferir(idItemBase(b.base,f,null,1,29)).motivo);
      expect(new Set(motivos).size,b.base).toBe(FORMAS_ITEM.length);
    }
  });
  it('encontra a miniatura nas três direções para cada forma e afinidade permitida', () => {
    for (const {base, forma, elemento} of variacoesDeItem(conteudo.itensComFormas)) {
      const estilos = new Set<string>();
      for (let semente = 1; semente <= 120 && estilos.size < 3; semente++) {
        const id = idItemBase(base, forma, elemento, 1, semente);
        const item = itens.get(id);
        if (!item) throw Error(id);
        const estilo = estiloDoEquipamento(item);
        if (!estilos.has(estilo)) conferir(id);
        estilos.add(estilo);
      }
      expect([...estilos].sort(), [base, forma, elemento].join('/')).toEqual(['arcana','colorida','medieval']);
    }
  });
  it('mantém a família e a construção depois da fusão e do engaste', () => {
    const ids = [
      ...catalogo.itens.filter(i => i.tipo === 'equipamento').map(i => i.id),
      ...legadas.bases.map(b => idItemGerado(b.base, 1, 'raro', 7)),
      ...variacoesDeItem(conteudo.itensComFormas).map(v => idItemBase(v.base, v.forma, v.elemento, 1, 29)),
    ];
    for (const id of ids) {
      const forma = conferir(id);
      const fundido = idFundido('fogo', 2, id);
      for (const derivado of [fundido, idEngastado(['escama_ignea'], id), idEngastado(['escama_ignea'], fundido)]) {
        const obtida = conferir(derivado);
        expect([obtida.base, obtida.motivo], derivado).toEqual([forma.base, forma.motivo]);
      }
    }
  });
  it('resolve o gesto nas duas mãos e os projéteis dos básicos, inclusive os iniciais', () => {
    for (const [id,arma] of Object.entries(armas.armas)) {
      const h = habilidades.habilidades.find(h => h.id === arma.basico);
      if (!h) throw Error(arma.basico);
      const estado = estadoDoPersonagem({ morto:false, golpeando:true, andando:false, conjurando:false, golpe:arma.golpe as Golpe });
      for (const modelo of conteudo.classes.keys()) for (const esquerda of [false,true]) {
        const gestos = new Set<string>();
        const slot = esquerda ? 'arma_secundaria' : 'arma_principal';
        const formas = bases.bases.some(b => b.base === id) ? FORMAS_ITEM : ['comum'];
        for (const forma of formas) {
          const desenho = 'arma-' + id + (forma === 'comum' ? '' : '~' + forma);
          const gesto = gestoDoPedido({id:'teste',modelo,estado,arma:null,secundaria:null,pecas:{},desenhos:{[slot]:desenho},fracao:0.5,tempoMs:0,angulo:0,
            golpe:{habilidade:arma.basico,esquerda,variacao:0,preparo:null,desdeMs:20,comPreparo:true}});
          expect(gesto, desenho).toBeDefined();
          gestos.add(JSON.stringify(gesto));
        }
        expect(gestos.size, id).toBe(formas.length);
      }
      if (h.politicaImpacto === 'projetil') {
        const visual = ASSINATURAS[h.visual?.assinatura as AssinaturaVisual];
        expect(visual.corpo?.length, id).toBeGreaterThan(0);
        expect(visual.rastro?.length, id).toBeGreaterThan(0);
      }
    }
  });
});
