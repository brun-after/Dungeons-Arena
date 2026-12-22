import { Graphics } from 'pixi.js';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { criarBomba } from '../../src/combat/alquimista/bombas';
import { registrarTracao } from '../../src/combat/alquimista/tracao';
import { criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { CorpoEmMovimento } from '../../src/render/movimento/corpo-movimento';
import { topoDosRotulosEmVoo } from '../../src/render/movimento-visual';
import { desenharRetorta } from '../../src/render/vfx/ultimates/retorta2d';
import { Retorta3d } from '../../src/render/vfx/ultimates/retorta3d';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
function montar() {
  const s = criarEstado({semente:12, faseId:ctx.fase.id});
  const classe = ctx.conteudo.classes.get('alquimista'), preset = ctx.conteudo.presets.get('boneco');
  if (!classe || !preset) throw Error('Faltam os modelos da cena');
  const j = criarJogador(classe,'j',4,5,ctx.balance);
  const o = criarInimigo(preset,'o',6,5,ctx.balance);
  s.entidades.push(j,o);
  const c = {id:3, donoId:j.id, x:4, y:5, raio:2, alcance:5, desdeTick:0, ateTick:360, impulsoTick:0};
  const cena = new THREE.Scene(), r = new Retorta3d(cena,()=>0);
  const lote = (nome:string) => {
    const mesh = cena.getObjectByName('retorta-'+nome);
    if (!(mesh instanceof THREE.InstancedMesh)) throw Error('Lote ausente');
    return mesh as THREE.InstancedMesh;
  };
  return {s,j,o,c,r,lote};
}

describe('Trampolim do Alquimista',()=>{
  it('solta um frasco, expande o gel até a borda da área e comprime a cada novo contato',()=>{
    const {s,c,r,lote}=montar();
    s.trampolins=[c];
    const frasco=lote('fulminato'), gel=lote('gel'), onda=lote('onda');
    r.quadro(s);
    expect(frasco.count).toBe(1);
    const de=frasco.instanceMatrix.array[13] ?? 0;
    s.tick=5;
    r.quadro(s);
    expect(frasco.instanceMatrix.array[13]).toBeLessThan(de);
    s.tick=24;
    r.quadro(s);
    expect(frasco.count).toBe(0);
    expect(gel.count).toBe(1);
    expect(gel.instanceMatrix.array[0]).toBeCloseTo(c.raio);
    c.impulsoTick=s.tick=36;
    r.quadro(s);
    const baixo=gel.instanceMatrix.array[5] ?? 0;
    s.tick+=8;
    r.quadro(s);
    expect(gel.instanceMatrix.array[5]).toBeGreaterThan(baixo);
    expect(onda.count).toBe(2);
    r.quadro(s,undefined,undefined,undefined,undefined,true);
    expect(onda.count).toBe(1);
    expect(gel.count).toBe(1);
    r.quadro(s,undefined,[20,20,35,35]);
    expect(gel.count).toBe(0);
    s.tick=c.ateTick;
    r.quadro(s);
    expect(gel.count+onda.count+frasco.count).toBe(0);
    r.destruir();
  });

  it('eleva corpos e rótulos pela fase do salto mesmo sem evento ou distância horizontal',()=>{
    const {s,j,o,c,r,lote}=montar();
    s.trampolins=[c];
    const corpo=(reduzido:boolean)=>new CorpoEmMovimento({tipoDe:()=>null,posicao:e=>e,reduzido:()=>reduzido});
    const normal=corpo(false), suave=corpo(true);
    for (const e of [j,o]) {
      e.movimentoClasse={ativo:'',cargas:{},modo:{tipo:'salto',id:'vestir_filo',trampolim:c.id,desdeTick:36,
        saltoAteTick:72,partidaX:e.x,partidaY:e.y,x:e.x,y:e.y,velocidade:0}};
      s.tick=36;
      expect(normal.ajuste(e,0,s)?.alturaPx).toBe(0);
      s.tick=54;
      const h=normal.ajuste(e,0,s)?.alturaPx ?? 0;
      expect(h).toBeGreaterThan(40);
      expect(topoDosRotulosEmVoo(e,-30,h)).toBe(-30-h);
      expect(suave.ajuste(e,0,s)?.alturaPx).toBeLessThan(h);
      s.tick=72;
      expect(normal.ajuste(e,0,s)?.alturaPx).toBe(0);
    }
    c.impulsoTick=36;
    s.tick=43;
    r.quadro(s);
    expect(lote('gota').count).toBe(12);
    r.quadro(s,undefined,undefined,undefined,undefined,true);
    expect(lote('gota').count).toBe(0);
    r.destruir();
  });

  it('projeta o frasco e a borda no 2D, sem efeito duplicado sobre o 3D',()=>{
    const {s,c,r}=montar();
    s.trampolins=[c];
    const g=new Graphics(), proj=vi.fn((x:number,y:number)=>({x,y}));
    const frasco=vi.spyOn(g,'poly');
    desenharRetorta(g,s,proj,0,true,false);
    expect(proj).not.toHaveBeenCalled();
    desenharRetorta(g,s,proj,0,false,false);
    expect(frasco).toHaveBeenCalled();
    frasco.mockClear();
    desenharRetorta(g.clear(),s,proj,0,false,true);
    expect(frasco).not.toHaveBeenCalled();
    expect(proj).toHaveBeenCalledWith(c.x+c.raio,c.y);
    g.destroy();
    r.destruir();
  });
});

it('o frasco acompanha a tração do inimigo nas duas cenas, sem arrastar o de transporte',()=>{
  const {s,j,o,r,lote}=montar();
  const b=criarBomba(s,ctx,j,'resina',undefined,o);
  if (!b) throw Error('Faltou a Resina');
  b.presa=o.id;
  b.x=o.x;
  b.y=o.y;
  registrarTracao(o,0,{x:2,y:5},j,10);
  s.tick=5;
  const g=new Graphics(), proj=vi.fn((x:number,y:number)=>({x,y}));
  for(const transportada of [false,true]) {
    b.transportada=transportada;
    const x=transportada ? o.x : 4;
    r.quadro(s);
    expect(lote('resina').instanceMatrix.array[12]).toBeCloseTo(x+.5+.34);
    proj.mockClear();
    desenharRetorta(g.clear(),s,proj,0,false,false);
    expect(proj).toHaveBeenCalledWith(x,o.y);
  }
  g.destroy();
  r.destruir();
});
