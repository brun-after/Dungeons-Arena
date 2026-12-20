import { describe, expect, it } from 'vitest';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { criarBomba } from '../../src/combat/alquimista/bombas';
import { explosao } from '../../src/combat/alquimista/impactos';
import { recolherDestrocos } from '../../src/combat/telecinese';
import { inicioDaVolta } from '../../src/world/reconstrucao';
import { novoObjeto } from '../../src/world/objeto-novo';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { deixarResiduo, processarCampos } from '../../src/combat/alquimista/campos';
import { capturar } from '../../src/combat/alquimista/marcos';
import { idFormula } from '../../src/combat/alquimista/tipos';
import { iniciarUltimateAlquimica, processarUltimatesAlquimicas } from '../../src/combat/alquimista/ultimates';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { lancarProjetil } from '../../src/combat/projeteis';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { fatorDoGolpe } from '../../src/modos/dificuldade';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v: T | undefined | null): T {
  if (v == null) throw Error('Componente de teste ausente');
  return v;
}

function cena() {
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const s = criarEstado({semente:17,faseId:'teste'});
  s.tick = 5;
  const j = comKit(criarJogador(obter(ctx.conteudo.classes.get('alquimista')),'j',2,5,ctx.balance),[idFormula('eter'),idFormula('fulminato')]);
  const atirador = criarInimigo(obter(ctx.conteudo.presets.get('boneco')),'a',8,5,ctx.balance);
  s.entidades.push(j,atirador);
  const foco = { x:5, y:5 };
  function pedras(destrocos: number) {
    s.objetos.push({ x:4,y:3,destrocos,objetoId:'p',tipo:'quebravel',abertoTick:1,
      valor:0,modo:'abs',geracao:0,itemId:null,efeito:null,itens:[],ouro:0,chave:null,abridorId:null,ref:null });
  }
  function tiro() {
    const h = obter(habilidadeDoAtor(ctx,j,'tiro',s.tick));
    lancarProjetil(s,atirador,h,s.projeteis.length,fonteDaHabilidade(j,ctx,s.tick,h),j,[]);
    return Object.assign(obter(s.projeteis.at(-1)),{x:7.625,y:5.125});
  }
  const bomba = () => Object.assign(obter(criarBomba(s,ctx,j,'fulminato',undefined,foco)),{x:3.625,y:6.125});
  return {ctx,s,j,foco,pedras,tiro,bomba};
}

describe('Origens materiais da atração de Éter',()=>{
  it('o Éter puxa escombros recém-quebrados e só causa dano extra em quem atravessa a trajetória',()=>{
    const {ctx,s,j,foco}=cena();
    const inimigo=obter(s.entidades[1]);
    const aliado=criarJogador(obter(ctx.conteudo.classes.get('guerreiro')),'g',7,5,ctx.balance);
    aliado.equipe=j.equipe;
    s.entidades.push(aliado);
    const vida=aliado.hp;
    const antes=inimigo.hp;
    const r=deixarResiduo(s,j,foco,'eter');
    const eventos:EventoSimulacao[]=[];
    const pilha=novoObjeto('q','quebravel',9,5,{ref:'barril',abertoTick:1,destrocos:5});
    s.objetos.push(pilha);
    processarCampos(s,ctx,eventos);
    expect(r.detritos).toBe(5);
    expect(pilha.destrocos).toBe(0);
    // O segundo jogador ativa a escala de vida dos inimigos da campanha cooperativa.
    expect(antes-inimigo.hp).toBe(Math.round(ctx.balance.tatica.colisaoDano/2 * fatorDoGolpe(s,ctx,j,inimigo)));
    expect(aliado.hp).toBe(vida);
    expect(r.choquesDePedra).toEqual([inimigo.id,inimigo.id]);
    expect(clonarEstado(s).residuos?.[0]?.choquesDePedra).not.toBe(r.choquesDePedra);
    const depois=inimigo.hp;
    s.tick+=12;
    s.objetos.push(novoObjeto('q2','quebravel',9,5,{abertoTick:1,destrocos:4}));
    processarCampos(s,ctx,eventos);
    expect(r.detritos).toBe(6);
    expect(inimigo.hp).toBe(depois);
  });

  it('a ultimate do Éter causa um choque por pedra no trajeto e preserva o limite de massa',()=>{
    const {ctx,s,j,foco}=cena();
    const inimigo=obter(s.entidades[1]), antes=inimigo.hp;
    const eventos:EventoSimulacao[]=[];
    s.objetos.push(novoObjeto('p','quebravel',9,5,{abertoTick:1,destrocos:10}));
    const h=obter(habilidadeDoAtor(ctx,j,'ult_prisma_condensado',s.tick));
    iniciarUltimateAlquimica(s,ctx,j,h,fonteDaHabilidade(j,ctx,s.tick,h),foco,eventos);
    s.tick+=21;
    processarUltimatesAlquimicas(s,ctx,eventos);
    expect(s.ultimatesAlquimicas?.[0]?.detritos).toBe(8);
    expect(s.objetos[0]?.destrocos).toBe(2);
    expect(antes-inimigo.hp).toBe(ctx.balance.tatica.colisaoDano/2);
    expect(eventos.some(ev=>ev.t==='efeitoAplicado' && ev.habilidadeId===h.id && ev.tipo==='dano_direto')).toBe(true);
  });

  it.each(['fulminato','cristal'] as const)('%s projeta uma peça, fere no caminho e permite recolher no destino',a=>{
    const {ctx,s,j,foco}=cena();
    const inimigo=obter(s.entidades[1]), antes=inimigo.hp;
    const pilha=novoObjeto('p','quebravel',6,5,{ref:'vaso',abertoTick:1,destrocos:1});
    s.objetos.push(pilha);
    explosao(s,ctx,j,foco,{a},1.5,1,[]);
    expect(antes-inimigo.hp).toBe(ctx.balance.tatica.colisaoDano/4);
    expect(pilha.destrocos).toBe(0);
    expect(s.objetos.filter(o=>o.tipo==='destrocos')).toMatchObject([{x:8,y:5,ref:'vaso',destrocos:1}]);
    s.tick+=21;
    expect(recolherDestrocos(s,ctx,j,foco,'telecinese_lanca',{minimo:1,limite:1})).toMatchObject([
      {x:8,y:5,forma:'vaso',quantidade:1,expiraEm:inicioDaVolta(pilha)}
    ]);
  });

  it('a parede impede a dispersão e a atração de uma pilha atrás dela',()=>{
    const {ctx,s,j,foco}=cena();
    const mapa=SALA_ABERTA.slice();
    mapa[5]='#......#...#';
    const fechado={...ctx,fase:faseDeTexto(mapa)};
    const p=novoObjeto('p','quebravel',6,5,{abertoTick:1,destrocos:1});
    s.objetos.push(p);
    explosao(s,fechado,j,foco,{a:'fulminato'},1.5,1,[]);
    expect(p.destrocos).toBe(1);
    p.x=8;
    const r=deixarResiduo(s,j,foco,'eter');
    processarCampos(s,fechado,[]);
    expect(r.detritos).toBeUndefined();
    expect(p.destrocos).toBe(1);
  });
  it('o campo conserva as posições de entrada e não reinicia o rastro durante o mesmo desvio',()=>{
    const {ctx,s,j,foco,pedras,tiro,bomba} = cena();
    pedras(2);
    const p = tiro();
    const b = bomba();
    const r = deixarResiduo(s,j,foco,'eter');
    capturar(s,ctx,j,r,b);
    processarCampos(s,ctx,[]);
    expect(r.capturasVisuais).toEqual([
      {x:4,y:3,tick:5,tipo:'pedra'},
      {x:4,y:3,tick:5,tipo:'pedra'},
      {x:3.625,y:6.125,tick:5,tipo:'bomba',id:b.id},
      {x:7.625,y:5.125,tick:5,tipo:'tiro',id:p.id}
    ]);
    const copia = obter(clonarEstado(s).residuos?.[0]);
    expect(copia.capturasVisuais).toEqual(r.capturasVisuais);
    expect(copia.capturasVisuais?.[0]).not.toBe(r.capturasVisuais?.[0]);
    expect(copia.desviosVisuais).not.toBe(r.desviosVisuais);
    p.x = 7.25;
    b.x = 4.25;
    for (let i=1;i<=36;i++) {
      s.tick++;
      processarCampos(s,ctx,[]);
      if (i===32) expect(r.capturasVisuais).toEqual(copia.capturasVisuais);
      if (i>=33) expect(r.capturasVisuais).toBeUndefined();
    }
    expect(copia.capturasVisuais).toHaveLength(4);
    expect(s.projeteis).toContain(p);
    expect(s.bombas).toContain(b);
  });

  it('o limite de dezoito rastros não retira tiros nem inclui uma carga presa',()=>{
    const {ctx,s,j,foco,tiro,bomba} = cena();
    bomba().fixada=true;
    for (let i=0;i<25;i++) tiro();
    const r = deixarResiduo(s,j,foco,'eter');
    processarCampos(s,ctx,[]);
    expect(r.capturasVisuais).toHaveLength(18);
    expect(r.capturasVisuais?.every(c=>c.tipo==='tiro')).toBe(true);
    expect(s.projeteis).toHaveLength(25);
  });

  it('o núcleo registra uma vez cada material consumido e a origem anterior à órbita das cargas',()=>{
    const {ctx,s,j,foco,pedras,tiro,bomba} = cena();
    pedras(10);
    for (let i=0;i<7;i++) tiro();
    const cargas = Array.from({length:4},bomba);
    const h = obter(habilidadeDoAtor(ctx,j,'ult_prisma_condensado',s.tick));
    iniciarUltimateAlquimica(s,ctx,j,h,fonteDaHabilidade(j,ctx,s.tick,h),foco,[]);
    const u = obter(s.ultimatesAlquimicas?.[0]);
    processarUltimatesAlquimicas(s,ctx,[]);
    expect(u.capturasVisuais).toBeUndefined();
    s.tick+=21;
    processarUltimatesAlquimicas(s,ctx,[]);
    expect(u.capturasVisuais).toHaveLength(18);
    expect(u.capturasVisuais?.filter(c=>c.tipo==='pedra')).toHaveLength(8);
    expect(u.capturasVisuais?.filter(c=>c.tipo==='tiro')).toEqual(Array.from({length:6},()=>({x:7.625,y:5.125,tick:s.tick,tipo:'tiro'})));
    expect(u.capturasVisuais?.filter(c=>c.tipo==='bomba')).toEqual(cargas.map(b=>({x:3.625,y:6.125,tick:s.tick,tipo:'bomba',id:b.id})));
    expect(s.objetos[0]?.destrocos).toBe(2);
    expect(s.projeteis).toHaveLength(1);
    const copia = obter(clonarEstado(s).ultimatesAlquimicas?.[0]);
    expect(copia.capturasVisuais?.[0]).not.toBe(u.capturasVisuais?.[0]);
    s.tick+=33;
    processarUltimatesAlquimicas(s,ctx,[]);
    expect(u.capturasVisuais).toBeUndefined();
    expect(copia.capturasVisuais).toHaveLength(18);
  });
});
