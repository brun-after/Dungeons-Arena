import type { Habilidade } from '../../combat/habilidades';
import type { Extraordinaria } from '../../combat/fusao/extraordinarias';
import type { Familia, Fenomeno } from '../../combat/fusao/fenomenos';
import type { RitualVisual } from '../../combat/fusao/rituais';
import { lerIdDaFusao } from '../../combat/fusao/receita';
import { ARMAS, MATERIAIS, MATRIZES, NUCLEOS, TECNICAS, ULTIMAS, VARIANTES, type Gesto, type Matriz, type Motivo } from './matrizes';
import { motivoDaTecnomagia, type RunaDaGravura } from './tecnomagia';

export type Fonte = Pick<Habilidade, 'id' | 'icone'> & Partial<Pick<Habilidade,
  'elemento' | 'fenomeno' | 'politicaImpacto' | 'tipoArea' | 'ritual' | 'sinalRitual' | 'extraordinaria'>>;
export interface Sigilo extends RitualVisual { extraordinaria?: Extraordinaria }
export interface Plano {
  sigilo?: Sigilo;
  base: Matriz;
  tinta: string;
  gesto: Gesto;
  rastro: Matriz | null;
  eco: Familia | null;
  material: string | null;
  /** Marco 63 (D-239): a runa da peça do Artífice, por cima da figura. */
  runa?: RunaDaGravura;
}

const condutoras: Record<Familia, Matriz> = {
  passo: 'pena', dardo: 'arpao', onda: 'vortex', fio: 'fio',
  selo: 'olho', terreno: 'rocha', guarda: 'escudo', espirito: 'mascara',
};

const encontros: Record<NonNullable<Fenomeno['operacao']>, Matriz> = {
  enxerto: 'vampira', moinho: 'moinho', prisma: 'prisma', sutura: 'espada', bastiao: 'torre', quarentena: 'cogumelo',
};

const materias: Record<string, Matriz> = {
  gelo: 'gelo', fogo: 'chama', raio: 'raio', terra: 'rocha', veneno: 'gosma',
  vento: 'pena', trevas: 'seta', sagrado: 'sol', psiquico: 'cristal', fisico: 'cortes',
};
const formas: Record<string, Matriz> = {
  aro: 'onda', disco: 'explosao', cruz: 'explosao', diagonais: 'cortes', trilho: 'feixe',
  barra: 'feixe', miolo: 'alvo', asas: 'asas',
};
const gestos: Record<string, Matriz> = {
  queda: 'chuva', lascas: 'cacos', ponta: 'arpao', sulco: 'fenda', dilatacao: 'onda',
  detonacao: 'explosao', parede: 'muro', vinculo: 'raizes', sifao: 'sangue', salto: 'cadeia', filamento: 'fio',
};
// Em reações com o mesmo elemento, o efeito doado determina a silhueta secundária.
const dons: Record<NonNullable<Fenomeno['dom']>, Matriz> = {
  sulco: 'fenda', linha: 'feixe', salto: 'cadeia', salva: 'chuva', perseguir: 'alvo', pulso: 'onda',
  dreno: 'sangue', calor: 'chama', trava: 'prisao', silencio: 'mascara', ofuscar: 'sol', empurrar: 'mare',
  consagrar: 'cura', fraqueza: 'maldicao', veneno: 'gosma', frio: 'gelo', atolar: 'raizes', desarme: 'cacos',
  provocar: 'rugido', puxar: 'ancora', corte: 'cortes', panico: 'espectro', limpar: 'calice', amparo: 'asas',
  passagem: 'nevoa', esquiva: 'pena', casca: 'escudo', firmeza: 'peito', recurso: 'cristal', impeto: 'perna',
};
const especiais: Record<string, Motivo> = {
  'cadeia chuva': 'tempestade', 'escudo feixe': ['sol','guarda','escudo'], 'explosao nova prisao': 'inverno',
  'cura projetil': ['cura','reacao','asas'], 'maldicao muro': ['muro','reacao','vortex'],
  'armadilha investida': ['perna','reacao','campo','terra'],
  'explosao grito marca': ['olho','reacao','cura'], 'postura projetil': ['espada','anel'],
  'feixe feixe': 'lua', 'chuva invocar': 'enxame', 'explosao nova': 'vulcao',
  'nova prisao': ['gelo','coroa'], 'campo feixe': ['mare','sigilo'],
};

// O gerador reutiliza os sigilos de outros núcleos. "investida" é contato sem
// avanço e "campo" é impacto imediato. A forma compilada tem precedência.
function gerada(h: Fonte, simbolo: string, tinta: string): Motivo | undefined {
  const elemento = materias[tinta];
  if (!elemento) return undefined;
  const sigilo = /sig_([a-z]+)_/.exec(simbolo)?.[1];
  const forma = h.politicaImpacto === 'area' ? h.tipoArea : h.politicaImpacto;
  switch (forma ?? sigilo) {
    case 'contato': case 'investida':
      return [tinta === 'veneno' ? 'presas' : 'mao', 'toque', elemento];
    case 'quadrado': case 'campo':
      return [tinta === 'psiquico' ? 'teia' : tinta === 'veneno' ? 'nevoa' : elemento, 'sigilo'];
    case 'linha': case 'feixe': return ['feixe','reacao',elemento];
    case 'cone': case 'fragmentos': return [elemento,'leque'];
    case 'ao_redor': case 'nova': return [elemento,'anel'];
    case 'projetil':
      if (tinta === 'fogo') return 'bola';
      if (tinta === 'gelo') return 'lanca';
      return ['arpao','dardo',elemento];
    default: return undefined;
  }
}

function figura(id: string, simbolo: string): Motivo | undefined {
  if (id.startsWith('ult_')) return ULTIMAS[id.slice(4).replace(/_\d+$/, '')];
  // 26/12/2026 (D-251): o golpe da arma na mão do Arqueiro leva a gravura da própria arma.
  if (id.startsWith('arremesso_')) return figura(id.slice(10), simbolo);
  if (id.startsWith('basico_')) return ARMAS[id.slice(7)];
  if (id.startsWith('forma_') || id.startsWith('peca_')) {
    if (TECNICAS[id]) return TECNICAS[id];
    const animal = id.slice(id.indexOf('_') + 1);
    if (Object.hasOwn(MATRIZES, animal)) return animal as Matriz;
  }
  return TECNICAS[id] ?? VARIANTES[id] ?? NUCLEOS[id.split('_')[0] ?? ''] ?? TECNICAS[simbolo.replace(/^hab_/, '')];
}

export function planoDaSkill(h: Fonte): Plano | null {
  const item = MATERIAIS[h.id];
  if (item) return { base: item[0], tinta: item[1] ?? '', gesto: 'simples', rastro: null, eco: null, material: null };
  const receita = lerIdDaFusao(h.id);
  const ritual = h.sinalRitual ?? h.ritual;
  if (ritual) {
    // O cache identifica a gravura pela fórmula visual, sem nome, tradução ou valores de combate.
    const { familia, doacao, eco, runa, secundaria, semente, raiz } = ritual;
    const sigilo: Sigilo = { familia, doacao, runa, semente, ...(eco && { eco }), ...(secundaria && { secundaria }),
      ...(raiz && { raiz }), ...(h.extraordinaria && { extraordinaria: h.extraordinaria }) };
    return { sigilo, base: condutoras[familia], tinta: runa, gesto: 'sigilo', rastro: condutoras[doacao],
      eco: eco ?? null, material: receita?.material ?? null };
  }
  const id = receita?.partes[0] ?? h.id;
  const simbolo = receita ? h.icone.slice(h.icone.indexOf('!') + 1).split('+')[0] ?? '' : h.icone;
  const tinta = h.elemento ?? /sig_[a-z]+_([a-z]+)$/.exec(simbolo)?.[1] ?? '';
  const comum = id.startsWith('g_') ? gerada(h, simbolo, tinta) : figura(id, simbolo);
  const f = h.fenomeno;
  const material = receita?.material ?? null;
  const eco = f?.eco ?? null;
  function compor(motivo: Motivo, cor: string): Plano {
    const [base, gesto = 'simples', rastro = null, tom = cor] = typeof motivo === 'string' ? [motivo] as const : motivo;
    return { base, gesto, tinta: tom, rastro, eco, material };
  }
  if (!receita || !f) {
    const tecno = receita ? null : motivoDaTecnomagia(id, simbolo);
    if (tecno) return { ...compor(tecno.motivo, tinta), ...(tecno.runa && { runa: tecno.runa }) };
    if (!comum) return null;
    const propria = typeof comum === 'string' && ['bola','lanca','seta','colheita','foice','raio','gelo','sangue','raizes'].includes(comum);
    return compor(comum, propria ? '' : tinta);
  }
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
    if (chave === 'dreno invocar') return plano(f.ancora === 'servo' ? 'tumulo' : 'foice', 'reacao', f.ancora === 'servo' ? 'onda' : 'espectro', 'trevas');
    const especial = especiais[chave];
    if (especial) return compor(especial, '');
  }
  const [inicio, fim] = f.figuras;
  const dom = !eco && f.dom ? dons[f.dom] : undefined;
  const sinal = (f.traco === 'queda' ? materia : dom) ?? (f.traco && gestos[f.traco]) ?? (fim && formas[fim]) ?? materia;
  const trilha = f.traco === 'queda' || eco ? materia : dom ?? materia;
  switch (f.ancora) {
    case 'caça': return plano('espectro', 'espirito', trilha);
    case 'corpo': return plano('escudo', 'guarda', trilha);
    case 'vigia': return plano('armadilha', 'terreno', trilha);
    case 'travessia': return plano('perna', 'dardo', sinal);
    case 'servo': return plano('espectro', 'reacao', sinal);
    case 'presa': return plano(f.efeito === 'enraizado' ? 'raizes' : 'maldicao', 'reacao', sinal);
    case 'mira':
      if (inicio === 'miolo') return plano('arpao', 'dardo', trilha);
      if (inicio === 'disco' && f.traco === 'queda') return plano(materia, 'sigilo');
      return plano(formas[inicio ?? ''] ?? 'onda', 'reacao', sinal);
  }
}
