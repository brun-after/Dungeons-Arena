import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { criarEstado } from '../../src/core/estado';
import { criarJogador, criarInimigo } from '../../src/entities/fabrica';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';
import { FORMULAS } from '../../src/combat/alquimista/tipos';
import { criarBomba } from '../../src/combat/alquimista/bombas';
import { deixarResiduo } from '../../src/combat/alquimista/campos';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { iniciarUltimateAlquimica } from '../../src/combat/alquimista/ultimates';
import { FENOMENOS, eter } from '../../src/combat/alquimista/ultimates-tipos';
import { Retorta3d } from '../../src/render/vfx/ultimates/retorta3d';
import { ticksDe } from '../../src/core/tempo';
import { faseNucleo } from '../../src/render/vfx/ultimates/retorta-visual';

function precisa<T>(v:T | undefined | null) {
  if (v==null) throw new Error('Dados da cena ausentes');
  return v;
}
function montar() {
  const cena = new THREE.Scene();
  const r = new Retorta3d(cena,()=>.2);
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const s = criarEstado({ semente:11,faseId:'teste' });
  const e = criarJogador(precisa(ctx.conteudo.classes.get('alquimista')),'a',2,5,ctx.balance);
  const alvo = criarInimigo(precisa(ctx.conteudo.presets.get('boneco')),'b',6,5,ctx.balance);
  s.entidades.push(e,alvo);
  const lote = (nome:string) => {
    const m=cena.getObjectByName('retorta-'+nome);
    if (!(m instanceof THREE.InstancedMesh)) throw new Error('Lote ausente');
    return m as THREE.InstancedMesh;
  };
  const conferir = () => {
    let soma=0;
    for(const m of cena.children) {
      if (!(m instanceof THREE.InstancedMesh)) throw new Error('Sem instanciamento');
      expect(m.count).toBeLessThanOrEqual(m.instanceMatrix.count);
      expect(m.visible).toBe(m.count>0);
      expect(m.instanceMatrix.array.slice(0,m.count*16).every(Number.isFinite)).toBe(true);
      soma+=m.count;
    }
    return soma;
  };
  return {cena,r,s,e,alvo,ctx,lote,conferir};
}
describe('Retorta no palco 3D',()=>{
  it('quebra o vidro no impacto e só completa a abertura após 1500 ms, com ou sem eco',()=>{
    const {r,s,e,alvo,ctx,lote,conferir}=montar();
    const hab=precisa(habilidadeDoAtor(ctx,e,'ult_prisma_condensado',0));
    s.tick=211;
    iniciarUltimateAlquimica(s,ctx,e,hab,fonteDaHabilidade(e,ctx,s.tick,hab),alvo,[]);
    const u=precisa(s.ultimatesAlquimicas?.[0]);
    r.quadro(s);
    expect(lote('caco').count).toBeGreaterThan(0);
    expect(faseNucleo(u,s.tick).escala).toBeLessThan(.05);
    const fim=u.inicio+ticksDe(1500);
    for (const variante of [u,{...u,repetir:u.fim+ticksDe(700)}]) {
      let anterior=0;
      for (let tick=u.inicio;tick<fim;tick++) {
        const {escala}=faseNucleo(variante,tick);
        expect(escala).toBeGreaterThan(anterior);
        expect(escala).toBeLessThan(1);
        anterior=escala;
      }
      expect(faseNucleo(variante,fim).escala).toBe(1);
    }
    s.tick=fim;
    r.quadro(s);
    expect(lote('caco').count).toBe(0);
    expect(lote('nucleo').instanceMatrix.array[0]).toBeCloseTo(u.raio*.205);
    expect(conferir()).toBeGreaterThan(0);
    r.destruir();
  });
  it('conserva a matéria de cada ingrediente nas sete fórmulas e nas 21 misturas',()=>{
    const {r,s,e,alvo,lote,conferir}=montar();
    const marca={eter:'fita',resina:'seiva',fulminato:'labareda',mercurio:'azougue',
      cristal:'gema',oleo:'petroleo',enxofre:'pedra'};
    const base=deixarResiduo(s,e,alvo,'eter');
    s.tick+=24;
    let id=100;
    for(const [i,a] of FORMULAS.entries()) for(const b of FORMULAS.slice(i)){
      s.residuos=[{...base,id:++id,a,...(b!==a&&{b})}];
      const antes=JSON.stringify(s.residuos);
      r.quadro(s,400);
      expect(conferir()).toBeGreaterThan(0);
      for (const f of [a,b]) expect(lote(marca[f]).count, a+' + '+b+' / '+f).toBeGreaterThan(0);
      expect(JSON.stringify(s.residuos)).toBe(antes);
    }
    r.destruir();
  });
  it('desenha trechos contínuos para a dose e para quem anda com resina, sem atravessar teleportes',()=>{
    const {r,s,e,alvo,lote,conferir}=montar();
    const dose=deixarResiduo(s,e,e,'resina');
    dose.escorreAte={x:3,y:6};
    const gota=deixarResiduo(s,e,alvo,'resina');
    gota.presa=alvo.id;
    r.quadro(s);
    expect(lote('trilha').count).toBe(1);
    alvo.y=alvo.py=6;
    s.tick+=6;
    r.quadro(s);
    expect(lote('trilha').count).toBe(2);
    expect(conferir()).toBeGreaterThan(2);
    alvo.x=alvo.px=10;
    s.tick+=6;
    r.quadro(s);
    expect(lote('trilha').count).toBe(1);
    delete s.residuos;
    r.quadro(s);
    expect(conferir()).toBe(0);
    r.destruir();
  });
  it('mantém a superfície do líquido irregular, com relevo e uma margem no piso',()=>{
    const {r,lote}=montar();
    for(const nome of ['seiva','petroleo','azougue']){
      const g=lote(nome).geometry;
      const uv=g.getAttribute('uv'), pontos=g.getAttribute('position');
      const raios:number[]=[];
      for(let i=0;i<pontos.count;i++) if(uv.getX(i)===1){
        expect(pontos.getY(i)).toBe(0);
        raios.push(Math.hypot(pontos.getX(i),pontos.getZ(i)));
      }
      expect(Math.max(...raios)-Math.min(...raios)).toBeGreaterThan(.25);
      expect(pontos.getY(0)).toBeGreaterThan(.5);
    }
    r.destruir();
  });
  it('distingue as sete ampolas e a segunda cor sem alterar a simulação',()=>{
    const {cena,r,s,e,alvo,ctx,lote,conferir}=montar();
    const b=precisa(criarBomba(s,ctx,e,'resina','eter',alvo));
    s.bombas=FORMULAS.map((a,i)=>({...b,id:40+i,a,x:i+.25}));
    const antes=JSON.stringify(s);
    r.quadro(s);
    expect(conferir()).toBeGreaterThanOrEqual(7);
    for(const a of FORMULAS) expect(lote(a).count).toBe(1);
    const vidro=lote('resina');
    expect(vidro.instanceColor?.getX(0)).not.toBe(vidro.geometry.getAttribute('secundario').getX(0));
    expect(JSON.stringify(s)).toBe(antes);
    const soltar=vi.spyOn(vidro.geometry,'dispose');
    r.destruir();
    expect(cena.children).toHaveLength(0);
    expect(soltar).toHaveBeenCalledOnce();
  });
  it('acompanha o arremesso e a adesão, quebra uma vez e libera o efeito',()=>{
    const {r,s,e,alvo,ctx,lote,conferir}=montar();
    const b=precisa(criarBomba(s,ctx,e,'resina','eter',alvo));
    r.quadro(s);
    b.x+=b.vx; s.tick++;
    r.quadro(s);
    expect(lote('fita').count).toBeGreaterThan(0);
    b.presa=alvo.id;
    b.x=alvo.x; b.y=alvo.y; s.tick++;
    r.quadro(s);
    expect(lote('haste').count).toBeGreaterThanOrEqual(3);
    delete s.bombas;
    s.tick++;
    r.quadro(s);
    expect(lote('brilho').count).toBeGreaterThan(0);
    s.tick+=30;
    r.quadro(s);
    expect(conferir()).toBe(0);
    r.destruir();
  });
  it('muda o sentido do fluxo ao alternar entre atrair e repelir',()=>{
    const {r,s,e,alvo,ctx,lote}=montar();
    const b=precisa(criarBomba(s,ctx,e,'oleo',undefined,alvo));
    b.x=6;
    b.manipulada=true;
    b.controle='atrair';
    r.quadro(s);
    const x=lote('caco').instanceMatrix.array[12];
    b.controle='repelir';
    r.quadro(s);
    expect(lote('caco').instanceMatrix.array[12]).not.toBe(x);
    r.destruir();
  });
  it('exibe a mira aliada acima do alvo e a ofensiva no terreno',()=>{
    const {r,s,e,alvo,lote}=montar();
    const m={x:alvo.x,y:alvo.y,a:'eter',b:'resina'} as const;
    r.quadro(s,0,undefined,e,m);
    expect(lote('faisca').count).toBe(4);
    r.quadro(s,0,undefined,e,{...m,aliado:true});
    expect(lote('faisca').count).toBe(0);
    expect(lote('fita').count).toBe(2);
    r.destruir();
  });
  it('limita campos e rastros mesmo em lotação e oculta fora da câmera sem explosão',()=>{
    const {cena,r,s,e,alvo,ctx,conferir}=montar();
    const b=precisa(criarBomba(s,ctx,e,'resina','eter',alvo));
    const campo=deixarResiduo(s,e,alvo,'resina','eter');
    s.residuos=Array.from({length:140},(_,i)=>({...campo,id:10+i,presa:alvo.id}));
    s.bombas=Array.from({length:140},(_,i)=>({...b,id:300+i}));
    const n=cena.children.length;
    r.quadro(s);
    expect(conferir()).toBeGreaterThan(0);
    expect(cena.children).toHaveLength(n);
    r.quadro(s,70,[100,100,200,200]);
    expect(conferir()).toBe(0);
    r.destruir();
  });
  it.each(Object.keys(FENOMENOS))('%s tem volume no mundo e só Éter cria singularidade',id=>{
    const {r,s,e,alvo,ctx,lote,conferir}=montar();
    const hab=precisa(habilidadeDoAtor(ctx,e,id,0));
    expect(iniciarUltimateAlquimica(s,ctx,e,hab,fonteDaHabilidade(e,ctx,0,hab),alvo,[])).toBe(true);
    const u=precisa(s.ultimatesAlquimicas?.[0]);
    s.tick=Math.round(u.fim*.49);
    r.quadro(s);
    expect(conferir()).toBeGreaterThan(0);
    expect(lote('nucleo').count).toBe(eter(u)?1:0);
    expect(lote('plasma').count).toBe(eter(u)?1:0);
    r.destruir();
  });
});
