import { Scene, InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Golem } from '../../src/combat/mago';
import { criarEstado } from '../../src/core/estado';
import { Encantos3d } from '../../src/render/cena3d/encantos3d';
import { marcarCorpo, montarGolem, raiosDoGolem, type FormaDoGolem } from '../../src/render/golem';
import { pisoDoEncanto, tempoDoEncanto } from '../../src/render/selos-mago';
import { desenharFios } from '../../src/render/fios-do-golem';
import { alturaDoGolem } from '../../src/render/altura-golem';
import { pedidoDoGolem } from '../../src/render/vivos/golem-vivo';

const elementos = ['fogo','terra','gelo','raio','trevas','sagrado'] as const;
function golem(elemento: Golem['elemento'], id = 1): Golem {
  return {
    tipo: 'golem', nivelDono:1, id, elemento, x: id, y: 3, corpoId: 'golem-'+String(id), donoId: 'mago',
    chave: 'forja_de_auras', acaoId: 1, hp: 40, hpMax: 40, inicio: 0, ateTick: 600, proximo: 80, busca: 0, raio: 2,
    fonte: { id: 'mago', equipe: 'a', bonusAtributo: 0, multRolagem: 1, potencia: 1, carisma: 10, multDano: 1, multCura: 1 },
  };
}

describe('Modelos dos golens da Forja', () => {
  it('só o sagrado usa a figura do Mago, com espada e altura proporcional ao nível', () => {
    for (const elemento of elementos) {
      if (elemento !== 'sagrado') expect(pedidoDoGolem(golem(elemento),22,false)).toBeNull();
    }
    const sagrado = golem('sagrado');
    sagrado.ataque = 32;
    sagrado.nivelDono = 80;
    expect(pedidoDoGolem(sagrado,36,false)).toMatchObject({ modelo:'mago', golem:alturaDoGolem(sagrado), estado:'golpeCorte', arma:{ modelo:'espada' } });
    expect(pedidoDoGolem(sagrado,36,true)?.estado).toBe('parado');
  });

  it('acompanha o avanço das costas do sagrado durante o corte mesmo com os pés parados', () => {
    const mundo = new Scene();
    const estado = criarEstado({ semente: 1, faseId: 'teste' });
    const g = golem('sagrado');
    const costas = new Vector3(g.x,1,g.y);
    const visual = new Encantos3d(mundo,()=>0,undefined,id => id === g.corpoId ? costas : undefined);
    estado.encantos = [g];
    estado.tick = 60;
    g.ataque = 56;
    marcarCorpo(g,estado.tick);
    const posicoes = () => {
      visual.quadro(estado,[0,0,16,16]);
      return mundo.children.flatMap(o => o instanceof InstancedMesh && o.visible
        ? Array.from({length:o.count},(_,i) => new Vector3().fromArray(o.instanceMatrix.array,i*16+12)) : []);
    };
    const antes = posicoes();
    const avanco = new Vector3(.25,-.25,.5);
    costas.add(avanco);
    const depois = posicoes();
    expect(depois.length).toBeGreaterThan(0);
    expect(depois).toHaveLength(antes.length);
    for (const [i,p] of antes.entries()) expect(depois[i]?.distanceTo(p.add(avanco))).toBeLessThan(.00001);
    visual.destruir();
  });

  it('reveste o corpo metálico com raios amarelos dos pés à cabeça e mantém o pavio em chamas', () => {
    for (const elemento of ['raio','fogo'] as const) {
      const g = golem(elemento);
      g.movimento = 28;
      g.ataque = 27;
      const focos: number[] = [];
      const metais: number[] = [];
      const placas: number[] = [];
      desenharFios(g,30,1,false,(tipo,cor,_x,y,_z,_X,Y,_Z,r) => {
        if (tipo === 'arco') {
          expect([0xf7dc6f,0xffc313,0xffed53]).toContain(cor);
          focos.push(y,Y);
        } else if (tipo === 'metal') metais.push(r);
        else if (tipo === 'folha') placas.push(r);
        else expect(elemento).toBe('fogo');
      },(_x,y)=>focos.push(y));
      expect(Math.min(...focos)).toBeLessThan(.1);
      expect(Math.max(...focos)).toBeGreaterThan(.8);
      if (elemento === 'raio') {
        expect(Math.max(...metais)).toBeGreaterThan(.05);
        expect(Math.max(...placas)).toBeGreaterThan(.09);
      }
    }
  });

  it('usa silhuetas próprias e mantém visíveis todas as peças de dez golens de cada elemento', () => {
    const mundo = new Scene();
    const visual = new Encantos3d(mundo,()=>0);
    const estado = criarEstado({ semente: 1, faseId: 'teste' });
    estado.tick = 60;
    const silhuetas = new Set<string>();
    for (const elemento of elementos) {
      const golens = Array.from({ length: 10 }, (_,i) => golem(elemento,i+1));
      estado.encantos = golens;
      const pecas: FormaDoGolem[] = [];
      for (const g of golens) {
        expect(pisoDoEncanto(g)).toBeUndefined();
        montarGolem(g,estado.tick,tempoDoEncanto(g,estado.tick,false).t,false,forma=>pecas.push(forma));
      }

      visual.quadro(estado,[0,0,16,16]);
      const lotes = mundo.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh && o.visible);
      const total = lotes.reduce((n,l)=>n+l.count,0);
      expect(total).toBeGreaterThan(0);
      if (elemento !== 'fogo' && elemento !== 'raio') expect(total).toBe(pecas.length);
      else expect(total).toBeGreaterThanOrEqual(30*golens.length);
      silhuetas.add(lotes.map(l=>l.uuid).join(',')+pecas.join(','));
      for (const l of lotes) expect(l.instanceMatrix.array.subarray(0,l.count*16).every(Number.isFinite)).toBe(true);
    }
    expect(silhuetas.size).toBe(elementos.length);
    visual.destruir();
    expect(mundo.children).toHaveLength(0);
  });

  it('liga o ponto do dash ao corpo e cada salto ao inimigo atingido, só no instante da descarga', () => {
    const g = golem('raio');
    g.dash = { x:-2, y:4, tick:24, ateTick:36, fimX:3, fimY:4, atingidos:[], alvoId:'b' };
    const corpo = (tick:number) => {
      let pecas = 0;
      desenharFios(g,tick,1,false,()=>{pecas++;},()=>{});
      return pecas;
    };
    expect(corpo(26)).toBe(0);
    expect(corpo(36)).toBeGreaterThan(0);
    g.ataque = 36;
    g.cadeia = [{x:2,y:4},{x:4,y:6}];
    const tracos: number[][] = [];
    const desenhar = (tick: number) => {
      raiosDoGolem(g,tick,false,(x,y,X,Y,h)=>tracos.push([x,y,X,Y,h]));
    };
    desenhar(26);
    expect(tracos[0]?.slice(0,2)).toEqual([-2,4]);
    expect(tracos.some(t=>t[2] === g.x && t[3] === g.y)).toBe(true);
    tracos.length = 0;
    desenhar(37);
    expect(tracos.some(t=>t[0] === 2 && t[1] === 4)).toBe(true);
    expect(tracos.at(-1)?.slice(2,4)).toEqual([4,6]);
    tracos.length = 0;
    desenhar(60);
    expect(tracos).toHaveLength(0);
  });
});
