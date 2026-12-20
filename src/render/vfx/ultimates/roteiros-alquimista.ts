// O aviso e a ignição pertencem ao palco comum. Retorta2d/3d acompanham a posição real
// dos núcleos, cápsulas e bombas após o lançamento, inclusive quando o alvo muda de rumo.
import { FENOMENOS, type Fenomeno } from '../../../combat/alquimista/ultimates-tipos';
import { circuloNoChao, tween } from '../blocos';
import { toqueDoEstilo } from './estilo-no-circulo';
import { almas, aos, brotos, coroa, correntes, explosao, feixeLargo, fenda, giro, investida, leque, ondas, orbe } from './gestos';
import { aFrente, anel, quantas, type PalcoUltimate, type Roteiro } from './palco';

function abertura(p:PalcoUltimate): void {
  const n=quantas(p,4,7);
  const L=p.conjuraMs;
  for(let i=0;i<n;i++) {
    aos(p,i*L/n,()=>{
      const centro=p.origem();
      const a=i*2.4;
      tween(p.c,{ textura:'gota_viva', de:{x:centro.x+1.5*Math.cos(a),y:centro.y+1.5*Math.sin(a)}, para:centro,
        s:[0.6,0.3], a:[0.95,0.4], cor:i%2?p.cor:p.clara, aditivo:true, ms:340, subir:-24 });
    });
  }
  aos(p,Math.max(0,L-380),()=>{ tween(p.c,{ textura:'frasco',de:p.origem(),para:p.mira,s:[0.6,0.9],a:[1,1],
    rot:[0,6],cor:p.clara,ms:380,subir:-54 }); });
  toqueDoEstilo(p,p.mira,1.5,L);
}

function singularidade(p:PalcoUltimate,imagem:Fenomeno):void {
  const em=()=>p.mira, L=p.conjuraMs;
  const giroDe=imagem==='orbita'?'caco':imagem==='horizonte'?'rocha':imagem==='disco'?'gota_viva':'brasa';
  // A borda tem o mesmo raio da captura, antes da primeira atração.
  circuloNoChao(p.c,em,'choque',p.clara,p.raio*2,L+320,0.2);
  giro(p,L-260,em,p.raio*0.65,640,giroDe,6,1);
  const antes=anel(p.mira,p.raio,quantas(p,5,10));
  for(const a of antes) investida(p,L+90,a,p.mira,giroDe);
  if(imagem==='errante') ondas(p,L,em,p.raio*0.45,2);
  if(imagem==='disco') leque(p,L+1450,em,p.raio,0.45,'feixe',4);
  if(imagem==='supernova') for(const lado of [-1,1]) feixeLargo(p,L+1150,em,()=>aFrente(p,0,p.raio*lado,p.mira),1.2);
  if(imagem==='orbita') almas(p,L+1150,em,antes,'caco');
  if(imagem==='eclipse') coroa(p,L,em(),1,'brasa');
}

function roteiro(tipo:Fenomeno):Roteiro {
  return p=>{
    abertura(p);
    const L=p.conjuraMs;
    const fim=L+(p.etapas.at(-1)?.ms??2100);
    const em=()=>p.mira;
    const flanco=(k:number)=>aFrente(p,0,k,p.mira);
    const centro=anel(p.mira,p.raio*0.7,quantas(p,5,8));
    switch(tipo) {
      case 'supernova': case 'horizonte': case 'orbita': case 'errante': case 'eclipse': case 'disco':
        singularidade(p,tipo); break;
      case 'pavio':
        correntes(p,L,p.mira,centro,1100);
        for (const a of centro) investida(p,L+800,a,p.mira,'brasa');
        break;
      case 'ariete': feixeLargo(p,L,p.origem,em,1.5); break;
      case 'demolicao':
        for (let j=0;j<4;j++) for (const lado of [-1,1]) {
          const d=p.raio*(1-j/3)*lado;
          brotos(p,L+j*550,[-2,-1,0,1,2].map(i=>aFrente(p,i,d,p.mira)),'caco',1.2,p.clara,true);
        }
        fenda(p,fim-110,flanco(-1),flanco(1));
        break;
      case 'fornalha': orbe(p,L,em,660,1.2,0.9); break;
      case 'estrada': fenda(p,L,p.origem(),p.mira); investida(p,fim-480,p.mira,p.origem(),'brasa'); break;
      case 'cama':
        for(const i of [-1,1]) correntes(p,L,aFrente(p,-p.raio,i*0.65*p.raio,p.mira),[aFrente(p,p.raio,i*0.65*p.raio,p.mira)],1850);
        break;
      case 'estufa': brotos(p,L,centro,'gelo',1.3,p.clara,true); break;
      case 'colmeia': giro(p,L,em,1.4,1220,'brasa'); almas(p,L+940,em,centro,'gota_viva'); break;
      case 'prensa':
        for (const lado of [-1,1]) investida(p,L,aFrente(p,2*lado,lado,p.mira),aFrente(p,-2*lado,lado,p.mira),'gota_viva');
        break;
      case 'galeria': brotos(p,L,[-1,0,1].map(flanco),'gelo',1.55,p.clara); leque(p,fim-180,em,4,1.3); break;
      case 'matilha': giro(p,L,em,2.1,740,'gota_viva',5,1.5); break;
      case 'pista':
        for(const lado of [-1,1]) {
          investida(p,L+800,aFrente(p,p.raio*lado,0,p.mira),p.mira,'gota_viva');
          investida(p,fim,p.mira,flanco(p.raio*lado),'rocha');
        }
        break;
      case 'coroa': coroa(p,L,p.mira,p.raio,'caco',8,1800); break;
      case 'geleira': brotos(p,L+720,[-3,-2,-1,0,1,2,3].map(flanco),'gelo',1.65,p.clara); break;
      case 'serpente': investida(p,L,p.origem(),p.mira,'gota_viva'); break;
    }
    if(!['serpente','ariete','matilha','horizonte','eclipse','errante','colmeia','fornalha'].includes(tipo)) {
      explosao(p,fim,p.mira,Math.min(4,p.raio));
    }
  };
}
export const ROTEIROS_ALQUIMISTA:Readonly<Record<string,Roteiro>> =
  Object.fromEntries(Object.entries(FENOMENOS).map(([id,tipo])=>[id,roteiro(tipo)]));
