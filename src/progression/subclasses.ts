import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { radarDe, type RadarDeEstilos } from './estilos';

export const GATILHOS = {
  forma: 'ferir em forma animal ou lançar uma skill',
  colisao: 'causar colisões com as bombas',
  mutacao: 'beber ou encostar em um inimigo sob mutação',
  assistencia: 'acertar pela primeira vez com um imbuimento ou tiro assistido',
  residuo: 'fazer outra habilidade reagir com um resíduo próprio',
  impulso: 'acertar depois de se deslocar',
  movimento: 'acertar em movimento ou pelas costas',
  magia: 'lançar magia ofensiva', maldicao: 'ferir com magia ou atingir um inimigo sob efeito negativo',
  apoio: 'lançar uma skill de suporte', defesa: 'receber um golpe na vida ou no escudo',
  basico: 'acertar ataque básico', longe: 'acertar a 4 ou mais células',
  parado: 'acertar sem se mover', presa: 'repetir acerto na mesma presa',
  alternar: 'alternar habilidades ou ataques diferentes', perto: 'com menos de metade da vida, ferir a até 2 células ou sofrer dano',
  duelo: 'aparar, esquivar ou acertar um crítico', ordem: 'lançar uma skill',
  servo: 'acertar com invocação ou lançar uma skill', toxina: 'acertar magia ou inimigo envenenado',
  sangue: 'causar dano com menos de 70% de vida ou sofrer dano',
  alma: 'abater ou ferir abaixo de 40% da vida do alvo',
  emboscada: 'atingir pelas costas ou trocar de alvo', risco: 'receber dano ou acertar abaixo de metade da própria vida',
  estudo: 'lançar duas skills diferentes em sequência',
};

export const PODERES = {
  cascalho: 'Acertar coberturas fornece cascalho para a próxima fenda.',
  fenda: 'Abre uma fenda na direção da última colisão.',
  detritos: 'A fenda carrega detritos adiante.',
  demolicao: 'A ultimate lança cascalho pelas rotas abertas.',
  retorno: 'Uma onda percorre a fenda de volta.',
  pele: 'A primeira bebida de uma transformação cria uma pele protetora.',
  casca: 'Solta uma pele que absorve um projétil.',
  chamariz: 'A pele atrai um atacante comum.',
  couraca: 'O final da ultimate cobre o corpo com uma carapaça.',
  protecao: 'Ao romper, a casca protege os aliados próximos.',
  designar: 'O ataque básico indica ao autômato qual alvo atacar.',
  protetor: 'Envia um protetor ao aliado escolhido ou ao próprio Alquimista.',
  guarda: 'O protetor intercepta um disparo.',
  abrigo: 'A Retorta cria um abrigo na borda da ultimate.',
  contraAtaque: 'A interceptação lança uma ampola de volta contra a presa.',
  gota: 'O primeiro impacto de cada arremesso deixa uma gota recuperável.',
  concentrar: 'Concentra uma gota no alvo escolhido.',
  recuperar: 'O próximo contato aproveita a propriedade da gota.',
  separar: 'O fim da ultimate separa resíduos das duas fórmulas.',
  evaporar: 'Libera a gota quando o alvo se afasta.',
  esteira: 'A Propulsão deixa uma esteira de vapor. A partir de 45 de domínio, as habilidades comuns e fórmulas levam 15% menos tempo para conjurar.',
  corredor: 'Abre um corredor de vapor.',
  desviar: 'O vapor desvia disparos que atravessam o corredor.',
  retirada: 'Um jato abre uma rota de retirada oposta à mira da ultimate.',
  sopro: 'O corredor se fecha com um sopro de repulsão.',
  eco: 'Magias ofensivas ecoam por 4 s a 35% do dano base.',
  sobrecarga: 'Magias ofensivas pagas custam +10 de mana. Até atingir 45%, as de custo base 40 ou maior custam +20. Ataques básicos e ultimates são isentos. Magias de área ganham +1 de raio.',
  area: 'A próxima magia de área em até 6 s ganha +1 de raio.',
  fogo: 'Os alvos atingidos queimam por 3 s.',
  praga: 'Envenena os atingidos por 5 s e reduz a cura deles.',
  expor: 'Expõe os atingidos a +15% de dano por 4 s.',
  silencio: 'Silencia os atingidos por 1 s.',
  raiz: 'Enraíza os atingidos por 1 s.',
  frio: 'Desacelera os atingidos em 30% por 3 s.',
  corte: 'Os atingidos sangram por 4 s.',
  marca: 'Marca os atingidos por 6 s para receber +20% de dano seu.',
  provocar: 'Desafia os atingidos por 3 s.',
  roubo: 'Recupera 15% do dano efetivo de cada impacto como vida.',
  repulsao: 'Empurra os atingidos 2 células.',
  raio: 'Eletriza os atingidos por 4 s.',
  escudo: 'Ganha escudo de 8% da vida máxima por 4 s.',
  barreira: 'Protege o grupo em 4 células com escudo de 10% por 5 s.',
  inspirar: 'Concede +15% de dano ao grupo em 4 células por 4 s.',
  inspirar_selo: 'Concede +10% de dano ao grupo em 4 células por 4 s.',
  marcha: 'Acelera o grupo em 4 células em 25% por 4 s.',
  curar: 'Cura 6% da vida do grupo em 4 células.',
  limpar: 'Purifica o grupo em 4 células.',
  vinculo: 'Protege o aliado mais ferido em 6 células com escudo de 15% por 6 s. Sozinho, protege você.',
  sede: 'Recupera 2% da vida.',
  vigor: 'Recupera 5% da vida.',
  mana: 'Recupera 5% da mana.',
  pressa: 'Ganha 25% de velocidade por 3 s.',
  firme: 'Resiste a 80% da duração dos controles por 3 s.',
  aparo: 'Abre uma janela de aparo de 1 s.',
  desvio: 'Ganha 30% de esquiva por 3 s.',
  interceptar: 'Intercepta projéteis por 4 s.',
  veu: 'Ativa o véu noturno por 2 s.',
  critico: 'Garante crítico no próximo golpe em até 5 s.',
  rajada: 'Reduz a recarga dos básicos em 25% por 4 s.',
  multi: 'Básicos atingem mais 2 alvos por 4 s.',
  mira: 'Básicos ganham +2 de alcance por 5 s.',
  perfurar: 'Projéteis atravessam alvos por 4 s.',
  furor: 'Ganha 20% de dano por 4 s.',
  horda: 'Fortalece todos os servos próximos com +25% de dano por 5 s.',
  legiao: 'Protege cada servo próximo com escudo de 15% por 5 s.',
  elite: 'O servo com mais vida máxima ganha +40% de dano por 6 s.',
  reforco: 'O servo com mais vida máxima recupera 20% da vida.',
  fera: 'Em forma animal, ganha crítico garantido. Na forma humana, ganha esquiva por 3 s.',
  bando: 'Você e os seus servos ganham 30% de velocidade por 4 s.',
  tecer: 'Com a carga cheia, a skill que a consome prepara 25% mais rápido.',
} as const;
export type Poder = keyof typeof PODERES;
type Gatilho = keyof typeof GATILHOS;
function caminho(recurso: string, gatilho: Gatilho, passiva: Poder, descarga: Poder, dominio: Poder, maestria: Poder, ascensao: Poder) {
  return { recurso, gatilho, passiva, descarga, dominio, maestria, ascensao };
}

// A ordem dos poderes segue as etapas do pentagrama. Os textos da ficha usam o mesmo catálogo do combate.
export const CAMINHOS: Readonly<Record<string, ReturnType<typeof caminho>>> = {
  artilheiro: caminho('Sobrecarga', 'magia', 'sobrecarga', 'eco', 'fogo', 'repulsao', 'perfurar'),
  ocultista: caminho('Maldição', 'maldicao', 'expor', 'praga', 'silencio', 'raiz', 'roubo'),
  encantador: caminho('Inspiração', 'apoio', 'inspirar', 'vinculo', 'marcha', 'limpar', 'curar'),
  guardiao: caminho('Absorção', 'defesa', 'escudo', 'barreira', 'repulsao', 'limpar', 'curar'),
  lamina_runica: caminho('Runas', 'basico', 'pressa', 'tecer', 'multi', 'critico', 'fogo'),
  atirador: caminho('Cadência', 'basico', 'rajada', 'multi', 'perfurar', 'critico', 'pressa'),
  mira_firme: caminho('Precisão', 'longe', 'mira', 'critico', 'expor', 'raiz', 'perfurar'),
  inabalavel: caminho('Postura', 'parado', 'firme', 'interceptar', 'escudo', 'barreira', 'rajada'),
  cacador: caminho('Rastro', 'presa', 'marca', 'raiz', 'corte', 'praga', 'mira'),
  flecheiro_arcano: caminho('Centelhas', 'alternar', 'mana', 'raio', 'perfurar', 'frio', 'multi'),
  carniceiro: caminho('Sede', 'perto', 'sede', 'furor', 'roubo', 'multi', 'corte'),
  duelista: caminho('Riposta', 'duelo', 'pressa', 'critico', 'aparo', 'desvio', 'corte'),
  runico: caminho('Inscrições', 'alternar', 'escudo', 'tecer', 'raio', 'silencio', 'eco'),
  comandante: caminho('Moral', 'ordem', 'marcha', 'inspirar', 'barreira', 'limpar', 'curar'),
  baluarte: caminho('Fortaleza', 'defesa', 'interceptar', 'provocar', 'barreira', 'firme', 'aparo'),
  senhor_da_horda: caminho('Legião', 'servo', 'bando', 'horda', 'legiao', 'inspirar', 'marcha'),
  mestre_de_elite: caminho('Evolução', 'servo', 'reforco', 'elite', 'vinculo', 'legiao', 'horda'),
  pestilento: caminho('Infecção', 'toxina', 'praga', 'frio', 'expor', 'silencio', 'raiz'),
  pacto_de_sangue: caminho('Sangue', 'sangue', 'mana', 'roubo', 'corte', 'curar', 'furor'),
  ceifador: caminho('Almas', 'alma', 'vigor', 'critico', 'roubo', 'repulsao', 'pressa'),
  mestre_de_feras: caminho('Instinto', 'forma', 'pressa', 'fera', 'marca', 'multi', 'roubo'),
  batedor: caminho('Emboscada', 'emboscada', 'desvio', 'veu', 'critico', 'raiz', 'pressa'),
  implacavel: caminho('Sequência', 'alternar', 'pressa', 'rajada', 'repulsao', 'multi', 'furor'),
  sobrevivente: caminho('Adaptação', 'risco', 'escudo', 'limpar', 'vigor', 'barreira', 'desvio'),
  prismatico: caminho('Cascalho', 'colisao', 'cascalho', 'fenda', 'detritos', 'demolicao', 'retorno'),
  hermetico: caminho('Mutações', 'mutacao', 'pele', 'casca', 'chamariz', 'couraca', 'protecao'),
  artifice: caminho('Engrenagens', 'assistencia', 'designar', 'protetor', 'guarda', 'abrigo', 'contraAtaque'),
  condensador: caminho('Gotas', 'residuo', 'gota', 'concentrar', 'recuperar', 'separar', 'evaporar'),
  andarilho_de_prata: caminho('Vapor', 'impulso', 'esteira', 'corredor', 'desviar', 'retirada', 'sopro'),
  // Marco 63 (23/12/2026, D-239): o Artífice. Os construtos plantados e a máquina vazia contam como servos.
  canhoneiro: caminho('Pólvora', 'longe', 'pressa', 'rajada', 'expor', 'perfurar', 'multi'),
  blindado: caminho('Placas', 'defesa', 'sede', 'escudo', 'firme', 'barreira', 'legiao'),
  engenheiro_de_campo: caminho('Projetos', 'servo', 'mana', 'horda', 'reforco', 'area', 'legiao'),
  mecanico: caminho('Óleo', 'apoio', 'sede', 'curar', 'inspirar', 'vinculo', 'marcha'),
  sucateiro: caminho('Sucata', 'emboscada', 'pressa', 'corte', 'furor', 'repulsao', 'critico'),
  pergaminhista: caminho('Páginas', 'estudo', 'mana', 'eco', 'area', 'inspirar', 'escudo'),
};

// As vias de precisão descarregam no básico. As demais guardam o recurso até uma skill compatível.
export const DESCARGAS = {
  basico: 'próximo ataque básico',
  ofensiva: 'próxima skill de dano',
  magia: 'próxima magia de dano',
  apoio: 'próxima skill de suporte',
  skill: 'próxima skill',
};
export function disparo(id: string): keyof typeof DESCARGAS {
  switch (id) {
    case 'atirador': case 'mira_firme': case 'cacador': case 'duelista': case 'batedor': case 'ceifador': case 'canhoneiro': return 'basico';
    case 'artilheiro': case 'pergaminhista': return 'magia';
    case 'encantador': return 'apoio';
    case 'ocultista': case 'flecheiro_arcano': case 'pestilento': case 'pacto_de_sangue':
    case 'implacavel': case 'baluarte': case 'carniceiro': case 'sucateiro': return 'ofensiva';
    default: return 'skill';
  }
}

export function progresso(r: RadarDeEstilos, k: number): number {
  const pontos = (r.base[k] ?? 0) + (k === r.lider ? r.inclinacao : 0);
  // A ficha limita os atributos efetivos a 100. A inclinação de 15 p.p. permite chegar a 115%.
  // A inclinação do radar diminui perto do teto. Não perder a Transcendência ao investir mais um ponto.
  const plena = (r.base[k] ?? 0) + (r.itens[k] ?? 0) >= 1 - 1e-9;
  return k === r.lider && pontos >= 1 - 1e-9 && plena ? 115 : Math.floor(pontos * 100 + 1e-8);
}

export function especializacao(r: RadarDeEstilos) {
  const k = r.lider;
  const estilo = r.estilos[k];
  const caminho = estilo && CAMINHOS[estilo.id];
  const grau = progresso(r, k);
  if (!estilo || !caminho || grau < 25) return null;
  let segundo = -1;
  if (grau >= 65) r.base.forEach((v, i) => {
    if (i !== k && progresso(r, i) >= 45 && v > (r.base[segundo] ?? 0)) segundo = i;
  });
  const parceiro = r.estilos[segundo];
  const hibrido = parceiro && CAMINHOS[parceiro.id];
  // No híbrido a segunda via empresta a descarga. Evita duplicar um efeito já presente.
  const extra = hibrido && [hibrido.descarga, hibrido.dominio, hibrido.ascensao].find(p =>
    !(p === 'tecer' && disparo(estilo.id) !== 'skill') && p !== caminho.descarga && p !== caminho.dominio && p !== caminho.ascensao);
  return { estilo, caminho, grau, parceiro, extra, max: grau >= 115 ? 2 : 3 };
}

export type Especializacao = NonNullable<ReturnType<typeof especializacao>>;
const cache = new WeakMap<RadarDeEstilos, Especializacao | null>();
export function subclasseDe(ctx: ContextoSimulacao, e: Entidade) {
  const radar = e.bolsa && !e.invocacao && radarDe(ctx, e.bolsa, e.atributos, e.nivel);
  if (!radar) return null;
  if (!cache.has(radar)) cache.set(radar, especializacao(radar));
  return cache.get(radar) ?? null;
}

export function cargasAtivas(e: Entidade, s: Especializacao, tick: number): number {
  const r = e.recursoEstilo;
  return s.grau >= 45 && r?.id === s.estilo.id && tick < r.ate ? Math.min(s.max, r.cargas) : 0;
}
