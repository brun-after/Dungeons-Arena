import { iniciarAcao, usarUltimate } from '../../../src/combat/acao';
import { resolverHabilidade } from '../../../src/combat/compilar-habilidade';
import { agendarFase } from '../../../src/combat/fases';
import { invocar } from '../../../src/combat/efeitos-fluxo';
import { absorverEscudo, aplicarEfeito } from '../../../src/combat/efeitos';
import { construirEfeito } from '../../../src/combat/registro-efeitos';
import { criarEstado } from '../../../src/core/estado';
import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { DT_MS } from '../../../src/core/loop';
import { simular } from '../../../src/core/simulacao';
import { criarInimigo, criarJogador } from '../../../src/entities/fabrica';
import { posicionar } from '../../../src/entities/entidade';
import { definirPassiva } from '../../../src/progression/passivas-gerais';
import { planejarCaminho } from '../../../src/world/movimento';
import { opcoesDoPosicionado } from '../../../src/world/populacao';
import { prepararLeque, segundoLeque, SEGUNDO_LEQUE } from './leques';
import { comKit } from '../../../tests/apoio/fases';
import { ctx, familiaDaProva, type Caso } from './catalogo';
import { equiparBasico, prepararMovimentoDaProva, usarMovimentoDaProva, continuarMovimentoDaProva } from './portadores';
import { prepararCondicional, avancarCondicional } from './condicionais';
import { prepararChamado, acompanharChamado } from './chamados-do-bestiario';

function exigir<T>(valor: T | undefined | null): T {
  if (valor == null) throw Error('Conteúdo da prova ausente');
  return valor;
}

export function montarCombate(caso: Caso) {
  const { id, grupo } = caso;
  // Na semente 1 o segundo pulso vence a chance de 35% da Colheita. A testemunha fora do solo continua viva.
  const es = criarEstado({ semente: id === 'basico_colheita' ? 1 : 153, faseId: ctx.fase.id });
  const eventos: EventoSimulacao[] = [];
  const ehMov = grupo === 'movimentos';
  const hab = ehMov ? undefined : exigir(resolverHabilidade(ctx, id));
  const pai = grupo==='etapas' ? familiaDaProva(id) : undefined;
  const comboOrbe = id==='combo_missil_do_orbe';
  const entrada = pai ? exigir(resolverHabilidade(ctx,pai)) : hab;
  const livroDeCampo = grupo==='comuns' && id.startsWith('campo_');
  const livroDeMuro = grupo==='comuns' && id.startsWith('muro_');
  const campoDeApoio=id==='ult_santuario'||id==='ult_peregrino';
  const jogador = (classe: string, nome: string, x: number, y: number) =>
    criarJogador(exigir(ctx.conteudo.classes.get(classe)), nome, x, y, ctx.balance, nome);
  const criatura = (preset: string, nome: string, x: number, y: number) => {
    const p = exigir(ctx.conteudo.presets.get(preset));
    const nivel = nome === 'criatura' ? p.habilidadesPorNivel.find(h=>h.id===id)?.aPartirDoNivel : undefined;
    const afinidade = nome === 'criatura' && id==='toque_funesto' ? {elemento:'trevas' as const, extrema:false} : undefined;
    return criarInimigo(p, nome, x, y, ctx.balance, opcoesDoPosicionado(ctx,p,{preset,x,y,...(nivel?{nivel}:{}),...(afinidade?{afinidade}:{})}));
  };
  const nascimento = hab?.efeitos.some(e => e.tipo === 'invocar_temporario' || e.tipo === 'invocar') || id === 'erguer_estatua';
  const fornalha = id === 'soprar_fornalha' || id === 'inspirar_fornalha';
  const distancia = nascimento ? 3 : fornalha ? Math.max(1,Math.min(3,hab?.raioArea ?? 3)) : Math.max(1, Math.min(3, hab?.alcanceCelulas ?? 3));
  const ator = caso.preset ? criatura(caso.preset, 'criatura', 4, 6) : jogador(caso.classe, 'observador', 4, 6);
  const inimigo = caso.preset ? jogador('guerreiro', 'observador', 4 + distancia, 6) : criatura(['leitura_medo','grito_psiquico'].includes(id)?'goblin':'boneco', 'hostil', 4 + distancia, 6);
  const apoiar = hab?.politicaAlvo === 'aliado' || hab?.politicaAlvo === 'aliados';
  const aliado = caso.preset ? criatura('goblin', 'aliado', 5, 5) : jogador('arqueiro', 'aliado', 5, 5);
  const alvo = apoiar ? aliado : inimigo;
  const mira = { x: alvo.x, y: alvo.y };
  es.entidades.push(ator, inimigo);
  if (apoiar || id === 'pregacao' || id==='campo_sagrado' || campoDeApoio) es.entidades.push(aliado);
  for (const e of es.entidades) {
    e.autoAtaque = false;
    // A ordem da IA é substituída pelo disparo dirigido da mesma ação.
    if (e.controlador === 'ia') e.emDialogo = true;
    e.hpMax = 2000; e.hp = e === inimigo ? 1600 : 900;
    e.mana = e.manaMax = 2000;
  }
  if (ator.bolsa) comKit(ator, [id]);
  else if (!ator.habilidades.includes(id)) ator.habilidades.push(id);
  if (grupo === 'arsenal') equiparBasico(ctx, ator, id);
  if (grupo === 'ultimates' || pai) {
    comKit(ator,exigir(caso.par));
    ator.cargaUltimate = ctx.balance.ultimate.max;
  }
  if(id==='fusao_invocacao_no_fim' && ator.bolsa){
    // O Batedor e o Mestre de feras são as duas pontas mais fortes desta ficha avançada.
    ator.bolsa.atributosBase.sabedoria=85; ator.bolsa.atributosBase.destreza=85;
    ator.atributos.sabedoria=85; ator.atributos.destreza=85;
  }
  if(comboOrbe) comKit(ator,['orbe_instavel','raio_em_cadeia']);
  // Um tick inicial materializa os companheiros da classe e a aparência equipada.
  simular(es, ctx, [], eventos, DT_MS);
  if (grupo === 'movimentos') prepararMovimentoDaProva(es, ctx, ator, id, mira);
  if (id === 'explosao_cadaverica' || id === 'dizimo') {
    invocar(es, ctx, ator, construirEfeito('invocar_temporario', { ref: 'esqueleto', duracaoMs: 60000, valor: 1 }), eventos);
    const servo = es.entidades.find(e => e.invocacao?.donoId === ator.id);
    if (servo) posicionar(servo, inimigo.x, inimigo.y);
  }
  if (hab?.efeitos.some(e => e.tipo === 'levantar')) { aliado.hp = 0; aliado.morto = true; }
  if (hab?.consome) {
    const presa = construirEfeito('armadilha', { duracaoMs: 10000, valor: 5 });
    aplicarEfeito(es, ctx, ator, presa, { id: ator.id, x: ator.x, y: ator.y }, mira, eventos);
  }
  const inicio = es.tick;
  eventos.length = 0;
  prepararCondicional(ctx,es,ator,inimigo,aliado,id,mira);
  prepararChamado(id, ator, inimigo);
  if(id==='ceifa_de_almas') {
    for(const [especie,lado] of [['lobo',-1],['aranha',1]] as const){
      const vitima=criatura(especie,'vitima_'+especie,ator.x+2,ator.y+lado);
      vitima.hp=1; vitima.emDialogo=true; vitima.autoAtaque=false; es.entidades.push(vitima);
    }
  }
  if(id==='tiro_em_leque') prepararLeque(ctx,es,ator,inimigo);
  if(campoDeApoio) posicionar(aliado,mira.x,mira.y+1);
  if(grupo==='comuns' && id.startsWith('escudo_')){
    const protegido=apoiar?aliado:ator;
    posicionar(inimigo,protegido.x+1,protegido.y);
  }
  if(grupo==='comuns' && id.startsWith('cadeia_')){
    const salto=criatura('boneco','presa_lateral',inimigo.x,inimigo.y-1);
    salto.emDialogo=true; salto.autoAtaque=false; es.entidades.push(salto);
  }
  if(livroDeCampo || livroDeMuro) { mira.x=ator.x+2; mira.y=ator.y+1; }
  if(['leitura_hesitacao','leitura_onda_runa','leitura_sombra','leitura_medo'].includes(id)){
    posicionar(inimigo,ator.x+1,ator.y);
    if(id==='leitura_medo'){inimigo.hp=Math.floor(inimigo.hpMax*0.18);inimigo.emDialogo=false;}
    if(id==='leitura_onda_runa'){
      const fora=criatura('boneco','fora',ator.x+3,ator.y);
      fora.emDialogo=true; fora.autoAtaque=false; es.entidades.push(fora);
    }
  }
  if(id==='ult_contragolpe_1') posicionar(inimigo,ator.x+1,ator.y);
  const teia = id === 'armar_teia' || id === 'runa_do_medroso';
  if (teia) { mira.x=ator.x+2; mira.y=ator.y; posicionar(inimigo,ator.x+2,ator.y+2); }
  if (id==='caco_de_vidro') {
    posicionar(ator,8,6); posicionar(inimigo,9,7); mira.x=10; mira.y=6;
  }
  const tabela = id === 'basico_chifre' || id === 'basico_adaga';
  if (tabela) { mira.x = 10; mira.y = 7; }
  let saiu = false, caminhou = false;
  const origemDoPar=caso.reserva?'reserva sem par nos kits; par técnico equipado':'par de exclusivas do '+caso.classe;
  const rota = comboOrbe ? 'Combo real: Orbe instável seguido de Raio em cadeia' : pai ? 'Etapa de '+pai+' · '+origemDoPar : grupo === 'etapas' ? 'Etapa agendada isoladamente pelo motor' : grupo === 'passivas' ? 'Passiva equipada ou conhecida; tentativa de conjurar' :
    ehMov ? 'Comando de movimento da classe' : grupo === 'ultimates' ? 'Ultimate com medidor cheio · '+origemDoPar :
    grupo === 'legadas' ? (caso.legado ?? 'Definição sem portador identificado') + ' · uso equipado na prova' :
    caso.preset ? 'Ação dirigida do preset ' + caso.preset + (id==='toque_funesto'?' por afinidade trevas':'') : 'Lançamento pelo portador';
  const iniciar = () => {
    if (id === 'rajada') {
      aplicarEfeito(es, ctx, inimigo, construirEfeito('tocha', { duracaoMs: 10000 }), inimigo, null, eventos);
      comKit(inimigo, ['dardo_arcano']);
      iniciarAcao(es, ctx, inimigo, 'dardo_arcano', ator.id, eventos);
    }
    if (ehMov) return usarMovimentoDaProva(es, ctx, ator, id, mira, eventos);
    if(comboOrbe) return iniciarAcao(es,ctx,ator,'orbe_instavel',{x:ator.x+1,y:ator.y-1},eventos);
    const h = exigir(entrada);
    if (grupo === 'passivas') {
      definirPassiva(es, ctx, ator, id, true, eventos);
      iniciarAcao(es, ctx, ator, id, undefined, eventos);
      return true;
    }
    if (grupo === 'etapas' && !pai) {
      const destino = h.politicaAlvo==='celula' ? mira : h.politicaAlvo==='proprio' ? ator : alvo;
      agendarFase(es, ator, h.chave, destino, 0);
      return true;
    }
    const pedido = h.politicaAlvo === 'celula' || teia || tabela || id==='caco_de_vidro' ? mira : alvo.id;
    if (grupo === 'ultimates' || pai) return usarUltimate(es, ctx, ator, pedido, eventos);
    return iniciarAcao(es, ctx, ator, id, pedido, eventos);
  };
  const passo = () => {
    if (ehMov) continuarMovimentoDaProva(es, ctx, ator, id, mira, eventos, es.tick - inicio);
    avancarCondicional(ctx,es,ator,inimigo,aliado,id,es.tick-inicio,eventos);
    const t=es.tick-inicio;
    if (id === 'asas_da_aurora' && t === 38) planejarCaminho(aliado, { x: aliado.x+2, y: aliado.y-1 }, ctx, es.tick, eventos);
    if (id === 'troca_de_companheiro' && t === 18) {
      const lobo = es.entidades.find(e => !e.morto && e.invocacao?.donoId === ator.id && e.preset === 'lobo_companheiro');
      if (lobo) {
        lobo.emDialogo = true;
        planejarCaminho(lobo, {x:ator.x-1,y:ator.y+1}, ctx, es.tick, eventos);
      }
    }
    acompanharChamado(ctx,es,ator,inimigo,id,t,eventos);
    if(id==='tiro_em_leque' && t===SEGUNDO_LEQUE) segundoLeque(ctx,es,ator,inimigo,eventos);
    if(grupo==='comuns' && id.startsWith('escudo_') && (t===90||t===230)){
      iniciarAcao(es,ctx,inimigo,inimigo.ataqueBasico,(apoiar?aliado:ator).id,eventos);
    }
    const mostrarInvocados=['levante_profano','leitura_feras_voltam','ceifa_de_almas','ult_carcereiros','ult_exercito_em_furia','ult_matilha','ult_legiao','tempestade_de_penas'].includes(id);
    if(mostrarInvocados&&t===78){
      const convocados=es.entidades.filter(e=>e.invocacao?.donoId===ator.id && !e.morto);
      const pontos=[{x:3,y:4},{x:5,y:5},{x:5,y:7},{x:7,y:4},{x:3,y:7},{x:7,y:7},{x:4,y:3}];
      convocados.forEach((e,i)=>{
        const ponto=pontos[i];
        if(!ponto)return;
        e.emDialogo=true;
        planejarCaminho(e,ponto,ctx,es.tick,eventos);
      });
    }
    if(mostrarInvocados&&t===180) for(const e of es.entidades) if(e.invocacao?.donoId===ator.id)e.emDialogo=false;
    if(comboOrbe && t===83 && !iniciarAcao(es,ctx,ator,'raio_em_cadeia',inimigo.id,eventos)) throw Error('O raio do combo real foi recusado');
    if(livroDeCampo && t===90) planejarCaminho(id==='campo_sagrado'?aliado:inimigo,mira,ctx,es.tick,eventos);
    if(id==='leitura_hesitacao' && t===12) {
      iniciarAcao(es,ctx,inimigo,inimigo.ataqueBasico,ator.id,eventos);
      planejarCaminho(inimigo,{x:inimigo.x,y:inimigo.y+1},ctx,es.tick,eventos);
    }
    if((id==='ult_contragolpe_1'||id==='ult_execucao_presa_1') && t===1850){
      ator.cargaUltimate=ctx.balance.ultimate.max;
      ator.mana=ator.manaMax;
      if(id==='ult_execucao_presa_1')inimigo.hp=Math.ceil(inimigo.hpMax*0.08);
      else posicionar(inimigo,ator.x+1,ator.y);
      const destino=entrada?.politicaAlvo==='celula'?{x:inimigo.x,y:inimigo.y}:inimigo.id;
      if(!usarUltimate(es,ctx,ator,destino,eventos))throw Error('Segunda ultimate de comparação recusada: '+id);
    }
    if(id==='ult_contragolpe_1' && t===1890) iniciarAcao(es,ctx,inimigo,inimigo.ataqueBasico,ator.id,eventos);
    if(teia && es.tick-inicio===105) {
      const a=es.armadilhas.find(a=>a.habilidadeId===id);
      if(a) planejarCaminho(inimigo,a,ctx,es.tick,eventos);
    }
    if(id.startsWith('cogumelo_bomba') && !saiu && es.solos?.some(s=>s.habilidadeId===id)) {
      saiu=true;
      planejarCaminho(inimigo,{x:inimigo.x,y:inimigo.y-3},ctx,es.tick,eventos);
    }
    if(!caminhou && es.tick-inicio>74 && id!=='ult_muralha_viva' && (id==='golpe_viscoso' || nascimento || id==='pedra_arremessada')){
      caminhou=true;
      planejarCaminho(ator,{x:Math.max(1,ator.x-2),y:ator.y},ctx,es.tick,eventos);
    }
    const ativo = ator.efeitos.find(e => e.habilidadeId === id);
    const idade = ativo ? es.tick - ativo.inicioTick : -1;
    if (id === 'postura_terra' && idade === 135) absorverEscudo(ator,1000,es.tick);
    if (id === 'postura_sagrado' && idade === 105) ator.hp = ator.hpMax;
    const andar = id === 'postura_raio' && (idade === 126 || idade === 155) || id==='leitura_sombra' && (t===12 || t===72);
    simular(es, ctx, andar ? [{tick:es.tick,entidadeId:ator.id,cmd:{t:'mover',dir:idade === 126 || t===12 ? 'E' : 'parado'}}] : [], eventos, DT_MS);
  };
  return { es, ator, inimigo, aliado, eventos, inicio, hab, rota, pai, iniciar, passo };
}
