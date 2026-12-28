import { concederPasse } from './reputacao';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import { ticksDe } from '../core/tempo';
import { criarInimigo } from '../entities/fabrica';
import type { Entidade } from '../entities/entidade';
import { celulaDeEntrada, colocarEm } from '../coop/sala-campanha';
import { recalcularFicha } from '../progression/derivados';
import { novoObjeto } from '../world/objeto-novo';
import { passavel } from '../world/fase';
import type { Presenca } from './sala-mundo';
import { NIVEL_SINO, REQUISITO_SINO, ABERTURA, BADALADAS, AUXILIARES, COMUNS, FORJA, ID_VESPERA, JORNADA, PORTAO, REF_SINO, VOLTA, type Marco, type PedidoSino, type VisaoSino } from './ultimo-sino';

type Ponto = {x:number;y:number};
type Local = Ponto & {regiao:string};
export interface Aventureiro {
  e:Entidade; p:Presenca; naTaverna?:()=>boolean; central:()=>boolean; avisar:(a:VisaoSino)=>void;
}
const distancia = (a:Ponto,b:Ponto)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
export function nivelDaCampanha(niveis:number[], bonus:number):number {
  return Math.round(niveis.reduce((s,n)=>s+n,0)/Math.max(1,niveis.length))+bonus;
}

import { ConselhoSino as ExpedicaoSino } from './conselho-sino';
export { ExpedicaoSino };

interface Batalha {
  convocante:string; creditos:Set<string>; marco:Marco; local:Ponto; etapa:number; auxiliar?:number;
  nivel:number; tamanho:number; onda:number; guardas:Set<string>; chefe?:string; fase:number;
}
export interface Cena {
  estado:EstadoJogo; ctx:ContextoSimulacao; vespera:boolean;
  ponto:(destino:Local)=>Ponto|null;
}
export class FrenteSino {
  private batalha:Batalha|null=null;
  private portalAtivo=false;
  private lia:{id:string;guia:string}|null=null;
  private readonly enviadas=new Map<string,string>();
  private readonly patrulhas = new Map<string,number>();
  private readonly expedicao:ExpedicaoSino;
  constructor(reino?:ExpedicaoSino){this.expedicao=reino??new ExpedicaoSino();}
  registrar(j:Aventureiro) {
    this.expedicao.entrar(j);
    this.enviadas.delete(j.p.identidade);
  }
  remover(id:string,e:Entidade|undefined){
    this.expedicao.sair(id,e);
    this.enviadas.delete(id);
  }
  private perto(c:Cena,d:Local,j:Aventureiro) {
    const a=c.ponto(d);
    return a && distancia(j.e,a)<=c.ctx.balance.mundo.sino.raio ? a : null;
  }
  informar(c:Cena,j:Aventureiro,mensagem='',grupo=this.expedicao.ativos()) {
    const {e,p}=j,r=p.ficha.sino, ex=this.expedicao;
    const b=this.batalha;
    const ativo=!!r?.ativo;
    const a:VisaoSino={tipo:'sino',nivelJogador:e.nivel,conselho:ex.painel(p.identidade),ativo,etapa:ex.etapa,extras:[...ex.extras],total:grupo.length,
      nivel:b?.nivel??nivelDaCampanha(grupo.length?grupo.map(j=>j.e.nivel):[e.nivel],c.ctx.balance.mundo.sino.nivel),
      combate:b ? b.marco.titulo+' · '+(b.chefe?'Chefe em combate':'Onda '+String(b.onda))+' · '+String(b.guardas.size)+' em campo' : '',
      mensagem,escoltando:!!this.lia,emVespera:c.vespera,
      ...(r?.arma&&{arma:e.bolsa?.equipamento.arma_principal?.invId===r.arma?'ativa':'guardada'})};
    const chave=JSON.stringify(a);
    if(!mensagem && this.enviadas.get(p.identidade)===chave) return;
    this.enviadas.set(p.identidade,chave);
    j.avisar(a);
  }
  agir(c:Cena,id:string,pedido:PedidoSino,convocar:(j:Aventureiro)=>void,viajar:(lugar:string,p:Ponto)=>void) {
    const ex=this.expedicao,j=ex.presentes.get(id);
    if(!j || !j.central() || j.e.morto || !j.e.bolsa) return;
    const {p,e}=j, r=p.ficha.sino, {op,indice}=pedido;
    const dizer=(m:string)=> { this.informar(c,j,m); };
    if(op==='portal' && c.vespera) {
      if(!this.perto(c,VOLTA,j)) { dizer('Aproxime-se do portal no centro de Véspera.'); return; }
      if(this.lia?.guia===e.id) this.conferirLia(c);
      viajar('regiao:'+PORTAO.regiao,PORTAO);
      return;
    }
    if(e.nivel<NIVEL_SINO){dizer(REQUISITO_SINO);return;}
    if(!ex.verificar())return;
    if(op==='entrar'){
      if(ex.concluida){dizer('Esta expedição já concluiu a história.');return;}
      if(!r?.ativo){
        if(!ex.prazo && r?.expedicao===ex.id && r.etapa<JORNADA.length){
          ex.etapa=r.etapa;
          for(const i of r.extras)ex.extras.add(i);
        }
        p.ficha.sino={...r,ativo:true,expedicao:ex.id,etapa:ex.etapa,extras:[...ex.extras]};
        ex.admitir(j);convocar(j);
      }
      dizer('Você se juntou à expedição do Reino Central.'); return;
    }
    if(!r?.ativo) { dizer('Entre na campanha antes de prosseguir.'); return; }
    if(op==='sair') {
      if(c.vespera) { dizer('Volte pelo portal antes de deixar a expedição.'); return; }
      ex.abandonar(id);return;
    }
    if(op==='convocar'&&!ex.concluida){
      convocar(j);dizer('Chamado enviado aos novos aliados disponíveis no Reino Central.');return;
    }
    if(op==='render'){ex.votar(id);if(!ex.fim)this.informar(c,j);return;}
    if(op==='portal'){
      if(ex.etapa<ABERTURA || !this.perto(c,PORTAO,j)) { dizer('A passagem fica no Vale dos Sinos e exige a vitória no cerco.'); return; }
      viajar(ID_VESPERA,VOLTA);
      return;
    }
    if(op==='forjar'){
      if(ex.etapa<FORJA || r.arma) { dizer('Ivo só pode temperar uma arma por aventureiro.'); return; }
      if(!c.estado.objetos.some(o=>o.tipo==='loja'&&o.ref==='ferreiro'&&distancia(o,e)<=c.ctx.balance.economia.alcanceInteracao))
        { dizer('Aproxime-se da forja de uma vila.'); return; }
      const arma=e.bolsa?.equipamento.arma_principal;
      if(!arma) { dizer('Equipe uma arma na mão principal.'); return; }
      e.temperaSino=r.arma=arma.invId;
      recalcularFicha(e,c.ctx);
      dizer('Ivo gravou o selo na arma principal. Dano +'+String(c.ctx.balance.mundo.sino.bonus)+'% enquanto equipada.'); return;
    }
    if(ex.concluida) return;
    const extra=op==='auxiliar'?indice:undefined;
    if(extra===undefined&&ex.preparando){dizer('Tempo de preparação. Procure aliados e cumpra histórias paralelas.');return;}
    const m=extra===undefined?JORNADA[ex.etapa]:AUXILIARES[extra];
    if(!m || (extra!==undefined && ex.extras.has(extra))) return;
    if(m.regiao==='vespera' && ex.etapa<ABERTURA)return;
    const local=this.perto(c,m,j);
    if(!local) { dizer('Siga o marcador até o objetivo, ao ar livre.'); return; }
    if(extra===3){
      if(this.lia) { dizer('Lia já está a caminho do portal.'); return; }
      const lia=this.criar(c,'peregrino',e,e.nivel,1);
      if(!lia) return;
      lia.nome='Lia, a sineira';lia.tipo='invocacao';lia.equipe=e.equipe;lia.xpBase=0;
      lia.invocacao={donoId:e.id,expiraTick:c.estado.tick+ticksDe(3600000),dominado:false,comportamento:'escoltado',avatar:false,golpesRestantes:0,abates:0,criadoTick:c.estado.tick,nivelDominacao:0};
      this.lia={id:lia.id,guia:e.id};
      dizer('Lia está com você. Proteja-a até o portal central.'); return;
    }
    if(this.batalha) { dizer('Há uma batalha em andamento.'); return; }
    if(!m.chefe && !m.combate) {
      ex.concluir(new Set([id]),extra); dizer('Concluído · '+m.titulo); return;
    }
    const grupo=ex.ativos(), regras=c.ctx.balance.mundo.sino;
    this.batalha={convocante:id,creditos:new Set(),marco:m,etapa:ex.etapa,local,...(extra!==undefined&&{auxiliar:extra}),tamanho:grupo.length,
      nivel:nivelDaCampanha(grupo.map(x=>x.e.nivel),regras.nivel),onda:0,guardas:new Set(),fase:0};
    this.onda(c,this.batalha);
    dizer(m.titulo+' · combate iniciado');
  }
  private criar(c:Cena,preset:string,ponto:Ponto,nivel:number,vida:number) {
    const {ctx,estado}=c, def=ctx.conteudo.presets.get(preset);
    if(!def) return;
    const e=criarInimigo(def,'sino-'+String(estado.proximoId++),ponto.x,ponto.y,ctx.balance,{nivel});
    e.expedicaoSino=this.expedicao.id;
    for(let r=0;r<=14;r++) for(let x=-r;x<=r;x++) for(let y=-r;y<=r;y++){
      if(Math.max(Math.abs(x),Math.abs(y))!==r || !passavel(ctx.fase,ponto.x+x,ponto.y+y)) continue;
      const alvo=celulaDeEntrada(estado,ctx,e,{x:ponto.x+x,y:ponto.y+y});
      if(!passavel(ctx.fase,alvo.x,alvo.y)) continue;
      colocarEm(e,alvo);e.hp=e.hpMax=Math.round(e.hpMax*vida);
      estado.entidades.push(e);return e;
    }
    return undefined;
  }
  private onda(c:Cena,b:Batalha) {
    const ex=this.expedicao, regras=c.ctx.balance.mundo.sino;
    b.onda++;
    if(!b.marco.combate && b.onda===1 && b.marco.chefe) {
      const final=b.marco.chefe==='sino_vaelthor';
      const vida=(b.tamanho===1?1+regras.soloPct/100:1+(b.tamanho-1)*regras.reforcoPct/100)*(final&&ex.extras.has(5)?.85:1);
      const chefe=this.criar(c,b.marco.chefe,b.local,b.nivel,vida);
      if(!chefe){this.batalha=null;return;}
      b.chefe=chefe.id;b.guardas.add(chefe.id);
      if(final) return;
    }
    const escolta = b.chefe && b.fase===0;
    const n=Math.ceil((regras.horda+Math.sqrt(b.tamanho-1)*3)*(escolta ? .5 : 1))-(ex.extras.has(2)?2:0);
    for(let k=0;k<n;k++){
      // Cerco circular, duas colunas ou uma linha de avanço. A badalada muda a direção.
      const formacao=(b.etapa+b.onda)%3;
      const a=k*2*Math.PI/n+b.onda;
      const lado=b.onda%2?1:-1;
      const dx=formacao===0?Math.round(6*Math.cos(a)):formacao===1?(k%2?6:-6):k-Math.floor(n/2);
      const dy=formacao===0?Math.round(6*Math.sin(a)):formacao===1?Math.floor(k/2)-Math.floor(n/4):6*lado;
      const preset=COMUNS[(b.etapa+b.onda+k)%COMUNS.length];
      if(!preset) continue;
      const e=this.criar(c,preset,{x:b.local.x+dx,y:b.local.y+dy},b.nivel,ex.extras.has(1)?.85:1);
      if(e)b.guardas.add(e.id);
    }
  }
  contribuir(estado:EstadoJogo,fonte:string,alvo:string,dano:number,cura:number){
    const b=this.batalha;
    if(!b||(!b.guardas.has(alvo)&&cura<=0))return;
    const autor=buscarEntidade(estado,fonte);
    const dono=autor?.invocacao?.donoId??fonte;
    const equipe=[...this.expedicao.presentes.values()];
    const j=equipe.find(j=>j.e.id===dono&&estado.entidades.includes(j.e));
    if(!j||j.e.nivel<NIVEL_SINO||!j.p.ficha.sino?.ativo||distancia(j.e,b.local)>36)return;
    if((dano>0&&b.guardas.has(alvo))||(cura>0&&alvo!==dono&&equipe.some(a=>a.e.id===alvo&&estado.entidades.includes(a.e)&&distancia(a.e,b.local)<=36)))
      b.creditos.add(j.p.identidade);
  }
  morte(id:string) {
    this.batalha?.guardas.delete(id);
    this.patrulhas.delete(id);
    if(this.lia?.id===id)this.lia=null;
  }
  private conferirLia(c:Cena){
    if(!this.lia) return;
    const lia=buscarEntidade(c.estado,this.lia.id),guia=buscarEntidade(c.estado,this.lia.guia);
    const j=[...this.expedicao.presentes.values()].find(j=>j.e===guia);
    if(lia && guia && j && !lia.morto && !guia.morto){
      if(distancia(lia,VOLTA)>5 || distancia(guia,VOLTA)>10) return;
      this.expedicao.concluir(new Set([j.p.identidade]),3);
    }
    c.estado.entidades=c.estado.entidades.filter(e=>e!==lia);
    this.lia=null;
  }
  atualizar(c:Cena,jogadores:Aventureiro[]) {
    const ex=this.expedicao;
    ex.verificar();
    jogadores=jogadores.filter(j=>{
      if(j.central())return true;
      if(this.enviadas.delete(j.p.identidade))j.avisar({tipo:'sino',fora:true,ativo:false,etapa:0,extras:[],total:0,nivel:0,combate:'',mensagem:'',escoltando:false,emVespera:false});
      return false;
    });
    if(!jogadores.length && !this.batalha && !this.lia) return;
    if(ex.fim){
      c.estado.entidades=c.estado.entidades.filter(e=>!e.id.startsWith('sino-')||e.expedicaoSino!==ex.id);
      this.batalha=null;this.lia=null;return;
    }
    const vivos=jogadores.filter(j=>j.p.ficha.sino?.ativo && j.e.nivel>=NIVEL_SINO && !j.e.morto);
    this.conferirLia(c);
    const b=this.batalha;
    if(b){
      const presentes=vivos.filter(j=>distancia(j.e,b.local)<=36);
      if(!presentes.length || (b.auxiliar===undefined && b.etapa!==ex.etapa)){
        c.estado.entidades=c.estado.entidades.filter(e=>!b.guardas.has(e.id));
        this.batalha=null;
      } else {
        const rei=b.chefe && b.marco.chefe==='sino_vaelthor'?buscarEntidade(c.estado,b.chefe):null;
        if(rei && b.fase<3 && rei.hp<=rei.hpMax*(.75-.25*b.fase)){
          b.fase++;
          if(b.fase!==1 || !ex.extras.has(3))this.onda(c,b);
        }
        if(!b.guardas.size){
          if(ex.extras.has(0))for(const j of presentes)j.e.hp=Math.min(j.e.hpMax,j.e.hp+Math.ceil(j.e.hpMax*.1));
          if(b.marco.combate && b.onda<(b.etapa===ABERTURA-1 && b.auxiliar===undefined?BADALADAS:c.ctx.balance.mundo.sino.ondas)) this.onda(c,b);
          else {
            // Ativar o objetivo local conta para a presença, mas não concede ouro.
            ex.concluir(new Set([...b.creditos,b.convocante]),b.auxiliar);
            this.batalha=null;
            if (b.marco.chefe === 'sino_vaelthor' && ex.concluida) {
              for (const { e, p } of presentes) {
                if (!b.creditos.has(p.identidade) || !p.ficha.sino?.ativo || !e.bolsa) continue;
                concederPasse(p.ficha, 'reino_central', ex.agora(), c.ctx.balance.mundo.ciclo);
                if (!p.ficha.sino.premio) {
                  e.bolsa.ouro += c.ctx.balance.mundo.sino.ouro;
                  p.ficha.sino.premio = true;
                }
              }
            }
          }
        }
      }
    }

    if(ex.id && (ex.etapa>=ABERTURA || c.vespera) && !this.portalAtivo){
      const ponto=c.ponto(c.vespera?VOLTA:PORTAO);
      if(ponto){
        if(!c.estado.objetos.some(o=>o.objetoId==='sino-portal-'+ex.id))c.estado.objetos.push(novoObjeto('sino-portal-'+ex.id,'portal_temporario',ponto.x,ponto.y,{ref:REF_SINO}));
        this.portalAtivo=true;
      }
    }
    if(c.vespera && vivos.length && !ex.concluida) this.patrulhar(c,vivos);
    const grupo=ex.ativos();
    for(const j of jogadores) if(!ex.id||j.p.ficha.sino?.ativo)this.informar(c,j,'',grupo);
  }
  private patrulhar(c:Cena,vivos:Aventureiro[]){
    const regras=c.ctx.balance.mundo.sino;
    const longe=new Set<string>();
    for(const id of this.patrulhas.keys()){
      const e=buscarEntidade(c.estado,id);
      if(!e||vivos.every(j=>distancia(e,j.e)>52)){longe.add(id);this.patrulhas.delete(id);}
    }
    if(longe.size)c.estado.entidades=c.estado.entidades.filter(e=>!longe.has(e.id));
    const nivel=nivelDaCampanha(this.expedicao.ativos().map(j=>j.e.nivel),regras.nivel);
    for(const j of vivos){
      const {x,y}=j.e;
      if(distancia(j.e,VOLTA)<18 || this.patrulhas.size>=40) continue;
      const chave=Math.floor(x/32)*100+Math.floor(y/32);
      if([...this.patrulhas.values()].includes(chave) || (this.visitadas.get(chave)??0)>this.expedicao.agora())continue;
      this.visitadas.set(chave,this.expedicao.agora()+300000);
      for(let k=0;k<4;k++){
        const preset=COMUNS[(chave+k)%COMUNS.length];
        const e=preset&&this.criar(c,preset,{x:x+6-k*3,y:y-7},nivel,1);
        if(e)this.patrulhas.set(e.id,chave);
      }
    }
  }
  private readonly visitadas=new Map<number,number>();
}
