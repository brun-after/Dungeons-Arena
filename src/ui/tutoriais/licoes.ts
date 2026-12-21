import type { Conteudo } from '../../core/conteudo';
import { iniciais, praticas, type AulaInicial } from './iniciais';
import { t, type ChaveTexto } from '../../i18n';

export type Alvo = 'movimento' | 'habilidades' | 'ficha' | 'itens' | 'alquimia' | 'pausa' | 'barra' | 'beber' | 'arpéu';
export interface Licao {
  id: string;
  titulo: string;
  texto: string;
  alvo: Alvo;
  // O primeiro golpe também identifica o botão da barra. Os demais compõem a simulação.
  treino?: readonly [string, ...string[]];
}

export const jogo: readonly Licao[] = [
  { id:'mover', titulo:'Saia da linha de ataque', alvo:'movimento',
    texto:'Ande com as teclas de direção ou o controle na tela. Experimente o primeiro movimento de classe em um lugar seguro. Se aparecer uma mira, indique o destino no mapa.' },
  { id:'mana', titulo:'Alterne as habilidades', alvo:'barra',
    texto:'Selecione um inimigo e use uma habilidade. Observe o custo na barra. Intercalar golpes diferentes pode baratear a repetição. Nas habilidades comuns, ganhar compreensão também reduz o custo.' },
  { id:'treino', titulo:'Veja antes de usar', alvo:'habilidades',
    texto:'Abra Habilidades, escolha uma carta e veja o golpe em ação. Você pode pausar e repetir o treino sem gastar mana da partida. Observe como a Bola de fogo cobre uma área.', treino:['bola_de_fogo'] },
  { id:'ficha', titulo:'Teste seus atributos', alvo:'ficha',
    texto:'Abra a Ficha e toque em ? para conferir os efeitos de cada atributo. Quando tiver pontos, use + para comparar estilos. Só confirme se gostar da prévia. Fechar descarta a prévia.' },
  { id:'itens', titulo:'Prepare a mochila', alvo:'itens',
    texto:'Entre em Itens e selecione uma peça para comparar com a equipada. Confira os efeitos e use Equipar se a troca fizer sentido para sua build.' },
  { id:'criar', titulo:'Cuide das habilidades feridas', alvo:'alquimia',
    texto:'Abra Criar e escolha Habilidade antes de transmutar. Uma falha pode ferir uma habilidade e tirá-la da barra. Jogue por dois ciclos do Mundo para recuperá-la e equipe-a de novo.' },
  { id:'menu', titulo:'Volte quando quiser', alvo:'pausa',
    texto:'Abra o menu e escolha Tutoriais e updates para rever qualquer aula ou mudança. O Guia do jogador traz mais detalhes. Em partidas online, o jogo continua enquanto você consulta os menus.' },
];

interface Curso {
  mecanicas: readonly [AulaInicial, AulaInicial, ...Licao[]];
  planos: readonly [Licao, Licao, Licao];
  estilos: readonly [string, string];
}

export const cursos = {
  mago: {
    mecanicas: [
      iniciais.forja_de_auras, iniciais.lanca_errante,
    ],
    planos: [
      { id:'recuar', titulo:'Recuar pelo alto', alvo:'movimento', texto:'Contorne o centro do seu círculo de Acelerar para ganhar a curva. Decole de dentro dele ou atravesse-o com Voo Arcano para dobrar o tempo restante uma vez por voo. No ar, mire a Âncora Rúnica no chão com o mouse ou toque no mapa. Use de novo dentro do alcance para voltar.' },
      { id:'zona', titulo:'Defender uma passagem', alvo:'barra', treino:['forja_de_auras','bola_de_fogo'], texto:'Marque a entrada com a Forja e lance fogo de dentro do círculo. Deixe os golens pressionarem quem atravessar.' },
      { id:'cacar', titulo:'Atacar a retaguarda', alvo:'barra', treino:['lanca_errante'], texto:'Prepare a Lança antes de avançar. Toque de novo e priorize o inimigo distante que está atacando seu grupo.' },
    ], estilos:['artilheiro','ocultista'],
  },
  alquimista: {
    mecanicas: [
      iniciais.circulo_petrificacao, iniciais.circulo_refracao,
      { id:'mistura', titulo:'Misture e lance', alvo:'barra', treino:['circulo_petrificacao','circulo_refracao','circulo_petrificacao'],
        texto:'Toque em Resina Viva e depois em Éter Abissal. Confirme com uma das duas para lançar a mistura. Durante a recarga, a primeira fórmula atrai bombas soltas e a segunda as repele.' },
      { id:'dose', titulo:'Beba a fórmula', alvo:'beber', treino:['circulo_petrificacao','beber'],
        texto:'Prepare uma fórmula e use o segundo movimento, que vira Beber. Até duas doses podem curar juntas. Se beber Resina, use Deslizamento para deixar uma trilha adesiva. Guie a curva de até 90° com o mouse ou o direcional do celular. Propulsão cancela o preparo.' },
    ],
    planos: [
      { id:'recuar', titulo:'Recuar deixando armadilhas', alvo:'barra', treino:['circulo_petrificacao'], texto:'Repita a Resina Viva para lançá-la pura no caminho de quem persegue você. Espere os inimigos se encostarem para espalhar a resina.' },
      { id:'cerco', titulo:'Juntar e detonar', alvo:'barra', treino:['circulo_refracao'], texto:'Lance Éter no grupo. Use o terceiro movimento para detonar as bombas, ou antecipar a implosão se só restarem núcleos.' },
      { id:'apoio', titulo:'Avançar em dupla', alvo:'barra', treino:['circulo_petrificacao','aliado'], texto:'Selecione um aliado antes de confirmar o frasco. Ele ganha ataques imbuídos e leva a bomba por até seis segundos. Detone quando ele alcançar o grupo.' },
    ], estilos:['prismatico','hermetico'],
  },
  arqueiro: {
    mecanicas: [
      iniciais.flecha_perfurante, iniciais.chuva_de_flechas,
      { id:'flechas', titulo:'Combine dois preparos', alvo:'barra', treino:['flecha_perfurante','olho_de_aguia'],
        texto:'Ative Tiro carregado antes do básico. Quando aprender Olho da tempestade, prepare os dois antes de disparar. O básico consome uma carga de cada. Com Mira firme cheia, a mistura atravessa a fileira.' },
    ],
    planos: [
      { id:'recuar', titulo:'Manter distância', alvo:'movimento', texto:'Use Salto para Trás quando o inimigo encostar. Evite dano para recuperar a Mira firme e atire de longe.' },
      { id:'linha', titulo:'Alinhar a fileira', alvo:'barra', treino:['flecha_perfurante'], texto:'Mude de lado até alinhar dois inimigos. Prepare o Tiro carregado contra o primeiro para arremessá-lo contra o segundo.' },
      { id:'flanco', titulo:'Atirar em movimento', alvo:'arpéu', texto:'Segure Chegada para prolongar o balanço pelo flanco. Guie a curva com o direcional ou o mouse e solte quando a corda ficar dourada para recuperar Mira. Se deu só um toque, toque de novo para descer.' },
    ], estilos:['mira_firme','cacador'],
  },
  aventureiro: {
    mecanicas: [
      iniciais.forma_lobo, iniciais.forma_urso,
      { id:'quimera', titulo:'Monte uma quimera', alvo:'barra', treino:['forma_lobo','forma_urso'],
        texto:'Ative o lobo e, ainda transformado, use o urso. A primeira forma dá o corpo e a segunda acrescenta uma parte. Você recebe mais dano na quimera. Toque em uma forma para removê-la e na outra para voltar ao normal.' },
    ],
    planos: [
      { id:'flanco', titulo:'Entrar pelo flanco', alvo:'movimento', texto:'Use Corrida astral para atravessar a linha de frente sem ser visto. Ataque só quando chegar ao alvo, pois o golpe quebra o sigilo.' },
      { id:'frente', titulo:'Segurar a passagem', alvo:'barra', treino:['forma_urso'], texto:'Entre de urso perto do grupo e use as garras para recuperar vida. Fique em uma forma só para evitar o dano extra da quimera.' },
      { id:'troca', titulo:'Entrar e sair', alvo:'barra', treino:['forma_lobo'], texto:'Aproxime-se de lobo, golpeie e volte a humano. Alterne os animais para aproveitar a cura da transformação enquanto o outro recarrega.' },
    ], estilos:['mestre_de_feras','sobrevivente'],
  },
  guerreiro: {
    mecanicas: [
      iniciais.redemoinho, iniciais.investida_de_escudo,
      { id:'furia', titulo:'Lute dentro da aura', alvo:'barra', treino:['investida_de_escudo','redemoinho'],
        texto:'Alcance a linha de frente com Investida brutal e use Redemoinho de perto. Entre as habilidades, mantenha os básicos para recuperar vida e encher a fúria. Com a barra cheia, suas curas dobram.' },
    ],
    planos: [
      { id:'frente', titulo:'Enfrentar o grupo', alvo:'barra', treino:['redemoinho'], texto:'Espere os inimigos se aproximarem antes de usar Redemoinho. Quanto mais alvos a aura atingir, mais vida você recupera.' },
      { id:'duelo', titulo:'Perseguir um alvo', alvo:'movimento', texto:'Mire a Arremetida na rota de fuga do adversário. Fique ao lado dele e intercale habilidades com básicos para manter a fúria.' },
      { id:'guarda', titulo:'Proteger a retaguarda', alvo:'barra', treino:['investida_de_escudo'], texto:'Espere perto de um aliado. Use Investida brutal contra quem passar pela linha de frente e volte para perto da equipe.' },
    ], estilos:['carniceiro','baluarte'],
  },
  necromante: {
    mecanicas: [
      iniciais.dardo_funesto, iniciais.ceifa_de_almas,
      praticas.emboscada,
      { id:'servos', titulo:'Ataque pelos servos', alvo:'barra', treino:['dizimo_vital'],
        texto:'Seu servo retorna sozinho e abates reanimam inimigos. Quando aprender Lanças da escuridão, observe a posição dos mortos antes de lançar. Os disparos partem deles.' },
      { id:'horda', titulo:'Escolha a função de cada morto', alvo:'ficha',
        texto:'Na Ficha, escolha Gerenciar horda. Você também pode apertar L ou tocar na caveira. Cada morto tem 50% de chance de entrar em cada função. Front usa ataques básicos. Caster usa magias da criatura no nível mais próximo do seu, com 10% do dano base e bônus de Inteligência.' },
      { id:'reforcos', titulo:'Reforce a horda cheia', alvo:'ficha',
        texto:'Com 10 mortos, use Erguer mortos ou uma ultimate que invoque aliados. Os reforços duram pelo tempo da habilidade. Em Gerenciar horda, veja quanto tempo resta para cada um.' },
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
