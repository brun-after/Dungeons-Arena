import { describe, expect, it } from 'vitest';
import { BotDeDuelo } from '../../src/bench/bot-duelo';
import { singularidadeNoNivel } from '../../src/combat/alquimista/alcance';
import { pulsoDeAtracao } from '../../src/combat/alquimista/ultimates-eter';
import { pedirFormula } from '../../src/combat/alquimista/comandos';
import { idFormula } from '../../src/combat/alquimista/tipos';
import { fonteDaHabilidade } from '../../src/combat/acao';
import { criarBomba } from '../../src/combat/alquimista/bombas';
import { eter, FENOMENOS } from '../../src/combat/alquimista/ultimates-tipos';
import { iniciarUltimateAlquimica, processarUltimatesAlquimicas } from '../../src/combat/alquimista/ultimates';
import { ultimateDe } from '../../src/combat/ultimate-do-par';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { lancarProjetil } from '../../src/combat/projeteis';
import { clonarEstado, criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { posicionar } from '../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { novoObjeto } from '../../src/world/objetos';
import { contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

function obter<T>(v:T|undefined|null):T {
  if (v == null) throw new Error('Dado ausente no catálogo de teste');
  return v;
}

function cena(mapa = SALA_ABERTA) {
  const ctx = contexto(faseDeTexto(mapa));
  const estado = criarEstado({ semente:7, faseId:'teste' });
  const jogador = (id:string) => criarJogador(obter(ctx.conteudo.classes.get('alquimista')),id,2,5,ctx.balance);
  const inimigo = (id:string,x=5,y=5) => criarInimigo(obter(ctx.conteudo.presets.get('boneco')),id,x,y,ctx.balance);
  const e = jogador('a');
  const saida:EventoSimulacao[] = [];
  estado.entidades.push(e);
  function usar(id:string,ator=e,mira={x:5,y:5}) {
    const par = obter(ctx.conteudo.ultimates.get(id)?.par);
    const bolsa = obter(ator.bolsa);
    for(const [a,b] of [par,[par[1],par[0]]]) {
      bolsa.barra[0]=obter(a); bolsa.barra[1]=obter(b);
      expect(ultimateDe(ctx,ator)?.id).toBe(id);
    }
    const hab = obter(habilidadeDoAtor(ctx,ator,id,estado.tick));
    expect(iniciarUltimateAlquimica(estado,ctx,ator,hab,fonteDaHabilidade(ator,ctx,estado.tick,hab),mira,saida)).toBe(true);
    return obter(estado.ultimatesAlquimicas?.at(-1));
  }
  function ate(tick:number) {
    for(;estado.tick<=tick;estado.tick++) processarUltimatesAlquimicas(estado,ctx,saida);
  }
  return {ctx,estado,e,saida,usar,ate,inimigo,jogador};
}

describe('Ultimates da manopla',()=>{
  it.each(['ult_jardim_de_cristal','ult_natureza_invertida','ult_destilado_vital'])('%s quebra no fechamento mesmo sem criatura na mira', id=>{
    const {estado,usar,ate,saida}=cena();
    estado.objetos.push(novoObjeto('barril','quebravel',5,5,{ref:'barril'}));
    const u=usar(id);
    ate(u.fim-1);
    expect(saida.some(ev=>ev.t==='quebrou')).toBe(false);
    ate(u.fim);
    expect(saida.filter(ev=>ev.t==='quebrou')).toMatchObject([{objetoId:'barril',porId:'a'}]);
  });
  it.each(Object.keys(FENOMENOS))('%s funciona nas duas ordens e termina mesmo sem alvo',id=>{
    const {e,estado,usar,ate}=cena();
    e.retorta={preparo:{a:'resina'},pressao:33};
    const u=usar(id);
    expect(eter(u)).toBe(obter(estado.ultimatesAlquimicas?.[0]).a==='eter');
    expect(!!u.hospedeiro).toBe(false);
    ate(u.fim+1);
    expect(estado.ultimatesAlquimicas).toBeUndefined();
    expect(e.retorta.preparo).toEqual({a:'resina'});
  });
  it.each(Object.keys(FENOMENOS))('%s alcança o alvo sozinho sem depender de um frasco',id=>{
    const {estado,usar,ate,inimigo,saida}=cena();
    estado.entidades.push(inimigo('alvo'));
    const u=usar(id);
    ate(u.fim+1);
    expect(saida.some(ev=>ev.t==='impacto' && ev.acaoId===u.id && ev.alvoId==='alvo')).toBe(true);
  });
  it('o buraco negro segue a presa e conserva a última posição após sua morte',()=>{
    const {estado,usar,ate,inimigo}=cena();
    const presa=inimigo('alvo');
    estado.entidades.push(presa);
    const u=usar('ult_jardim_de_cristal');
    posicionar(presa,6,4);
    ate(23);
    expect(u).toMatchObject({x:6,y:4,hospedeiro:'alvo'});
    presa.hp=0;
    posicionar(presa,8,7);
    ate(42);
    expect(u).toMatchObject({x:6,y:4});
  });
  it('os seis núcleos crescem por nível, sem saltos de raio nos ranks nem crescimento além do nível 100',()=>{
    const {e,usar}=cena();
    const ids=Object.keys(FENOMENOS).filter(id=>eter(usar(id)));
    expect(ids).toHaveLength(6);
    for(const id of ids) for(const [nivel,raio,dano] of [[1,4.225,4.225],[30,7,7],[65,7.875,7.5],[100,8.75,8],[120,8.75,8]] as const) {
      e.nivel=nivel;
      expect(usar(id)).toMatchObject({raio,raioDano:dano});
    }
    for(let n=2;n<=100;n++) {
      const delta=singularidadeNoNivel(n).raio-singularidadeNoNivel(n-1).raio;
      expect(delta).toBeCloseTo(n<=30 ? (7-4.225)/29 : .025);
    }
  });
  it('a frequência dos puxões sobe em degraus de dez níveis e fica fixada no lançamento',()=>{
    const {e,usar}=cena();
    for(let n=10;n<=100;n+=10) {
      e.nivel=n-1;
      const antes=usar('ult_jardim_de_cristal');
      e.nivel=n;
      const depois=usar('ult_jardim_de_cristal');
      expect(depois.atracaoPct).toBe(100+3*n/10);
      expect(antes.atracaoPct).toBe(97+3*n/10);
    }
    const contar=(nivel:number)=>{
      e.nivel=nivel;
      const u=usar('ult_jardim_de_cristal');
      return Array.from({length:u.fim-u.inicio},(_,i)=>i+1).filter(i=>pulsoDeAtracao(u,i)).length;
    };
    expect(contar(100)).toBeGreaterThan(contar(1));
  });
  it('o anel externo captura sem dar dano de colapso a quem permanece nele',()=>{
    const {estado,e,usar,ate,inimigo,saida}=cena();
    e.nivel=100;
    const alvo=inimigo('borda',10,8);
    alvo.arquetipo='boss';
    estado.entidades.push(alvo);
    const u=usar('ult_jardim_de_cristal',e,{x:2,y:5});
    ate(u.fim);
    expect(u.capturados).toContain(alvo.id);
    expect(saida.some(ev=>ev.t==='impacto' && ev.alvoId===alvo.id)).toBe(false);
  });
  it('o núcleo anterior prevalece no cruzamento',()=>{
    const {estado,usar,ate,inimigo,jogador}=cena();
    const outro=jogador('b');
    const alvo=inimigo('c');
    estado.entidades.push(outro,alvo);
    const u=usar('ult_jardim_de_cristal');
    const v=usar('ult_prisma_condensado',outro);
    ate(40);
    expect(Object.values(FENOMENOS)).toHaveLength(21);
    expect(u.capturados).toEqual(['c']);
    expect(v.capturados).toEqual([]);
    expect(u.raio).toBe(4.225);
  });
  it('respeita cobertura, chefes imóveis e aliados',()=>{
    const mapa=SALA_ABERTA.map((linha,i)=>i===5?'#......#...#':linha);
    const {estado,usar,ate,inimigo,jogador,saida}=cena(mapa);
    const chefe=inimigo('chefe',5,2);
    chefe.arquetipo='boss';
    const aliado=jogador('amigo');
    const protegido=inimigo('longe',9,5);
    estado.entidades.push(chefe,aliado,protegido);
    const u=usar('ult_prisma_condensado');
    ate(u.fim);
    expect(chefe).toMatchObject({x:5,y:2});
    expect(u.capturados).toEqual(['chefe']);
    expect(saida.some(ev=>ev.t==='impacto' && ev.alvoId==='chefe')).toBe(true);
    expect(saida.some(ev=>ev.t==='impacto' && ev.alvoId!=='chefe')).toBe(false);
  });
  it('reserva no máximo oito inimigos, seis tiros e quatro bombas. Ignora projéteis de ultimate e devolve as cargas',()=>{
    const {estado,ctx,e,usar,ate,inimigo}=cena();
    const atirador=inimigo('b');
    estado.entidades.push(atirador,...Array.from({length:12},(_,i)=>inimigo('m'+String(i),4+i%4,3+Math.floor(i/4))));
    const tiro=obter(habilidadeDoAtor(ctx,e,'tiro',0));
    const fonte=fonteDaHabilidade(e,ctx,0,tiro);
    for(let i=0;i<8;i++) lancarProjetil(estado,atirador,tiro,i,fonte,e,[]);
    lancarProjetil(estado,atirador,{...tiro,id:'ult_jardim_de_cristal'},10,fonte,e,[]);
    const b=obter(criarBomba(estado,ctx,e,'resina',undefined,e));
    for (let i=0;i<6;i++) estado.bombas?.push({...b,id:100+i,...(i===0&&{presa:'b'})});
    const u=usar('ult_jardim_de_cristal');
    ate(40);
    expect(u.capturados).toHaveLength(8);
    expect(u.capturados[0]).toBe('b');
    expect(u.tiros).toBe(6);
    expect(estado.projeteis).toHaveLength(3);
    expect(estado.projeteis.at(-1)?.habilidadeId).toBe('ult_jardim_de_cristal');
    expect(estado.bombas?.filter(v=>v.captura===u.id)).toHaveLength(4);
    expect(estado.bombas?.find(v=>v.presa)?.captura).toBeUndefined();
    const copia=clonarEstado(estado);
    expect(copia.ultimatesAlquimicas?.[0]).toEqual(u);
    expect(copia.ultimatesAlquimicas?.[0]?.capturados).not.toBe(u.capturados);
    ate(u.fim);
    expect(estado.bombas?.every(v=>v.captura===undefined)).toBe(true);
  });
});

describe('Comandos da manopla no bot de duelo',()=>{
  it('usa Detonar quando o frasco pousa junto do alvo, mesmo com outra fórmula preparada',()=>{
    const {ctx,estado,e,inimigo}=cena();
    const alvo=inimigo('i');
    estado.entidades.push(alvo);
    const b=obter(criarBomba(estado,ctx,e,'eter',undefined,alvo));
    e.retorta={pressao:0,preparo:{a:'resina'}};
    const bot=new BotDeDuelo(e.id,true,false,false);
    const detonar={t:'movimentoClasse',botao:2};
    expect(bot.agir(estado,ctx)).not.toContainEqual(detonar);
    estado.tick=b.chegada;
    b.x=alvo.x; b.y=alvo.y; b.vx=b.vy=0;
    expect(bot.agir(estado,ctx)).toContainEqual(detonar);
  });

  it.each([true,false])('confirma o preparo com o protocolo normal e mistura apenas contra um grupo (%s)',grupo=>{
    const {ctx,estado,e,inimigo,saida}=cena();
    const a=idFormula('resina'), b=idFormula('eter');
    const bolsa=obter(e.bolsa);
    bolsa.barra[0]=a; bolsa.barra[1]=b; e.habilidades=[a,b];
    e.mana=e.manaMax=999;
    estado.entidades.push(inimigo('i'));
    if (grupo) estado.entidades.push(inimigo('j',5,6));
    const bot=new BotDeDuelo(e.id,true,false,false);
    for (const id of grupo ? [a,b,a] : [a,a]) {
      const cmd=bot.agir(estado,ctx).find(c=>c.t==='usarHabilidade');
      expect(cmd?.id).toBe(id);
      pedirFormula(estado,ctx,e,id,'i',saida);
      estado.tick+=6;
    }
    expect(e.acao?.habilidadeId).toBe(a);
    expect(e.retorta?.preparo).toBeUndefined();
  });
});
