import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { montarCombate } from './combate';
import type { Caso } from './catalogo';
import { duracaoMinimaCondicional, quadrosCondicionais } from './condicionais';
import { SEGUNDO_LEQUE } from './leques';
import { quadrosDoChamado } from './chamados-do-bestiario';
import { quadrosDoEventoDeArma } from './armas';

export interface Quadro { tick: number; etapa: string }
export interface Fato { tick: number; t: string; alvo?: string; tipo?: string; dano?: number; cura?: number; fim?: number; id?: string; motivo?: string; x?: number; y?: number; atingidos?: number; resultado?: string }
export function fato(ev: EventoSimulacao): Fato {
  return { tick: ev.tick, t: ev.t, ...('alvoId' in ev && ev.alvoId ? { alvo: ev.alvoId } : {}),
    ...('acaoId' in ev && ev.acaoId ? {acaoId:ev.acaoId}:{}), ...('fonteId' in ev && ev.fonteId ? {fonte:ev.fonteId}:{}),
    ...(ev.t==='projetilFim'?{projetilId:ev.projetilId,...(ev.interceptadoPor?{interceptadoPor:ev.interceptadoPor}:{}),...(ev.defesa?{defesa:ev.defesa}:{})}:{}),
    ...(ev.t==='companheiroTrocado'?{resultado:ev.pet}:{}),
    ...(ev.t==='reviveu'?{resultado:ev.id}:{}),
    ...(ev.t==='variacaoDeArma'?{resultado:ev.variacao}:{}),
    ...(ev.t==='projetilLancado'?{projetilId:ev.projetilId}:{}),
    ...(ev.t==='efeitoResultado' && ev.executou!==undefined?{executou:ev.executou}:{}),
    ...(ev.t==='efeitoResultado' && ev.presaDoDreno?{presaDoDreno:ev.presaDoDreno}:{}),
    ...(ev.t==='impacto' && ev.absorvidoEscudo!==undefined?{absorvidoEscudo:ev.absorvidoEscudo}:{}),
    ...(ev.t==='faseLancada' ? {origem:ev.origem,mira:ev.mira,celulas:ev.celulas}:{}),
    ...(ev.t==='lancaDeOsso'||ev.t==='deslocado'?{origem:{x:ev.deX,y:ev.deY},mira:{x:ev.paraX,y:ev.paraY}}:{}),
    ...(ev.t==='lancaDeOsso'?{fonte:ev.mortoId}:{}),
    ...('habilidadeId' in ev && ev.habilidadeId ? { id: ev.habilidadeId } : {}),
    ...('tipo' in ev ? { tipo: ev.tipo } : {}), ...('fase' in ev ? { tipo: ev.fase } : {}),
    ...('dano' in ev ? { dano: ev.dano } : {}), ...('cura' in ev ? { cura: ev.cura } : {}),
    ...('ateTick' in ev ? { fim: ev.ateTick } : {}), ...('motivo' in ev && ev.motivo ? { motivo: ev.motivo } : {}),
    ...('x' in ev ? {x:ev.x} : {}), ...('y' in ev ? {y:ev.y} : {}),
    ...('atingidos' in ev ? {atingidos:Array.isArray(ev.atingidos)?ev.atingidos.length:ev.atingidos} : {}), ...(ev.t==='invocou' ? {resultado:ev.id} : {}),
    ...(ev.t==='obraSurgiu' ? {resultado:ev.preset} : {}), ...(ev.t==='impacto' ? {resultado:ev.falha?'falha':ev.imune?'imune':'acerto'} : {}) };
}
export function roteiro(caso: Caso) {
  const c = montarCombate(caso);
  const { es, hab, ator, inicio } = c;
  const ok = c.iniciar();
  const eventos: Fato[] = [];
  const tipos = new Set<string>();
  let preparo = 0, lib = inicio, voo = 0, impacto = 0, fim = 0, fimMov = 0, ultimo = inicio;
  let reflexo=0, obra=0, nascimento=0, plantio=0, estouro=0, pisada=0;
  let atordoamento = 0;
  let disparoDoPai=0, campoNasceu=0, campoAte=0, golpeRecebido=0;
  const instantesReais:Quadro[]=[];
  const trajetorias = new Set<string>();
  const retornos: number[] = [];
  const teto = inicio + 7500;
  const comparar=c.pai && ['ult_execucao_presa_1','ult_contragolpe_1'].includes(caso.id);
  let limite = inicio + Math.max(duracaoMinimaCondicional(caso.id), c.pai ? 600 : caso.grupo === 'movimentos' ? 365 : Math.max(150, Math.ceil((hab?.conjuracaoMs ?? 0) / (1000/60)) + 150));
  if(comparar) limite=inicio+2450;
  if(caso.id==='tiro_em_leque') limite=inicio+SEGUNDO_LEQUE+110;
  const ler = () => {
    for (const ev of c.eventos.splice(0)) {
      const daSkill = 'habilidadeId' in ev && ev.habilidadeId === caso.id;
      if (caso.id === 'anel_de_chamas' && ev.t === 'faseLancada' && ev.habilidadeId === 'anel_de_chamas_pulso') {
        eventos.push(fato(ev)); instantesReais.push({tick:ev.tick+3,etapa:'Pulso do anel em '+String(ev.tick)}); continue;
      }
      if (caso.id === 'rajada' && ev.t === 'projetilLancado' && ev.donoId === c.inimigo.id) {
        eventos.push(fato(ev)); instantesReais.push({tick:ev.tick+1,etapa:'Dardo inimigo em voo antes do sopro'}); continue;
      }
      const abertura = c.pai && 'habilidadeId' in ev && ev.habilidadeId===c.pai;
      const anterior = caso.id==='combo_missil_do_orbe' && ('habilidadeId' in ev && (ev.habilidadeId==='orbe_instavel'||ev.habilidadeId==='raio_em_cadeia') || ev.t==='comboFeito');
      const lancaDoServo = caso.id==='dizimo_vital' && ev.t==='lancaDeOsso' && ev.donoId===ator.id;
      const movimento = ev.t === 'movimentoClasse' && ev.mov === caso.id;
      const material = (ev.t === 'vidroRefletiu' || ev.t === 'obraSurgiu') && ev.fonteId === ator.id;
      const variacao=caso.grupo==='arsenal'&&ev.t==='variacaoDeArma'&&ev.fonteId===ator.id;
      const respostaInimiga=['ult_contragolpe_1','contragolpe','postura_de_aparo','seiva_corrosiva','pressagio','retorno_ao_punho','veu_da_noite','mortalha_funebre','contencao'].includes(caso.id)
        && ev.t==='impacto' && ev.alvoId===ator.id && ev.fonteId!==ator.id ||
        caso.grupo==='comuns' && caso.id.startsWith('escudo_') && ev.t==='impacto' && ev.fonteId===c.inimigo.id;
      const veus=caso.id==='mortalha_funebre'||caso.id==='veu_da_noite'||caso.id==='ult_muralha_viva';
      const testemunha=caso.id==='ult_muralha_viva' && ev.t==='impacto' && ev.alvoId===c.aliado.id
        || caso.id==='contencao' && (ev.t==='esquivou' && ev.alvoId===ator.id || ev.t==='projetilLancado' && ev.habilidadeId==='dardo_arcano')
        || veus && (ev.t==='projetilFim'||ev.t==='projetilLancado'&&ev.habilidadeId==='flecha')
        || ev.t==='companheiroTrocado'&&['mergulho','troca_de_companheiro'].includes(caso.id)
        || (caso.id==='desafio'||caso.id==='ult_execucao_presa_1') && ev.t==='efeitoResultado' && ev.tipo==='executar' && ev.origemId===ator.id
        || caso.id==='ult_contragolpe_1' && ev.t==='efeitoResultado' && ev.tipo==='devolver_absorvido' && ev.origemId===ator.id;
      const tentativa = caso.id==='leitura_hesitacao' && (ev.t==='acaoIniciada'||ev.t==='acaoRecusada') && ev.tick>=inicio+12;
      const chamado = caso.grupo === 'arsenal' ? quadrosDoEventoDeArma(caso.id, ev) : quadrosDoChamado(caso.id, ev);
      if (!daSkill && !movimento && !material && !respostaInimiga && !abertura && !tentativa && !testemunha && !anterior && !variacao && !chamado.length && !lancaDoServo) continue;
      instantesReais.push(...chamado);
      const f = fato(ev);
      if (lancaDoServo) instantesReais.push({tick:ev.tick+3,etapa:'Lança do servo atravessa a presa'});
      if (caso.id==='telecinese' && daSkill && ev.t==='deslocado') {
        instantesReais.push({tick:ev.tick+6,etapa:ev.tick<inicio+600?'Arremesso em terreno livre':'Colisão com a parede'});
      }
      if (caso.id==='telecinese' && daSkill && ev.t==='efeitoAplicado' && ev.tipo==='atordoar') instantesReais.push({tick:ev.tick+12,etapa:'Atordoamento após a colisão'});
      if (caso.id === 'prisao_trevas' && daSkill && ev.t === 'efeitoAplicado' && ev.tipo === 'sem_movimento') {
        instantesReais.push({tick: ev.tick + 17, etapa: 'Grilhões no pé da presa puxada'}, {tick: ev.ateTick + 2, etapa: 'Presa solta, ainda marcada'});
      }
      if (caso.id === 'contencao' && ev.t === 'esquivou' && ev.alvoId === ator.id) instantesReais.push({tick: ev.tick + 2, etapa: 'Magia de fora barrada pelo urso'});
      const pulsoDeCura = caso.id==='asas_da_aurora' && ev.t==='efeitoResultado' && ev.tipo==='cura_periodica' && ev.cura>0;
      if (pulsoDeCura) instantesReais.push({tick:ev.tick+3,etapa:'Cura periódica no aliado'});
      if (caso.id==='rajada' && ev.t==='efeitoAplicado' && ev.tipo==='apagar_luz') instantesReais.push({tick:ev.tick+1,etapa:'Tocha apagada e dardo disperso'});
      const chave = [f.t, f.id, f.tipo, f.alvo, f.motivo,f.resultado,'acaoId' in ev ? ev.acaoId : '', 'projetilId' in ev ? ev.projetilId : '', f.cura === 0 ? 'cheio' : '', pulsoDeCura || caso.grupo==='arsenal' && ev.t==='impacto' ? ev.tick : ''].join('/');
      if (!tipos.has(chave)) { tipos.add(chave); eventos.push(f); }
      if(ev.t==='projetilFim' && ev.defesa===caso.id) instantesReais.push({tick:ev.tick+2,etapa:caso.id==='ult_muralha_viva'?'Interceptação pelo portador da Muralha':'Interceptação do projétil pelo véu'});
      if (caso.id==='ult_muralha_viva' && ev.t==='projetilFim' && ev.interceptadoPor) instantesReais.push({tick:ev.tick-6,etapa:'Flecha se aproxima da guarda'});
      if(caso.id==='ult_muralha_viva' && ev.t==='impacto' && ev.absorvidoEscudo) instantesReais.push({tick:ev.tick+3,etapa:'O escudo do aliado absorve o golpe'});
      if(ev.t==='efeitoResultado' && ev.executou) instantesReais.push({tick:ev.tick+4,etapa:'Execução confirmada'});
      if(caso.id==='tiro_em_leque' && daSkill && ev.t==='impacto')instantesReais.push({tick:ev.tick+5,etapa:ev.tick<inicio+SEGUNDO_LEQUE?'Cone original e presas laterais':'Linha de Mira Firme'});
      if(caso.grupo==='comuns' && caso.id.startsWith('escudo_') && ev.t==='impacto' && ev.absorvidoEscudo) {
        instantesReais.push({tick:ev.tick-4,etapa:'Escudo antes do contato'},{tick:ev.tick+5,etapa:'Escudo após absorver o golpe'});
      }
      if(variacao) instantesReais.push({tick:ev.tick+4,etapa:ev.variacao==='riposta'?'Riposta efetiva':'Giro efetivo da arma'});
      if(variacao && caso.id==='basico_montante' && ev.variacao==='giro') instantesReais.push(
        {tick:ev.tick+10,etapa:'Montante passa pelas costas do portador'}, {tick:ev.tick+16,etapa:'Lâmina completa a volta'});
      if(caso.grupo==='arsenal' && ev.t==='impacto' && ['presa_lateral','presa_no_caminho','presa_as_costas','presa_ferida'].includes(ev.alvoId)){
        instantesReais.push({tick:ev.tick+3,etapa:'Contato na '+ev.alvoId.replaceAll('_',' ')});
      }
      if(respostaInimiga && !daSkill){ golpeRecebido ||=ev.tick; continue; }
      if((tentativa || testemunha) && !daSkill)continue;
      if(anterior){
        if(ev.t==='acaoIniciada') instantesReais.push({tick:ev.lancamentoTick-2,etapa:ev.habilidadeId==='orbe_instavel'?'Orbe na primeira mira':'Raio na segunda mira'});
        if(ev.t==='comboFeito') instantesReais.push({tick:ev.tick+2,etapa:'Combo confirmado pelo combate'});
        continue;
      }
      if(abertura) {
        if(ev.t==='acaoIniciada' && ev.inicioTick===inicio) {preparo=ev.lancamentoTick-ev.inicioTick; lib=ev.lancamentoTick;}
        else if(ev.t==='acaoIniciada' && comparar)instantesReais.push({tick:ev.lancamentoTick+3,etapa:'Segundo uso para comparação'});
        if(ev.t==='faseLancada' || ev.t==='impacto') disparoDoPai ||= ev.tick;
        continue;
      }
      if(comparar && daSkill && ev.t==='faseLancada'){
        const segundo=ev.tick>inicio+1850;
        const etapa=caso.id==='ult_execucao_presa_1'?(segundo?'Execução contra a presa ferida':'Golpe final contra a presa saudável'):(segundo?'Contra-ataque após absorver o golpe':'Contra-ataque sem golpe absorvido');
        instantesReais.push({tick:ev.tick+3,etapa});
      }
      ultimo = Math.max(ultimo, ev.tick);
      if (ev.t === 'acaoIniciada' && ev.inicioTick === inicio) { preparo = ev.lancamentoTick - ev.inicioTick; lib = ev.lancamentoTick; }
      if(ev.t==='vidroRefletiu') reflexo ||= ev.tick;
      if(ev.t==='obraSurgiu') obra ||= ev.tick;
      if(ev.t==='invocou') nascimento ||= ev.tick;
      if(ev.t==='soloCriado') plantio ||= ev.tick;
      if(ev.t==='soloPulsou') estouro ||= ev.tick;
      if(ev.t==='armadilhaDisparou') pisada ||= ev.tick;
      if(ev.t==='efeitoAplicado' && ev.tipo==='atordoar') atordoamento ||= ev.tick;
      if(ev.t==='efeitoResultado' && ev.tipo==='cura' && (caso.id==='raio_vampirico' || caso.id==='cura_trevas')) retornos.push(ev.tick);
      if (ev.t === 'faseLancada' || ev.t === 'projetilLancado' || ev.t === 'soloCriado') { if (ev.t === 'projetilLancado') voo ||= ev.tick; }
      if (ev.t === 'impacto' || ev.t === 'efeitoAplicado' || ev.t === 'soloPulsou') impacto ||= ev.tick;
      if (ev.t === 'efeitoAplicado' && ev.ateTick > ev.tick + 1) fim = Math.max(fim, ev.ateTick);
      if (ev.t === 'movimentoClasse' && ev.fase === 'fim') fimMov = ev.tick;
    }
    for (const campo of es.camposTaticos ?? []) if (campo.habilidadeId === caso.id || /^(campo|muro)_/.test(caso.id) && campo.donoId===ator.id) {
      campoNasceu ||= es.tick;
      campoAte = Math.max(campoAte,campo.ateTick);
      fim = Math.max(fim, campo.ateTick);
    }
    if(caso.id==='basico_arcocurto'||caso.id==='basico_serrilhado'){
      for(const p of es.projeteis){
        if(p.habilidadeId!==caso.id || Math.hypot(p.x-ator.px,p.y-ator.py)<.08)continue;
        const chave=String(p.id)+'/'+(p.var?.fase??'ida');
        if(trajetorias.has(chave))continue;
        trajetorias.add(chave);
        const etapa=caso.id==='basico_arcocurto'?'Flecha '+String(trajetorias.size)+' deixa a mão':p.var?.fase==='volta'?'Arma serrilhada na volta':'Arma serrilhada na ida';
        instantesReais.push({tick:es.tick+2,etapa});
      }
    }
    for (const a of es.armadilhas) if (a.habilidadeId === caso.id) fim = Math.max(fim, a.ateTick);
    if (caso.grupo === 'arsenal') {
      const voando = es.projeteis.filter(p => p.habilidadeId === caso.id);
      for (const p of voando) {
        let etapa: string | undefined;
        const curva = p.var;
        if ((caso.id === 'basico_chifre' || caso.id === 'basico_adaga') && curva && hab?.variacao?.ricocheteParede !== undefined && curva.paredes < hab.variacao.ricocheteParede) etapa = 'Ricochete ' + String(hab.variacao.ricocheteParede-curva.paredes) + ' na parede';
        if (caso.id === 'basico_duplo' && voando.length > 1) etapa = 'Duas peças separadas na volta';
        if (caso.id === 'basico_espelhos' && voando.length > 1) etapa = 'Dardo e imagem atrasada em voo';
        if (caso.id === 'basico_arcoguerra' && voando.length > 1) etapa = 'Abertura dos estilhaços';
        if (['basico_arpeu','basico_falcoeiro','basico_machadinha','bumerangue'].includes(caso.id) && curva?.fase === 'volta') etapa = 'Arma no percurso de retorno';
        if (etapa && !trajetorias.has(etapa)) {
          trajetorias.add(etapa);
          const atraso = caso.id === 'basico_duplo' || caso.id === 'basico_espelhos' ? 8 : caso.id === 'basico_arcoguerra' ? 2 : 3;
          instantesReais.push({tick: es.tick + atraso, etapa});
        }
      }
    }
    for (const f of es.atrasados) if (f.habilidadeId === caso.id) limite = Math.max(limite, f.disparaTick + 12);
    if (ator.movimentoClasse?.modo?.id === caso.id) fim = Math.max(fim, ator.movimentoClasse.modo.ateTick ?? 0);
    if (es.tick < inicio + 90) {
      for (const e of es.entidades) if (e.invocacao?.donoId === ator.id && e.invocacao.criadoTick >= inicio && e.invocacao.expiraTick < teto) fim = Math.max(fim, e.invocacao.expiraTick);
    }
    limite = Math.min(teto, Math.max(limite, fim + 8));
  };
  ler();
  if (caso.grupo === 'passivas' || !ok) limite = inicio + 8;
  while (es.tick < limite) { c.passo(); ler(); }
  const quadros: Quadro[] = [];
  const adicionar = (tick: number, etapa: string) => {
    const q = Math.min(teto, Math.max(inicio, Math.round(tick)));
    const existente=quadros.find(f=>f.tick===q);
    if (!existente) quadros.push({ tick: q, etapa });
    else if(etapa==='Execução confirmada') existente.etapa='Impacto e execução confirmada';
  };
  if (!ok || caso.grupo === 'passivas') {
    adicionar(inicio, caso.grupo === 'passivas' ? 'Estado sem conjuração' : 'Tentativa de comando');
    adicionar(inicio + 8, eventos.find(e => e.t === 'acaoRecusada')?.motivo ?? 'Sem fase visual própria');
  } else {
    const petAntes = caso.grupo === 'movimentos' && caso.id === 'troca_de_companheiro';
    adicionar(preparo > 3 ? inicio + preparo * 0.58 : inicio, petAntes ? 'Falcão vivo antes do comando' : preparo > 3 ? 'Conjuração' : caso.grupo === 'etapas' ? 'Antes da etapa' : 'Início');
    if (voo && impacto > voo + 4) adicionar((voo + impacto)/2, 'Em voo');
    if (impacto) adicionar(impacto + 4, 'Primeiro resultado');
    else adicionar(lib + 6, caso.grupo === 'movimentos' ? 'Em movimento' : 'Liberação');
    if (fim > (impacto || lib) + 25 || fimMov) {
      const termino = fimMov || fim;
      adicionar(Math.min(termino - 1, (impacto || lib) + Math.max(12, Math.min(108, (termino-(impacto || lib))*0.5))), 'Sustentação');
      adicionar(termino + 6, termino > teto ? 'Ainda ativo no limite' : 'Após o fim');
    } else {
      adicionar(Math.max(impacto, lib, ultimo) + 16, 'Desfecho');
    }
    for (const q of quadrosCondicionais(caso.id,inicio,lib)) {
      if (retornos.length && /uso, portador/.test(q.etapa)) continue;
      adicionar(q.tick,q.etapa);
    }
    for(const [i,r] of retornos.slice(0,2).entries()) adicionar(r+12,i===0?'Retorno com vida faltando':'Retorno testado com vida cheia');
    if(pisada) adicionar(pisada+2,'Disparo ao pisar');
    if(disparoDoPai) adicionar(disparoDoPai+3,'Abertura da ultimate de origem');
    if(golpeRecebido) adicionar(golpeRecebido+3,'Contato do agressor');
    for(const q of instantesReais) adicionar(q.tick,q.etapa);
    if(campoNasceu && caso.id.startsWith('campo_')) {adicionar(campoNasceu+4,'Campo formado no destino'); adicionar(inicio+139,'Entrada e permanência no campo');}
    if(campoNasceu && caso.id.startsWith('muro_')) adicionar(campoNasceu+4,'Muralha formada na mira');
    if(campoAte && /^(muro|campo)_/.test(caso.id)) adicionar(campoAte+2,'Chão após a expiração do campo');
    if(caso.grupo==='geradas' && hab?.elemento==='fogo' && hab.tipoArea==='quadrado') adicionar(lib-6,'Cinzas na mira antes da chegada');
    if(caso.grupo==='geradas' && hab?.elemento==='raio' && hab.politicaImpacto==='area') adicionar((impacto||lib)+9,'Trajetória da descarga');
    if(caso.id==='leitura_hesitacao') adicionar(inicio+31,'Após a tentativa de ataque e a passada');
    if(caso.id==='leitura_onda_runa') adicionar(inicio+10,'Alvo dentro e alvo fora do raio');
    if(caso.id==='leitura_medo') adicionar(inicio+58,'Posição da presa ferida durante o medo');
    if(caso.id==='leitura_sombra') { adicionar(inicio+33,'Travessia do corpo'); adicionar(inicio+73,'Saída da travessia'); }
    if(caso.id==='golpe_demoniaco' && atordoamento) adicionar(atordoamento+6,'Durante o atordoamento atrasado');
    if(['etapa_glifos_arcanos','etapa_onda_de_laminas','etapa_saraivada','etapa_grito_de_guerra','etapa_unguento_do_cacador','etapa_parede_de_escudos','etapa_cerca_de_armadilhas'].includes(caso.id)) {
      adicionar((impacto || lib)+3,'Abertura do veículo'); adicionar((impacto || lib)+7,'Trajetória e desenho do veículo');
    }
    if(reflexo) adicionar(reflexo+3,'Ricochete na parede');
    if(obra) adicionar(obra+8,'Obra materializada');
    if(nascimento) adicionar(nascimento+12,'Nascimento do reforço');
    if(nascimento && (caso.id==='ult_matilha' || caso.id==='ult_legiao')) {
      const prazo = caso.id==='ult_matilha' ? 300 : 600;
      adicionar(nascimento+prazo-6,'Tropa antes da duração da forma base');
      adicionar(nascimento+prazo+12,'Tropa após a duração da forma base');
    }
    if(nascimento || obra) adicionar(Math.max(inicio+144,ultimo < inicio+150 ? ultimo + 20 : inicio+144),'Portador afastado da criação');
    if(['levante_profano','leitura_feras_voltam','ceifa_de_almas','ult_carcereiros','ult_exercito_em_furia','ult_matilha','ult_legiao','tempestade_de_penas'].includes(caso.id)) adicionar(inicio+174,'Figuras em posições separadas');
    if(caso.id==='armar_teia' || caso.id==='runa_do_medroso') adicionar(inicio+90,'Armada no piso vazio');
    if(caso.id==='golpe_viscoso') adicionar(inicio+119,'Passada depois do acerto');
    if(caso.grupo==='movimentos' && ['ancora_runica','posto_dos_mortos'].includes(caso.id)) {
      adicionar(inicio+16,'Antes do segundo comando'); adicionar(inicio+26,'Depois do segundo comando');
    }
    if(caso.id.startsWith('cogumelo_bomba') && plantio && estouro) {
      adicionar(plantio+3,'Fungo plantado'); adicionar(estouro-8,'Fungo armado, presa afastada'); adicionar(estouro+3,'Detonação do piso');
    }
    if(caso.id==='postura_terra') adicionar(lib+144,'Escudo consumido; botas em atolado');
    if(caso.id==='postura_raio') adicionar(lib+141,'Sobrecarga durante a caminhada');
    if(caso.id==='postura_sagrado') { adicionar(lib+64,'Pulso com vida faltando'); adicionar(lib+124,'Pulso previsto com vida cheia'); }
  }
  return { rota: c.rota, ok, inicio, eventos, quadros: quadros.sort((a,b) => a.tick - b.tick), estadoAte: fim || null };
}
