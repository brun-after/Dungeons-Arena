import type { Formula, Preparo } from '../combat/alquimista/tipos';
import { TINTA } from '../render/vfx/ultimates/retorta-visual';

export const corDaFormula = (f: Formula) => '#' + TINTA[f].toString(16).padStart(6,'0');

// As silhuetas seguem o perfil dos frascos arremessados. O segundo reagente
// aparece dentro do mesmo vidro, abaixo de um menisco inclinado.
const silhuetas: Record<Formula,string> = {
  resina:'M19 15 Q17 19 10 22 C2 26 4 41 14 42 Q24 46 34 42 C44 41 46 26 38 22 Q31 19 29 15 Z',
  eter:'M19 15 C19 19 8 17 8 24 Q8 28 16 33 Q20 36 14 39 L20 44 H28 L34 39 Q28 36 32 33 Q40 28 40 24 C40 17 29 19 29 15 Z',
  fulminato:'M19 15 L11 20 L9 24 V37 L15 43 H33 L39 37 V24 L37 20 L29 15 Z',
  cristal:'M19 15 L9 23 L8 30 L24 45 L40 30 L39 23 L29 15 Z',
  mercurio:'M19 15 C17 19 8 19 8 29 A16 15 0 1 0 40 29 C40 19 31 19 29 15 Z',
  oleo:'M19 15 L5 36 Q3 41 10 43 H38 Q45 41 43 36 L29 15 Z',
  enxofre:'M19 15 Q10 20 11 28 L16 40 L24 45 L32 40 L37 28 Q38 20 29 15 Z',
};
let serial=0;

export function desenhoDaRetorta(p: Preparo, acao = '') {
  const ns='http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 48 48');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('vidraria');
  const id='elixir-'+String(++serial)+'-';
  const defs=document.createElementNS(ns,'defs');
  svg.append(defs);
  const pintar=(nome:string,cores:string[],radial=false)=>{
    const grad=document.createElementNS(ns,radial?'radialGradient':'linearGradient');
    grad.id=id+nome;
    if(radial) {
      grad.setAttribute('cx','43%');
      grad.setAttribute('cy','58%');
      grad.setAttribute('r','58%');
    }
    for(const [i,cor] of cores.entries()) {
      const ponto=document.createElementNS(ns,'stop');
      ponto.setAttribute('stop-color',cor);
      ponto.setAttribute('offset',String(i/(cores.length-1)));
      grad.append(ponto);
    }
    defs.append(grad);
    return 'url(#'+grad.id+')';
  };
  const linha=(d:string,fill:string,stroke='none',largura=1)=>{
    const path=document.createElementNS(ns,'path');
    for(const [k,v] of Object.entries({d,fill,stroke,'stroke-width':String(largura),'stroke-linejoin':'round','stroke-linecap':'round'})) path.setAttribute(k,v);
    svg.append(path);
    return path;
  };
  const cor=corDaFormula(p.a);
  const latao=pintar('metal',['#47251a','#bb8035','#ffe192','#af6b30','#512c1e','#e0a358']);
  const tintura=pintar('liquido',['#fff4b5',cor,cor,'#100c1a'],true);
  if(acao==='Implodir') {
    linha('M6 24 A18 18 0 1 0 42 24 A18 18 0 1 0 6 24','#090517',tintura,3);
    linha('M9 17 Q-2 27 4 31 C11 39 50 25 45 17 L39 15 Q46 17 31 24 Q4 35 9 17',latao,'#fbcc86',.7);
    linha('M12 19 Q22 1 36 17 M16 38 Q29 46 37 30','none','#b57bee',1.6);
  } else if(acao==='Detonar') {
    const fogo=pintar('fogo',['#ffffec','#ffec82','#f48b21','#ab3411','#371519'],true);
    linha('M23 1 L26 13 L34 7 L31 16 L46 12 L35 23 L44 29 L33 29 L39 44 L26 34 L19 47 L18 33 L2 39 L12 26 L2 21 L14 19 L9 5 L21 15 Z',fogo,'#e07b22',.8);
    linha('M13 17 L22 21 L26 12 L26 22 L37 19 L28 26 L32 33 L24 29 L18 36 L21 27 L12 28 L20 24 Z','#fffbc9');
  } else if(acao==='Atrair'||acao==='Repelir') {
    linha('M16 24 A8 8 0 1 0 32 24 A8 8 0 1 0 16 24',tintura,latao,2);
    for(const angulo of [0,90,180,270]) {
      const d=acao==='Atrair'?'M23 2 H25 L26 9 L32 5 L24 15 L16 5 L22 9 Z':'M23 14 H25 L26 7 L32 11 L24 1 L16 11 L22 7 Z';
      linha(d,latao,'#ffe3ac',1.1).setAttribute('transform','rotate('+String(angulo)+' 24 24)');
    }
  } else {
    const corpo=silhuetas[p.a];
    const clip=document.createElementNS(ns,'clipPath');
    clip.id=id+'bojo';
    const contorno=linha(corpo,tintura,'#140b10',3);
    clip.append(contorno.cloneNode());
    defs.append(clip);
    if(p.b) {
      const mistura=pintar('mistura',['#fffbd8',corDaFormula(p.b),corDaFormula(p.b),'#150d16'],true);
      linha('M0 35 Q9 25 23 30 T48 25 V48 H0 Z',mistura,'#fff1c4',1).setAttribute('clip-path','url(#'+clip.id+')');
    }
    linha('M0 0 H48 V23 Q38 21 28 24 T0 22 Z','#1d2932','#ceba91',1.2).setAttribute('clip-path','url(#'+clip.id+')');
    linha(corpo,'none',latao,1.6);
    linha('M18 17 L18 11 H30 L30 17 Q24 20 18 17','#23313a',latao,2);
    if(acao!=='Beber') linha('M17 3 L31 3 L29 11 H19 Z','#865131','#40251b',1.7);
    linha('M15 9 Q24 7 33 9 V13 Q24 15 15 13 Z',latao,'#3a261e',1.3);
    linha('M16 17 Q24 14 32 17 L31 19 H17 Z',latao);
    linha('M15 25 L13 30 M19 21 L21 20 M19 34 L19 35','none','#fff4d5',1.8);
    linha('M30 17 Q40 26 32 31 L29 28 L30 25 L33 27','none',latao,1.5);
    if(acao==='Beber') {
      svg.style.transform='rotate(-110deg) scale(.84) translateY(4px)';
      linha('M17 6 Q9 -1 8 6 Q9 11 17 6',tintura,'#ffefc6');
    }
  }
  return svg;
}
