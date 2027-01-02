import type { Conteudo } from '../../core/conteudo';
import { idDaFusao, type Receita } from '../../combat/fusao/receita';
import { iniciais, praticas, type AulaInicial } from './iniciais';
import { t, type ChaveTexto } from '../../i18n';

export type Alvo = 'movimento' | 'habilidades' | 'ficha' | 'itens' | 'alquimia' | 'pausa' | 'barra' | 'beber' | 'horda';
export interface Licao {
  id: string;
  titulo: string;
  texto: string;
  alvo: Alvo;
  movimento?: string;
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
  { id:'placas', titulo:'Acerte a placa e o corpo', alvo:'barra',
    texto:'Chefes têm placas sobre a vida. Inimigos comuns ganham placas no nível 50. Golpes comuns desgastam uma placa por vez. Um golpe perfurante também tira vida do corpo. Espere passar a imunidade entre placas e destrua os objetivos que protegem o chefe. Veja como perfurar na aula do seu personagem.' },
  { id:'veteranos', titulo:'Abra a guarda dos veteranos', alvo:'movimento',
    texto:'Na campanha e no Mundo, inimigos a partir do nível 21 aprendem a se defender. Se aparecer um arco azul, saia da frente e ataque pelo flanco. Aproveite o controle de uma habilidade para acertar outra. Cada classe tem formas próprias de vencer parte da Defesa.' },
  { id:'treino', titulo:'Veja antes de usar', alvo:'habilidades',
    texto:'Passe o mouse sobre uma habilidade da barra para ver o alcance no chão. Na mochila, abra a carta em Habilidades e use Ver em ação para conferir o golpe. Pause ou repita sem gastar mana da partida.', treino:['projetil_fogo'] },
  { id:'ficha', titulo:'Teste seus atributos', alvo:'ficha',
    texto:'Você ganha 3 pontos por nível até o 100. Abra a Ficha pela seta dos pontos livres. Use ? para conferir o efeito e + para comparar estilos antes de confirmar. Com 100 de Carisma, a chance total de tirar 20 no d20 chega a 25%.' },
  { id:'maestria', titulo:'Escolha os efeitos de classe', alvo:'habilidades',
    texto:'Em Habilidades, abra com + uma carta de classe conhecida e procure Maestria de Classe. O bônus começa no nível 30. Nos níveis 40, 60 e 80, escolha um efeito entre três para aquela habilidade. Você pode trocar de graça fora de combate. No 100, a forma lendária é ativada.' },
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
    texto:'Na pausa, Tutoriais e updates reúne as aulas e novidades. Em Configurações, escolha os botões de toque em arco ou no formato clássico. No teclado, o mesmo atalho abre e fecha o menu. Online, a partida continua enquanto você consulta as aulas.' },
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
      { id:'encarnar', titulo:'Combine dois elementos', alvo:'barra', treino:['forja_de_auras','projetil_fogo'],
        texto:'Fogo reforça o dano mágico, gelo protege e raio acelera. A encarnação dura 10 s na base. Use a Forja de gelo e lance Bola de fogo em até 3 s para combinar os dois por 6 s. Magias ofensivas do elemento dão 25 pontos de Sobrecarga e mudar de elemento dá mais 10.' },
      { id:'sobrecarga', titulo:'Leia a barra de Sobrecarga', alvo:'barra',
        texto:'Encarnado, o básico dá 5 pontos, mas corta pela metade o tempo restante da encarnação enquanto a carga está abaixo de 100%. Cada estágio (34%, 67% e 100%) reduz a lentidão. A partir de 34%, o contato fere cada inimigo uma vez por segundo e cura metade do dano causado.' },
      { id:'descarga', titulo:'Solte a Descarga no ar', alvo:'movimento', movimento:'voo_arcano',
        texto:'No teclado padrão, use Shift para decolar e Shift de novo com 100% de Sobrecarga. No celular, use Voo Arcano nas duas etapas. No ar, a barra enche 50% mais rápido. A Descarga solta uma onda ao redor e prolonga o voo. A carga cheia encarece as magias em 25% e dispara sozinha após 6 s. Toda Descarga enche a mana e cura 20% da vida retirada.' },
      { id:'mana-zone', titulo:'Descarregue à distância', alvo:'movimento', movimento:'acelerar',
        texto:'Com 100% de Sobrecarga, aponte o mouse para o grupo e aperte X (padrão). No celular, toque em Mana Zone e depois no mapa. A onda sai na área escolhida, mesmo em voo. Por 8 s, todos na zona, inclusive inimigos, recuperam 3% da mana máxima por segundo ou 4,5% em voo.' },
      { id:'ancora', titulo:'Mire a Descarga com o básico', alvo:'movimento', movimento:'ancora_runica',
        texto:'V duas vezes, depois ataque básico (padrão). Use Âncora Rúnica para fincar o totem. Em voo, mire o chão com o mouse ou toque no mapa. Dentro do anel, use a Âncora de novo em até 30 s. A volta enche a Sobrecarga mesmo partindo de 0% e devolve metade da mana gasta. Ataque imediatamente para o básico sair em até 2,5 s e somar um disparo no alvo à onda.' },
      { id:'ancora-voo', titulo:'Da barra vazia à onda em voo', alvo:'movimento', movimento:'ancora_runica',
        texto:'V duas vezes, depois Shift duas vezes (padrão). Comece no chão com os dois movimentos disponíveis. Desligue o ataque automático para evitar gastar a carga no básico. Use a Âncora Rúnica duas vezes para colocar o totem e voltar com 100%. Antes dos 6 s, use Voo Arcano para decolar e de novo para descarregar. No celular, toque duas vezes em cada botão nessa ordem.' },
      { id:'placas', titulo:'Alterne elementos contra veteranos', alvo:'movimento', movimento:'voo_arcano',
        texto:'Decole antes do primeiro ataque para perfurar a placa. A Descarga, o toque e os golpes dos encantamentos também atingem o corpo. Contra veteranos com pelo menos 75% de vida, evite abrir com dano em área. Controle o alvo ou acerte outro elemento em até 3 s. A onda em voo ou na Mana Zone também vence parte da Defesa.' },
    ],
    planos: [
      { id:'recuar', titulo:'Recuar pelo alto', alvo:'movimento', texto:'Deixe a Âncora Rúnica numa saída segura. Decole dentro da sua Mana Zone ou atravesse a zona no ar para dobrar o tempo restante uma vez por voo. Volte ao totem antes de sair do anel e use o básico para acertar quem veio atrás.' },
      { id:'zona', titulo:'Defender uma passagem', alvo:'barra', treino:['forja_de_auras','projetil_fogo'], texto:'Marque a entrada com a Forja e lance fogo de dentro do círculo. Deixe os golens pressionarem quem atravessar.' },
      { id:'cacar', titulo:'Atacar a retaguarda', alvo:'barra', treino:['lanca_errante'], texto:'Prepare a Lança antes de avançar. Toque de novo e priorize o inimigo distante que está atacando seu grupo.' },
    ], estilos:['artilheiro','ocultista'],
  },
  alquimista: {
    mecanicas: [
      iniciais.circulo_petrificacao, iniciais.circulo_refracao,
      { id:'mistura', titulo:'Misture e lance', alvo:'barra', treino:['circulo_petrificacao','circulo_refracao','circulo_petrificacao'],
        texto:'Toque em Resina Viva e depois em Éter Abissal. Confirme com uma das duas para lançar a mistura. Durante a recarga ou no limite de bombas, a primeira fórmula atrai as bombas e a segunda as repele. Os inimigos grudados vão junto. Use Detonar para explodir as bombas e liberar espaço.' },
      { id:'placas', titulo:'Desloque a bomba antes de detonar', alvo:'barra', treino:['circulo_petrificacao','circulo_refracao','circulo_petrificacao'],
        texto:'Misture Resina e Éter. Durante a recarga, atraia ou repila a bomba. Cada deslocamento bem-sucedido aumenta a instabilidade, até três vezes. Mistura ou instabilidade já perfuram placas. Junte as duas para vencer mais Defesa ao detonar. Enquanto uma dose cura você, seus golpes também perfuram.' },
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
      { id:'vortice', titulo:'Teleportar para a mira', alvo:'movimento', movimento:'vortice_espacial',
        texto:'Mire um ponto livre e use Vórtice Espacial. Você desaparece na espiral e reaparece no destino em 1,5 s. As peças entre os dois pontos ficam no chão.' },
      { id:'sucata', titulo:'Arremesse a sucata', alvo:'barra', treino:['construto_canhao','construto_canhao','construto_canhao','telecinese_arremesso'],
        texto:'Vista, plante e desmonte o Canhão perto do inimigo. Ele deixa cinco destroços no chão por 20 segundos. Use Arremesso em Massa para lançar todos no alvo. Os destroços levam a runa da peça.' },
      { id:'encaixe', titulo:'Encaixe duas peças', alvo:'barra', treino:['construto_canhao','construto_barreira'],
        texto:'Com as duas peças no corpo, elas se encaixam e viram um equipamento novo. O mesmo acontece se você plantar as duas a até uma célula de distância. Separadas, cada uma trabalha por conta própria.' },
      { id:'aliado', titulo:'Empreste uma peça', alvo:'barra',
        texto:'Plante um construto perto de alguém do grupo. O aliado encosta nele e usa a tecla de interagir para vestir. Para trazer a peça de volta, toque no botão dela, de qualquer distância.' },
      { id:'placas', titulo:'Prenda o inimigo entre duas frentes', alvo:'movimento', movimento:'remanejar',
        texto:'Vista uma peça sua ou plante a que está no corpo. Por 2 s, você e seus construtos perfuram placas. Use Remanejar para mudar uma peça de lugar e perfurar com o próximo ataque. Deixe o inimigo entre você e uma peça a até quatro células dele para vencer mais Defesa.' },
      { id:'obra', titulo:'Monte a Obra-prima', alvo:'barra',
        texto:'A ultimate une as suas duas peças numa máquina por 12 segundos, com você dentro. Quem está nela leva só 10% do dano, e as teclas das peças viram os golpes dela. Toque na ultimate de novo para sair. Vazia, a máquina luta sozinha, e qualquer aliado do grupo pode entrar.' },
    ],
    planos: [
      { id:'ninho', titulo:'Segurar uma passagem', alvo:'barra', treino:['construto_canhao','construto_canhao'], texto:'Plante as duas peças juntas na entrada e fique atrás delas. Os seus ataques básicos consertam o que está perto. Desmonte quando o grupo inimigo chegar.' },
      { id:'avanco', titulo:'Voar sobre as peças', alvo:'movimento', movimento:'jetpack', texto:'Ligue o Jetpack e use Subir ou a tecla de centralizar a câmera (C por padrão). Passe sobre um construto sem vesti-lo. Use Remanejar no ar e desça para recuperar velocidade.' },
      { id:'oficina', titulo:'Equipar o grupo', alvo:'barra', texto:'Plante a Barreira ao lado de quem segura a linha de frente e deixe que ele a vista. Fique com o Canhão e conserte os dois de longe.' },
    ], estilos:['canhoneiro','engenheiro_de_campo'],
  },
  arqueiro: {
    mecanicas: [
      iniciais.flecha_perfurante, iniciais.flecha_herdeira,
      { id:'flechas', titulo:'Combine dois preparos', alvo:'barra', treino:['flecha_perfurante','olho_de_aguia'],
        texto:'O tiro de uma skill de classe absorve os preparos que já estão na corda. Use o Tiro carregado e, antes de disparar os básicos, o Olho da tempestade: a onda dele também arremessa. Os básicos fazem o mesmo e gastam uma carga de cada preparo. A recarga de cada skill só começa quando o preparo dela acaba, então não deixe os básicos para depois.' },
      { id:'espelho', titulo:'Dobrar os tiros', alvo:'movimento', movimento:'linha_do_espelho', texto:'Use a Linha do Espelho. Em combate, o véu nasce bem perto, entre você e o alvo: é só continuar atirando por ele. Fora de combate, ele se abre para onde o mouse aponta. Cada projétil seu ou de um aliado que cruza o véu vira dois, com 60% da força cada um.' },
      { id:'placas', titulo:'Atravesse placas com o Espelho', alvo:'movimento', movimento:'linha_do_espelho',
        texto:'Atire pela Linha do Espelho para atingir a placa e o corpo. O primeiro disparo durante Chegada também perfura. Com Salto para Trás, evite um ataque que acertaria sua posição anterior para preparar um disparo perfurante. Contra veteranos, marque e selecione o alvo antes da salva.' },
      praticas.chuva_de_flechas,
      { id:'arsenal', titulo:'Tudo vira flecha', alvo:'barra', texto:'Na sua mão, qualquer arma ataca de longe. Espada, lança, machado e cajado disparam a aura deles, de ponta para o alvo, com os mesmos efeitos. O tomo dispara o projétil dele em forma de flecha.' },
    ],
    planos: [
      { id:'recuar', titulo:'Manter distância', alvo:'movimento', texto:'Use Salto para Trás quando o inimigo encostar. Evite dano para recuperar a Mira firme e atire de longe.' },
      { id:'linha', titulo:'Alinhar a fileira', alvo:'barra', treino:['flecha_perfurante'], texto:'Mude de lado até alinhar dois inimigos. Use o Tiro carregado no primeiro. O tiro o arremessa contra o segundo, e o básico seguinte repete o arremesso.' },
      { id:'flanco', titulo:'Atirar em movimento', alvo:'movimento', movimento:'chegada', texto:'Segure Chegada para prolongar o balanço pelo flanco. Guie a curva com o direcional ou o mouse e solte quando a corda ficar dourada para recuperar Mira. Se deu só um toque, toque de novo para descer.' },
    ], estilos:['mira_firme','cacador'],
  },
  aventureiro: {
    mecanicas: [
      iniciais.forma_lobo, iniciais.forma_urso,
      { id:'montaria', titulo:'Leve um aliado na forma animal', alvo:'barra',
        texto:'Em forma de lobo, urso, cervo, tatu ou sapo, espere um aliado pedir montaria a até duas células. Aceite em até 5 s com Interagir (E). Você conduz e o tempo da forma fica pausado enquanto leva o aliado. Qualquer um pode usar Interagir para desmontar. A contagem então continua de onde parou.' },
      { id:'travessia', titulo:'Salte de inimigo em inimigo', alvo:'movimento', movimento:'esquiva',
        texto:'Use Travessia selvagem perto de um inimigo ou durante um salto. Cada pisada marca uma vítima por 6 s. Entre em uma forma ou monte a quimera antes do fim das marcas para causar 30% do dano de entrada a cada marcado, mesmo longe. Comece em Corrida astral para evitar a perseguição.' },
      { id:'placas', titulo:'Ataque ao mudar de forma', alvo:'barra', treino:['forma_lobo','forma_urso'],
        texto:'O primeiro golpe em cada inimigo marcado pela Travessia selvagem perfura a placa. Monte a quimera para perfurar também com os três primeiros ataques. Ataque nos primeiros 2 s após a transformação para vencer mais Defesa. A partir do nível 30, o dano ao redor do alvo alcança veteranos comuns uma célula além da área normal.' },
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
      { id:'placas', titulo:'Abra caminho com a Marcha', alvo:'movimento', movimento:'marcha_de_guerra',
        texto:'Ative Marcha de Guerra e ataque nos primeiros 3 s para perfurar placas. O primeiro golpe que acertar durante o efeito de cada nova postura também perfura. Para vencer a Defesa dos veteranos, acerte depois de acumular pelo menos 4 de Impulso ou aproveite o Salto de Guerra.' },
      { id:'furia', titulo:'Prepare sua aura', alvo:'barra', treino:['investida_de_escudo','redemoinho'],
        texto:'Use uma habilidade comum para preparar o elemento. Abra Posturas e escolha Ofensiva, Defensiva ou Técnica. Só básicos com arma corpo a corpo aplicam a aura ofensiva. O efeito dura 20 s, e o aro do botão mostra quanto falta. Com Frenesi, a próxima habilidade de classe gasta a barra e 20% da vida atual.' },
    ],
    planos: [
      { id:'frente', titulo:'Enfrentar o grupo', alvo:'barra', treino:['redemoinho'], texto:'Espere os inimigos se aproximarem antes de usar Redemoinho. Quanto mais alvos a aura atingir, mais vida você recupera.' },
      { id:'duelo', titulo:'Perseguir um alvo', alvo:'movimento', movimento:'marcha_de_guerra', texto:'Use Marcha de Guerra e percorra quatro células para chegar a oito de Impulso. O Salto preserva a carga. Caminhar sem Marcha não gera Impulso.' },
      { id:'guarda', titulo:'Proteger a retaguarda', alvo:'barra', treino:['investida_de_escudo'], texto:'Escolha Defensiva e intercepte avanços. Do dano do elemento escolhido, 75% vira cura. Para dano físico, 25% vira cura. Use Técnica para deixar no ar um rastro que afeta perseguidores.' },
    ], estilos:['carniceiro','baluarte'],
  },
  necromante: {
    mecanicas: [
      iniciais.dardo_funesto, iniciais.ceifa_de_almas,
      praticas.emboscada,
      { id:'servos', titulo:'Ataque pelos servos', alvo:'barra', treino:['dizimo_vital'],
        texto:'Seu servo retorna sozinho e abates reanimam inimigos. Quando aprender Lanças da escuridão, observe a posição dos mortos antes de lançar. Os disparos partem deles.' },
      { id:'horda', titulo:'Comande a horda', alvo:'horda',
        texto:'Abra a Horda com L ou toque na caveira. Configure três composições para os seis mortos. Front tem 30% mais vida e bate com metade da força. Caster tem 30% menos vida e usa Inteligência nas magias. Espaço ou dois toques na caveira alternam as favoritas. Segure para escolher na roda. Fixe um morto para manter sua função.' },
      { id:'ordens', titulo:'Comande sem abrir o menu', alvo:'movimento',
        texto:'Use o primeiro botão (Shift por padrão). Em até 3 s, escolha Possuir (Shift), Troca de Corpo (V) ou Formação (X). No celular, toque no primeiro botão e depois na ordem. Em L ou na caveira, configure uma tecla livre para cada ordem em Atalhos diretos da horda.' },
      { id:'posse', titulo:'Lute no corpo de uma invocação', alvo:'movimento',
        texto:'Use o primeiro botão duas vezes para possuir. Durante a posse, o primeiro alterna de invocação, o segundo volta ao corpo e o terceiro muda a formação. O morto coleta ouro e itens. Seu corpo segue você, usa apenas básicos e recebe 20% menos dano. Para dispensar um morto, abra a Horda.' },
      { id:'formacao', titulo:'Concentre o ataque da horda', alvo:'movimento',
        texto:'Alterne a formação pelo atalho e, em até 3 s, use Próximo alvo (Q por padrão). A horda foca o novo alvo e você ganha 20 de Domínio uma vez por ordem. Trocas automáticas não contam. Em proteção, Fronts adjacentes interceptam golpes individuais. Para cercar, coloque dois Fronts em lados opostos do inimigo.' },
      { id:'posto', titulo:'Viaje pelo Posto dos Mortos', alvo:'movimento', movimento:'posto_dos_mortos',
        texto:'Com um Servo do ossuário livre, use o segundo botão sozinho (V) e indique o destino. O servo continua lutando. Use o botão novamente para trocar de lugar com a cópia sem esperar a recarga. Um aliado pode tocar nela para vir até você. A viagem consome a cópia. A Troca de Corpo ignora os postos.' },
      { id:'nevoa', titulo:'Leve o grupo na Névoa', alvo:'movimento', movimento:'forma_de_nevoa',
        texto:'Fora da posse e com as ordens fechadas, toque no terceiro botão (X) para entrar ou sair da Forma de Névoa. Os servos livres acompanham você sem lutar. Aliados a até quatro células podem tocar na nuvem para viajar junto. Se você atacar ou for atingido, perde a proteção e a velocidade extra.' },
      { id:'placas', titulo:'Coordene golpes com os mortos', alvo:'movimento',
        texto:'Selecione um veterano e acerte logo depois do seu servo, em até 3 s. Para atingir a vida por baixo das placas, passe de 95 de Domínio ou use o primeiro ataque de uma invocação possuída. Alternar entre corpos não renova esse ataque no mesmo servo.' },
      { id:'reforcos', titulo:'Reforce a horda cheia', alvo:'horda',
        texto:'Com a horda completa, use Erguer mortos ou uma ultimate que invoque aliados. Os reforços duram pelo tempo da habilidade. Em Gerenciar horda, veja quanto tempo resta para cada um.' },
    ],
    planos: [
      { id:'distancia', titulo:'Atacar de longe', alvo:'barra', treino:['dardo_funesto'], texto:'Deixe um servo na frente. Use Seta de almas e recue antes que o inimigo alcance você.' },
      { id:'troca', titulo:'Escapar da pressão', alvo:'movimento', texto:'Selecione uma invocação ao alcance. Toque no primeiro botão e depois em Trocar (Shift e depois V) para usar Troca de Corpo. Sem seleção, você troca com a mais distante ao alcance. O Posto dos Mortos fica disponível para outra fuga.' },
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
