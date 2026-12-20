import { BALANCE_PADRAO } from '../core/contexto';

export const RAIO_DESTROCOS = 6;
export const REUNIR_MS = 480;
export const VORTICE_MS = 2000;
const limite = BALANCE_PADRAO.arremesso.limite;

export const TELECINESE = new Map<string, { minimo: number; limite: number; descricao: string }>([
  ['telecinese_redemoinho', { minimo: 1, limite: Infinity, descricao: 'Gira os destroços ao redor do conjurador e atinge inimigos em três voltas.' }],
  ['telecinese_arremesso', { minimo: 1, limite, descricao: `Lança até ${limite} destroços. O dano aumenta com as peças que atingem cada inimigo. As que pegam de raspão podem ricochetear para os lados e ferir outro alvo com metade da força.` }],
  ['telecinese_lanca', { minimo: 1, limite: Infinity, descricao: 'Funde os destroços numa lança perfurante. Mais peças aumentam o comprimento, a espessura e o alcance lateral.' }],
  ['telecinese_cerco', { minimo: 1, limite: Infinity, descricao: 'Ergue um anel sólido por 4 s. O raio aumenta com a quantidade de destroços.' }],
  ['telecinese_trinca', { minimo: 1, limite: 3, descricao: 'Dispara até 3 destroços pesados, um a cada 420 ms.' }],
  ['telecinese_rajada', { minimo: 1, limite: 5, descricao: 'Dispara até 5 destroços velozes, um a cada 125 ms.' }],
  ['telecinese_puxao', { minimo: 1, limite: 1, descricao: 'Puxa a peça mais próxima da mira até você e fere quem atravessar o trajeto.' }],
  ['telecinese_chuva', { minimo: 1, limite: Infinity, descricao: 'Suspende os escombros e os derruba sobre a área marcada.' }],
  ['telecinese_leque', { minimo: 1, limite: 3, descricao: 'Abre até três trajetórias divergentes à frente.' }],
  ['telecinese_prensa', { minimo: 1, limite: Infinity, descricao: 'Fecha duas fileiras de destroços sobre a mira, ferindo ao longo do caminho.' }],
]);
