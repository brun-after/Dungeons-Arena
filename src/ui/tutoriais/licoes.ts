import type { Conteudo } from '../../core/conteudo';
import { idDaFusao, type Receita } from '../../combat/fusao/receita';
import { iniciais, praticas, type AulaInicial } from './iniciais';
import { t, type ChaveTexto } from '../../i18n';

export type Alvo = 'movimento' | 'habilidades' | 'ficha' | 'itens' | 'alquimia' | 'pausa' | 'barra' | 'beber' | 'arpéu';
export interface Licao {
  id: string;
  titulo: string;
  texto: string;
  alvo: Alvo;
  exemplo?: Receita;
  resultado?: string;
  somenteMundo?: boolean;
  // O primeiro golpe também identifica o botão da barra. Os demais compõem a simulação.
  treino?: readonly [string, ...string[]];
}

function formula(id: string, titulo: string, texto: string, exemplo: Receita): Licao {
  return { id, titulo, texto, alvo:'alquimia', exemplo, treino:[idDaFusao(exemplo)] };
}

const fogo = 'projetil_fogo';
const par = [fogo, 'explosao_raio'];
const trio = [...par, 'feixe_gelo'];
export const jogo: readonly Licao[] = [
  { id:'mover', titulo:'Saia da linha de ataque', alvo:'movimento',
    texto:'Ande com as teclas de direção ou o controle na tela. Experimente o primeiro movimento de classe em um lugar seguro. Se aparecer uma mira, indique o destino no mapa.' },
  { id:'mana', titulo:'Alterne as habilidades', alvo:'barra',
    texto:'Selecione um inimigo e use uma habilidade. Observe o custo na barra. Intercalar golpes diferentes pode baratear a repetição. Nas habilidades comuns, ganhar compreensão também reduz o custo.' },
  { id:'treino', titulo:'Veja antes de usar', alvo:'habilidades',
    texto:'O treino mostra o alcance e o efeito do golpe. Pause ou repita sem gastar mana da partida.', treino:['bola_de_fogo'] },
  { id:'ficha', titulo:'Teste seus atributos', alvo:'ficha',
    texto:'O botão ? explica o atributo. Se tiver pontos, use + para comparar estilos. Só confirme se gostar da prévia.' },
  { id:'itens', titulo:'Prepare a mochila', alvo:'itens',
    texto:'Veja o que está equipado antes de trocar uma peça. Compare os bônus com os atributos que sua build usa.' },
  { id:'criar', titulo:'Para que serve Criar?', alvo:'alquimia',
    texto:'Transforme o que encontrou em uma habilidade nova ou em poções para a próxima luta. No Mundo, também dá para criar portais. Vamos começar pelas habilidades.' },
  formula('material','Uma habilidade e um material',
    'Use uma habilidade comum e até três materiais. O Filactério rachado encurta a recarga da Bola de fogo em 25%. Um segundo reduz em 25% o tempo restante. Habilidades de classe, passivas e ultimates ficam de fora.',
    { partes:[fogo], material:'filacterio_rachado', runas:[] }),
  formula('par','Duas habilidades em um espaço',
    'O Núcleo é a base. A segunda habilidade, em Forma, muda como o golpe atinge o alvo. Combine Bola de fogo com Trovão e compare a área e o custo na prévia. O material agora é opcional.',
    { partes:par, material:null, runas:[] }),
  formula('eco','Uma terceira habilidade no Eco',
    'O Eco modifica o par. Acrescente Sopro gélido e compare com a simulação anterior. Também dá para usar uma fusão pronta e outra habilidade, até três partes diferentes no total.',
    { partes:trio, material:null, runas:[] }),
  formula('runas','Ajuste o efeito com runas',
    'Uma runa de outro elemento acrescenta um efeito. A de fogo reforça o fogo que já existe. O par aceita uma runa e o trio aceita duas, contando as herdadas de outra fusão.',
    { partes:trio, material:null, runas:['fogo'] }),
  { id:'feridas', titulo:'Antes de transmutar', alvo:'alquimia',
    resultado:'Uma habilidade ferida sai da barra. Após dois ciclos do Mundo online com este personagem, reequipe-a com o mesmo rank e evoluções. A compreensão volta a zero.',
    texto:'Com 100% de compreensão em todas as partes, a criação é garantida. Você mantém as originais. Para tentar melhorar uma fórmula já conhecida, use a Runa de transmutação no encaixe próprio. Na arena, só é possível simular.',
    exemplo:{ partes:par, material:'filacterio_rachado', runas:['fogo'] } },
  { id:'pocoes', titulo:'Prepare poções para a próxima luta', alvo:'alquimia',
    resultado:'O filtro mostra o que você já pode preparar. Desative-o para conferir o que falta em cada receita.',
    texto:'Escolha uma receita pelo alvo e confira os ingredientes. Prepare fora de combate para se curar, apoiar aliados ou atingir inimigos. Novas receitas aparecem no loot.' },
  { id:'portais', titulo:'Encurte a viagem com um portal', alvo:'alquimia', somenteMundo:true,
    texto:'No Mundo, junte fragmentos fora de combate. Ao usar o portal, escolha uma região descoberta para viajar com o grupo. O portal é temporário e não abre em dungeons.' },
  { id:'menu', titulo:'Volte quando quiser', alvo:'pausa',
    texto:'Na pausa, Tutoriais e updates reúne todas as aulas e novidades. No modo online, o jogo continua enquanto você consulta o menu.' },
];

interface Curso {
  mecanicas: readonly [AulaInicial, AulaInicial, ...Licao[]];
  planos: readonly [Licao, Licao, Licao];
  estilos: readonly [string, string];
}

export const cursos = {
  mago: {
    mecanicas: [
      iniciais.forja_de_auras, iniciais.olho_do_ciclone, praticas.lanca_errante,
    ],
    planos: [
      { id:'recuar', titulo:'Recuar pelo alto', alvo:'movimento', texto:'Use a Mana Zone para regenerar mana e descarregar na área. No ar, aperte Voo Arcano de novo para descarregar e prolongar o voo. Decole de dentro dele ou atravesse-o com Voo Arcano para dobrar o tempo restante uma vez por voo. No ar, mire a Âncora Rúnica no chão com o mouse ou toque no mapa. Use de novo dentro do alcance para voltar.' },
      { id:'zona', titulo:'Defender uma passagem', alvo:'barra', treino:['forja_de_auras','bola_de_fogo'], texto:'Marque a entrada com a Forja e lance fogo de dentro do círculo. Deixe os golens pressionarem quem atravessar.' },
      { id:'cacar', titulo:'Atacar a retaguarda', alvo:'barra', treino:['lanca_errante'], texto:'Prepare a Lança antes de avançar. Toque de novo e priorize o inimigo distante que está atacando seu grupo.' },
    ], estilos:['artilheiro','ocultista'],
  },
  alquimista: {
    mecanicas: [
      iniciais.circulo_petrificacao, iniciais.circulo_refracao,
      { id:'mistura', titulo:'Misture e lance', alvo:'barra', treino:['circulo_petrificacao','circulo_refracao','circulo_petrificacao'],
        texto:'Toque em Resina Viva e depois em Éter Abissal. Confirme com uma das duas para lançar a mistura. Durante a recarga ou no limite de bombas, a primeira fórmula atrai as bombas e a segunda as repele. Os inimigos grudados vão junto. Use Detonar para explodir as bombas e liberar espaço.' },
      { id:'dose', titulo:'Beba a fórmula', alvo:'beber', treino:['circulo_petrificacao','beber'],
        texto:'Prepare uma fórmula e use o segundo movimento, que vira Beber. Até duas doses podem curar juntas. Se beber Resina, use Deslizamento para deixar uma trilha adesiva. Guie a curva de até 90° com o mouse ou o direcional do celular. Propulsão cancela o preparo.' },
    ],
    planos: [
      { id:'recuar', titulo:'Recuar deixando armadilhas', alvo:'barra', treino:['circulo_petrificacao'], texto:'Repita a Resina Viva para lançá-la pura no caminho de quem persegue você. Espere os inimigos se encostarem para espalhar a resina.' },
      { id:'cerco', titulo:'Juntar e detonar', alvo:'barra', treino:['circulo_refracao'], texto:'Lance Éter no grupo. Use o terceiro movimento para detonar as bombas, ou antecipar a implosão se só restarem núcleos.' },
      { id:'apoio', titulo:'Avançar em dupla', alvo:'barra', treino:['circulo_petrificacao','aliado'], texto:'Selecione um aliado antes de confirmar o frasco. Ele ganha ataques imbuídos e leva a bomba por até seis segundos. Detone quando ele alcançar o grupo. Se o tempo acabar, a bomba cai e aguarda o comando.' },
    ], estilos:['prismatico','hermetico'],
  },
  // Marco 63 (23/12/2026, D-239): o Artífice.
  tecnoartifice: {
    mecanicas: [
      iniciais.construto_canhao, iniciais.construto_barreira,
      { id:'sucata', titulo:'Arremesse a sucata', alvo:'barra', treino:['construto_canhao','construto_canhao','construto_canhao','telecinese_arremesso'],
        texto:'Vista, plante e desmonte o Canhão perto do inimigo. Ele deixa cinco destroços no chão por 20 segundos. Use Arremesso em Massa para lançar todos no alvo. Os destroços levam a runa da peça.' },
      { id:'encaixe', titulo:'Encaixe duas peças', alvo:'barra', treino:['construto_canhao','construto_barreira'],
        texto:'Com as duas peças no corpo, elas se encaixam e viram um equipamento novo. O mesmo acontece se você plantar as duas a até uma célula de distância. Separadas, cada uma trabalha por conta própria.' },
      { id:'aliado', titulo:'Empreste uma peça', alvo:'barra',
        texto:'Plante um construto perto de alguém do grupo. O aliado encosta nele e usa a tecla de interagir para vestir. Para trazer a peça de volta, toque no botão dela, de qualquer distância.' },
      { id:'obra', titulo:'Monte a Obra-prima', alvo:'barra',
        texto:'A ultimate une as suas duas peças numa máquina por 12 segundos, com você dentro. Quem está nela leva só 10% do dano, e as teclas das peças viram os golpes dela. Toque na ultimate de novo para sair. Vazia, a máquina luta sozinha, e qualquer aliado do grupo pode entrar.' },
    ],
    planos: [
      { id:'ninho', titulo:'Segurar uma passagem', alvo:'barra', treino:['construto_canhao','construto_canhao'], texto:'Plante as duas peças juntas na entrada e fique atrás delas. Os seus ataques básicos consertam o que está perto. Desmonte quando o grupo inimigo chegar.' },
      { id:'avanco', titulo:'Avançar vestido', alvo:'movimento', texto:'Plante uma peça à frente e use Deslize de Engate para passar por ela. Você a veste sem parar e já chega com o encaixe pronto.' },
      { id:'oficina', titulo:'Equipar o grupo', alvo:'barra', texto:'Plante a Barreira ao lado de quem segura a linha de frente e deixe que ele a vista. Fique com o Canhão e conserte os dois de longe.' },
    ], estilos:['canhoneiro','engenheiro_de_campo'],
  },
  arqueiro: {
    mecanicas: [
      iniciais.flecha_perfurante, iniciais.flecha_herdeira,
      { id:'flechas', titulo:'Combine dois preparos', alvo:'barra', treino:['flecha_perfurante','olho_de_aguia'],
        texto:'O tiro de uma skill de classe absorve os preparos que já estão na corda. Use o Tiro carregado e, antes de disparar os básicos, o Olho da tempestade: a onda dele também arremessa. Os básicos fazem o mesmo e gastam uma carga de cada preparo. A recarga de cada skill só começa quando o preparo dela acaba, então não deixe os básicos para depois.' },
      { id:'espelho', titulo:'Dobrar os tiros', alvo:'movimento', texto:'Use a Linha do Espelho. Em combate, o véu nasce bem perto, entre você e o alvo: é só continuar atirando por ele. Fora de combate, ele se abre para onde o mouse aponta. Cada projétil seu ou de um aliado que cruza o véu vira dois, com 60% da força cada um.' },
      praticas.chuva_de_flechas,
      { id:'arsenal', titulo:'Tudo vira flecha', alvo:'barra', texto:'Na sua mão, qualquer arma ataca de longe. Espada, lança, machado e cajado disparam a aura deles, de ponta para o alvo, com os mesmos efeitos. O tomo dispara o projétil dele em forma de flecha.' },
    ],
    planos: [
      { id:'recuar', titulo:'Manter distância', alvo:'movimento', texto:'Use Salto para Trás quando o inimigo encostar. Evite dano para recuperar a Mira firme e atire de longe.' },
      { id:'linha', titulo:'Alinhar a fileira', alvo:'barra', treino:['flecha_perfurante'], texto:'Mude de lado até alinhar dois inimigos. Use o Tiro carregado no primeiro. O tiro o arremessa contra o segundo, e o básico seguinte repete o arremesso.' },
      { id:'flanco', titulo:'Atirar em movimento', alvo:'arpéu', texto:'Segure Chegada para prolongar o balanço pelo flanco. Guie a curva com o direcional ou o mouse e solte quando a corda ficar dourada para recuperar Mira. Se deu só um toque, toque de novo para descer.' },
    ], estilos:['mira_firme','cacador'],
  },
  aventureiro: {
    mecanicas: [
      iniciais.forma_lobo, iniciais.forma_urso,
      { id:'quimera', titulo:'Monte uma quimera', alvo:'barra', treino:['forma_lobo','forma_urso'],
        texto:'Ative o lobo e, ainda transformado, use o urso. A primeira forma dá o corpo e a segunda acrescenta uma parte. A quimera causa mais dano, mas também recebe mais. Toque no lobo para ficar só com o urso e, quando o lobo recarregar, use-o de novo: são as duas quimeras da dupla. Sem voltar a humano no meio, a rotação fica cheia e você anda e bate mais rápido.' },
    ],
    planos: [
      { id:'flanco', titulo:'Entrar pelo flanco', alvo:'movimento', texto:'Use Corrida astral para atravessar a linha de frente sem ser visto. Ataque só quando chegar ao alvo, pois o golpe quebra o sigilo.' },
      { id:'frente', titulo:'Segurar a passagem', alvo:'barra', treino:['forma_urso'], texto:'Entre de urso perto do grupo e use as garras para recuperar vida. Fique em uma forma só para evitar o dano extra da quimera.' },
      { id:'troca', titulo:'Entrar e sair', alvo:'barra', treino:['forma_lobo'], texto:'Aproxime-se de lobo, golpeie e volte a humano. Alterne os animais para aproveitar a cura, que vale para entrar e para sair de cada forma.' },
    ], estilos:['mestre_de_feras','sobrevivente'],
  },
  guerreiro: {
    mecanicas: [
      iniciais.redemoinho, iniciais.investida_de_escudo,
      { id:'furia', titulo:'Prepare sua aura', alvo:'barra', treino:['investida_de_escudo','redemoinho'],
        texto:'Use uma habilidade comum para preparar o elemento. Abra Posturas e escolha Ofensiva, Defensiva ou Técnica. Só básicos com arma corpo a corpo aplicam a aura ofensiva. O efeito dura 20 s, e o aro do botão mostra quanto falta. Com Frenesi, a próxima habilidade de classe gasta a barra e 20% da vida atual.' },
    ],
    planos: [
      { id:'frente', titulo:'Enfrentar o grupo', alvo:'barra', treino:['redemoinho'], texto:'Espere os inimigos se aproximarem antes de usar Redemoinho. Quanto mais alvos a aura atingir, mais vida você recupera.' },
      { id:'duelo', titulo:'Perseguir um alvo', alvo:'movimento', texto:'Use Marcha de Guerra e percorra quatro células para chegar a oito de Impulso. O Salto preserva a carga. Caminhar sem Marcha não gera Impulso.' },
      { id:'guarda', titulo:'Proteger a retaguarda', alvo:'barra', treino:['investida_de_escudo'], texto:'Escolha Defensiva e intercepte avanços. Do dano do elemento escolhido, 75% vira cura. Para dano físico, 25% vira cura. Use Técnica para deixar no ar um rastro que afeta perseguidores.' },
    ], estilos:['carniceiro','baluarte'],
  },
  necromante: {
    mecanicas: [
      iniciais.dardo_funesto, iniciais.ceifa_de_almas,
      praticas.emboscada,
      { id:'servos', titulo:'Ataque pelos servos', alvo:'barra', treino:['dizimo_vital'],
        texto:'Seu servo retorna sozinho e abates reanimam inimigos. Quando aprender Lanças da escuridão, observe a posição dos mortos antes de lançar. Os disparos partem deles.' },
      { id:'horda', titulo:'Comande a horda', alvo:'ficha',
        texto:'Aperte L ou toque na caveira para ajustar a horda. Espaço ou dois toques na caveira alternam as composições. Segure para abrir a roda e solte sobre uma ordem. O círculo mostra só a vida. Front tem 30% mais vida e ataca com metade da força. Caster tem 30% menos vida e lança magias com bônus de Inteligência. Escolha Dispensar ou Possuir em um morto. Durante a posse, seu corpo segue você e só usa ataques básicos. Abra a Horda para voltar ao corpo.' },
      { id:'reforcos', titulo:'Reforce a horda cheia', alvo:'ficha',
        texto:'Com a horda completa, use Erguer mortos ou uma ultimate que invoque aliados. Os reforços duram pelo tempo da habilidade. Em Gerenciar horda, veja quanto tempo resta para cada um.' },
    ],
    planos: [
      { id:'distancia', titulo:'Atacar de longe', alvo:'barra', treino:['dardo_funesto'], texto:'Deixe um servo na frente. Use Seta de almas e recue antes que o inimigo alcance você.' },
      { id:'troca', titulo:'Escapar da pressão', alvo:'movimento', texto:'Selecione um servo longe da luta e use Troca de Corpo. Sem seleção, você troca com o mais distante.' },
      { id:'ceifa', titulo:'Avançar com a horda', alvo:'barra', treino:['ceifa_de_almas'], texto:'Acompanhe os servos, aproxime-se dos inimigos feridos e use Colheita para buscar abates e reforçar sua linha de frente.' },
    ], estilos:['senhor_da_horda','pestilento'],
  },
} as const satisfies Record<string, Curso>;

export type Classe = keyof typeof cursos;
export type Tema = Classe | 'jogo';
export function ehClasse(id: string | undefined): id is Classe {
  return !!id && Object.hasOwn(cursos,id);
}

export function licoes(conteudo: Conteudo, tema: Tema): readonly Licao[] {
  if (tema === 'jogo') return jogo;
  const curso = cursos[tema];
  const builds = curso.estilos.map(id => {
    const estilo = conteudo.estilos.get(tema)?.find(e => e.id === id);
    if (!estilo) throw new Error('Estilo desconhecido no tutorial ' + id);
    const atributos = Object.keys(estilo.pesos).map(a => t(('atributo.' + a) as ChaveTexto));
    return { id, titulo:'Build · ' + estilo.nome, alvo:'ficha' as const,
      texto:'Experimente ' + atributos.join(' e ') + ' na Ficha. ' + estilo.texto };
  });
  return [...curso.mecanicas, ...curso.planos, ...builds];
}
