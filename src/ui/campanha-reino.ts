import { NIVEL_SINO, REQUISITO_SINO, ABERTURA, AUXILIARES, FORJA, JORNADA, PORTAO, VOLTA, type Marco, type PedidoSino, type VisaoSino } from '../mundo/ultimo-sino';
import './campanha-reino.css';

export function painelSino(raiz:HTMLElement, enviar:(a:PedidoSino)=>void, guiar:(m:Marco)=>void, regiao:(id:string)=>string,
  regras:{bonus:number;ouro:number;preparoH:number;prazoH:number;ausencias:number},avisar:(texto:string)=>void){
  const painel=document.createElement('dialog');
  painel.className='campanha-reino';
  painel.setAttribute('aria-label','O Último Sino');
  const convite=document.createElement('aside');
  convite.className='convite-reino';
  convite.hidden=true;
  let atual:VisaoSino|undefined;
  let naTaverna=false;
  function botao(rotulo:string,acao:()=>void) {
    const b=document.createElement('button'); b.type='button';b.textContent=rotulo;b.onclick=acao;return b;
  }
  function texto(pai:HTMLElement,tag:string,valor:string) {
    const e=document.createElement(tag);e.textContent=valor;pai.append(e);return e;
  }
  const fechar=()=> { painel.close(); };
  const viajar=(voltar:boolean):Marco=>({...voltar?VOLTA:PORTAO,titulo:voltar?'Portal para o vale':'Portal para Véspera',historia:'',acao:'Atravessar'});
  function desenhar() {
    const rolagem=painel.scrollTop;
    const abertos=[...painel.querySelectorAll('details[open]')].map(d=>d.id);
    painel.replaceChildren();
    const topo=document.createElement('header');
    texto(topo,'strong','REINO CENTRAL   /   CAMPANHA I');
    topo.append(botao('Fechar',fechar));painel.append(topo);
    texto(painel,'h2','O Último Sino');
    const a=atual;
    if(!a){
      texto(painel,'p','Viaje até o Reino Central para atender ao chamado.');return;
    }
    const m=JORNADA[a.etapa];
    texto(painel,'small',String(a.total)+' na expedição  ·  Nível '+String(a.nivel)+'  ·  '+String(a.etapa)+' de '+String(JORNADA.length)+' etapas');
    const trilha=document.createElement('progress');trilha.max=JORNADA.length;trilha.value=a.etapa;painel.append(trilha);
    if(!a.ativo && a.emVespera){
      painel.append(botao('Retornar ao Vale dos Sinos',()=>{enviar({a:'sino',op:'portal'});fechar();}));
      return;
    }
    const conselho=a.conselho;
    if(conselho){
      const hora=(t:number)=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
      if(conselho.preparando)texto(painel,'p',(a.etapa===ABERTURA?'As águas da margem ainda estão baixando. Explore Véspera e procure Lia.':'A inscrição só aparece depois que o bronze esfria. Busque suprimentos e aliados.')+' A missão abre em '+hora(conselho.libera)+'.');
      texto(painel,'p','Concluam a missão até '+hora(conselho.prazo)+' ou a expedição recomeça. Derrotas permitem novas tentativas.');
      texto(painel,'small','Ausências seguidas · '+String(conselho.faltas)+' de '+String(conselho.limite)+' até a exclusão');
    }
    if(!a.ativo && m){
      texto(painel,'p','Sete pessoas sumiram de Pedravale. Ninguém se lembra delas. Mas alguém continua pondo oito pratos na mesa.');
      texto(painel,'p','Sua expedição tem progresso próprio. Ao entrar você convoca a party e a guilda no Reino Central. O progresso fica salvo. Há duas preparações de '+String(regras.preparoH)+' h. Cada missão principal tem prazo de '+String(regras.prazoH)+' h após abrir. A exclusão ocorre após '+String(regras.ausencias)+' marcos seguidos sem contribuição. Cada luta usa o nível médio dos participantes ativos + 5.');
      if((a.nivelJogador??0)<NIVEL_SINO)texto(painel,'p',REQUISITO_SINO);
      else if(naTaverna)painel.append(botao('Entrar e convocar aliados',()=> { enviar({a:'sino',op:'entrar'}); }));
      if(!naTaverna)texto(painel,'strong','Procure a taverneira de qualquer vila do Reino Central ou aceite um convite de um aliado.');
      return;
    }
    function objetivo(pai:HTMLElement,o:Marco,acao:()=>void){
      texto(pai,'small',regiao(o.regiao)+' · '+String(o.x)+', '+String(o.y));
      if(o.historia)texto(pai,'p',o.historia);
      const rota=o.regiao==='vespera'!==a?.emVespera?viajar(!!a?.emVespera):o;
      pai.append(botao(rota===o?'Marcar caminho':'Marcar portal',()=>{guiar(rota);fechar();}));
      if(rota===o&&!(o===m&&conselho?.preparando))pai.append(botao(o.acao,acao));
    }
    if(m){
      texto(painel,'h3',m.titulo);
      objetivo(painel,m,()=>{
        if(m.chefe==='sino_vaelthor'){
          const confirmar=botao('Confirmar e despertar Vael’Thor',()=>{enviar({a:'sino',op:'avancar'});fechar();});
          painel.querySelector('.confirmar-sino')?.remove();confirmar.className='confirmar-sino';painel.append(confirmar);confirmar.focus();
        }else {enviar({a:'sino',op:'avancar'});if(m.chefe||m.combate)fechar();}
      });
      if(a.combate)texto(painel,'strong',a.combate);
    }else{
      texto(painel,'h3','O primeiro amanhecer');
      texto(painel,'p',[3,4,6].every(i=>a.extras.includes(i))?
        'Lia chama o rei pelo nome de infância. “Eron, a guerra acabou.” Cada soldado deixa uma carta na soleira de casa. Em Pedravale, pela primeira vez, não sobra pão.':
        'A coroa se parte. Quando Ada acorda, reconhece sete rostos à mesa. Em Véspera, os soldados ainda esperam uma voz que os dispense.');
      texto(painel,'p','Recompensa da batalha final · '+String(regras.ouro)+' de ouro por personagem vivo no campo que causou dano ou curou um aliado. O ouro é pago uma vez por personagem. Cada vitória com participação dá passe livre em todas as cidades do Reino Central por 365 dias do jogo.');
    }
    if((a.ativo && a.etapa>=ABERTURA) || a.emVespera){
      const portal=viajar(a.emVespera);
      texto(painel,'h3',portal.titulo);
      objetivo(painel,portal,()=> { enviar({a:'sino',op:'portal'}); });
    }
    if(a.ativo && a.etapa>=FORJA){
      texto(painel,'h3','A têmpera de Ivo');
      texto(painel,'p',a.arma?'Arma temperada '+a.arma+' · +'+String(regras.bonus)+'% de dano enquanto equipada.':
        'Na forja de uma vila, Ivo melhora uma única arma principal por personagem. Bônus permanente de +'+String(regras.bonus)+'% de dano com ela equipada.');
      if(!a.arma) painel.append(botao('Temperar arma equipada',()=> { enviar({a:'sino',op:'forjar'}); }));
    }
    if(m){
      texto(painel,'h3','Histórias paralelas · '+String(a.extras.length)+' / '+String(AUXILIARES.length));
      AUXILIARES.forEach((o,i)=>{
        if(o.regiao==='vespera'&&a.etapa<ABERTURA)return;
        const feita=a.extras.includes(i);
        const d=document.createElement('details');d.id='sino-extra-'+String(i);d.open=abertos.includes(d.id);
        texto(d,'summary',o.titulo+(feita?' · Concluída':''));
        if(feita)texto(d,'p',o.historia);
        else if(i===3&&a.escoltando){
          texto(d,'p','Lia precisa chegar viva ao portal central. Espere por ela antes de atravessar.');
          d.append(botao('Guiar até o portal',()=>{guiar(viajar(true));fechar();}));
        } else objetivo(d,o,()=> { enviar({a:'sino',op:'auxiliar',indice:i}); });
        painel.append(d);
      });
    }
    if(a.etapa){
      const d=document.createElement('details');d.id='cronica-sino';d.open=abertos.includes(d.id);
      texto(d,'summary','Crônica da expedição');
      for(const o of JORNADA.slice(0,a.etapa)){texto(d,'strong',o.titulo);texto(d,'p',o.historia);}
      painel.append(d);
    }
    if(conselho){
      texto(painel,'h3','Conselho · '+String(conselho.membros)+' participantes');
      painel.append(botao('Convocar novos aliados',()=>{enviar({a:'sino',op:'convocar'});}));
      texto(painel,'p','Rendição · '+String(conselho.votos)+' de '+String(conselho.maioria)+' votos necessários. A maioria encerra a campanha para todos. Os votos expiram a cada marco.');
      painel.append(botao(conselho.votou?'Retirar voto':'Votar pela rendição',()=>{
        if(conselho.votou||window.confirm('Votar para encerrar toda a expedição?'))enviar({a:'sino',op:'render'});
      }));
    }
    if(a.ativo && !a.emVespera)painel.append(botao('Sair da expedição',()=>{
      if(!m||window.confirm('Deixar esta expedição? Os demais poderão continuar sem você.'))enviar({a:'sino',op:'sair'});
    }));
    painel.scrollTop=rolagem;
  }
  function abrir(taverna=false){
    naTaverna=taverna;
    if(!painel.isConnected)raiz.append(painel);
    desenhar();if(!painel.open)painel.showModal();
  }
  function receber(a:VisaoSino) {
    if(a.fora){atual=undefined;convite.hidden=true;if(painel.open)desenhar();return;}
    if(a.convite){
      if(!a.expedicao)return;
      const carta=document.createElement('div');
      const aceitar=a.expedicao;
      if(convite.hidden)convite.replaceChildren();
      convite.append(carta);
      texto(carta,'strong',a.convite+' convocou você para O Último Sino');
      carta.append(botao('Participar',()=>{convite.hidden=true;enviar({a:'sino',op:'entrar',convite:aceitar});abrir();}),
        botao('Recusar',()=>{carta.remove();convite.hidden=!convite.childElementCount;}));
      raiz.append(convite);convite.hidden=false;return;
    }
    if(a.mensagem)avisar(a.mensagem);
    else if(a.ativo && atual?.ativo && a.extras.length>atual.extras.length){
      const m=AUXILIARES[a.extras.find(i=>!atual?.extras.includes(i))??-1];
      if(m)avisar('Concluído · '+m.titulo);
    }
    else if(atual?.ativo && a.ativo && a.etapa>atual.etapa)avisar(JORNADA[a.etapa]?.titulo??'Vitória · O primeiro amanhecer');
    if(a.ativo||a.mensagem)naTaverna=false;
    atual=a;
    if(a.ativo)convite.hidden=true;
    if(painel.open)desenhar();
  }
  return {abrir:()=>{abrir();},abrirNaTaverna:()=>{abrir(true);},receber};
}
