import type { RegiaoDoMundo } from './reino';

/** Fora da malha de vizinhanças e da lista de destinos comuns. A sala só aceita bilhete do portal. */
export const VESPERA: RegiaoDoMundo = {
  id: 'vespera', nome: 'Véspera, o reino sem amanhã', gx: -20, gy: -20, tamanho: 384,
  bioma: 'ruinas', perigo: 'seguro', nivel: [1, 100], tema: null, semente: 130013,
  vila: null, estruturas: [], passagens: [], inimigos: [], escuroBase: .38,
  matas: [{x:79,y:199,raio:42},{x:277,y:225,raio:35},{x:191,y:294,raio:24}],
  coleta: [{itemId:'fragmento_portal',quantidade:12}],
};
export const NIVEL_SINO = 10;
export const REQUISITO_SINO = 'O Último Sino exige nível ' + String(NIVEL_SINO) + ' para iniciar ou participar.';
export const ID_VESPERA = 'regiao:vespera';
export const REF_SINO = 'ultimo_sino';
export const VALE = 'vale_dos_sinos';
export const PORTAO = {regiao:VALE,x:153,y:170};
export const VOLTA = {regiao:'vespera',x:192,y:192};
export interface Marco { regiao:string; x:number; y:number; titulo:string; historia:string; acao:string; chefe?:string; combate?:boolean }
const marco = (regiao:string,x:number,y:number,titulo:string,historia:string,acao:string,chefe?:string):Marco =>
  ({regiao,x,y,titulo,historia,acao,...(chefe && chefe!=='horda' && {chefe:'sino_'+chefe}),...(chefe==='horda'&&{combate:true})});
export const JORNADA: Marco[] = [
  marco('encosta_do_leste',128,141,'I · Uma mesa para oito','Na casa de Ada há oito pratos servidos. Ela mora só. No fundo de cada prato alguém riscou o mesmo pedido. “Se eu esquecer, procure o livro na mata.”','Recolher o oitavo prato'),
  marco('floresta_antiga',95,183,'O livro que sangra','Uma página ainda está quente. Sete nomes se desfazem em pó de bronze. Segure a página contra a luz e proteja o arquivo.','Abrir o arquivo','horda'),
  marco('floresta_antiga',245,77,'O autor das rasuras','O escrivão raspa o oitavo nome. É o de Ada. Ele esconde no punho uma ordem com o selo de um reino ausente dos mapas.','Quebrar a pena','escrivao'),
  marco('serra_das_vigilias',184,131,'II · Os três cacos','O selo mostra um sino quebrado. A guarda da serra ainda marcha em torno do primeiro fragmento. Siga as pegadas que terminam em gelo.','Romper a guarda','horda'),
  marco('pico_gelado',196,70,'A coroa','“Não deixe que ele nos chame de volta.” Haldora veste a coroa do sino. Entre os dentes de bronze há um fio de cabelo de Ada.','Reivindicar a coroa','haldora'),
  marco('colinas_do_sudeste',71,197,'O badalo','Um som de corrente sobe do vale. Malco mantém o badalo preso ao pulso. Cada batida apaga um soldado das lembranças de casa.','Desafiar Malco','carcereiro'),
  marco('salgueiros_de_cobre',234,199,'O corpo de bronze','Na cavidade entre os salgueiros, o último fragmento respira. O que quer que o tenha engolido aprendeu a chamar pela voz de Ada.','Seguir a voz','voraz'),
  marco('vila_do_centro',153,153,'III · O preço da vitória','Junte os cacos. Pelo lado de dentro, milhares de nomes. Vael’Thor prometeu que nenhum de seus soldados morreria. Cumpriu a promessa mesmo depois da guerra.','Decifrar a inscrição'),
  marco('bosque_do_sul',202,116,'Uma forja sem fogo','Ivo, o ferreiro que separou os fragmentos, deixou um rastro de carvão. Os Ceifa-luzes estão incendiando o acampamento.','Defender o acampamento','horda'),
  marco('fortes_da_cinza',92,125,'As tenazes do Fundidor','Ulmar prendeu Ivo à bigorna. Liberte-o e cada aliado poderá temperar uma arma com o bronze que sobrou.','Romper a bigorna','fundidor'),
  marco('pedralva',146,84,'IV · As sete vozes','Ivo reconhece os nomes dos desaparecidos. Sete gerações da mesma família fizeram o juramento. O primeiro, Baltar, gravou a rota de fuga na pedra. Defenda a pedreira até ler o caminho.','Acordar Baltar','horda'),
  marco('bosque_de_vidro',193,234,'A parteira e o espelho','“Eu trouxe Ada ao mundo”, diz Lira. A parteira consegue ver a casa de Pedravale no vidro, mas do outro lado alguém já está servindo o jantar. Parta os reflexos antes que encontrem Ada.','Quebrar o vidro','horda'),
  marco('passo_da_geada',218,125,'As pegadas da sentinela','As pegadas de Nilo vão até a beira do abismo. Nenhuma volta. Finque o estandarte de sua companhia onde o vento ainda pronuncia seu nome.','Erguer a bandeira','horda'),
  marco('brejo_das_lanternas',165,222,'Luzes à deriva','A pequena Íris guardou a brasa da lareira numa lanterna. Entre centenas de reflexos, só um projeta sombra. Proteja essa luz.','Acender a lanterna','horda'),
  marco('escarpa_do_corvo',91,180,'A testemunha alada','O carteiro Silas entregou sua última carta a um corvo. O selo é de Ada. O rei anda usando a caligrafia dela para recrutar vivos.','Interceptar as ordens','horda'),
  marco('vau_do_sal',222,91,'Uma travessia de sal','A barca do velho Noé encalhou no sal. Seu diário conta como Véspera afundou no intervalo entre duas badaladas. Resgate o diário do porão aberto.','Tomar o cais','horda'),
  marco('terracos_do_poente',125,235,'A oitava cadeira','O sétimo nome pertence a Mara, mãe de Ada. Ela trocou de lugar com a filha na hora do chamado. Una as vozes e os sete poderão guiar o sino de volta ao vale.','Reunir as vozes','horda'),
  marco('mata_dos_enforcados',191,203,'A estrada dos condenados','A cada árvore, um uniforme vazio. Corte as cordas para abrir a estrada. Os uniformes ainda guardam as ordens do rei.','Cortar as cordas','horda'),
  marco(VALE,74,76,'O cerco do vale','Sete bandeiras tombaram quando a cidade sumiu. A oitava está marchando sozinha em direção ao sino.','Derrubar o estandarte','estandarte'),
  marco(VALE,153,170,'A porta entre as horas','Ivo fecha a última emenda. O bronze reflete uma rua onde aqui só existe capim. Proteja a passagem por doze badaladas, uma onda por toque. Guarde a última para o trono.','Tocar o sino','horda'),
  marco('vespera',89,300,'V · Véspera, a margem seca','Atravesse o portal do Vale dos Sinos. Além dele, um rio secou há trezentos anos. Neris cobra a passagem em lembranças. Tome dela a primeira chave.','Chamar a barqueira','barqueira'),
  marco('vespera',319,265,'O observatório sem lua','Téssaro manteve uma única noite acesa por três séculos. A segunda chave gira no centro de suas órbitas.','Girar a lente','astrolabio'),
  marco('vespera',63,111,'Galhos de marfim','Cada um dos sete desaparecidos tem seu nome gravado na galhada da Cerva. Quebre a maldição para recuperar a terceira chave.','Chamar os sete','cerva'),
  marco('vespera',282,81,'VI · A praça dos juramentos','As três chaves cabem no peito da estátua do rei. Ao girá-las, vocês ouvem a guarda inteira inspirar ao mesmo tempo.','Sustentar a praça','horda'),
  marco('vespera',189,45,'A décima terceira badalada','“Devolvam meus soldados e eu devolvo os seus.” Reúna os aliados. Só o toque de uma mão viva poderá trazer Vael’Thor ao campo de batalha.','Dar a última badalada','vaelthor'),
];
export const BADALADAS = 12;
export const ABERTURA = JORNADA.findIndex(m=>m.regiao==='vespera');
export const FORJA = JORNADA.findIndex(m=>m.chefe==='sino_fundidor')+1;
export const AUXILIARES: Marco[] = [
  marco('campos_do_oeste',93,109,'Pão para oito','Recupere o cesto de Ada. Uma ração restaura a vida do grupo presente entre as ondas.','Buscar as rações'),
  marco('pantano_sombrio',208,161,'O antídoto de Ossinho','Ossinho reconhece o pó de bronze. Traga a resina para reduzir a vida das hordas em 15%.','Colher resina'),
  marco('ruinas_do_norte',95,239,'Os que desertaram','Resgate os arqueiros que deixaram a guarda. Suas flechas derrubam dois inimigos por onda.','Libertar os arqueiros','horda'),
  marco('vespera',304,158,'A última sineira','Lia sabe ler a inscrição. Encontre-a no pomar e conduza-a viva ao portal. Sua voz impede uma leva de reforços do rei. Se ela cair, volte ao pomar.','Resgatar Lia'),
  marco('vespera',141,332,'A memória do rio','No cais há uma caixa de cartas que nunca saíram da cidade. Descubra o primeiro nome do rei.','Abrir a caixa'),
  marco('vespera',94,174,'O contrasselo','Uma cunha sob a ponte traz o selo da rainha. Encaixe-a na coroa para enfraquecer o rei em 15%.','Extrair a cunha'),
  marco('vespera',248,317,'O sino de barro','Sete brinquedos esperam seus donos entre as raízes. Junte-os às cartas e salve Lia para quebrar o juramento após a vitória.','Reunir os brinquedos'),
];
export const COMUNS = ['sino_raspa','sino_estalo','sino_mariposa','sino_relicario','sino_agulhao','sino_ceifaluz'];
export type OrdemSino = 'entrar'|'convocar'|'render'|'sair'|'avancar'|'forjar'|'portal'|'auxiliar';
export type PedidoSino = {a:'sino';op:OrdemSino; indice?:number; convite?:string};
export interface RegistroSino { expedicao?:string; etapa:number; extras:number[]; ativo:boolean; arma?:string; premio?:boolean }
export interface VisaoSino {
  conselho?:{libera:number;prazo:number;preparando:boolean;votos:number;maioria:number;membros:number;votou:boolean;faltas:number;limite:number}|undefined;
  tipo:'sino'; nivelJogador?:number; fora?:boolean; etapa:number; extras:number[]; ativo:boolean; total:number; nivel:number;
  combate:string; mensagem:string; convite?:string; expedicao?:string; arma?:string; escoltando:boolean; emVespera:boolean;
}
export function lerSino(v: unknown): RegistroSino | undefined {
  if (!v || typeof v!=='object') return;
  const r=v as Partial<RegistroSino>;
  if(typeof r.etapa!=='number'||!Number.isInteger(r.etapa)||r.etapa<0||r.etapa>JORNADA.length||!Array.isArray(r.extras)) return;
  return {etapa:r.etapa,...(typeof r.expedicao==='string' && r.expedicao.length<=80 && {expedicao:r.expedicao}),extras:[...new Set(r.extras.filter(i=>Number.isInteger(i)&&!!AUXILIARES[i]))],ativo:r.ativo===true,
    ...(typeof r.arma==='string'&&{arma:r.arma}),...(r.premio===true&&{premio:true})};
}
