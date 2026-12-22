import { contem, type Bomba, type Residuo } from '../../../combat/alquimista/tipos';
import { origemTracao } from '../../../combat/alquimista/tracao';
import type { Celula } from '../../../core/comandos';
import { buscarEntidade, type EstadoJogo } from '../../../core/estado';

type Marca = Celula & { tick:number };
type Trecho = (a:Celula,b:Celula,largura:number,semente:number)=>void;
type Ligacao = (alvo:Celula,de:Celula|undefined,semente:number)=>void;

/** A dose deixa trechos persistentes. O que escorre dos corpos é só visual,
 * amostrado pela distância percorrida e sem novos objetos na simulação. */
export class TrilhasDeResina {
  private readonly caminhos = new Map<string,Marca[]>();
  private readonly vistos = new Set<string>();
  private tick = -1;

  iniciar(tick:number) {
    if (tick<this.tick || tick-this.tick>30) this.caminhos.clear();
    this.tick=tick;
    this.vistos.clear();
  }

  campo(s:EstadoJogo,r:Residuo | Bomba,trecho:Trecho,ligar:Ligacao) {
    const frasco = 'chegada' in r;
    if (frasco ? !r.aderidos : !contem(r,'resina')) return;
    const fade=frasco ? 1 : Math.min(1,(r.ateTick-s.tick)/24);
    if (!frasco && r.escorreAte && !r.presa) {
      const idade=(s.tick-r.desdeTick)/(r.ateTick-r.desdeTick);
      trecho(r,r.escorreAte,(.73-.37*idade)*fade,r.id);
    }
    const seguir=(id:string,de?:string)=>{
      if (this.vistos.has(id) || this.vistos.size>=32) return;
      const e=buscarEntidade(s,id);
      if (!e || e.morto) return;
      this.vistos.add(id);
      const atual=origemTracao(e,s.tick);
      const fonte=de && buscarEntidade(s,de);
      const k=r.id+id.length+id.charCodeAt(0);
      if (id!==r.presa) {
        const de=fonte && !fonte.morto ? origemTracao(fonte,s.tick) : undefined;
        ligar(atual,de && Math.hypot(de.x-atual.x,de.y-atual.y)<=3.1 ? de : undefined,k);
      }
      let pontos=this.caminhos.get(id);
      if (!pontos) this.caminhos.set(id,pontos=[]);
      const ult=pontos.at(-1);
      const d=ult ? Math.hypot(ult.x-atual.x,ult.y-atual.y) : 0;
      if (d>2.4) pontos.length=0;
      if (!ult || d>=.45) pontos.push({...atual,tick:s.tick});
      else if (d<.06) ult.tick=s.tick;
      while (pontos.length>8 || (pontos[0] && s.tick-pontos[0].tick>=54)) pontos.shift();
      for (const [i,a] of pontos.entries()) {
        const b=pontos[i+1]??atual;
        const peso=1-(s.tick-a.tick)/54;
        if (Math.hypot(b.x-a.x,b.y-a.y)>.06) trecho(a,b,(.11+.32*peso)*peso*fade,k+a.tick);
      }
    };
    if (r.presa) seguir(r.presa);
    for (const a of r.aderidos??[]) seguir(a.id,a.de);
  }

  finalizar() {
    for (const id of this.caminhos.keys()) if (!this.vistos.has(id)) this.caminhos.delete(id);
  }
}
