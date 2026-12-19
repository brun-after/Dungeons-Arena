import { PODERES, type Especializacao, type Poder } from './subclasses';

function via(nome: string, botao: string, dica: string, variante: string, efeito: string, ...poderes: Poder[]) {
  return { nome, botao, dica, variante, efeito, poderes };
}

export const TECNICAS: Readonly<Record<string, ReturnType<typeof via>>> = {
  artilheiro: via('Sobrecarga manual', 'Carregar', 'Retenha a próxima magia por até mais 1,5 s. Solte para aumentar o dano e a área conforme a carga.', 'Meteoro', 'Amplia a área e deixa um terreno que explode duas vezes.', 'area', 'fogo'),
  ocultista: via('Eclipse', 'Amaldiçoar', 'Seus golpes amaldiçoam. Transfira as marcas ao matar ou detone para espalhar. Combine fogo e veneno, gelo e raio ou sangue e maldição.', 'Chama maldita', 'Marca dupla e explosão na morte ou detonação.', 'mana', 'praga'),
  encantador: via('Elo arcano', 'Vincular', 'Conecte-se ao aliado mais próximo. Suas magias ecoam a partir dele. Sozinho, um familiar arcano dispara junto. Reative para trocar.', 'Aura de brasas', 'Imbui ataques de aliados próximos com fogo.', 'inspirar', 'fogo'),
  guardiao: via('Domo de mana', 'Erguer domo', 'Por 8 s proteja o grupo e absorva até 40% do dano por mana. Reative para repelir. Evite um golpe fatal gastando a mana restante a cada 90 s.', 'Barreira explosiva', 'Ganha escudo que explode ao absorver dano.', 'escudo', 'repulsao'),
  lamina_runica: via('Fio encantado', 'Imbuir', 'Por 8 s ataque de perto durante a conjuração e descarregue a magia pelo próximo golpe de lâmina.', 'Onda flamejante', 'O próximo básico lança uma onda de fogo.', 'pressa', 'fogo'),
  atirador: via('Fogo contínuo', 'Disparar', 'Básicos consecutivos acumulam velocidade. Cada terceiro dispara uma salva.', 'Saraivada', 'Básicos divididos e perfuração.', 'multi', 'perfurar'),
  mira_firme: via('Disparo preciso', 'Carregar', 'Ganha escudo de 12% por 2,2 s. Retenha o próximo tiro por até mais 1,5 s. Meia carga garante crítico e um primeiro impacto reforçado contra a presa.', 'Ponto vital', 'Aumenta alcance e expõe a vítima.', 'mira', 'expor'),
  inabalavel: via('Sentinela', 'Firmar', 'Parado, resista a controles e acelere os disparos. Mover encerra a postura.', 'Linha de frente', 'Firmeza e repulsão.', 'firme', 'repulsao'),
  cacador: via('Laço de caça', 'Armar', 'Monte uma armadilha sob a presa próxima ou aos pés. Ataques contra a presa capturada causam mais dano.', 'Farpa', 'Velocidade e sangramento.', 'pressa', 'corte'),
  flecheiro_arcano: via('Aljava elemental', 'Trocar flecha', 'Alterne gelo, raio e fogo. Combinar elementos sucessivos na mesma presa provoca uma reação.', 'Arco voltaico', 'Perfura e eletriza.', 'perfurar', 'raio'),
  carniceiro: via('Frenesi', 'Enfurecer', 'Quanto menor a vida, mais fortes os golpes e maior o roubo de vida.', 'Hemorragia', 'Fúria e sangramento.', 'furor', 'corte'),
  duelista: via('Contratempo', 'Aparar', 'Apare por 1 s. O primeiro aparo devolve dano e prepara crítico.', 'Resposta', 'Esquiva e exposição.', 'desvio', 'expor'),
  runico: via('Forja rúnica', 'Gravar', 'Alterne runas de gelo e raio na arma. Acertar com ambas provoca uma descarga em área.', 'Gravura', 'Escudo e choque.', 'escudo', 'raio'),
  comandante: via('Estandarte', 'Avançar', 'Finque uma bandeira por 8 s. Ataque alinhado com ela para ganhar 25% de dano ou defenda em bloco para dobrar o escudo.', 'Chamado', 'Acelera o grupo e desafia inimigos.', 'marcha', 'provocar'),
  baluarte: via('Muralha viva', 'Proteger', 'Intercepte projéteis e absorva parte dos golpes próximos contra aliados. Converta bloqueios em força no próximo ataque.', 'Égide', 'Barreira do grupo e provocação.', 'barreira', 'provocar'),
  senhor_da_horda: via('Marcha dos mortos', 'Atacar', 'Ordene ataque coordenado, defesa em torno de você ou sacrifício explosivo dos servos próximos.', 'Legião', 'Fortalece os servos e marca inimigos.', 'horda', 'marca'),
  mestre_de_elite: via('Enxerto', 'Garras', 'Concentre os enxertos no servo mais forte. Abates rendem garras que sangram, carapaça que protege ou pernas velozes. Três enxertos liberam um golpe em área.', 'Campeão', 'Fortalece seu campeão e expõe inimigos.', 'elite', 'expor'),
  pestilento: via('Contágio', 'Infectar', 'Golpes agravam a doença até três estágios. Doentes contaminam vizinhos e espalham a praga ao morrer.', 'Febre', 'Amplia a área e envenena.', 'area', 'praga'),
  pacto_de_sangue: via('Transfusão', 'Pactuar', 'Pague 7% da vida máxima por mana e drene a primeira presa a cada 1,8 s. O vínculo troca quando ela morre.', 'Sanguessuga', 'Recupera mana e drena vida.', 'mana', 'roubo'),
  ceifador: via('Foice das almas', 'Ceifar', 'Colha almas de inimigos mortos próximos. Consuma-as num arco de 4 células. Golpes abaixo de meia vida da presa disparam a foice a cada 1,5 s.', 'Último suspiro', 'Acelera básicos e drena vida.', 'rajada', 'roubo'),
  mestre_de_feras: via('Caçada conjunta', 'Vincular', 'Ligue-se à fera mais forte. Ataquem a mesma presa para reforçar o vínculo e curar ambos.', 'Matilha', 'Acelera o bando e marca a presa.', 'bando', 'marca'),
  batedor: via('Tocaia', 'Ocultar', 'Marque adversários próximos e entre em furtividade. O primeiro golpe causa dano extra, dobrado pelas costas.', 'Emboscada', 'Véu e sangramento.', 'veu', 'corte'),
  implacavel: via('Ofensiva alternada', 'Encadear', 'Alterne três golpes diferentes em sequência para uma finalização em área.', 'Ímpeto', 'Básicos rápidos e repulsão.', 'rajada', 'repulsao'),
  sobrevivente: via('Acampamento de campo', 'Adaptar', 'Ferido, improvise abrigo curativo. Com pelo menos metade da vida, prepare uma armadilha aos pés.', 'Refúgio', 'Escudo e raízes.', 'escudo', 'raiz'),
  pergaminhista: via('Códice', 'Recitar', 'Grave até três habilidades conhecidas e equipadas no grimório, inclusive de outras classes. Recite na ordem, com custos e recargas normais.', 'Releitura', 'Eco mágico e silêncio.', 'eco', 'silencio'),
  prismatico: via('Espectro', 'Refratar', 'Ao trocar de elemento, refrate parte do golpe em inimigos vizinhos.', 'Reflexo', 'Eco mágico e choque.', 'eco', 'raio'),
  hermetico: via('Círculo selado', 'Selar', 'Purifique o grupo e mantenha um selo de proteção no chão que desacelera invasores.', 'Lacre', 'Purificação e silêncio.', 'limpar', 'silencio'),
  artifice: via('Torre automática', 'Montar', 'Monte uma torre que dispara a cada segundo contra o inimigo mais próximo.', 'Autômato', 'Acelera o grupo e eletriza.', 'marcha', 'raio'),
  condensador: via('Destilação', 'Comprimir', 'Acumule pressão ao acertar habilidades. Libere manualmente uma explosão proporcional às cargas.', 'Implosão', 'Amplia a área e imobiliza.', 'area', 'raiz'),
  andarilho_de_prata: via('Rastro de mercúrio', 'Deslizar', 'Deixe poças ao mudar de célula. Inimigos que pisam nelas sofrem dano e lentidão.', 'Prata líquida', 'Esquiva e frio.', 'desvio', 'frio'),
};

const CONDICOES = {
  magia: 'Ao acertar uma habilidade', basico: 'Ao acertar um básico', defesa: 'Ao receber um golpe',
  perto: 'Ao acertar de perto', longe: 'Ao acertar a 4 células ou mais', movimento: 'Ao atacar em movimento',
  parado: 'Ao acertar parado', ferido: 'Ao ser atingido com menos de metade da vida',
  abate: 'Ao abater um inimigo', servo: 'Quando um servo acerta',
};
export type Condicao = keyof typeof CONDICOES;

function par(nome: string, a: Poder, b: Poder, efeito: string | [Condicao, Poder]) {
  // A descrição depende do catálogo de poderes, que pode ainda estar sendo carregado pelo motor.
  return {
    nome, poderes: [a, b], reacao: typeof efeito === 'string' ? undefined : efeito,
    get especial() {
      return typeof efeito === 'string' ? efeito :
        CONDICOES[efeito[0]] + ' nos próximos 8 s · ' + PODERES[efeito[1]];
    },
  };
}

export const HIBRIDOS: Readonly<Record<string, ReturnType<typeof par>>> = {
  'artilheiro+ocultista': par('Arauto do Caos', 'area', 'praga', 'Explode e espalha maldições.'),
  'artilheiro+encantador': par('Maestro das Chamas', 'inspirar', 'fogo', ['magia', 'marcha']),
  'artilheiro+guardiao': par('Bastião Solar', 'barreira', 'fogo', ['defesa', 'fogo']),
  'artilheiro+lamina_runica': par('Espada Celeste', 'eco', 'repulsao', ['perto', 'raio']),
  'encantador+ocultista': par('Oráculo Sombrio', 'curar', 'praga', ['abate', 'curar']),
  'guardiao+ocultista': par('Carcereiro do Abismo', 'escudo', 'silencio', ['defesa', 'raiz']),
  'lamina_runica+ocultista': par('Espinho Maldito', 'critico', 'praga', ['perto', 'roubo']),
  'encantador+guardiao': par('Templário Astral', 'barreira', 'limpar', 'O grupo reflete parte dos golpes.'),
  'encantador+lamina_runica': par('Dançarino de Runas', 'marcha', 'multi', ['basico', 'mana']),
  'guardiao+lamina_runica': par('Cavaleiro Arcano', 'interceptar', 'escudo', 'Converte absorção em dano corpo a corpo.'),
  'atirador+mira_firme': par('Olho da Tempestade', 'multi', 'critico', ['longe', 'multi']),
  'atirador+inabalavel': par('Bateria de Cerco', 'rajada', 'firme', ['parado', 'perfurar']),
  'atirador+cacador': par('Chuva de Farpas', 'multi', 'corte', ['basico', 'corte']),
  'atirador+flecheiro_arcano': par('Tormenta Elétrica', 'rajada', 'raio', ['movimento', 'raio']),
  'inabalavel+mira_firme': par('Torre de Vigia', 'mira', 'interceptar', ['parado', 'critico']),
  'cacador+mira_firme': par('Algoz da Floresta', 'critico', 'marca', ['longe', 'marca']),
  'flecheiro_arcano+mira_firme': par('Cometa Azul', 'mira', 'raio', ['longe', 'frio']),
  'cacador+inabalavel': par('Guarda da Mata', 'firme', 'raiz', ['defesa', 'marca']),
  'flecheiro_arcano+inabalavel': par('Muralha de Gelo', 'barreira', 'frio', ['parado', 'raio']),
  'cacador+flecheiro_arcano': par('Predador Elemental', 'raiz', 'raio', 'Uma armadilha congela e eletrocuta a presa.'),
  'carniceiro+duelista': par('Gladiador', 'aparo', 'furor', ['perto', 'corte']),
  'carniceiro+runico': par('Runa de Sangue', 'furor', 'roubo', ['ferido', 'raio']),
  'carniceiro+comandante': par('Senhor da Guerra', 'inspirar', 'corte', ['ferido', 'inspirar']),
  'baluarte+carniceiro': par('Colosso', 'escudo', 'furor', 'Cada bloqueio aumenta a fúria.'),
  'duelista+runico': par('Esgrimista Arcano', 'aparo', 'raio', 'Aparar dispara magia contra o agressor.'),
  'comandante+duelista': par('Capitão da Guarda', 'aparo', 'inspirar', ['defesa', 'marcha']),
  'baluarte+duelista': par('Defensor Real', 'aparo', 'interceptar', ['defesa', 'critico']),
  'comandante+runico': par('Porta-selo', 'inspirar', 'raio', ['magia', 'barreira']),
  'baluarte+runico': par('Fortaleza Rúnica', 'barreira', 'raiz', ['defesa', 'silencio']),
  'baluarte+comandante': par('Marechal', 'barreira', 'marcha', ['ferido', 'barreira']),
  'mestre_de_elite+senhor_da_horda': par('General dos Ossos', 'horda', 'elite', ['servo', 'reforco']),
  'pestilento+senhor_da_horda': par('Legião da Peste', 'horda', 'praga', 'Servos mortos explodem em veneno.'),
  'pacto_de_sangue+senhor_da_horda': par('Dízimo Rubro', 'legiao', 'roubo', ['servo', 'roubo']),
  'ceifador+senhor_da_horda': par('Exército das Almas', 'horda', 'corte', ['abate', 'horda']),
  'mestre_de_elite+pestilento': par('Aberração', 'elite', 'praga', ['servo', 'praga']),
  'mestre_de_elite+pacto_de_sangue': par('Quimera Carmesim', 'reforco', 'roubo', ['ferido', 'elite']),
  'ceifador+mestre_de_elite': par('Carrasco Imortal', 'elite', 'critico', ['abate', 'reforco']),
  'pacto_de_sangue+pestilento': par('Sangue Tóxico', 'vigor', 'praga', ['ferido', 'praga']),
  'ceifador+pestilento': par('Arauto da Ruína', 'praga', 'silencio', ['abate', 'silencio']),
  'ceifador+pacto_de_sangue': par('Lorde Vampírico', 'roubo', 'corte', 'Drena até 6% da sua vida máxima por pulso. Almas próximas restauram vida e mana.'),
  'batedor+mestre_de_feras': par('Garra Fantasma', 'bando', 'veu', ['movimento', 'bando']),
  'implacavel+mestre_de_feras': par('Alfa', 'bando', 'furor', ['perto', 'bando']),
  'mestre_de_feras+sobrevivente': par('Guardião da Alcateia', 'bando', 'barreira', ['ferido', 'legiao']),
  'mestre_de_feras+pergaminhista': par('Xamã das Feras', 'bando', 'eco', ['magia', 'bando']),
  'batedor+implacavel': par('Sombra Errante', 'veu', 'rajada', ['movimento', 'critico']),
  'batedor+sobrevivente': par('Armadilheiro', 'veu', 'raiz', ['movimento', 'raiz']),
  'batedor+pergaminhista': par('Cronista das Sombras', 'veu', 'eco', ['magia', 'veu']),
  'implacavel+sobrevivente': par('Pioneiro', 'vigor', 'multi', ['ferido', 'rajada']),
  'implacavel+pergaminhista': par('Lâmina de Papel', 'eco', 'critico', ['basico', 'eco']),
  'pergaminhista+sobrevivente': par('Ermitão', 'limpar', 'eco', ['ferido', 'mana']),
  'hermetico+prismatico': par('Vitral Sagrado', 'limpar', 'raio', ['magia', 'limpar']),
  'artifice+prismatico': par('Óptico', 'multi', 'raio', ['longe', 'raio']),
  'condensador+prismatico': par('Sol Engarrafado', 'area', 'fogo', ['magia', 'fogo']),
  'andarilho_de_prata+prismatico': par('Miragem', 'perfurar', 'desvio', ['movimento', 'perfurar']),
  'artifice+hermetico': par('Arquiteto de Selos', 'interceptar', 'limpar', ['defesa', 'inspirar']),
  'condensador+hermetico': par('Câmara de Vácuo', 'silencio', 'repulsao', ['parado', 'silencio']),
  'andarilho_de_prata+hermetico': par('Espelho de Prata', 'desvio', 'silencio', ['movimento', 'limpar']),
  'artifice+condensador': par('Engenheiro de Cerco', 'multi', 'repulsao', ['longe', 'repulsao']),
  'andarilho_de_prata+artifice': par('Mecânico Nômade', 'rajada', 'pressa', ['basico', 'pressa']),
  'andarilho_de_prata+condensador': par('Névoa Metálica', 'area', 'frio', ['movimento', 'frio']),
};

export function hibrido(s: Especializacao) {
  return s.parceiro ? HIBRIDOS[[s.estilo.id, s.parceiro.id].sort().join('+')] : undefined;
}

export const ACOES = ['principal', 'segunda', 'terceira', 'hibrido', 'variante', 'original', 'gravar'] as const;
export type AcaoTecnica = typeof ACOES[number];
export function acaoTecnica(v: unknown): v is AcaoTecnica {
  return ACOES.some(a => a === v);
}

export interface EstadoTecnica {
  id: string;
  ate: number;
  pronta: number;
  dupla: number;
  modo: number;
  valor: number;
  pulso: number;
  alvo?: string;
  vinculo?: string;
  anterior?: string;
  penultima?: string;
  ultima?: number;
  forca?: number;
  retendo?: number;
  carga?: number;
  salvacao?: number;
  reacao?: number;
  par?: string;
  posturaAte?: number;
  parAte?: number;
  aura?: string;
  elemento?: string;
  danca?: number;
  onda?: number;
  escudo?: number;
  fila?: string[];
  partes?: number;
  garras?: number;
  pernas?: number;
  casco?: number;
  zonas?: { x: number; y: number; ate: number; tipo: string; pulso: number; dano: number }[];
}
