import { BALANCE_PADRAO } from '../core/contexto';
import { ABERTURA, JORNADA, NIVEL_SINO, REQUISITO_SINO } from './ultimo-sino';
import type { Aventureiro } from './expedicao-sino';

interface Membro { faltas:number; voto:boolean; ajudou:boolean }
export interface LivroSino {
  etapa:number; extras:number[]; libera:number; prazo:number; fim:string;
  membros:[string,Membro][];
}
const hora=3600000;

/** As identidades da lista de presença nunca são enviadas ao cliente. */
export class ConselhoSino {
  readonly presentes=new Map<string,Aventureiro>();
  readonly membros=new Map<string,Membro>();
  readonly extras=new Set<number>();
  etapa=0;
  libera=0;
  prazo=0;
  fim='';
  private readonly regras=BALANCE_PADRAO.mundo.sino;
  constructor(readonly id='',readonly agora:()=>number=()=>0,private readonly gravar?:(id:string,l:LivroSino)=>void,livro?:LivroSino){
    if(!livro)return;
    this.etapa=livro.etapa;this.libera=livro.libera;this.prazo=livro.prazo;this.fim=livro.fim;
    for(const [id,m] of livro.membros)this.membros.set(id,{...m});
    for(const i of livro.extras)this.extras.add(i);
  }
  get concluida(){return this.etapa===JORNADA.length;}
  get votos(){return [...this.membros.values()].filter(m=>m.voto).length;}
  get maioria(){return Math.floor(this.membros.size/2)+1;}
  get preparando(){return this.agora()<this.libera;}
  painel(id:string){
    const m=this.membros.get(id);
    if(!m||this.concluida)return;
    return {libera:this.libera,prazo:this.prazo,preparando:this.preparando,votos:this.votos,maioria:this.maioria,
      membros:this.membros.size,votou:m.voto,faltas:m.faltas,limite:this.regras.ausencias};
  }
  verificar(){
    if(!this.fim&&!this.concluida&&this.prazo&&this.agora()>=this.prazo)this.encerrar('O prazo da missão terminou. Recomece em Pedravale.');
    return !this.fim;
  }
  admitir(j:Aventureiro){
    const id=j.p.identidade;
    this.membros.set(id,{faltas:0,voto:false,ajudou:false});
    j.e.expedicaoSino=this.id;
    if(!this.prazo)this.cronometro(false);
    this.salvar();
  }
  private cronometro(preparo:boolean){
    this.libera=this.agora()+(preparo?this.regras.preparoH*hora:0);
    this.prazo=this.libera+this.regras.prazoH*hora;
  }
  votar(id:string){
    const m=this.membros.get(id);
    if(!m||this.concluida)return;
    m.voto=!m.voto;
    if(this.votos>=this.maioria)this.encerrar('O grupo votou pela rendição. A campanha terminou.');
    else this.salvar();
  }
  private retirar(id:string,motivo:string){
    this.membros.delete(id);
    const j=this.presentes.get(id),r=j?.p.ficha.sino;
    if(!j||!r)return;
    r.ativo=false;r.etapa=0;r.extras=[];delete r.expedicao;delete j.e.expedicaoSino;
    this.presentes.delete(id);
    j.avisar({tipo:'sino',ativo:false,etapa:0,extras:[],total:0,nivel:0,combate:'',mensagem:motivo,escoltando:false,emVespera:false});
  }
  abandonar(id:string){
    if(this.concluida){
      const j=this.presentes.get(id);
      if(j?.p.ficha.sino){
        j.p.ficha.sino.ativo=false;
        delete j.p.ficha.sino.expedicao;
        delete j.e.expedicaoSino;
      }
      this.membros.delete(id);this.presentes.delete(id);
      this.salvar();return;
    }
    this.retirar(id,'Você deixou a expedição.');
    for(const m of this.membros.values())m.voto=false;
    if(!this.membros.size)this.fim='Expedição encerrada.';
    this.salvar();
  }
  private encerrar(motivo:string){
    this.fim=motivo;
    for(const id of this.membros.keys())this.retirar(id,motivo);
    this.salvar();
  }
  entrar(j:Aventureiro){
    const id=j.p.identidade,r=j.p.ficha.sino;
    this.presentes.set(id,j);
    if(!r?.ativo)return;
    if(!this.verificar()||this.prazo&&!this.membros.has(id)){
      this.retirar(id,this.fim||'Você foi desligado por inatividade.');
      return;
    }
    if(j.e.nivel<NIVEL_SINO){
      this.retirar(id,REQUISITO_SINO);
      if(this.prazo)this.salvar();
      return;
    }
    if(!this.prazo){
      this.etapa=r.etapa;
      for(const i of r.extras)this.extras.add(i);
      this.admitir(j);
    }else{
      j.e.expedicaoSino=this.id;
      this.sincronizar(j);
    }
  }
  sair(id:string,e:Aventureiro['e']|undefined) {
    if(this.presentes.get(id)?.e===e)this.presentes.delete(id);
  }
  ativos(){return [...this.presentes.values()].filter(j=>j.p.ficha.sino?.ativo&&j.e.nivel>=NIVEL_SINO&&j.central()&&!j.e.morto);}
  concluir(creditos:Set<string>,extra?:number){
    if(extra!==undefined){
      this.extras.add(extra);
      for(const [id,m] of this.membros)if(creditos.has(id))m.ajudou=true;
    }else{
      this.etapa++;
      this.cronometro(this.etapa===7||this.etapa===ABERTURA);
      for(const [id,m] of this.membros){
        m.faltas=m.ajudou||creditos.has(id)?0:m.faltas+1;
        m.voto=false;m.ajudou=false;
        if(m.faltas>=this.regras.ausencias)this.retirar(id,'Você foi desligado por inatividade.');
      }
      if(!this.membros.size)this.fim='Expedição encerrada.';
    }
    this.salvar();
  }
  private sincronizar(j:Aventureiro){
    const r=j.p.ficha.sino;
    if(!r?.ativo)return;
    r.expedicao=this.id;r.etapa=this.etapa;r.extras=[...this.extras];
  }
  private salvar(){
    for(const j of this.presentes.values())this.sincronizar(j);
    this.gravar?.(this.id,{etapa:this.etapa,extras:[...this.extras],libera:this.libera,prazo:this.prazo,fim:this.fim,
      membros:[...this.membros].map(([id,m])=>[id,{...m}])});
  }
}
