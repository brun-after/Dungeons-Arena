import { afterAll, describe, expect, it } from 'vitest';
import { InstancedMesh, Scene } from 'three';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { iniciarUltimateAlquimica } from '../../src/combat/alquimista/ultimates';
import { eter, FENOMENOS } from '../../src/combat/alquimista/ultimates-tipos';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { ultimate } from '../../src/render/vfx/ultimates/retorta-fenomenos';
import { LotesAlquimicos } from '../../src/render/vfx/ultimates/retorta-lotes';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const cena=new Scene();
const p=new LotesAlquimicos(cena,(x,y)=>.23+x*.03+y*.06);
const ctx=contexto(faseDeTexto(SALA_ABERTA));
afterAll(()=>{p.destruir();});

function exigir<T>(v:T|undefined|null) {
  if(v==null) throw Error('Faltou um elemento visual da Retorta');
  return v;
}
function quadro(id:string) {
  const s=criarEstado({semente:8,faseId:'teste'});
  const e=criarJogador(exigir(ctx.conteudo.classes.get('alquimista')),'j',2,5,ctx.balance);
  const vitimas=Array.from({length:8},(_,i)=>criarInimigo(exigir(ctx.conteudo.presets.get('boneco')),'v'+String(i),
    4+i%3,4+Math.floor(i/3),ctx.balance));
  s.entidades.push(e,...vitimas);
  const h=exigir(habilidadeDoAtor(ctx,e,id,s.tick));
  iniciarUltimateAlquimica(s,ctx,e,h,fonteDaHabilidade(e,ctx,s.tick,h),{x:5,y:5},[]);
  const u=exigir(s.ultimatesAlquimicas?.[0]);
  if(eter(u)) {
    u.capturados=vitimas.map(v=>v.id);
    u.detritos=8;
    u.tiros=6;
    if (u.tipo==='orbita') u.pontos=vitimas.slice(0,6).map(v=>({x:v.x,y:v.y}));
  }
  if (u.tipo==='pavio'||u.tipo==='estufa') {
    u.nos=vitimas.map(v=>v.id);
    u.pontos=vitimas.map(v=>({x:v.x,y:v.y}));
    if (u.tipo==='pavio') u.pontos.unshift(u.origem);
  }
  if (u.tipo==='galeria') u.refletiu=true;
  if (u.tipo==='colmeia') u.pontos=vitimas.slice(0,4).map(v=>({x:v.x,y:v.y}));
  if (u.tipo==='estrada'||u.tipo==='serpente') {
    u.pontos=Array.from({length:55},(_,i)=>({x:3.6+.081*i,y:5+Math.sin(i*.18)}));
    u.abertos=u.pontos.map((_,i)=>i);
  }
  function desenhar(fase:number) {
    s.tick=Math.round(u.inicio+(u.fim-u.inicio)*fase);
    const antes=JSON.stringify(s);
    p.iniciar(s.tick/60);
    ultimate(p,s,u,s.tick/60);
    p.finalizar();
    expect(JSON.stringify(s)).toBe(antes);
    const ativos:Record<string,number>={};
    for(const m of cena.children) {
      if(!(m instanceof InstancedMesh) || !m.count) continue;
      const nome=m.name.slice('retorta-'.length);
      ativos[nome]=m.count;
      const matrizes=m.instanceMatrix.array.slice(0,m.count*16);
      expect(matrizes.every(Number.isFinite)).toBe(true);
      if(nome==='fita') for(let i=0;i<matrizes.length;i+=16) {
        const raio=Math.hypot(matrizes[i]??0,matrizes[i+1]??0,matrizes[i+2]??0);
        expect(raio).toBeLessThan(.04);
      }
    }
    return ativos;
  }
  return {u,desenhar};
}

describe('Fenômenos da Retorta em 3D',()=>{
  it.each(Object.keys(FENOMENOS))('%s usa volumes finos e cabe nos lotes na abertura, no auge e no fechamento',id=>{
    const {u,desenhar}=quadro(id);
    for(const k of [.12,.48,.94]) {
      const n=desenhar(k);
      expect(Object.keys(n).length).toBeGreaterThan(0);
      expect(n.nucleo??0).toBe(eter(u)?1:0);
      expect(n.plasma??0).toBe(eter(u)?1:0);
      expect(n.caco??0).toBe(eter(u) && k===.12 ? 18 : 0);
      for(const [nome,teto] of Object.entries({fita:100,faisca:32,gema:22,bruma:20,halo:16,labareda:14,
        seiva:20,petroleo:10,azougue:15,haste:0,gota:0,brilho:0})) expect(n[nome]??0).toBeLessThanOrEqual(teto);
    }
  });
  it.each(['ult_natureza_invertida','ult_estatuas_de_sal','ult_balanca_invertida'])('%s deixa a passagem aberta quando o setor quebra',id=>{
    const {u,desenhar}=quadro(id);
    const antes=desenhar(.42);
    u.abertos.push(0);
    const depois=desenhar(.42);
    expect(depois.gema).toBe(exigir(antes.gema)-2);
  });
  it('a Estrada de Fogo acende a trilha de volta e não queima trechos futuros',()=>{
    const {u,desenhar}=quadro('ult_golpe_transposto');
    u.abertos.length=0;
    const inicio=desenhar(.3);
    const fim=desenhar(.96);
    expect(inicio.labareda).toBe(1);
    expect(fim.labareda).toBeGreaterThan(6);
  });
});
