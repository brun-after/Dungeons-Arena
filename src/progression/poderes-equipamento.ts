import armas from '../data/armas.json';
import { RARIDADES, type Slot } from '../modos/modo';
import type { Item } from './itens';

// A forma elemental identifica o poder mesmo depois de gravar ou engastar.
// Os números das assinaturas visuais são estáveis nos eventos do servidor.
export const poderesEquipamento = {
  geada: [501, 'Arco glacial', 0],
  onda: [502, 'Onda de impacto', 5],
  amparo: [503, 'Última muralha', 16],
  fonte: [504, 'Fonte viva', 10],
  brasa: [505, 'Chuva de brasas', 8],
  trovoada: [506, 'Circuito de raios', 6],
  toxina: [507, 'Mordida da víbora', 7],
  raiz: [508, 'Garras da terra', 9],
  voto: [509, 'Voto solar', 8],
  colheita: [510, 'Ceifa das sombras', 8],
  silencio: [511, 'Quebra de encanto', 9],
  cerco: [512, 'Flecha de cerco', 7],
  retorno: [513, 'Lâmina de retorno', 6],
  garra: [514, 'Caçada rubra', 7],
  sopro: [515, 'Névoa restauradora', 10],
  impulso: [516, 'Vento de cauda', 6],
  foco: [517, 'Clarão arcano', 7],
  vigilia: [518, 'Vigília', 14],
  punho: [519, 'Punho longo', 8],
  vinhas: [520, 'Passo de espinhos', 10],
  corrida: [521, 'Passo de vento', 7],
  tempo: [522, 'Areia do tempo', 9],
  nevoa: [523, 'Manto de bruma', 12],
  guarda: [524, 'Contraguarda', 8],
  perfuracao: [525, 'Flecha fantasma', 9],
  estudo: [526, 'Página viva', 10],
} as const;
export type PoderEquipamento = keyof typeof poderesEquipamento;

const elementos: Partial<Record<NonNullable<Item['elemento']>, PoderEquipamento>> = {
  gelo: 'geada', fogo: 'brasa', raio: 'trovoada', terra: 'raiz', sagrado: 'voto',
  trevas: 'colheita', psiquico: 'silencio', veneno: 'toxina', vento: 'impulso',
};
const familias: Record<string, PoderEquipamento> = {
  lamina: 'onda', arco: 'cerco', tomo: 'foco', cajado: 'colheita', arremesso: 'retorno',
  ombreira: 'sopro', garras: 'garra', nucleo: 'trovoada',
};
const especiais: Record<string, PoderEquipamento> = {
  rapieira: 'impulso', sabre: 'retorno', mangual: 'raiz', arcocurto: 'impulso', elfico: 'voto',
  mares: 'geada', vazio: 'silencio', estelar: 'brasa', praga: 'toxina', sanguineo: 'garra',
  espectro: 'silencio', arpeu: 'raiz', serrilhado: 'garra', espinheiro: 'raiz', vendaval: 'impulso',
  relicario: 'voto', geodo: 'raiz', quartzo: 'geada', bandoleira: 'brasa', alforje: 'toxina',
};
const porSlot: Record<Exclude<Slot, 'arma_principal' | 'arma_secundaria'>, PoderEquipamento> = {
  cabeca: 'vigilia', corpo: 'amparo', maos: 'punho', pernas: 'vinhas',
  pes: 'corrida', anel: 'tempo', amuleto: 'fonte', capa: 'nevoa',
};
const porArma = new Map(Object.entries(armas.armas).map(([id, a]) => [id, a.familia]));

export function poderDoEquipamento(item: Item): PoderEquipamento | null {
  const slot = item.slotPadrao;
  if (item.tipo !== 'equipamento' || !slot) return null;
  if (slot !== 'arma_principal' && slot !== 'arma_secundaria') return porSlot[slot];
  if (slot === 'arma_secundaria' && !item.arma) {
    if (item.icone === 'aljava') return 'perfuracao';
    return item.icone === 'livro' || item.icone === 'tomo' ? 'estudo' : 'guarda';
  }
  const id = item.arma ?? item.base ?? item.icone;
  return (item.elemento && elementos[item.elemento]) ?? especiais[id] ?? familias[porArma.get(id) ?? 'lamina'] ?? 'onda';
}

// Mudanças de patamar: área a partir de Épico, efeito complementar em Lendário,
// mais um alvo ou duração no Último. Graus 0–5, inclusive equipamento já salvo.
export function perfilDoPoder(item: Item, poder: PoderEquipamento) {
  const grau = RARIDADES.indexOf(item.raridade);
  const [familia, nome, recarga] = poderesEquipamento[poder];
  const maior = grau >= 4;
  const alvos = grau < 2 ? 1 + grau : grau === 5 ? 4 : 3;
  const raio = 2 + Number(grau >= 3) + Number(grau === 5);
  const duracao = 1200 + grau * 300;
  const controle = 300 + grau * 125;
  const valor = 1 + grau + Math.ceil(item.nivelMinimo * (2 + grau) / 24);
  const espera = recarga ? recarga * 1000 - grau * 400 : 0;
  const pct = 2 + grau;
  return { poder, nome, familia, grau, maior, alvos, raio, duracao, controle, valor, espera, pct };
}

export type PerfilPoder = ReturnType<typeof perfilDoPoder>;

export function textoDoPoder(item: Item): string {
  const poder = poderDoEquipamento(item);
  if (!poder) return '';
  const { nome, maior, grau, alvos, raio, duracao, controle, valor, espera, pct } = perfilDoPoder(item, poder);
  const s = (ms: number) => String(ms / 1000).replace('.', ',') + ' s';
  const n = (q: number) => String(q);
  const max = n(alvos) + (alvos === 1 ? ' alvo' : ' alvos');
  const extra = (texto: string) => maior ? ' ' + texto : '';
  function descricao(tipo: PoderEquipamento): string {
    switch (tipo) {
      case 'geada': return 'No 3º básico que fere, congela até ' + max + ' por ' + s(controle + 150) + '. Saltos de ' + n(raio + 1) + ' células.' + extra('Também desacelera após o degelo.');
      case 'onda': return 'O básico causa ' + n(valor) + ' de dano em até ' + max + (alvos === 1 ? ' adicional em ' : ' adicionais em ') + n(raio) + ' células.' + extra('Também desarma os atingidos.');
      case 'brasa': return 'Ao acertar, incendeia até ' + max + ' por 3 s (' + n(valor) + ' por pulso).' + extra('Também reduz o dano deles.');
      case 'trovoada': return 'O crítico eletriza até ' + max + ' em cadeia e causa ' + n(valor) + ' nos saltos.' + extra('Também atordoa.');
      case 'toxina': return 'Abaixo de 70% de vida do alvo, envenena até ' + max + ' e corta a cura em ' + n(15 + grau * 5) + '%.' + extra('Também imobiliza.');
      case 'raiz': return 'O básico enraíza até ' + max + ' por ' + s(controle) + '.' + extra('Também reduz o dano deles.');
      case 'voto': return 'Ao acertar, consagra até ' + max + '. Quem os atacar recupera ' + n(Math.ceil(valor / 2)) + ' de vida.' + extra('Também protege você com escudo.');
      case 'colheita': return 'Ao ferir um alvo com até metade da vida, recupera ' + n(valor) + ' de vida.' + extra('Também cura o aliado mais ferido.');
      case 'silencio': return 'Ao acertar, silencia até ' + max + ' por ' + s(controle) + '.' + extra('Também enfraquece os atingidos.');
      case 'cerco': return 'A 3 ou mais células, o básico desacelera o alvo em ' + n(12 + grau * 4) + '% por ' + s(duracao) + '.' + extra('Também atravessa alvos nos próximos disparos.');
      case 'retorno': return 'O básico ricocheteia em até ' + max + (alvos === 1 ? ' adicional, causando ' : ' adicionais, causando ') + n(valor) + ' por salto.' + extra('Também desacelera.');
      case 'garra': return 'O básico causa sangramento por 3 s (' + n(valor) + ' por pulso).' + extra('Também acelera sua corrida.');
      case 'sopro': return 'Ao usar habilidade, cura até ' + max + ' em ' + n(raio + 2) + ' células em ' + n(valor) + ' de vida.' + extra('Também concede firmeza.');
      case 'impulso': return 'O básico concede +' + n(grau >= 3 ? 2 : 1) + ' de alcance por ' + s(duracao) + '.' + extra('Também acelera sua corrida.');
      case 'foco': return 'Ao usar habilidade, reduz em ' + s(200 + grau * 150) + ' a maior recarga normal na barra.' + extra('Também amplia o alcance básico.');
      case 'vigilia': return 'Encurta um controle recebido em ' + n(10 + grau * 8) + '%.' + extra('Também encurta novos controles por ' + s(duracao) + '.');
      case 'punho': return 'Usar habilidade dá +' + n(grau >= 3 ? 2 : 1) + ' de alcance básico por ' + s(duracao) + '.' + extra('Também acelera seus básicos.');
      case 'vinhas': return 'Ao concluir movimento de classe, prende até ' + max + ' em ' + n(raio) + ' células por ' + s(controle) + '.' + extra('Também desacelera após soltar.');
      case 'corrida': return 'Iniciar movimento de classe dá +' + n(10 + grau * 4) + '% de velocidade por ' + s(duracao) + '.' + extra('Também atravessa criaturas.');
      case 'tempo': return 'O crítico reduz em ' + s(200 + grau * 150) + ' a maior recarga normal na barra.' + extra('Também reduz a segunda.');
      case 'nevoa': return 'Ao sofrer dano com até 40% de vida, enfraquece até ' + max + ' próximos por ' + s(duracao) + '.' + extra('Também desarma.');
      case 'guarda': return 'Ao sofrer dano, reduz o dano do atacante em ' + n(8 + grau * 3) + '% por ' + s(duracao) + '.' + extra('Também protege você com escudo.');
      case 'perfuracao': return 'Acertar com projétil permite atravessar alvos por ' + s(duracao) + '.' + extra('Também aumenta o alcance básico.');
      case 'estudo': return 'Ao usar habilidade, recebe ' + n(valor) + ' de escudo por ' + s(duracao) + '.' + extra('Também concede firmeza.');
      case 'amparo': return 'Ao sofrer dano com até 60% de vida, recebe ' + n(pct + 2) + '% da vida máxima em escudo por ' + s(duracao + 1000) + '.' + extra('Também protege o aliado mais ferido.');
      case 'fonte': return 'Ao usar habilidade, cura ' + n(pct) + '% da vida máxima de quem mais precisa em ' + n(raio + 2) + ' células, incluindo você.' + extra('Também cura um segundo alvo.');
    }
  }
  return nome + ' · ' + descricao(poder) + (espera ? ' Recarga de ' + s(espera) + '.' : '');
}
