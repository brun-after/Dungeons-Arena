import type { PecaDoCenario } from './composicao-cenario';
import type { PontoDoExterior } from './gerador-exterior';
import { AUXILIARES, JORNADA, VOLTA } from '../mundo/ultimo-sino';

/** Caminhos partem do portal e chegam a céus abertos, com terreno nivelado para a luta. */
export const distritosDeVespera = [...JORNADA,...AUXILIARES].filter(m=>m.regiao==='vespera').map(m=>({
  x:m.x,y:m.y,raio:m.chefe==='sino_vaelthor'?17:m.chefe||m.combate?12:6, nome:m.chefe??m.titulo,
}));

export function ornamentarVespera(pecas:PecaDoCenario[],pontos:PontoDoExterior[]){
  for(const d of [...distritosDeVespera,{...VOLTA,nome:'portal',raio:6}]){
    const {x,y,nome,raio}=d;
    const marco=(dx:number,dy:number,n:string,escala=1)=>{
      pecas.push({x:x+dx,y:y+dy,nome:n,escala,solido:false});
    };
    const luz=(dx:number,dy:number)=>{pontos.push({tipo:'luz',objeto:'poste_tocha',x:x+dx,y:y+dy});};
    if(nome==='sino_vaelthor'||nome==='sino_astrolabio'){
      const n=nome==='sino_vaelthor'?13:8;
      for(let i=0;i<n;i++){
        const a=Math.PI*2*i/n;
        const dx=Math.round((raio-1)*Math.sin(a)),dy=-Math.round((raio-1)*Math.cos(a));
        marco(dx,dy,'pilar',1.6);
        luz(dx,dy+1);
      }
      if(n===13)for(const lado of [-1,1])for(let i=0;i<5;i++)marco(lado*5,3*i-7,'marco');
    }else if(nome==='sino_barqueira'||nome==='A memória do rio'){
      for(let i=-raio+1;i<raio;i+=2){marco(i,-3,'tora');marco(i,3,'juncos');}
      marco(3,-4,'barris');marco(-3,4,'caixotes');
    }else if(nome==='sino_cerva'||nome==='A última sineira'||nome==='O sino de barro'){
      for(const lado of [-1,1])for(let i=-2;i<3;i++)marco(lado*(raio-2),i*2,i%2?'morta':'outono',1.15);
      marco(2,-2,'carroca');
    }else{
      for(const lado of [-1,1]){
        marco(lado*3,-2,'pilar',1.65);marco(lado*4,2,'escombros');
        luz(lado*3,1);
      }
    }
    luz(0,-4);
  }
}
