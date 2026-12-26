import { hashTexto } from '../core/rng';
import { idItemBase } from './gerar-item-base';
import type { Item } from './itens';
import { perfilDaPeca, propositoDaClasse, type RegrasDePecas } from './pecas';

export const INTERVALO_KIT = 10;

// As bases fazem parte do id salvo. A linha, o corte e os efeitos se mantêm entre marcos.
const linhas = new Map([
  ['aventureiro', { nome: 'da Mata', arma: 'espinheiro', cabeca: 'capuz', corpo: 'peitoral', estilo: 'simples' }],
  ['guerreiro', { nome: 'da Guarda', arma: 'espada', cabeca: 'elmo', corpo: 'peitoral', estilo: 'medieval' }],
  ['mago', { nome: 'das Estrelas', arma: 'tomo', cabeca: 'elmo', corpo: 'manto', estilo: 'arcana' }],
  ['arqueiro', { nome: 'da Patrulha', arma: 'arco', cabeca: 'capuz', corpo: 'peitoral', estilo: 'medieval' }],
  ['necromante', { nome: 'do Ossuário', arma: 'cajado', cabeca: 'capuz', corpo: 'manto', estilo: 'arcana' }],
  ['alquimista', { nome: 'da Retorta', arma: 'ombreiralatao', cabeca: 'elmo', corpo: 'manto', estilo: 'colorida' }],
  ['tecnoartifice', { nome: 'da Oficina', arma: 'giroscopio', cabeca: 'elmo', corpo: 'peitoral', estilo: 'medieval' }],
]);

export function kitDeClasse(classe: string, nivel: number) {
  const linha = linhas.get(classe);
  if (!linha || !Number.isInteger(nivel) || nivel < INTERVALO_KIT || nivel % INTERVALO_KIT !== 0) return null;
  const bases = [linha.arma, linha.cabeca, linha.corpo, 'manoplas', 'grevas', 'botas', 'capa'];
  return { nome: `Kit ${linha.nome} · nv ${nivel}`, itens: bases.map(base => `kit_${classe}_${base}_${nivel}`) };
}

/** Reconstrói a peça com as mesmas regras de atributos, defesa e arma do equipamento comum. */
export function gerarItemDeKit(id: string, resolver: (base: string) => Item | undefined, pecas: RegrasDePecas): Item | null {
  const [, classe, base, n] = /^kit_([a-z]+)_([a-z]+)_(\d{1,3})$/.exec(id) ?? [];
  if (!classe || !base || !kitDeClasse(classe, Number(n))?.itens.includes(id)) return null;
  const linha = linhas.get(classe);
  const proposito = propositoDaClasse(pecas, classe);
  if (!linha || !proposito) return null;
  const modelo = `kit_${classe}_${base}`;
  // Elmos e manoplas têm duas distribuições no catálogo. Fixamos as sementes para
  // constituição/vontade em placas e sabedoria/inteligência nos conjuntos de conjurador.
  const magia = linha.corpo === 'manto' || (classe === 'tecnoartifice' && base === 'manoplas');
  const semente = hashTexto(magia ? 'inteligencia' : 'vontade');
  const original = resolver(idItemBase(base, 'comum', null, Number(n), semente));
  if (!original) return null;
  const peca = perfilDaPeca(pecas, { ...original, id: modelo, proposito, estilo: linha.estilo });
  const nome = original.nome.replace(' · nv', ` ${linha.nome} · nv`);
  return { ...original, id, nome, ...(peca && { peca }) };
}
