import * as THREE from 'three';

/** Seção abaulada com extremidades arredondadas que se sobrepõem nas curvas. */
export function faixaDeResina() {
  const g=new THREE.PlaneGeometry(2,2,12,8).rotateX(-Math.PI/2);
  const pos=g.getAttribute('position'), uv=g.getAttribute('uv');
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), z=pos.getZ(i);
    const borda=Math.hypot(Math.max(0,Math.abs(x)-.62)/.38,z);
    pos.setY(i,Math.max(0,1-borda*borda));
    uv.setX(i,borda);
  }
  g.computeVertexNormals();
  return g;
}

/** Menisco alto junto à margem, com uma franja que volta ao nível do piso.
 * uv.x é a distância até essa margem mesmo nas reentrâncias. */
export function poca() {
  const setores=56;
  const aneis=[[.14,.92],[.32,.83],[.55,.64],[.72,.48],[.81,.46],[.858,.54],[.89,.42],[.92,.14],[1,0]] as const;
  const pos=[0,1,0], uv=[0,0], faces:number[]=[];
  for (const [j,[r,h]] of aneis.entries()) {
    for (let i=0;i<setores;i++) {
      const a=i*2*Math.PI/setores;
      const recorte=.139*Math.sin(a*3+.41)+.102*Math.cos(a*5)+.071*Math.sin(a*9+1.2)+.038*Math.cos(a*16);
      const d=r*(.92+recorte*Math.sqrt(r));
      pos.push(Math.cos(a)*d,h*(1+.12*Math.sin(4*a)*r),Math.sin(a)*d);
      uv.push(r,0);
      const b=1+setores*j, k=b+i, m=b+(i+1)%setores;
      if(j===0) faces.push(0,m,k);
      else faces.push(k-setores,m,k,m-setores,m,k-setores);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

/** As faces da ponta não coincidem com as do corpo. As quinas ficam vivas mesmo à distância. */
export function gema() {
  const verts:number[]=[];
  const ponto=(i:number,h:number)=>{
    const a=i*Math.PI/3;
    const r=h<0?.71:.94+.09*Math.sin(a*2);
    return [Math.cos(a)*r,h<0?-1:.42+.19*Math.sin(a+.4),Math.sin(a)*r];
  };
  for (let i=0;i<6;i++) {
    const a=ponto(i,-1), b=ponto(i+1,-1), c=ponto(i,1), d=ponto(i+1,1);
    verts.push(...a,...c,...b,...b,...c,...d,...c,.21,1,-.14,...d,...a,...b,0,-1,0);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.computeVertexNormals();
  return g;
}

/** Fragmento com uma face de fratura e veios. O topo, a base e o centro nunca são simétricos. */
export function lasca(pedra=false) {
  const g=pedra?new THREE.IcosahedronGeometry(1,1):new THREE.OctahedronGeometry(1,1);
  const v=g.getAttribute('position');
  for(let i=0;i<v.count;i++) {
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    const f=.83+.18*Math.sin(15*x-8*y+4*z)+.09*Math.cos(x*6+z*9);
    v.setXYZ(i,x*f+y*.19,y*f,z*(pedra?.89:.48)*f+x*.12);
  }
  g.computeVertexNormals();
  return g;
}

export function lagrima() {
  const g=new THREE.SphereGeometry(1,12,8);
  const v=g.getAttribute('position');
  for(let i=0;i<v.count;i++) {
    const y=v.getY(i), f=.87-.31*y;
    v.setXYZ(i,v.getX(i)*f+.1*y*y,y,v.getZ(i)*f);
  }
  g.computeVertexNormals();
  return g;
}
