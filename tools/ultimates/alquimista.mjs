// IDs preservados para a barra, as runas e os personagens existentes. O motor da manopla resolve as trajetórias.
import { ult, naMira } from './base.mjs';

const doacao = {
  circulo_refracao: 'Éter Abissal abre o grande buraco negro que captura a matéria.',
  circulo_condensacao: 'Fulminato fornece a ignição e o impulso da explosão.',
  circulo_petrificacao: 'Resina Viva mantém ligados os componentes da reação.',
  circulo_espelho: 'Mercúrio Elástico devolve a energia de cada colisão.',
  circulo_transposicao: 'Óleo Glacial conserva o movimento sobre o terreno.',
  circulo_inversao: 'Cristal de Cisão divide o golpe em facetas e estilhaços.',
  circulo_natureza: 'Enxofre Faminto encontra a presa pelo calor.',
};

const estilos = {
  prismatico: { texto: 'Demolidor projeta cascalho nas rotas abertas.' },
  hermetico: { texto: 'Mutagênico recebe uma carapaça que o acompanha no desfecho.' },
  artifice: { texto: 'Provedor ergue um abrigo de Retorta na borda.' },
  condensador: { texto: 'Destilador separa os resíduos das duas fórmulas em pontos distintos.' },
  andarilho_de_prata: { texto: 'Volátil abre uma rota de retirada na direção oposta à mira.' },
};

function formula(id, par, glifo, cor, nome, visual, narrativa, dica, dados, conjuracaoMs) {
  const eter = par.includes('circulo_refracao');
  const raio = eter ? 6 : 3;
  const texto = (eter ? 'Abre um grande buraco negro. ' : '') + visual + ' ' + dica;
  // Mantemos os dados de dano da família anterior. As antigas curas usam o dado da etapa ofensiva do par.
  const dano = dados.find(Boolean);
  const etapas = dados.slice(1).map((d, i) => {
    const fim = i === dados.length - 2;
    return { nome: fim ? 'desfecho' : 'captura', apos: fim ? 2100 : 1150, ...naMira(raio, d ?? dano) };
  });
  ult('alquimista', par, {
    id, nome, plano: 'chao', onde: 'mira', glifo, cor, img: nome, texto, narrativa, visual,
    doa: Object.fromEntries(par.map(f => [f, doacao[f]])),
    principal: naMira(raio, dano, [], { alcance: 8 }), etapas, conjuracaoMs, estilos,
    nivel: { 2: 'O raio cresce uma célula.', 4: 'O raio cresce mais uma célula.', 5: 'O desfecho se repete.' },
  });
}

formula('prisma_condensado', ['circulo_refracao', 'circulo_condensacao'], 'aniquilacao', '#ff7432',
  'Supernova Negra', 'A singularidade engole matéria na mira. Um disco de fogo fica cada vez mais estreito. O núcleo colapsa e expele a matéria em duas ondas, primeiro pelos lados, depois pelo centro.',
  'Um sol comprimido abre dois braços de fogo.', 'Posicione o centro atrás da linha de frente para varrer os reforços na expulsão.', ['4d6','2d6','1d6'], 1100);

formula('jardim_de_cristal', ['circulo_refracao', 'circulo_petrificacao'], 'carcere', '#edb949',
  'Horizonte de Eventos', 'O buraco negro se prende à criatura atingida e viaja com ela. Tudo que chega à borda se aglutina numa crosta de destroços. O núcleo implode e a crosta se rompe para dentro.',
  'O céu desaba sobre os ombros de uma criatura em fuga.', 'Escolha um inimigo que vai atravessar a horda. Se ele morrer, o buraco negro continua no último ponto. Uma mira vazia ancora no chão.', ['2d6','3d6'], 1100);

formula('luz_invertida', ['circulo_refracao', 'circulo_inversao'], 'santuario', '#b1f7ff',
  'Órbita Partida', 'Um anel de cristal cerca o buraco negro e intercepta disparos. O anel se parte, lança lâminas pelas tangentes e o núcleo suga os fragmentos de volta.',
  'Na órbita do vidro, cada flecha perdida ganha um novo fio.', 'Mire no coração da formação. As lâminas atingem quem foge da borda e cruzam o centro na volta.', ['2d6',null,'1d6'], 1100);

formula('estilhaco_errante', ['circulo_refracao', 'circulo_transposicao'], 'tempestade_de_passos', '#78dcdc',
  'Disco de Acreção', 'O buraco negro inclina o terreno ao redor e cria uma espiral de óleo. A matéria desliza pela espiral até o centro e o último giro a ejeta pela direção da mira.',
  'A última volta da espiral é a primeira de uma avalanche.', 'Escolha a saída do giro para atirar a massa contra uma parede ou outra fileira inimiga.', ['3d6','2d6','2d6'], 1100);

formula('galeria_de_espelhos', ['circulo_refracao', 'circulo_espelho'], 'bastiao', '#83d4ff',
  'Singularidade Errante', 'O próprio buraco negro atravessa o campo, rebate em obstáculos e arrasta a massa capturada. Na última curva, os destroços escapam pela tangente.',
  'O escuro bate na parede e volta acompanhado.', 'Use a parede para fazê-lo passar duas vezes pela mesma formação. Sem parede, ele descreve um arco de retorno.', ['3d6',null,'1d6'], 1100);

formula('espectro_das_naturezas', ['circulo_refracao', 'circulo_natureza'], 'aniquilacao', '#ffb743',
  'Eclipse Térmico', 'O buraco negro persegue a maior fonte de calor. Quando o núcleo se abre, a matéria engolida sai em cometas que buscam os demais alvos aquecidos.',
  'A fome do eclipse acompanha a chama mais viva.', 'Use fogo para mudar o destino da perseguição. Sem calor, vale a presa inicial. Sem outros alvos, os cometas convergem nela.', ['2d6','2d6'], 1100);

formula('coracao_de_pedra', ['circulo_condensacao', 'circulo_petrificacao'], 'cometa', '#f18c2c',
  'Pavio de Âmbar', 'Fios de resina ligam os alvos na área e o ponto de impacto. O fogo percorre cada fio uma vez e fecha o caminho no último nó.',
  'Entre dois passos do inimigo, a resina já teceu um pavio.', 'Mire entre grupos. Contra um único chefe, o fio se estende até a manopla e queima o caminho.', ['5d6','1d6'], 1100);

formula('destilado_vital', ['circulo_condensacao', 'circulo_inversao'], 'renascer', '#ff8577',
  'Demolição Calculada', 'Estacas de cristal atravessam a área em fileiras. As duas bordas explodem em direção ao centro e a última fileira rompe o solo.',
  'Uma fileira de cada lado, e o chão se abre pelo meio.', 'Alinhe o eixo com a rota de fuga. O corredor central parece seguro só até o fechamento.', [null,'2d6',null], 1100);

formula('golpe_transposto', ['circulo_condensacao', 'circulo_transposicao'], 'execucao_presa', '#ff723a',
  'Estrada de Fogo', 'A manopla abre uma trilha inicial na mira e registra o trajeto do Alquimista. A ignição refaz o caminho de volta, inclusive nas curvas.',
  'A última pegada acende todas as anteriores.', 'Cruze a rota dos perseguidores e saia pela lateral. Parado, o fogo percorre a trilha inicial.', ['2d6','4d6'], 1100);

formula('gota_de_mercurio', ['circulo_condensacao', 'circulo_espelho'], 'cometa', '#fde996',
  'Aríete de Prata', 'Um pistão de mercúrio dispara em linha, explode no obstáculo e volta pela linha refletida. Em campo aberto, retorna da extremidade do alcance.',
  'O pistão conserva a força da ida para a volta.', 'Escolha o ângulo da parede para atingir quem está atrás da cobertura.', ['4d6','1d6'], 1200);

formula('essencia_pura', ['circulo_condensacao', 'circulo_natureza'], 'sangria', '#fd572d',
  'Fornalha Predadora', 'Uma chama percorre os inimigos na ordem em que os ataques básicos os assinalam. Sem novas indicações, busca a fonte mais quente e termina nela.',
  'O fogo aprende o nome de cada presa atingida pela manopla.', 'Marque o inimigo prioritário por último ou concentre toda a perseguição no chefe.', ['3d6','4d6'], 1100);

formula('estatuas_de_sal', ['circulo_petrificacao', 'circulo_inversao'], 'fortaleza', '#ffce65',
  'Estufa de Âmbar', 'Cápsulas translúcidas crescem em torno dos alvos. Atacá-las abre uma face e projeta estilhaços na direção do golpe. As demais racham para dentro ao final.',
  'No coração de cada cápsula dorme uma chuva de agulhas.', 'Decida de que lado atacar. As cápsulas nunca bloqueiam aliados nem impedem que acertem o alvo.', ['2d6',null,'2d6'], 1100);

formula('troca_petrea', ['circulo_petrificacao', 'circulo_transposicao'], 'avanco_blindado', '#58ccbc',
  'Prensa de Resina', 'Duas faixas paralelas conduzem inimigos em sentidos opostos e alternam aderência e deslizamento. As faixas se juntam numa costura que prende os alvos.',
  'O piso desliza em direções opostas e se dobra sobre a costura.', 'Trace a costura entre duas frentes para agrupá-las. O fechamento também alcança um alvo isolado.', ['3d6','2d6'], 1100);

formula('estatua_espelhada', ['circulo_petrificacao', 'circulo_espelho'], 'inabalavel', '#92e975',
  'Cama de Gato', 'Pilares de resina esticam fios elásticos sobre o caminho. Uma criatura que cruza um fio é lançada em direção ao outro. O último fio se fecha sobre a passagem.',
  'De um pilar ao outro, os fios devolvem a investida.', 'Tranque uma porta ou jogue o inimigo contra os fios. Os pilares fornecem apoio mesmo sem paredes.', ['2d6',null,'2d6'], 1100);

formula('fossil_vivo', ['circulo_petrificacao', 'circulo_natureza'], 'legiao', '#ffff6c',
  'Colmeia Errante', 'Um ninho adere ao alvo e lança parasitas contra outras fontes de calor. Cada parasita regressa uma vez ao hospedeiro e o ninho se rompe.',
  'A colmeia sempre encontra o caminho de volta.', 'Cole a colmeia no inimigo mais resistente. Se ele estiver isolado, os parasitas voltam diretamente contra ele.', ['2d6','3d6'], 1100);

formula('balanca_invertida', ['circulo_inversao', 'circulo_transposicao'], 'peregrino', '#90afff',
  'Geleira de Vidro', 'Placas deslizam em linha e erguem uma muralha frágil. Um ataque quebra a seção atingida e lança os cacos para o outro lado. As demais tombam no final.',
  'O vidro ergue sua muralha onde o gelo para.', 'Divida a horda e abra uma passagem onde a equipe quiser atacar. Aliados podem atravessar a parede.', [null,'1d6',null], 1100);

formula('reflexo_purificador', ['circulo_inversao', 'circulo_espelho'], 'santuario', '#7bdeff',
  'Galeria de Espelhos', 'Facetas inclinadas transformam o próximo projétil direto do Alquimista em linhas cruzadas. No fim, as facetas se alinham e disparam pela mira original.',
  'Cada face da galeria guarda uma direção do próximo tiro.', 'Escolha qual disparo atravessará a galeria. Na ausência dele, a manopla fornece uma ampola.', [null,'2d6',null], 1100);

formula('natureza_invertida', ['circulo_inversao', 'circulo_natureza'], 'carcereiros', '#e5b720',
  'Coroa de Caça', 'Cristais se fincam nas rotas de fuga de uma presa. Cruzar a borda desperta os estilhaços daquele setor. Ao final, os demais se fecham sobre o centro.',
  'As pontas da coroa olham para dentro.', 'Use contra grupos em dispersão. Uma presa imóvel recebe o fechamento dos cristais restantes.', ['2d6',null,'2d6'], 1100);

formula('portal_de_mercurio', ['circulo_transposicao', 'circulo_espelho'], 'tempestade_de_passos', '#83f4ed',
  'Pista de Colisão', 'Duas correntes de óleo lançam inimigos e massas de mercúrio uns contra os outros. O choque central expele destroços perpendicularmente à pista.',
  'Duas correntes se encontram no centro de uma rua vazia.', 'Escolha a inclinação para atingir também quem ficou nos flancos. A massa de mercúrio substitui um lado vazio.', ['2d6','3d6'], 1100);

formula('semente_errante', ['circulo_transposicao', 'circulo_natureza'], 'armadilha_viva', '#e6982b',
  'Serpente de Combustão', 'Uma serpente de óleo segue a presa. Quando cruza o próprio rastro, a primeira volta fechada incendeia seu interior. Se não cruzar, o rastro inteiro queima no fim.',
  'Quando o rastro morde a cauda, o ar inteiro se acende.', 'Conduza a perseguição em curva. Com um alvo imóvel, a serpente dá a volta em torno dele.', ['2d6','2d6','2d6'], 1100);

formula('mar_de_mercurio', ['circulo_espelho', 'circulo_natureza'], 'muralha_viva', '#e9d5ae',
  'Matilha de Prata', 'Esferas cercam a presa. Quando o Alquimista acerta outra criatura com o básico, a matilha cruza o campo para cercá-la. Ao final, ataca por lados opostos.',
  'Em cada gota de prata vive um caçador.', 'Alterne entre alvos distantes para atravessar um grupo ou mantenha o cerco sobre uma única presa.', ['2d6','2d6'], 1100);
