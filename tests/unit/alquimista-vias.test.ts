import { tempoDePreparo } from '../../src/combat/preparo';
import { describe, expect, it } from 'vitest';
import { criarEstado, type Projetil } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { clonarEntidade } from '../../src/entities/entidade';
import { criarJogador, criarInimigo } from '../../src/entities/fabrica';
import { habilidadeDoAtor } from '../../src/combat/perfil';
import { lancarEstilo } from '../../src/combat/subclasses';
import { impactoTecnica, lancarTecnica, processarTecnicas, usarTecnica } from '../../src/combat/tecnicas';
import { subclasseDe } from '../../src/progression/subclasses';
import { deixarResiduo } from '../../src/combat/alquimista/campos';
import { criarBomba } from '../../src/combat/alquimista/bombas';
import { beber, processarCorpo } from '../../src/combat/alquimista/corpo';
import { ticksDe } from '../../src/core/tempo';
import { idFormula, type Formula } from '../../src/combat/alquimista/tipos';
import { armarBombaDaVia, colisaoDaVia, detonacaoDaVia, direcaoDaVia, fimDaVia, propulsaoDaVia, usoDaVia } from '../../src/combat/alquimista/vias';
import { comKit, CONTEUDO, contexto, faseDeTexto, SALA_ABERTA } from '../apoio/fases';

const ctx = contexto(faseDeTexto(SALA_ABERTA));
const bases = { prismatico:'inteligencia', hermetico:'sabedoria', artifice:'carisma', condensador:'vontade', andarilho_de_prata:'destreza' } as const;
type Via = keyof typeof bases;
function exigir<T>(v: T | null | undefined): T {
  if (!v) throw Error('Fixture ausente');
  return v;
}

function luta(via: Via, segunda?: Via) {
  const s = criarEstado({ semente: 37, faseId: 'teste' });
  const a = idFormula('resina'), b = idFormula('eter');
  const e = comKit(criarJogador(exigir(CONTEUDO.classes.get('alquimista')), 'j', 3, 5, ctx.balance), [a,b,'seta_arcana']);
  const alvo = criarInimigo(exigir(CONTEUDO.presets.get('boneco')),'a',5,5,ctx.balance);
  alvo.hp = alvo.hpMax = 10000;
  s.entidades.push(e,alvo);
  e.alvoSelecionado=alvo.id;
  const bolsa = exigir(e.bolsa);
  bolsa.atributosBase = { vontade:10, inteligencia:10, destreza:10, constituicao:10, sabedoria:10, carisma:10 };
  if (segunda) {
    bolsa.atributosBase[bases[via]]=82;
    bolsa.atributosBase[bases[segunda]]=82;
  } else {
    const estilo = exigir(CONTEUDO.estilos.get('alquimista')?.find(o=>o.id===via));
    for (const chave of Object.keys(estilo.pesos) as (keyof typeof bolsa.atributosBase)[]) bolsa.atributosBase[chave]=100;
  }
  e.atributos = { ...bolsa.atributosBase };
  const sub = exigir(subclasseDe(ctx,e));
  const out: EventoSimulacao[]=[];
  const h=exigir(habilidadeDoAtor(ctx,e,'seta_arcana'));
  const u = { estado:s,ctx,e,saida:out,acaoId:1 };
  const usar = (bebida=false,mistura=true) => {
    const f: Formula|undefined = mistura ? 'eter' : undefined;
    if (usoDaVia(s,ctx,e,'resina',f,alvo,undefined,bebida,out)) return;
    if (bebida) beber(s,ctx,e,'resina',f,out);
    else armarBombaDaVia(e,exigir(criarBomba(s,ctx,e,'resina',f,alvo)));
  };
  const andar = () => { s.tick++; processarTecnicas(s,ctx,out,()=>false); };
  const ativar = () => { usarTecnica(s,ctx,e,out,segunda ? 'hibrido':'principal'); };
  const variante = () => {
    usarTecnica(s,ctx,e,out,'variante',h.id);
    const l = lancarTecnica(u,h,[],alvo);
    impactoTecnica(u,alvo,h,4,false,l.variante);
  };
  const mover = () => {
    const de = { x:e.x,y:e.y };
    e.x=e.px=2;
    propulsaoDaVia(s,ctx,e,de,out);
  };
  const tiro = () => {
    const p: Projetil = { id:21,acaoId:720,donoId:alvo.id,equipeDono:alvo.equipe,habilidadeId:h.id,chave:h.chave,
      x:e.x,y:e.y,dirX:-1,dirY:0,restante:10,velocidade:8,bonusAtributo:0,carisma:10,multRolagem:1,
      potencia:1,multDano:1,multCura:1,atravessa:false,atingidos:[] };
    s.projeteis.push(p);
    return p;
  };
  return { s,e,alvo,out,h,u,usar,ativar,andar,variante,mover,tiro,sub };
}

describe('Técnicas e variantes da Retorta',()=>{
  it('Volátil acelera o preparo sem encurtar a ultimate',()=>{
    const {e,sub}=luta('andarilho_de_prata');
    expect(sub.grau).toBeGreaterThanOrEqual(45);
    const h=exigir(habilidadeDoAtor(ctx,e,idFormula('eter')));
    expect(tempoDePreparo(ctx,e,h,1,false,1)).toBeCloseTo(tempoDePreparo(ctx,e,h,1,false)*0.85);
    expect(tempoDePreparo(ctx,e,h,1,true,1)).toBe(tempoDePreparo(ctx,e,h,1,true));
  });
  it('a variante da segunda fórmula também vale para um arremesso misto',()=>{
    const {s,e,out,usar}=luta('artifice');
    usarTecnica(s,ctx,e,out,'variante',idFormula('eter'));
    usar();
    expect(s.bombas).toHaveLength(1);
    expect(e.tecnica?.retorta?.guarda?.acompanhar).toBe(e.id);
  });

  it('arma o Pavio, lança cascalho atrás do alvo e dispara a variante uma única vez',()=>{
    const {s,e,alvo,out,usar,ativar,variante}=luta('prismatico');
    ativar(); usar();
    const b=exigir(s.bombas?.[0]);
    expect(e.tecnica?.retorta?.armou).toBe(b.id);
    b.x=alvo.x;
    colisaoDaVia(s,ctx,e,b,out);
    expect(e.tecnica?.retorta?.armou).toBeUndefined();
    expect(e.recursoEstilo?.cargas).toBe(1);
    variante();
    expect(e.tecnica?.retorta?.acaoDorsal).toBe(1);
    expect(out.filter(f=>f.t==='faseLancada')).toHaveLength(2);
  });

  it('Metabolismo Duplo mantém as duas fórmulas puras e a casca intercepta um único tiro',()=>{
    const {s,e,usar,ativar,andar,variante,tiro}=luta('hermetico');
    ativar(); usar(true);
    expect(e.retorta?.mutacoes?.map(m=>m.a)).toEqual(['resina','eter']);
    expect(e.retorta?.mutacoes?.every(m=>!m.b)).toBe(true);
    expect(e.recursoEstilo?.cargas).toBe(1);
    variante(); tiro(); tiro(); andar(); andar();
    expect(s.projeteis).toHaveLength(1);
  });

  it('Metabolismo Duplo preserva a cura inicial do Mutagênico e regenera uma única vez por segundo',()=>{
    const {s,e,usar,ativar,out}=luta('hermetico');
    e.hpMax=1000;
    e.hp=100;
    ativar(); usar(true);
    expect(e.retorta?.mutacoes).toHaveLength(2);
    expect(e.hp).toBeGreaterThan(100);
    const antes=e.hp;
    s.tick+=ticksDe(1000);
    processarCorpo(s,ctx,out);
    expect(e.hp).toBeGreaterThan(antes);
    expect(out.filter(ev=>ev.t==='efeitoResultado' && ev.tick===s.tick && ev.cura>0)).toHaveLength(1);
  });

  it('Distribuidor assiste sozinho, o drone protege o dono e o imbuimento alcança outro aliado',()=>{
    const {s,e,alvo,out,usar,ativar,variante}=luta('artifice');
    ativar(); usar();
    expect(e.recursoEstilo?.cargas).toBe(1);
    expect(e.retorta?.imbuida).toBeUndefined();
    variante();
    expect(e.tecnica?.retorta?.guarda?.acompanhar).toBe(e.id);
    const amigos = ['a1','a2'].map(id=>criarJogador(exigir(CONTEUDO.classes.get('mago')),id,3,4,ctx.balance));
    s.entidades.push(...amigos);
    s.tick=exigir(e.tecnica).pronta;
    ativar();
    usoDaVia(s,ctx,e,'resina',undefined,alvo,amigos[0],false,out);
    expect(amigos[1]?.retorta?.imbuida?.a).toBe('resina');
  });

  it('Decantação preserva a ordem e Solvente movimenta o mesmo resíduo somente uma vez',()=>{
    const {s,e,alvo,usar,ativar,variante}=luta('condensador');
    ativar(); usar();
    expect(s.bombas?.[0]).toMatchObject({a:'resina',b:'eter',sequencia:true});
    const r = deixarResiduo(s,e,e,'oleo');
    const destino = alvo.x;
    variante();
    expect(r.movido).toBe(true);
    expect(r.x).toBe(destino);
    expect(e.recursoEstilo?.cargas).toBe(1);
  });

  it('Bocal Reversível inverte uma única propulsão e o Escape Lateral desvia o tiro',()=>{
    const {s,e,ativar,mover,andar,variante,tiro}=luta('andarilho_de_prata');
    ativar();
    expect(direcaoDaVia(e,s.tick)).toBe(-1);
    mover();
    expect(direcaoDaVia(e,s.tick)).toBe(1);
    variante();
    const p=tiro();
    andar();
    expect(p.dirY).toBe(-1);
    andar();
    expect(p.dirY).toBe(-1);
  });

  it.each(Object.keys(bases) as Via[])('a via %s inclui a descarga na ultimate e preserva o consumo futuro', via=>{
    const {s,e,out,h,u,alvo,sub}=luta(via);
    e.recursoEstilo={id:via,cargas:2,ate:800,proximo:100};
    const ult={...h,tags:['ultimate']};
    const poderes=exigir(lancarEstilo(s,ctx,e,ult,1,out));
    expect(poderes).toContain(sub.caminho.maestria);
    expect(poderes).toContain(sub.caminho.ascensao);
    lancarTecnica(u,ult,poderes,alvo);
    fimDaVia(s,ctx,e,alvo,'resina','eter',out);
    expect(e.recursoEstilo.cargas).toBe(2);
    expect(clonarEntidade(e).tecnica?.retorta).toEqual(e.tecnica?.retorta);
    expect(clonarEntidade(e).tecnica?.retorta).not.toBe(e.tecnica?.retorta);
    lancarEstilo(s,ctx,e,h,2,out);
    expect(e.recursoEstilo.cargas).toBe(0);
  });
});

describe('Dez híbridas da Retorta com o mesmo par de fórmulas',()=>{
  it('Carne de Cerco lança cascalho no primeiro contato depois de beber',()=>{
    const {e,alvo,out,ativar,usar,andar}=luta('prismatico','hermetico');
    ativar(); usar(true); alvo.x=alvo.px=e.x+1; andar(); andar();
    expect(out.filter(f=>f.t==='faseLancada')).toHaveLength(1);
    expect(e.retorta?.mutacoes).toHaveLength(1);
  });
  it('Sapador fixa uma carga no destino do próximo ataque básico',()=>{
    const {e,s,h,u,alvo,ativar}=luta('prismatico','artifice');
    ativar(); lancarTecnica(u,{...h,id:e.ataqueBasico},[],alvo);
    expect(s.bombas?.[0]).toMatchObject({fixada:true,x:alvo.x});
  });
  it('Fratura Dirigida segue a marca da comum',()=>{
    const {s,e,h,u,alvo,out,ativar,usar}=luta('prismatico','condensador');
    ativar(); lancarTecnica(u,h,[],alvo); usar();
    colisaoDaVia(s,ctx,e,exigir(s.bombas?.[0]),out);
    expect(out.some(f=>f.t==='faseLancada' && f.mira.x===alvo.x)).toBe(true);
  });
  it('Salto de Mina funciona em sala limpa e atravessa a formação',()=>{
    const {s,e,out,ativar}=luta('prismatico','andarilho_de_prata');
    ativar();
    expect(s.bombas?.[0]?.fixada).toBe(true);
    detonacaoDaVia(s,ctx,e,out);
    expect(e.x).toBeGreaterThan(3);
  });
  it('Simbiose protege o próprio corpo quando o aliado não existe',()=>{
    const {e,ativar,usar}=luta('hermetico','artifice');
    ativar(); usar(true);
    expect(e.tecnica?.retorta?.guarda?.acompanhar).toBe(e.id);
  });
  it('Antídoto Reverso aproveita uma bebida sem condição removível',()=>{
    const {e,s,out,alvo,ativar,usar}=luta('hermetico','condensador');
    beber(s,ctx,e,'resina',undefined,out);
    ativar(); usar();
    expect(alvo.efeitos.some(f=>f.tipo==='resfriado')).toBe(true);
  });
  it('Exalação aplica a propriedade da bebida a quem cruzar a passagem',()=>{
    const {e,ativar,usar,mover}=luta('hermetico','andarilho_de_prata');
    ativar(); usar(true); mover();
    expect(e.tecnica?.retorta?.esteira?.formula).toBe('resina');
  });
  it('Ampola Bipartida envia apenas a segunda fórmula no frasco ofensivo',()=>{
    const {e,s,ativar,usar}=luta('artifice','condensador');
    ativar(); usar();
    expect(s.bombas?.[0]?.a).toBe('eter');
    expect(s.bombas?.[0]?.b).toBeUndefined();
    expect(e.retorta?.imbuida).toBeUndefined();
  });
  it('Turbina de Escolta intercepta o tiro sem mover o aliado',()=>{
    const {s,ativar,mover,andar,tiro}=luta('artifice','andarilho_de_prata');
    ativar(); mover(); tiro(); andar();
    expect(s.projeteis).toHaveLength(0);
  });
  it('Destilação a Vapor consome uma gota atrás do Alquimista',()=>{
    const {s,e,alvo,ativar,mover}=luta('condensador','andarilho_de_prata');
    const r = deixarResiduo(s,e,alvo,'resina');
    ativar(); mover();
    expect(s.residuos).not.toContain(r);
    expect(alvo.efeitos.some(f=>f.tipo==='resfriado')).toBe(true);
  });
});
