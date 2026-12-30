import { magoComClipes } from '../apoio/mago-com-clipes';
import { AnimationMixer, Bone, Skeleton, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CapaGuia, CapsulaGuia } from '../../src/render/vivos/capa-guia';

const ponto = (x:number,y:number,z:number) => new Vector3(x,y,z);

describe('Capa do Guia',()=>{
  it('resolve contato de lado, na ponta da cápsula e ao longo do olhar',()=>{
    const forma=new CapsulaGuia(.2);
    forma.mover(ponto(-.2,.9,0),ponto(.2,.9,0));
    expect(forma.limite(0,.9)).toBeCloseTo(-.2);
    expect(forma.limite(.3,.9)).toBeCloseTo(-Math.sqrt(.03));
    expect(forma.limite(.5,.9)).toBe(Infinity);
    forma.mover(ponto(0,.6,-.25),ponto(0,.6,.15));
    expect(forma.limite(0,.6)).toBeCloseTo(-.45);
    forma.mover(ponto(0,.6,.15),ponto(0,.6,-.25));
    expect(forma.limite(0,.6)).toBeCloseTo(-.45);
    forma.mover(ponto(0,.2,0),ponto(0,.6,.4));
    expect(forma.limite(0,.4)).toBeCloseTo(.2-.2*Math.SQRT2);
  });

  it.each(['mago','mago-guia'] as const)('%s acompanha os clipes reais, libera a barra durante a corrida e volta a cair ao parar',async modelo=>{
    const { scene, animations } = await magoComClipes(modelo);
    const ossos:Bone[]=[];
    scene.traverse(o=>{ if (o instanceof Bone) ossos.push(o as Bone); });
    scene.scale.setScalar(.63);
    const esqueleto=new Skeleton(ossos), mixer=new AnimationMixer(scene);
    const capa=new CapaGuia(scene,esqueleto);
    const p=new Vector3(), q=new Vector3();
    let tempo=0, x=0, y=0, giro=0, contatoMinimo=Infinity;
    const executar=(nome:string,n:number,velocidade=0,virada=0)=>{
      const clip=animations.find(c=>c.name===nome);
      if (!clip) throw new Error(nome);
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
      for(let i=0;i<n;i++) {
        giro+=virada/60;
        tempo+=1000/60;
        x+=Math.sin(giro)*velocidade/60;
        y+=Math.cos(giro)*velocidade/60;
        mixer.setTime(i/60);
        scene.rotation.y=giro;
        scene.position.set(11,7,9);
        capa.atualizar(tempo,giro,{x,y});
        // Conferência em 3D independente da projeção do simulador.
        const inversa=scene.matrixWorld.clone().invert();
        for(const [de,ate,raio] of [
          ['spine_01','pelvis',.19],['spine_03','spine_01',.165],
          ['thigh_l','calf_l',.11],['thigh_r','calf_r',.11],
          ['calf_l','foot_l',.105],['calf_r','foot_r',.105],
          ['foot_l','ball_l',.09],['foot_r','ball_r',.09],
        ] as const) {
          const a=esqueleto.getBoneByName(de), b=esqueleto.getBoneByName(ate);
          if (!a || !b) throw new Error(de);
          const inicio=new Vector3().setFromMatrixPosition(a.matrixWorld).applyMatrix4(inversa);
          const eixo=new Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inversa).sub(inicio);
          for (const v of capa.pontos) {
            const f=Math.max(0,Math.min(1,p.subVectors(v,inicio).dot(eixo)/eixo.lengthSq()));
            contatoMinimo=Math.min(contatoMinimo,v.distanceTo(q.copy(inicio).addScaledVector(eixo,f))-raio);
          }
        }
      }
      return Math.min(...capa.pontos.map(v=>v.z));
    };
    const repouso=executar('Idle_Loop',45);
    expect(repouso).toBeGreaterThan(-.5);
    executar('Walk_Loop',35,2);
    expect(executar('Sprint_Loop',45,4)).toBeLessThan(repouso-.1);
    executar('Walk_Loop',36,2,4);
    executar('Spell_Simple_Shoot',35);
    executar('Sword_Regular_A',42);
    expect(executar('Idle_Loop',100)).toBeGreaterThan(-.5);
    expect(contatoMinimo).toBeGreaterThanOrEqual(-.00001);
    const antes=capa.pontos.map(v=>v.clone());
    capa.atualizar(tempo+1000,giro,{x:x+100,y:y+100});
    expect(Math.max(...capa.pontos.map((v,i)=>v.distanceTo(antes[i] as Vector3)))).toBeLessThan(.45);
    expect(Math.min(...capa.pontos.map(v=>v.y))).toBeGreaterThan(0);
    capa.geometria.dispose();
    esqueleto.dispose();
  },15000);
});
