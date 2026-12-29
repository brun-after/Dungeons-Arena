import { ExpedicaoSino, FrenteSino, type Aventureiro, type Cena } from './expedicao-sino';
import type { LivroSino } from './conselho-sino';
import { NIVEL_SINO, REQUISITO_SINO, PORTAO, JORNADA, type PedidoSino } from './ultimo-sino';
import type { Entidade } from '../entities/entidade';

/** Diretório entre salas. O cliente só escolhe entre convites entregues a esse personagem. */
export class ExpedicoesReino {
  readonly presentes=new Map<string,Aventureiro>();
  private readonly grupos=new Map<string,ExpedicaoSino>();
  private readonly convites=new Map<string,Set<string>>();
  private proximo=1;
  constructor(private readonly novoId?:()=>string,private readonly agora:()=>number=()=>0,
    private readonly gravar?:(id:string,l:LivroSino)=>void){}
  esquecer(id:string) {
    if (this.grupos.get(id)?.presentes.size) return;
    this.grupos.delete(id);
    for (const convites of this.convites.values()) convites.delete(id);
  }
  async carregar(id:string,ler:(id:string)=>Promise<LivroSino|null>){
    if(this.grupos.has(id))return;
    const livro=await ler(id);
    if(livro&&!this.grupos.has(id))this.grupos.set(id,new ExpedicaoSino(id,this.agora,this.gravar,livro));
  }
  private obter(id:string) {
    let g=this.grupos.get(id);
    if(!g){
      g=new ExpedicaoSino(id,this.agora,this.gravar);
      this.grupos.set(id,g);
    }
    return g;
  }
  registrar(j:Aventureiro) {
    this.presentes.set(j.p.identidade,j);
    const r=j.p.ficha.sino;
    if(!r?.ativo)return;
    r.expedicao??=this.criarId();
    this.obter(r.expedicao).entrar(j);
  }
  private criarId(){return this.novoId?.()??'grupo-'+String(this.proximo++);}
  atual(j:Aventureiro){
    const r=j.p.ficha.sino;
    return r?.ativo && r.expedicao ? this.grupos.get(r.expedicao):undefined;
  }
  remover(id:string,e:Entidade|undefined){
    const j=this.presentes.get(id);
    if(!j||j.e!==e)return;
    this.atual(j)?.sair(id,e);this.presentes.delete(id);this.convites.delete(id);
  }
  escolher(j:Aventureiro,pedido:PedidoSino){
    const atual=this.atual(j);
    if(atual || pedido.op!=='entrar' || !j.central() || j.e.morto)return atual;
    const r=j.p.ficha.sino;
    let g:ExpedicaoSino|undefined;
    if(pedido.convite){
      if(!this.convites.get(j.p.identidade)?.has(pedido.convite))return;
      g=this.grupos.get(pedido.convite);
      if(!g||g.concluida||!g.verificar())return;
    }else if(r?.expedicao && r.etapa<JORNADA.length && !this.grupos.get(r.expedicao)?.concluida){
      g=this.obter(r.expedicao);
    }else{
      // Dois membros da mesma party podem aceitar no mesmo tick antes de ver a notificação.
      const party=j.p.grupo;
      const aliado=party && [...this.presentes.values()].find(a=>a.p.grupo===party && a.central() && a.p.ficha.sino?.ativo && !this.atual(a)?.concluida);
      g=(aliado && this.atual(aliado))||this.obter(this.criarId());
    }
    if(r && r.expedicao!==g.id){
      // Têmpera e prêmio são pessoais. Não importar capítulos ou favores de outra expedição.
      j.p.ficha.sino={...r,expedicao:g.id,etapa:g.etapa,extras:[...g.extras],ativo:false};
    }
    this.convites.delete(j.p.identidade);
    g.entrar(j);
    return g;
  }
  convidar(de:Aventureiro,ids:Iterable<string>){
    const g=this.atual(de);
    if(!g||g.concluida||de.e.nivel<NIVEL_SINO||!de.central())return;
    for(const id of new Set(ids)){
      const j=this.presentes.get(id);
      if(!j||j===de||j.e.nivel<NIVEL_SINO||!j.central()||this.atual(j))continue;
      const cartas=this.convites.get(id)??new Set<string>();
      if(cartas.has(g.id))continue;
      if(cartas.size>=20)cartas.delete([...cartas][0]??'');
      cartas.add(g.id);this.convites.set(id,cartas);
      j.avisar({tipo:'sino',ativo:false,etapa:g.etapa,extras:[...g.extras],total:g.ativos().length,nivel:0,
        combate:'',mensagem:'',convite:de.e.nome,expedicao:g.id,escoltando:false,emVespera:false});
    }
  }
}

/** Um controlador de ondas por sala e expedição, inclusive quando dois grupos estão no mesmo altar. */
export class SinosDaSala {
  private readonly frentes=new Map<ExpedicaoSino,FrenteSino>();
  private readonly inicio=new FrenteSino();
  constructor(private readonly rede=new ExpedicoesReino()){}
  private frente(g:ExpedicaoSino|undefined){
    if(!g)return this.inicio;
    let f=this.frentes.get(g);
    if(!f){f=new FrenteSino(g);this.frentes.set(g,f);}
    return f;
  }
  private comitiva(c:Cena,j:Aventureiro) {
    for(const e of c.estado.entidades){
      if(e.invocacao?.donoId!==j.e.id || e.id.startsWith('sino-'))continue;
      if(j.e.expedicaoSino)e.expedicaoSino=j.e.expedicaoSino;
      else delete e.expedicaoSino;
    }
  }
  registrar(j:Aventureiro,c:Cena){
    this.rede.registrar(j);
    if(j.e.expedicaoSino)this.comitiva(c,j);
  }
  informar(c:Cena,j:Aventureiro){this.frente(this.rede.atual(j)).informar(c,j);}
  remover(id:string,e:Entidade|undefined){
    this.rede.remover(id,e);
    this.inicio.remover(id,e);
    for(const f of this.frentes.values())f.remover(id,e);
  }
  agir(c:Cena,id:string,a:PedidoSino,convocar:(j:Aventureiro)=>void,viajar:(lugar:string,p:{x:number;y:number})=>void){
    const j=this.rede.presentes.get(id);
    if(!j || !j.central())return;
    if(c.vespera&&!this.rede.atual(j)){
      if(a.op==='portal')viajar('regiao:'+PORTAO.regiao,PORTAO);
      return;
    }
    // A localização é conferida de novo no aceite, mesmo se o quadro ficou aberto.
    if(j.e.nivel<NIVEL_SINO){
      this.inicio.informar(c,j,REQUISITO_SINO);
      return;
    }
    if(a.op==='entrar'&&!a.convite&&!this.rede.atual(j)&&!j.naTaverna?.()){
      this.inicio.informar(c,j,'Fale com a taverneira de uma vila do Reino Central para iniciar O Último Sino.');
      return;
    }
    const g=this.rede.escolher(j,a);
    if(!g){
      this.inicio.informar(c,j,a.convite?'Este convite não está mais disponível.':'Entre na campanha antes de prosseguir.');
      return;
    }
    if(a.op==='entrar')this.inicio.remover(id,j.e);
    this.frente(g).agir(c,id,a,convocar,viajar);
    if(a.op==='entrar'||a.op==='sair')this.comitiva(c,j);
    if(!j.p.ficha.sino?.ativo)g.sair(id,j.e);
  }
  evento(estado:Cena['estado'],ev:import('../core/simulacao').EventoSimulacao){
    if(ev.t!=='impacto'&&ev.t!=='efeitoResultado')return;
    if(!ev.alvoId.startsWith('sino-')&&!ev.cura)return;
    for(const f of this.frentes.values())f.contribuir(estado,ev.t==='impacto'?ev.fonteId:ev.origemId,ev.alvoId,ev.dano,ev.cura);
  }
  morte(id:string){for(const f of this.frentes.values())f.morte(id);}
  atualizar(c:Cena,jogadores:Aventureiro[]){
    const porFrente=new Map<FrenteSino,Aventureiro[]>();
    for(const j of jogadores){
      const g=this.rede.atual(j);
      g?.verificar();
      if(!j.p.ficha.sino?.ativo&&g)this.comitiva(c,j);
      const f=this.frente(this.rede.atual(j));
      const lista=porFrente.get(f)??[];lista.push(j);porFrente.set(f,lista);
    }
    this.inicio.atualizar(c,porFrente.get(this.inicio)??[]);
    for(const [g,f] of this.frentes){
      const lista=porFrente.get(f);
      f.atualizar(c,lista??[]);
      if(!lista){
        c.estado.objetos=c.estado.objetos.filter(o=>o.objetoId!=='sino-portal-'+g.id);
        c.estado.entidades=c.estado.entidades.filter(e=>!e.id.startsWith('sino-')||e.expedicaoSino!==g.id);
        this.frentes.delete(g);
      }
    }
  }
}
