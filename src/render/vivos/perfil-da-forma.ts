import * as THREE from 'three';

/** Esculpe a superfície texturizada no espaço da arma, mantendo a empunhadura na origem. */
export function esculpirPerfil(raiz: THREE.Group, tipo: string, nome: string, forma: number, estilo: string) {
  if(tipo==='livro') return;
  raiz.updateMatrixWorld(true);
  const caixa=new THREE.Box3().setFromObject(raiz), tam=caixa.getSize(new THREE.Vector3());
  const h=Math.max(0.1,Math.abs(caixa.max.y),Math.abs(caixa.min.y));
  const x0=(caixa.min.x+caixa.max.x)*0.5;
  const p=new THREE.Vector3();
  const mao=estilo==='arcana'?-1:1;
  raiz.traverse(obj=>{
    if(!(obj instanceof THREE.Mesh)) return;
    const geo=(obj.geometry as THREE.BufferGeometry).clone();
    const vertices=geo.getAttribute('position');
    const inversa=obj.matrixWorld.clone().invert();
    for(let i=0;i<vertices.count;i++) {
      p.fromBufferAttribute(vertices,i).applyMatrix4(obj.matrixWorld);
      const t=Math.min(1,Math.abs(p.y)/h), ponta=t*t;
      if(tipo==='arco' && nome!=='besta') {
        // Curvatura simples, recurva em S e braços assimétricos com pontas voltadas para dentro.
        const flexao=forma===0?-0.16*ponta:forma===1?0.19*Math.sin(Math.PI*t)-0.09*ponta:0.23*ponta*(p.y>0?1:-0.55);
        p.x+=h*flexao;
        p.y*=forma===0?1-0.12*t:forma===1?1+0.12*t:1+(p.y>0?0.16:-0.16)*t;
      } else if(tipo==='retorno'||tipo==='escudo'||nome==='besta') {
        const eixo=Math.min(1,Math.abs(p.x-x0)/Math.max(0.05,tam.x*0.5));
        p.y+=h*(forma===0?-0.15*eixo:forma===1?0.23*eixo*eixo:(p.x>x0?0.28:-0.12)*eixo);
        p.x*=forma===0?1-0.12*ponta:forma===1?1+0.20*ponta:1-0.19*Math.sin(t*Math.PI);
      } else if(nome==='lanca') {
        const folha=Math.max(0,(p.y-0.48)/h);
        p.x+=mao*(forma===0?-0.04:forma===1?0.11:-0.16)*folha;
        p.x*=1+forma*0.35*folha;
      } else {
        // Lâmina de dorso curvo, perfil de folha e ponta deslocada; nas hastes a cabeça continua íntegra.
        const curva=forma===0?0.095*ponta:forma===1?-0.14*Math.sin(Math.PI*t)*t:0.17*ponta;
        p.x+=mao*h*curva;
        p.x*=forma===1?1+0.24*Math.sin(Math.PI*t):1+0.10*ponta;
        p.y*=1+(forma===0?-0.06:forma===1?0.04:0.10)*ponta;
      }
      p.applyMatrix4(inversa);
      vertices.setXYZ(i,p.x,p.y,p.z);
    }
    geo.computeVertexNormals();
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    obj.geometry=geo;
  });
}
