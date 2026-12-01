import { Kit } from './armas3d';
import type { Construcao } from '../../data/formas-visuais';

/** Perfis locais em torno do ponto de montagem. O perfil externo e o chanfro têm materiais distintos. */
export function construirForma(motivo: Construcao, estilo: string, grau: number) {
  const k = new Kit(grau, 0xbac5cd);
  const heraldico = estilo === 'colorida', arcano = estilo === 'arcana';
  const metal = k.mat(arcano ? 0x789f9b : heraldico ? 0xb69762 : 0x96909b, {metalness:0.24,roughness:0.44});
  const fio = k.mat(arcano ? 0xbbe3d8 : heraldico ? 0xe3c788 : 0xc6b7af, { metalness: 0.22 });
  const esmalte = k.mat(arcano ? 0x416d66 : heraldico ? 0x284b77 : 0x713447);
  type P = [number, number];
  function placa(pontos: P[], lado = 1, x = 0, y = 0) {
    const pts: P[] = pontos.map(([u,v]) => {
      const lateral=x + u*lado, altura=y+v;
      if (arcano) return [lateral*(lado>0?1.24:0.80)+0.16*altura,altura*(lado>0?0.87:1.18)];
      if (heraldico) return [lateral*1.15,altura*0.86];
      return [lateral*0.84,altura*1.18];
    });
    k.perfil(pts, 0.15, metal);
    const [a,b,c] = pts;
    if (!a || !b || !c) return;
    k.perfil([a,b,[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]],0.025,fio,0.086);
  }
  const aro = (r: number, x: number, y: number, giro = 0, abertura = 2*Math.PI) =>
    k.curva(r,abertura,0.09,metal,x,y,giro);
  const folha: P[] = [[0,0],[0.68,0.26],[1.18,1.55],[0.48,1.08],[0.16,0.67]];
  const dente: P[] = [[0,-0.31],[0.63,-0.22],[1.05,0.46],[0.97,1.43],[0.64,0.50],[0,0.12]];
  const lados = [-1,1];
  switch (motivo) {
    case 'pena': case 'leque': case 'asa':
      for (const s of motivo === 'pena' ? [1] : lados) {
        for (let i=0; i<(motivo === 'leque' ? 4 : 3); i++)
          placa(folha.map(([x,y])=>[x*(1-i*0.17),y*(0.64+i*0.17)]),s,s*i*0.10,-i*0.31);
      }
      break;
    case 'presa': case 'presas': case 'lua':
      for(const s of motivo === 'presa' ? [1] : lados)
        placa(dente.map(([x,y])=>[x*(motivo==='lua'?1.3:0.82),y]),s);
      if(motivo==='lua') aro(0.58,0,0.52,-Math.PI,Math.PI);
      break;
    case 'flamula': case 'fecho':
      aro(0.34,0,0.1);
      for(const s of motivo==='fecho'?[1]:lados)
        k.perfil([[0,0],[s*0.42,0.04],[s*0.52,-0.61],[s*0.92,-1.46],[s*0.42,-1.20],[s*0.24,-1.49]],0.065,esmalte,-0.04);
      break;
    case 'elos': case 'balanca': case 'grilhao':
      for(const s of motivo==='elos'?[1]:lados) {
        const largura=motivo==='balanca'?1.03:0.55;
        placa([[0,0],[largura,0.51],[largura,0.27],[0,-0.12]],s);
        for(let i=0;i<3;i++) aro(i===2&&motivo==='grilhao'?0.43:0.21,s*largura,0.2-i*0.34).rotation.y=i%2*0.87;
      }
      break;
    case 'cesta': case 'orbita': case 'roda':
      aro(0.92,0,0.44,0,motivo==='cesta'?Math.PI*1.60:2*Math.PI);
      if(motivo==='roda') {
        for(let i=0;i<4;i++) k.caixa(0.09,1.74,0.09,fio,0,0.44,0,i*Math.PI/4);
      } else {
        const contra=aro(motivo==='cesta'?0.75:1.10,0,0.44);
        contra.rotation.set(0.75,0.6,-0.4);
        k.bola(0.30,esmalte,0,0.45);
      }
      break;
    case 'sol': case 'flor': case 'helice': case 'raios':
      for(let i=0,total=motivo==='helice'?3:motivo==='raios'?5:motivo==='flor'?6:9;i<total;i++) {
        const a=i*(motivo==='raios'?Math.PI/(total-1):2*Math.PI/total);
        const p: P[]=motivo==='helice'?[[0,0],[0.96,0.30],[1.42,1.13],[0.78,0.85],[0.24,0.92]]:
          motivo==='flor'?[[0,0],[0.55,0.65],[0,1.32],[-0.30,0.68]]:[[0,-0.16],[1.31,0],[0.34,0.23]];
        placa(p.map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]));
      }
      k.bola(0.31,esmalte,0,0,0.12);
      break;
    case 'bastiao': case 'coroa':
      for(const s of lados) placa(motivo==='coroa'?
        [[0,0],[1.06,0.24],[1.18,1.23],[0.70,0.68],[0.37,1.07],[0.19,0.5],[0,1.42]]:
        [[0,-0.28],[0.98,-0.05],[1.02,0.87],[0.74,0.87],[0.74,0.51],[0.42,0.51],[0.42,0.93],[0,0.93]],s);
      break;
    case 'galho': case 'zigue':
      for(const s of lados) {
        placa([[0,-0.36],[0.43,0.04],[0.62,0.74],[1.25,1.20],[0.72,1.06],[0.7,1.47],[0.37,0.77],[0.24,0.25]],s);
        if(motivo==='galho') placa([[0,0],[0.52,0.31],[0.81,0.81],[0.26,0.57]],s,s*0.36,0.12);
        else placa([[0,-0.62],[0.77,0.02],[0.59,0.13],[1.21,0.67],[0.30,0.13],[0.46,-0.03]],s);
      }
      break;
    case 'vitral': case 'lasca': case 'agulhas':
      for(const s of lados) placa([[0,-0.24],[0.83,0.08],[1.10,motivo==='agulhas'?1.72:1.14],[0.43,0.68]],s);
      if(motivo==='vitral') { aro(0.66,0,0.42); k.perfil([[0,0],[0.35,0.43],[0,1.39],[-0.35,0.43]],0.17,esmalte); }
      if(motivo==='lasca') k.bola(0.49,fio,0,0.55,0,0).scale.set(0.74,1.99,0.66);
      break;
  }
  // Uma armação vazada no gótico, engaste oblíquo no elemental e uma quilha de esmalte na heráldica.
  if (arcano) {
    k.g.rotation.set(0.16,0.22,-0.18);
    const ponta=k.bola(0.31,fio,-0.38,0.29,0.13,0);
    ponta.scale.set(0.54,2.15,0.76); ponta.rotation.z=-0.32;
  } else if (heraldico) {
    k.perfil([[0,-0.53],[0.24,0.15],[0,0.52],[-0.24,0.15]],0.16,esmalte,0.11);
    k.perfil([[0,-0.45],[0.09,0.08],[0,0.30]],0.04,fio,0.21);
  } else {
    for(const s of lados) {
      const lanceta=aro(0.26,0.18*s,-0.13,s*0.35);
      lanceta.scale.set(0.74,1.68,0.74);
    }
  }
  return k.g;
}
