import type { Item } from './itens';
import { construirEfeito, type TipoEfeito } from '../combat/registro-efeitos';

type Alvo = 'chao' | 'arvore' | 'inimigo' | 'portal' | 'grupo' | 'proprio';
type Efeito = [tipo: TipoEfeito, segundos: number, pct?: number, valor?: number];
interface Formula {
  nome: string;
  descricao: string;
  preco: number;
  alvo: Alvo;
  efeitos: Efeito[];
}
function frasco(nome: string, descricao: string, preco: number, alvo: Alvo, ...efeitos: Efeito[]): Formula {
  return {nome,descricao,preco,alvo,efeitos};
}

export const SEIVA_SAGRADA = 'elixir_seiva_sagrada';
export const elixires = new Map<string,Formula>([
  ['elixir_bosque',frasco('Bosque de Bolso','Plante uma árvore no chão escolhido. Ela dura cinco minutos.',3200,'chao')],
  ['elixir_entalhe',frasco('Coração de Carvalho','Desperte uma árvore. Ela acompanha você e luta até perder toda a vida.',9200,'arvore')],
  ['elixir_palha',frasco('Teatro de Palha','Transforme os inimigos próximos do alvo em bonecos de treino por 20 s. Conservam a vida e não atacam.',8500,'inimigo')],
  ['elixir_abismo',frasco('Alçapão do Acaso','Em 3 s, um portal leva você ou o inimigo escolhido e os vizinhos a outro ponto da região.',6700,'portal')],
  ['elixir_rebobinar',frasco('Areia de Ontem','Remova a recarga das suas habilidades e recupere toda a mana.',8100,'proprio')],
  ['elixir_hidra',frasco('Nove Gargantas','Por 18 s, seus ataques básicos alcançam quatro células além do normal e atingem oito alvos extras.',5400,'proprio',['ab_multi_alvo',18,0,8],['ab_alcance',18,0,4])],
  ['elixir_aurora',frasco('Aurora Engarrafada','Purifique seu grupo e proteja todos contra dano por 6 s.',8900,'grupo',['purificar',0],['imune_dano',6])],
  ['elixir_nevoeiro',frasco('Procissão dos Ausentes','O grupo desaparece por até 12 s e atravessa corpos por 20 s.',4900,'grupo',['invisivel',12],['fantasma',20])],
  ['elixir_vitral',frasco('Catedral de Vidro','Envolva o grupo em escudos de 350 pontos por 30 s e intercepte projéteis por 10 s.',7100,'grupo',['escudo',30,0,350],['intercepta',10,0,8])],
  ['elixir_cometa',frasco('Cauda de Cometa','Corra 120% mais rápido por 25 s e atravesse corpos. Esquiva de 60% durante a corrida.',4600,'proprio',['acelerado',25,120],['fantasma',25],['esquiva',25,60])],
  ['elixir_motim',frasco('Baile dos Traidores','Enfeitice os inimigos ao redor do alvo por 9 s, voltando-os contra os próprios aliados.',7400,'inimigo',['enfeiticado',9])],
  ['elixir_boreal',frasco('Inverno Imóvel','Congele os inimigos por 8 s e aumente o dano que recebem em 65% por 15 s.',6900,'inimigo',['congelado',8],['exposto',15,65])],
  ['elixir_eclipse',frasco('Eclipse de Veludo','Apague a visão e silencie os inimigos durante 12 s.',5700,'inimigo',['sem_visao',12],['silenciar',12])],
  ['elixir_banquete',frasco('Banquete Astral','Por 30 s, o grupo recupera 30 de vida e 15 de mana por pulso.',6300,'grupo',['cura_periodica',30,0,30],['recuperar_recurso',30,0,15])],
  ['elixir_pavio',frasco('Pomar de Brasas','Enraíze os inimigos por 6 s e incendeie a área atingida por 10 s, causando 28 de dano por pulso.',6200,'inimigo',['enraizado',6],['queimando',10,0,28])],
  ['elixir_coro',frasco('Coro dos Gigantes','O grupo causa 75% mais dano durante 20 s. Os ataques básicos atingem mais três alvos.',7800,'grupo',['bonus_dano',20,75],['ab_multi_alvo',20,0,3])],
  ['elixir_fome',frasco('Dízimo Rubro','Os inimigos sangram por 15 s. Cada golpe contra eles cura o atacante em 25 pontos.',5900,'inimigo',['sangrando',15,0,14],['consagrado',15,0,25])],
  ['elixir_sol',frasco('Sol na Garganta','Durante 15 s, garanta críticos e atravesse alvos com projéteis. Sua próxima magia recebe 150% de dano extra.',8300,'proprio',['critico_garantido',15],['atravessar',15],['sobrecarga',15,150])],
  ['elixir_ruina',frasco('Silêncio das Coroas','Dissipe até oito bênçãos por inimigo e reduza o dano que causam e a cura recebida em 70% por 18 s.',6500,'inimigo',['dissipar',0,0,8],['definhando',18,70])],
  [SEIVA_SAGRADA,frasco('Seiva sagrada para árvores vivas','use numa árvore viva natural (Não deve funcionar em árvores vivas criadas pelo jogador)',10,'arvore')],
  ['elixir_pulso',frasco('Mil Tambores','Por 20 s, reduza a recarga dos ataques básicos do grupo em 65% e acrescente 35 de dano a cada golpe básico.',6800,'grupo',['ab_recarga',20,65],['ab_dano',20,0,35])],
]);

export function registrarElixires(itens: Map<string,Item>) {
  const modelo = itens.get('pocao_vida');
  if (!modelo) return;
  for (const [id,f] of elixires) {
    const area = f.alvo === 'grupo' ? ' Raio de 6 células.' : f.alvo === 'inimigo' || f.alvo === 'portal' ? ' Raio de 3 células.' : '';
    itens.set(id,{ ...modelo,id,nome:id === SEIVA_SAGRADA ? f.nome : 'Elixir · '+f.nome,descricao:f.descricao+area,
      valorBase:f.preco,raridade:id === SEIVA_SAGRADA ? 'comum' : 'lendario',dropavel:false,
      efeitos:f.efeitos.map(([tipo,s,pct=0,valor=0]) => construirEfeito(tipo,{ duracaoMs:s*1000,pct,valor })) });
  }
}
