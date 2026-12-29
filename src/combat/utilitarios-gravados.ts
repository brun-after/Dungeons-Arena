import type { Alcance } from './defesa-gravada';
import { ticksDe } from '../core/tempo';
import { movimentoBloqueado, anotarDeslocamento } from './efeitos';
import { reposicionar, livreParaDeslocamento, trocarLugar, terrenoParaDeslocamento } from './efeitos-instantaneos';
import { agendar, distancia, trilhaLivre } from './pulsos-forja';
import { chamariz } from './campos-forja';
import { construirEfeito, REGISTRO_EFEITOS } from './registro-efeitos';

function luvas(a:Alcance) {
  const {j,s,m,f,linha,frente,presa,centro,marca,aplicar,guardar,cura,mover,aliados,vida}=a;
  if (f===10) aplicar(j,construirEfeito('ab_recarga',{pct:22,duracaoMs:4000}));
  else if (f===0) {
    m.punhos={f,ate:s.tick+ticksDe(4000),n:2};
  } else if (f===7 || f===9) {
    const aliado=aliados.find(e=>e!==j) ?? (f===7?j:undefined);
    if (!aliado) return false;
    if (f===9) cura(aliado,8+2*vida());
    else guardar(aliado,16,3000);
    marca([aliado]);
  } else if (f===1 || f===3 || f===14) {
    if (!linha.length) return false;
    if (f===3) {
      for (const k of [-1,0,1]) {
        const p=a.lado(k,4);
        agendar(s,j,250,f,j,0,3,{trilha:trilhaLivre(s,a.ctx,j,p,5),tipo:'borra'});
      }
    } else if (f===1) {
      for (const [n,p] of linha.slice(0,3).entries()) agendar(s,j,180*n,f,p,0,4,{tipo:'clima'});
    } else agendar(s,j,200,f,j,0,8,{trilha:linha});
  } else {
    const alvos=([4,12,15].includes(f)?a.inimigos.filter(e=>distancia(e,centro)<=2):frente).slice(0,[5,11,13].includes(f)?1:3);
    if (!alvos.length) return false;
    marca(alvos);
    for (const e of alvos) {
      if (f===6 || f===13) aplicar(e,construirEfeito('enraizado',{duracaoMs:900}));
      else if (f===2 || f===11) mover(e,j,true,2);
      else if (f===5) mover(e,j,false,3);
      else mover(e,centro,true,2);
      if (f===13) agendar(s,j,500,13,e,1,0,{tipo:'luz'});
      if (f===4 || f===12) a.dano(e,6);
    }
    if (f===8 && presa?.ia) chamariz(a.c,j,centro,2200,false);
  }
  marca([j]);
  return true;
}

function acessorio(a:Alcance,anel:boolean) {
  const {c,j,s,ctx,f,aliados,inimigos,linha,lado,presa,centro,marca,aplicar,guardar,cura,dano,limpar,mover,barreira,vida}=a;
  const grupo=aliados.slice(0,3);
  const proximo=grupo[0]??j;
  if (!anel) {
    if (f===4) return barreira(3,4000,[-1,0,1].map(k=>lado(k)));
    if (f===5 || f===10) {
      agendar(s,j,0,f,j,f===5?1:3,0,{tipo:'ponte',...(f===5?{trilha:[a.ponto(j),...linha]}:{})});
      if (f===10) for (const e of inimigos.filter(e=>distancia(j,e)<=3)) aplicar(e,construirEfeito('resfriado',{pct:25,duracaoMs:2000}));
    } else if (f===13) {
      for (const [n,e] of [proximo,grupo[1]??j,grupo[2]??j].entries()) agendar(s,j,750*n,f,e,1,0,{tipo:'luz'});
    } else if (f===0 || f===11 || f===12) {
      guardar(proximo,16,f===12?5000:3500);
    } else {
      for (const e of grupo) {
        if (f===7 || f===8) limpar(e,f===7?['queimando','envenenado','cego']:['aterrorizado','confuso']);
        if (f===3) limpar(e,['envenenado']);
        if (f===7 || f===9 || (f===14 && e.hp<e.hpMax)) cura(e,6);
        else guardar(e,8);
      }
    }
    marca(grupo);
    return true;
  }
  if (f===7 || f===9) {
    const valor=f===9?9+vida():10;
    for (const e of aliados.slice(0,2)) guardar(e,valor);
    marca(aliados.slice(0,2));
  } else if (f===10) {
    const b=j.efeitos.find(e=>REGISTRO_EFEITOS[e.tipo].positivo && e.ateTick>s.tick && ['escudo','acelerado','escudo_acumulado'].includes(e.tipo));
    if (!b) return false;
    b.ateTick+=ticksDe(2000);
  } else if (f===11) {
    if (!presa?.ia || presa.bolsa || presa.arquetipo==='boss' || presa.invocacao || movimentoBloqueado(j,s.tick) || j.movimentoClasse?.modo ||
       !terrenoParaDeslocamento(s,ctx,j,presa.x,presa.y) || !terrenoParaDeslocamento(s,ctx,presa,j.x,j.y)) return false;
    const anterior=a.ponto(j);
    if (!trocarLugar(j,presa)) return false;
    anotarDeslocamento(c.out,s.tick,j,anterior.x,anterior.y,j,'troca',ctx);
    anotarDeslocamento(c.out,s.tick,presa,centro.x,centro.y,j,'troca',ctx);
  } else if (f===1 || f===4 || f===15) {
    if (f===15) agendar(s,j,600,f,j,0,10,{trilha:linha});
    else for (const k of [-1,1]) for (const l of [-1,1]) {
      const p={x:j.x+k*3,y:j.y+l*3};
      const trilha=trilhaLivre(s,ctx,j,p,4);
      agendar(s,j,1000,f,j,0,6,{trilha,...(f===1?{tipo:'clima' as const}:{})});
      marca(trilha);
    }
  } else if (f===2 || f===5) {
    for (const e of inimigos.slice(0,5)) mover(e,f===2?j:centro,f===5,2);
  } else {
    if (!inimigos.length) return false;
    const alvos=inimigos.slice(0,f===12?2:3);
    for (let k=0;k<3;k++) {
      const e=f===6?presa:alvos[k%alvos.length];
      if (!e) continue;
      if (f===13 && k===0) { dano(e,3); cura(j,3); }
      else agendar(s,j,k*(f===14?2000:450),f,e,0,4,{alvo:e.id,...(f===3?{tipo:'borra' as const}:{})});
    }
  }
  marca([centro]);
  return true;
}

export function poderUtilitario(a:Alcance,slot:number) {
  const {c,s,ctx,j,f,m,linha,marca,frente,aliados,barreira,limpar,mover,aplicar,guardar,ponto,livre,lado}=a;
  if (slot===4) return luvas(a);
  if (slot>=8) return acessorio(a,slot===8);
  const inicio=ponto(j);
  const saltar=(alcance:number)=>{
    if (movimentoBloqueado(j,s.tick) || j.movimentoClasse?.modo) return false;
    const rumo=slot===5 && f===10?m.caminho?.at(-3):slot===7 && f===7?aliados.find(e=>e!==j):a.presa && [3,6,9,15].includes(f)?a.presa:undefined;
    const trajeto=rumo?trilhaLivre(s,ctx,j,rumo,alcance):linha.slice(0,alcance);
    const p=trajeto.filter(q=>livreParaDeslocamento(s,ctx,j,q.x,q.y)).at(-1);
    if (!p) return false;
    reposicionar(j,p.x,p.y);
    anotarDeslocamento(c.out,s.tick,j,inicio.x,inicio.y,j,'avanco',ctx);
    marca([inicio,...trajeto]);
    return true;
  };
  const caminho=(tipo:'clima'|'ponte'|'luz'|'borra'|'reliquia'|'eco')=>{
    for (const [n,p] of linha.slice(0,5).entries()) agendar(s,j,n*180,f,p,0,tipo==='clima'||tipo==='borra'?3:0,{tipo});
  };
  if (f===8 && slot!==6) {
    let criou=false;
    for (const k of slot===5?[-1,1]:[-1,0,1]) {
      const p=lado(k,2);
      if (livre(p) && chamariz(c,j,p,3000,false)) criou=true;
    }
    return criou;
  }
  if (slot===5) {
    if (f===4 || f===7) {
      for (const e of aliados.slice(0,3)) guardar(e,7,4000);
      if (f===7) for (const e of frente.slice(0,4)) mover(e);
    } else if (f===5 || f===12) {
      for (const e of a.inimigos.filter(e=>distancia(j,e)<=2)) {
        mover(e);
        aplicar(e,construirEfeito('resfriado',{pct:18,duracaoMs:1200}));
      }
    } else if (f===13) {
      for (const e of frente.slice(0,3)) aplicar(e,construirEfeito('enraizado',{duracaoMs:900}));
    } else {
      if (!saltar(4)) return false;
      if (f<=3) caminho(f===3?'borra':'clima');
      if (f===9) limpar(j,['sangrando']);
    }
  } else if (slot===6) {
    if (f===3) {
      for (const [n,p] of linha.slice(0,4).entries()) agendar(s,j,500*n,f,p,1,3,{tipo:'borra'});
    } else if (f===6) caminho('eco');
    else if (f===7) caminho('reliquia');
    else if (f===8) {
      for (const e of a.inimigos) if (e.ia && e.arquetipo!=='boss' && distancia(j,e)<=2) aplicar(e,construirEfeito('confuso',{duracaoMs:1200}));
    } else if (f===13) caminho('luz');
    else if (f===1 || f===14) caminho('ponte');
    else if (f===0) m.trilhaFogo=s.tick+ticksDe(4000);
    else {
      if (!saltar(f===5?3:4)) return false;
      if (f===2) caminho('clima');
      if (f===12) agendar(s,j,0,12,j,1,6);
      if (f===15) for (const p of linha.slice(0,4)) agendar(s,j,700,f,p,0,4);
    }
  } else if (f===1 || f===13 || f===15) {
    if (!barreira(3,4000,[-1,0,1].map(k=>lado(k)))) return false;
  } else if (f===2) {
    for (const ms of [500,1500]) agendar(s,j,ms,f,j,2,5,{tipo:'clima'});
  } else if (f===3) agendar(s,j,300,f,j,3,3,{tipo:'borra'});
  else if (f===9) {
    for (const e of frente.slice(0,3)) { a.dano(e,4); a.cura(j,2); }
  } else if (f===10) {
    if (!chamariz(c,j,m.caminho?.at(-2)??j,2400,false)) return false;
    agendar(s,j,550,f,j,0,4,{trilha:linha});
  } else if (f===11) caminho('ponte');
  else {
    if (!saltar(f===5?6:5)) return false;
    if (f===0) agendar(s,j,100,0,j,2,4,{tipo:'clima'});
    if (f===4 || f===12) for (const e of a.inimigos) if (distancia(j,e)<=2) mover(e);
    if (f===6) chamariz(c,j,inicio,3000,false);
    if (f===7) guardar(j,9);
  }
  marca([inicio,j]);
  return true;
}
