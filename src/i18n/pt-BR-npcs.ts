import type { IdIcone } from '../data/icones';
import type { PapelDeEncontro } from '../mundo/gerar-missoes';
import type { PapelNpc } from '../mundo/reino';

export interface TextoNpc {
  nome: string;
  oficio: string;
  icone: IdIcone;
  lore: string;
  servico: string;
}

type Papel = Exclude<PapelNpc, 'save' | 'portal'> | PapelDeEncontro | 'errante' | 'noturno' | 'escolta' | 'defesa' | 'guarda';

export const papeisNpc = {
  guarda: {
    nome: 'Guarda do portão', oficio: 'Vigia da muralha', icone: 'escudo',
    lore: 'Um vigia a estrada enquanto o outro confere os passes. Nas Geleiras Eternas, o gelo se acumula nas ombreiras antes mesmo da troca de turno.',
    servico: 'Fale com qualquer um dos dois para consultar a entrada. Se houver taxa, confirme o pagamento para liberar a visita.',
  },
  errante: {
    nome: 'Mercador errante', oficio: 'Caravanas de Filo', icone: 'mochila',
    lore: 'As panelas batem na mochila e nem os lobos viram a cabeça. Antes de partir, os mercadores bebem uma poção criada pelo primeiro alquimista de Filo. Ela apaga todo rastro de mana do corpo. Invisíveis às criaturas, ficam também vulneráveis, sem mana para erguer sequer um escudo.',
    servico: 'Para quando alguém se aproxima. Confira o estoque antes que ele siga viagem.',
  },
  noturno: {
    nome: 'Vendedor da noite', oficio: 'Vigília da praça', icone: 'fogo',
    lore: 'A luz da lanterna guia quem volta da mata. Para as criaturas, a chama flutua sozinha. A poção do primeiro alquimista apaga todo rastro de mana do vendedor e o torna invisível a elas. Sem defesa mágica, ele confia a um vigia a chave do portão.',
    servico: 'Vende suprimentos para a noite na praça da vila. Parte ao amanhecer.',
  },
  mercado: {
    nome: 'Mercador da vila', oficio: 'Mercado de Filo', icone: 'loja',
    lore: 'Nos fundos de cada banca há uma prateleira de frascos sem preço. Guardam a poção do primeiro alquimista, que apaga todo rastro de mana de quem a bebe. Assim os mercadores passam invisíveis às criaturas, mas sem defesa mágica. Cada frasco vazio na prateleira marca uma caravana que ainda não voltou.',
    servico: 'Vende provisões e reúne os anúncios dos aventureiros de todas as vilas.',
  },
  mercador: {
    nome: 'Mercador de masmorra', oficio: 'Comércio além das fendas', icone: 'loja',
    lore: 'Dizem que o primeiro alquimista viu um mercador atravessar uma sala de monstros para entregar uma única poção de cura. O segredo estava no frasco que ele próprio havia bebido. A poção do alquimista apagava todo rastro de mana do corpo, deixando o mercador vulnerável, mas invisível às criaturas.',
    servico: 'Negocia com quem chega à banca durante a expedição.',
  },
  ferreiro: {
    nome: 'Ferreiro', oficio: 'Forja da vila', icone: 'martelo',
    lore: 'Foi batendo numa placa de um orc de Hiemália que os ferreiros de Filo aprenderam a ouvir o gelo rachar por dentro. Hoje todo aprendiz tem de achar uma trinca com os olhos vendados antes de vender a primeira armadura.',
    servico: 'Vende armas e equipamentos do reino durante o dia.',
  },
  alquimista: {
    nome: 'Alquimista da vila', oficio: 'Casa das essências', icone: 'frascos',
    lore: 'O primeiro alquimista deixou a receita da poção dos mercadores no verso de uma fórmula de mana. Para distinguir os dois frascos, seus aprendizes passaram a dar um nó de barbante no gargalo daquele que apaga o rastro. A tradição sobreviveu aos rótulos.',
    servico: 'Abastece aventureiros com poções e outros suprimentos durante o dia.',
  },
  missoes: {
    nome: 'Taverneira', oficio: 'Balcão de missões', icone: 'pergaminho',
    lore: 'Há uma caneca virada para baixo para cada grupo que saiu da vila. Quando a última pessoa volta, a taverneira desvira a caneca e serve a sopa. Se sobra uma na mesa ao cair da noite, ela pega o papel e escreve um pedido de busca.',
    servico: 'Recebe encomendas e reúne os pedidos da vila. Fale com ela para aceitar e entregar missões.',
  },
  banco: {
    nome: 'Banqueiro', oficio: 'Guarda dos cofres', icone: 'bau',
    lore: 'Uma vez, um aprendiz derramou tinta no livro do Reino Central. O banqueiro do Eclipse encontrou a mesma mancha na manhã seguinte. Os dois passaram semanas trocando bilhetes pelas margens até descobrirem como fazer o mesmo com um baú.',
    servico: 'Guarda ouro e itens no mesmo banco em todas as vilas. O depósito fica a salvo se você morrer.',
  },
  viajante: {
    nome: 'Viajante', oficio: 'Encontro na estrada', icone: 'botas',
    lore: 'Nas estradas de Filo, dois riscos cruzados numa árvore significam que alguém ficou para trás. Há viajantes que refazem léguas inteiras ao ver a marca. Um deles ainda está lutando para manter o caminho aberto.',
    servico: 'Luta ao lado dos aventureiros. Converse durante o encontro para ouvir o pedido.',
  },
  refugiado: {
    nome: 'Refugiado', oficio: 'Pedido de resgate', icone: 'refugio',
    lore: 'Os que escapam das vilas apagadas por Umbrália levam uma brasa de casa num pote de barro. Se um dia puderem voltar, é com ela que vão acender a primeira fogueira. Até lá, precisam de alguém que vigie a estrada.',
    servico: 'Pede escolta até um abrigo. Mantenha as criaturas longe durante o trajeto.',
  },
  emissario: {
    nome: 'A Voz da Alvorada', oficio: 'Emissária das fendas', icone: 'estrela',
    lore: 'Quem a encontrou jura que ouviu o próprio nome um instante antes de a luz surgir. A Voz ouve o que se diz junto às fendas de Filo. Às vezes traz um pedido de socorro de uma expedição que ninguém mais esperava encontrar.',
    servico: 'Oferece um contrato por tempo limitado. O encontro termina quando a luz se desfaz.',
  },
  pacto: {
    nome: 'Guardião em trégua', oficio: 'Pacto de masmorra', icone: 'porta',
    lore: 'Nas portas mais antigas de Filo, duas mãos abertas estão gravadas sob a tranca. Os guardiões ainda conhecem o costume. Quando um deles baixa a arma, a passagem pode ser comprada com uma promessa.',
    servico: 'Aceitar o pedido abre a saída. Ferir o guardião durante a conversa rompe a trégua.',
  },
  escolta: {
    nome: 'Peregrino', oficio: 'Escolta em andamento', icone: 'grupo',
    lore: 'Na partida, quem pede escolta entrega ao guia a outra metade de uma fita. As duas pontas só voltam a se unir na entrada do destino. Os nós coloridos nas portas de Filo contam quantos chegaram vivos.',
    servico: 'Segue quem aceitou a missão. Proteja o peregrino até a entrada indicada.',
  },
  defesa: {
    nome: 'Peregrino da vigília', oficio: 'Desafio de defesa', icone: 'escudo',
    lore: 'Durante a vigília, o peregrino carrega uma centelha da fogueira no peito. As criaturas sentem o rastro de mana de longe. É por isso que os companheiros fazem um círculo à sua volta quando começa a primeira onda.',
    servico: 'Mantenha o peregrino vivo até o fim do desafio. Na defesa do acampamento, aproxime-se para renovar o escudo dele.',
  },
} satisfies Record<Papel, TextoNpc>;

export const emPartida = 'A banca já fechou. O mercador segue para o portal.';
export const contratosDeEstrada = 'Missões de estrada';

/** O nome e a fala são os mesmos da conversa em cada reino. Aqui fica a história por trás do pedido. */
export const historiasAndarilhos: Readonly<Record<string, string>> = {
  gelatino: 'O primeiro chapéu de Gelatino foi uma folha de Toxívia. Uma costureira dos Campos do Oeste fez um de verdade, com um furinho exato para a folha passar. É por isso que outro chapéu jamais serviria.',
  irma_celina: 'Celina sabe de cor os nomes enterrados na Cripta das Raízes. A cada visita acrescenta um verso à oração para aqueles cujas lápides a floresta já engoliu.',
  ossinho: 'Ossinho passou a vida tentando prender a memória numa gota de resina. Quando acordou no pântano, ainda sabia a receita de cor. Do próprio nome, não se lembrava.',
  grik: 'O dia em que Grik costurou o fole para que ele parasse de soltar fagulhas foi o último no bando. Agora leva no bolso uma lista das portas que queimou e do preço de cada tábua.',
  caravaneiro_toma: 'Tomás desenha o caminho até o Eclipse na sola das botas. Diz que, se as dunas apagarem as pegadas da caravana, ao menos o próximo viajante saberá para onde ele queria ir.',
  tobias_mineiro: 'Tobias aprendeu a lascar obsidiana pelo reflexo das estrelas na pedra. Nos Ermos, guarda a primeira lasca de cada veio para fazer uma pequena janela na lanterna dos mineiros.',
  vulto_do_troll: 'Gruff passou anos afinando o cristal das costas até fazê-lo cantar com o vento das copas. Os orcs da floresta confundiram a canção com um desafio.',
  ossos_educado: 'Sir Ossos foi sepultado de armadura e luvas brancas. Ao despertar no Pântano das Almas, encontrou uma convocação dos cultistas enfiada entre as costelas. Faltavam a saudação e a assinatura.',
  caravaneiro_perdido: 'Aldo guiava a caravana pelo som dos sinos quando uma rajada enterrou a estrada. Só precisa rever as colunas da Tumba de Arenito. Foi ali que gravou a primeira seta da rota.',
  vulto_das_dunas: 'Xuá se enterra de dia e estende a folhinha para colher orvalho à noite. Sob a areia, conhece pelo som os lugares onde a água ainda corre.',
  guarda_do_sol: 'Ravi mede a passagem das caravanas pela sombra das duas paredes da garganta. Quando o sol toca o fundo, sobe até o alto para contar as bandeiras que saíram do outro lado.',
};
