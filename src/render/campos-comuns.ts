import type { Graphics } from 'pixi.js';
import type { CampoTatico } from '../combat/estado-tatico';
import { desenharFormaCombo } from './desenhos-combo';
import type { MateriaDoChao } from './chao-elemental';

/** A matéria do chão do campo (13/12/2026, D-226: o chão amaldiçoado é o do elemento dele). */
export function materiaDoCampo(c: Pick<CampoTatico, 'tipo' | 'habilidadeId' | 'efeito' | 'pantano' | 'elemento'>): MateriaDoChao {
  if (c.tipo === 'amaldicoado' && c.elemento) return c.elemento;
  if (c.tipo === 'cura') return 'cura';
  if (c.habilidadeId === 'muro_fogo' || c.habilidadeId === 'campo_fogo' || c.efeito?.tipo === 'queimando') return 'fogo';
  if (c.habilidadeId === 'campo_gelo' || c.efeito?.tipo === 'resfriado') return 'gelo';
  if (c.habilidadeId === 'campo_trevas' || c.efeito?.tipo === 'definhando') return 'trevas';
  if (c.efeito?.tipo === 'eletrizado') return 'raio';
  if (c.efeito?.tipo === 'atolado' || c.efeito?.tipo === 'enraizado') return 'terra';
  if (c.habilidadeId === 'fragmentos_veneno') return 'nevoa';
  if (c.habilidadeId === 'nevoa_venenosa' && !c.pantano) return 'nevoa';
  return c.pantano ? 'pantano' : 'veneno';
}

type Ponto = { x: number; y: number };
type Projetar = (x: number, y: number) => Ponto;

function face(g: Graphics, cor: number, ...vertices: Ponto[]): void {
  g.poly(vertices.flatMap(p => [p.x,p.y])).fill(cor);
}

export function desenharMuralha(g: Graphics, id: string | undefined, cx: number, cy: number, projetar: Projetar, escala = 1): void {
  const {x,y} = projetar(cx,cy);
  if (id === 'muro_sagrado') {
    g.poly([x-18,y+6,x-18,y-15,x,y-27,x+18,y-15,x+18,y+6]).fill({ color: 0xe4ba62, alpha: .43 }).stroke({ color: 0xffe29b, width: 2 });
    desenharFormaCombo(g, 'selo', x, y-10, 9, 0, 0xffedba, .9);
    return;
  }
  const variacao = Math.sin(cx*19 + cy*7);
  const ponto = (dx: number, dy: number, altura = 0): Ponto => {
    const p = projetar(cx+dx,cy+dy);
    return {x:p.x, y:p.y-altura*escala};
  };
  const sombra = [[-.43,-.42],[.46,-.42],[.52,.46],[-.4,.53]].flatMap(([dx=0,dy=0]) => { const p=ponto(dx,dy); return [p.x+2,p.y+2]; });
  g.poly(sombra).fill({ color:0x272a28, alpha:.38 });
  if (id === 'muro_gelo') {
    // Cristais de seção irregular: faces azuis na sombra e arestas estreitas na direção da luz.
    for (const [dx,dy,r,h] of [[-.21,-.19,.33,28],[.18,-.12,.31,39],[-.15,.16,.30,33],[.22,.17,.24,22]] as const) {
      const a=ponto(dx-r,dy), b=ponto(dx,dy-r), c=ponto(dx+r,dy), d=ponto(dx,dy+r);
      const inclina = .15 * Math.sin(h + variacao);
      const esq=ponto(dx-r*.86+inclina,dy,h*.59), fundo=ponto(dx+inclina,dy-r*.82,h*.68);
      const dir=ponto(dx+r*.86+inclina,dy,h*.62), frente=ponto(dx+inclina,dy+r*.79,h*.55);
      const ponta=ponto(dx+inclina*1.8,dy-.09,h+variacao*4);
      face(g,0x49738a,a,b,fundo,esq); face(g,0x719fb0,b,c,dir,fundo);
      face(g,0x92bfca,c,d,frente,dir); face(g,0x57869c,d,a,esq,frente);
      face(g,0xa9cfd5,frente,dir,ponta); face(g,0x79a9bc,esq,frente,ponta);
      g.moveTo(d.x,d.y-2).lineTo(frente.x,frente.y).lineTo(ponta.x,ponta.y).stroke({ color:0xc2e1df,width:.85,alpha:.87 });
      const fratura=ponto(dx-.06,dy+.13,h*.36);
      g.moveTo(fratura.x-3,fratura.y+3).lineTo(fratura.x,fratura.y).lineTo(fratura.x+3,fratura.y+.4).stroke({color:0xd4e8df,width:.7,alpha:.62});
    }
    return;
  }
  // Lajes assentadas no ladrilho real. Duas faces e o topo lascado dão espessura até na visão de cima.
  const bloco = (u: number,v: number,rx: number,ry: number,z: number,h: number,semente: number) => {
    const a=ponto(u-rx,v-ry,z), b=ponto(u+rx,v-ry,z), c=ponto(u+rx,v+ry,z), d=ponto(u-rx,v+ry,z);
    const topo=z+h, luz=semente>0;
    const at=ponto(u-rx+.04,v-ry+.03,topo+1), bt=ponto(u+rx-.03,v-ry+.05,topo-1);
    const ct=ponto(u+rx-.05,v+ry-.03,topo-1.8), dt=ponto(u-rx+.02,v+ry-.05,topo+.5);
    face(g,0x5b5249,a,b,bt,at); face(g,luz?0x62594c:0x5b5146,b,c,ct,bt);
    face(g,luz?0x81705b:0x776752,c,d,dt,ct); face(g,luz?0xa28d71:0x98836a,at,bt,ct,dt);
    const canto=ponto(u-rx*.65,v+ry*.45,topo+.6), borda=ponto(u-rx*.25,v+ry-.04,topo-.3);
    face(g,luz?0x8c7861:0x86725d,dt,borda,canto);
    const racha=ponto(u+rx*.13,v-ry*.56,topo);
    g.moveTo(at.x+1,at.y+.4).lineTo(racha.x-2,racha.y+.6).lineTo(racha.x,racha.y-.8).stroke({color:0x796853,width:.7,alpha:.72});
    const veio=ponto(u+.03,v+ry-.02,z+h*.6);
    g.moveTo(dt.x,dt.y+.65).lineTo(ct.x-2,ct.y+.65).stroke({color:0xb3a186,width:.8,alpha:.75});
    g.moveTo(veio.x-3,veio.y-1).lineTo(veio.x+.5,veio.y).lineTo(veio.x+1.8,veio.y+2.2).stroke({color:0x544b41,width:.85,alpha:.83});
  };
  bloco(0,0,.46,.44,0,10,variacao);
  bloco(-.21,0,.215,.4,9,12,-variacao);
  bloco(.216,.003,.204,.415,9,11,variacao);
  bloco(.018,-.164,.40,.19,19,6.5+variacao*2,variacao);
  bloco(.002,.204,.42,.17,19,4.8-variacao, -variacao);
}
