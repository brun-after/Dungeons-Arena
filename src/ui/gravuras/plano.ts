import type { Habilidade } from '../../combat/habilidades';
import type { Familia, Fenomeno } from '../../combat/fusao/fenomenos';
import { lerIdDaFusao } from '../../combat/fusao/receita';
import { ARMAS, MATERIAIS, MATRIZES, NUCLEOS, TECNICAS, ULTIMAS, VARIANTES, type Matriz } from './matrizes';

export type Fonte = Pick<Habilidade, 'id' | 'icone'> & Partial<Pick<Habilidade, 'elemento' | 'fenomeno'>>;
export interface Plano {
  base: Matriz;
  tinta: string;
  gesto: 'simples' | 'dardo' | 'espirito' | 'guarda' | 'terreno' | 'coroa' | 'reacao';
  rastro: Matriz | null;
  eco: Familia | null;
  material: string | null;
}

const encontros: Record<NonNullable<Fenomeno['operacao']>, Matriz> = {
  enxerto: 'vampira', moinho: 'moinho', prisma: 'prisma', sutura: 'espada', bastiao: 'torre', quarentena: 'cogumelo',
};

const materias: Record<string, Matriz> = {
  gelo: 'gelo', fogo: 'chama', raio: 'raio', terra: 'rocha', veneno: 'gosma',
  vento: 'pena', trevas: 'seta', sagrado: 'sol', psiquico: 'cristal', fisico: 'cortes',
};
const formas: Record<string, Matriz> = {
  aro: 'onda', disco: 'explosao', cruz: 'cura', diagonais: 'cortes', trilho: 'feixe',
  barra: 'muro', miolo: 'alvo', asas: 'asas',
};
const gestos: Record<string, Matriz> = {
  queda: 'chuva', lascas: 'cacos', ponta: 'arpao', sulco: 'fenda', dilatacao: 'onda',
  detonacao: 'explosao', parede: 'muro', vinculo: 'raizes', sifao: 'sangue', salto: 'cadeia', filamento: 'fio',
};
// Em reações com o mesmo elemento, o efeito doado determina a silhueta secundária.
const dons: Partial<Record<NonNullable<Fenomeno['dom']>, Matriz>> = {
  sulco: 'fenda', linha: 'feixe', salto: 'cadeia', salva: 'chuva', perseguir: 'alvo', pulso: 'onda',
  dreno: 'sangue', calor: 'chama', trava: 'prisao', silencio: 'mascara', ofuscar: 'sol', empurrar: 'mare',
  consagrar: 'cura', fraqueza: 'maldicao', veneno: 'gosma', frio: 'gelo', atolar: 'raizes', desarme: 'cacos',
  provocar: 'rugido', puxar: 'ancora', corte: 'cortes', panico: 'espectro', limpar: 'calice', amparo: 'asas',
  passagem: 'nevoa', esquiva: 'pena', casca: 'escudo',
};
const especiais: Record<string, Matriz> = {
  'cadeia chuva': 'tempestade', 'escudo feixe': 'sol', 'explosao nova prisao': 'inverno',
  'cura projetil': 'cura', 'maldicao muro': 'maldicao', 'armadilha investida': 'campo',
  'explosao grito marca': 'balanca', 'postura projetil': 'chakram', 'feixe feixe': 'lua',
  'chuva invocar': 'enxame', 'explosao nova': 'vulcao', 'nova prisao': 'gelo', 'campo feixe': 'mare',
};

function figura(id: string, simbolo: string): Matriz | undefined {
  if (id.startsWith('ult_')) return ULTIMAS[id.slice(4).replace(/_\d+$/, '')];
  if (id.startsWith('basico_')) return ARMAS[id.slice(7)];
  if (id.startsWith('garras_basico_')) return 'garras';
  if (id.startsWith('leitura_')) return 'pergaminho';
  if (id.startsWith('frasco_')) return 'frasco';
  if (id.startsWith('descarga_')) return materias[id.slice(9)];
  if (id.startsWith('forma_') || id.startsWith('peca_')) {
    const animal = id.slice(id.indexOf('_') + 1);
    if (Object.hasOwn(MATRIZES, animal)) return animal as Matriz;
  }
  // A skill por semente leva o sigilo escolhido pelo gerador depois do '!'.
  const sigilo = /(?:^|!)sig_([a-z]+)_([a-z]+)$/.exec(simbolo);
  if (sigilo?.[1] && sigilo[2]) return VARIANTES[sigilo[1] + '_' + sigilo[2]] ?? NUCLEOS[sigilo[1]];
  return TECNICAS[id] ?? VARIANTES[id] ?? NUCLEOS[id.split('_')[0] ?? ''] ?? TECNICAS[simbolo.replace(/^hab_/, '')];
}

export function planoDaSkill(h: Fonte): Plano | null {
  const item = MATERIAIS[h.id];
  if (item) return { base: item[0], tinta: item[1] ?? '', gesto: 'simples', rastro: null, eco: null, material: null };
  const receita = lerIdDaFusao(h.id);
  const id = receita?.partes[0] ?? h.id;
  const simbolo = receita ? h.icone.slice(h.icone.indexOf('!') + 1).split('+')[0] ?? '' : h.icone;
  const tinta = h.elemento ?? /sig_[a-z]+_([a-z]+)$/.exec(simbolo)?.[1] ?? '';
  const comum = figura(id, simbolo);
  const f = h.fenomeno;
  const material = receita?.material ?? null;
  if (!receita || !f) {
    if (!comum) return null;
    const propria = ['bola','lanca','seta','colheita','foice','raio','gelo','sangue','raizes'].includes(comum);
    return { base: comum, tinta: propria ? '' : tinta, gesto: 'simples', eco: null, rastro: null, material };
  }
  const eco = f.eco ?? null;
  const plano = (base: Matriz, gesto: Plano['gesto'], rastro: Matriz | null = null, cor = tinta): Plano =>
    ({ base, gesto, tinta: cor, rastro, eco, material });

  if (f.operacao) {
    const base = encontros[f.operacao];
    if (f.operacao === 'enxerto' || f.operacao === 'moinho') return plano(base, 'simples', null, '');
    return plano(base, 'reacao', ({ prisma: 'feixe', sutura: 'sangue', bastiao: 'muro', quarentena: 'nevoa' } as const)[f.operacao]);
  }

  // O motor suprime o eco quando o trio inteiro tem assinatura própria.
  const nucleos = receita.partes.slice(0, eco ? 2 : 3).map(p => p.split('_')[0] ?? '');
  const chave = [...nucleos].sort().join(' ');
  const materia = materias[tinta] ?? 'cortes';
  if (!f.doado) {
    if (chave === 'nova prisao') return plano('gelo', 'coroa', null, '');
    if (chave === 'dreno invocar') return plano(nucleos[0] === 'dreno' ? 'foice' : 'tumulo', 'reacao', 'espectro');
    const especial = especiais[chave];
    if (especial === 'inverno') return plano(especial, 'simples', null, '');
    if (especial) return plano(especial, 'reacao', materia);
  }
  const [inicio, fim] = f.figuras;
  const dom = !eco && f.dom ? dons[f.dom] : undefined;
  const sinal = dom ?? (f.traco && gestos[f.traco]) ?? (fim && formas[fim]) ?? materia;
  const trilha = f.traco === 'queda' || eco ? materia : dom ?? materia;
  switch (f.ancora) {
    case 'caça': return plano('espectro', 'espirito', trilha);
    case 'corpo': return plano('escudo', 'guarda', trilha);
    case 'vigia': return plano('armadilha', 'terreno', trilha);
    case 'travessia': return plano('bota', 'reacao', sinal);
    case 'servo': return plano('corvo', 'reacao', sinal);
    case 'presa': return plano(f.efeito === 'enraizado' ? 'raizes' : 'maldicao', 'reacao', sinal);
    case 'mira':
      if (inicio === 'miolo') return plano('arpao', 'dardo', trilha);
      return plano(formas[inicio ?? ''] ?? comum ?? 'onda', 'reacao', sinal);
  }
}
