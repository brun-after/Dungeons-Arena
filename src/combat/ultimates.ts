// Marco 24 (24/10/2026, D-094): as ultimates, liberadas pelo medidor de carga (carga-ultimate.ts). As definições são
// habilidades comuns (data/ultimates.json, etiqueta `ultimate`); as etapas (`<id>_N`) são internas, lançadas por fases.
// Marco 40 (13/11/2026, D-160): as 140 ultimates por par de skills dão lugar a 21 famílias. A família vem dos papéis
// das duas skills do par (teclas 1 e 2), em qualquer ordem; a classe dá o veículo, e os fios de estilo e de elemento
// dão a forma (fios-ultimate.ts). As 36 fusões de eixos (o par dos dois estilos mais fortes) também ficam aqui.

import { Leitor } from '../core/validar';
import { EIXOS, PAPEIS, type Eixo, type Papel } from './eixos';
import { lerHabilidades, type DefinicaoHabilidade, type LancaDosMortos } from './habilidades';
import { lerAjustes, type AjustesLeitura } from './leituras';
import { lerEfeitosGraduais, type EfeitoSecundario } from './papeis';

export interface Ultimate {
  id: string;
  /** A família (o id sem o prefixo `ult_`). */
  familia: string;
  nome: string;
  /** Os papéis das duas skills do par, em ordem do catálogo. */
  papeis: readonly [Papel, Papel];
  /** O que a ultimate faz, na língua do jogo. */
  texto: string;
  /** D-161: a função das invocações dela, que a classe de quem usa veste (`veiculos`). */
  invocacao?: FuncaoInvocacao;
}

/** Marco 40 (13/11/2026, D-161): o que a classe dá à ultimate — as criaturas de cada função e, no Necromante, as lanças. */
export const FUNCOES_INVOCACAO = ['ataque', 'cura', 'guarda'] as const;
export type FuncaoInvocacao = (typeof FUNCOES_INVOCACAO)[number];
// D-173 (14/11/2026): invocar é identidade do Necromante e do Aventureiro. As outras classes trocam cada criatura por
// uma etapa da própria classe (uma skill interna: os glifos do Mago, a onda de lâminas do Guerreiro, a saraivada do
// Arqueiro), que a ultimate dispara no lugar da invocação. Um veículo tem `invocacoes` ou `etapas`, nunca os dois.
export interface Veiculo {
  invocacoes?: Readonly<Record<FuncaoInvocacao, string>>;
  etapas?: Readonly<Record<FuncaoInvocacao, string>>;
  /** Quantas vezes, no máximo, a etapa volta ao longo do tempo que as criaturas durariam (uma por criatura). */
  etapasVezes?: number;
  /** As lanças dos mortos vêm junto de toda ultimate que fere. */
  lanca?: LancaDosMortos;
  /**
   * D-204 (22/11/2026): as criaturas viram cópias da fera ativa do dono (o Aventureiro), uma por criatura e pelo mesmo
   * tempo; as `invocacoes` ficam para quando a fera da vez está cansada.
   */
  copiasDoPet?: boolean;
  /** Marco 60 (05/12/2026, D-215): a ultimate libera os círculos do Alquimista e abre o Círculo Maior por tanto tempo. */
  circulos?: { maiorMs: number };
}

/** Marco 40 (D-160): o que o par dos dois estilos mais fortes junta na ultimate, gradual pela faixa do mais fraco. */
export interface Fusao {
  eixos: readonly [Eixo, Eixo];
  texto: string;
  efeitos: readonly EfeitoSecundario[];
  /** D-161: o que a fusão muda na ultimate (saltos, forma da área...), a partir da faixa `desde`. */
  ajustes?: AjustesLeitura;
}

/** A chave da fusão: os dois eixos na ordem de EIXOS, juntos por `+`. */
export function chaveDaFusao(a: Eixo, b: Eixo): string {
  return EIXOS.indexOf(a) <= EIXOS.indexOf(b) ? `${a}+${b}` : `${b}+${a}`;
}

/** A chave da família: os dois papéis na ordem de PAPEIS, juntos por `+`. */
export function chaveDosPapeis(a: Papel, b: Papel): string {
  return PAPEIS.indexOf(a) <= PAPEIS.indexOf(b) ? `${a}+${b}` : `${b}+${a}`;
}

export interface UltimatesLidas {
  ultimates: Map<string, Ultimate>;
  fusoes: Map<string, Fusao>;
  definicoes: Map<string, DefinicaoHabilidade>;
  veiculos: Map<string, Veiculo>;
  erros: string[];
}

export function lerUltimates(json: unknown): UltimatesLidas {
  const l = new Leitor('ultimates.json');
  const raiz = l.objeto(json, 'raiz');
  const ultimates = new Map<string, Ultimate>();
  const porPapeis = new Set<string>();
  for (const bruto of l.lista(raiz, 'ultimates')) {
    const o = l.objeto(bruto, 'ultimate');
    const id = l.texto(o, 'id');
    const papeis = l.listaDeTextos(o, 'papeis');
    const [a, b] = papeis;
    const ehPapel = (p: string | undefined): p is Papel => (PAPEIS as readonly string[]).includes(p ?? '');
    if (papeis.length !== 2 || !ehPapel(a) || !ehPapel(b)) {
      l.erro(`${id}: "papeis" precisa de dois papéis conhecidos`);
      continue;
    }
    const chave = chaveDosPapeis(a, b);
    if (porPapeis.has(chave)) l.erro(`${id}: a família ${chave} já existe`);
    porPapeis.add(chave);
    if (ultimates.has(id)) l.erro(`ultimate "${id}" repetida`);
    const invocacao = o.invocacao === undefined ? undefined : l.texto(o, 'invocacao');
    const funcao = FUNCOES_INVOCACAO.find((f) => f === invocacao);
    if (invocacao !== undefined && !funcao) l.erro(`${id}: invocação "${invocacao}" desconhecida`);
    ultimates.set(id, { id, familia: l.texto(o, 'familia'), nome: l.texto(o, 'nome'), papeis: [a, b], texto: l.texto(o, 'texto'), ...(funcao && { invocacao: funcao }) });
  }
  const fusoes = new Map<string, Fusao>();
  for (const bruto of raiz.fusoes === undefined ? [] : l.lista(raiz, 'fusoes')) {
    const o = l.objeto(bruto, 'fusao');
    const [a, b] = l.listaDeTextos(o, 'eixos');
    const ehEixo = (e: string | undefined): e is Eixo => (EIXOS as readonly string[]).includes(e ?? '');
    if (!ehEixo(a) || !ehEixo(b) || a === b) {
      l.erro(`fusão ${String(a)}+${String(b)}: precisa de dois eixos diferentes`);
      continue;
    }
    const chave = chaveDaFusao(a, b);
    if (fusoes.has(chave)) l.erro(`fusão ${chave} repetida`);
    const ajustes = o.ajustes === undefined ? undefined : lerAjustes(l, o.ajustes, `fusão ${chave}`);
    fusoes.set(chave, { eixos: [a, b], texto: l.texto(o, 'texto'), efeitos: lerEfeitosGraduais(l, l.lista(o, 'efeitos'), `fusão ${chave}`), ...(ajustes && { ajustes }) });
  }
  const veiculos = new Map<string, Veiculo>();
  const brutoV = raiz.veiculos === undefined ? {} : l.objeto(raiz.veiculos, 'veiculos');
  for (const [classe, v] of Object.entries(brutoV)) {
    const o = l.objeto(v, `veículo ${classe}`);
    const porFuncao = (campo: 'invocacoes' | 'etapas') => {
      if (o[campo] === undefined) return undefined;
      const x = l.objeto(o[campo], `veículo ${classe}: ${campo}`);
      return { ataque: l.texto(x, 'ataque'), cura: l.texto(x, 'cura'), guarda: l.texto(x, 'guarda') };
    };
    const invocacoes = porFuncao('invocacoes');
    const etapas = porFuncao('etapas');
    if (!invocacoes === !etapas) l.erro(`veículo ${classe}: precisa de "invocacoes" ou de "etapas" (só um)`);
    let lanca: LancaDosMortos | undefined;
    if (o.lanca !== undefined) {
      const la = l.objeto(o.lanca, 'lanca');
      lanca = { alem: l.numero(la, 'alem', { min: 0, max: 4, inteiro: true }), lados: la.lados === undefined ? false : l.booleano(la, 'lados'), junto: true };
    }
    const etapasVezes = o.etapasVezes === undefined ? undefined : l.numero(o, 'etapasVezes', { min: 1, max: 6, inteiro: true });
    const copiasDoPet = o.copiasDoPet === undefined ? false : l.booleano(o, 'copiasDoPet');
    if (copiasDoPet && !invocacoes) l.erro(`veículo ${classe}: "copiasDoPet" precisa de "invocacoes"`);
    const circulos = o.circulos === undefined ? undefined : { maiorMs: l.numero(l.objeto(o.circulos, 'circulos'), 'maiorMs', { min: 0, max: 20_000 }) };
    veiculos.set(classe, { ...(invocacoes && { invocacoes }), ...(etapas && { etapas }), ...(etapasVezes && { etapasVezes }), ...(lanca && { lanca }), ...(copiasDoPet && { copiasDoPet }), ...(circulos && { circulos }) });
  }
  const h = lerHabilidades({ versao: raiz.versao, habilidades: raiz.habilidades });
  for (const u of ultimates.values()) {
    const def = h.definicoes.get(u.id);
    if (!def) l.erro(`${u.id}: sem definição em "habilidades"`);
    else if (!def.base.tags.includes('ultimate')) l.erro(`${u.id}: a definição precisa da etiqueta "ultimate"`);
  }
  return { ultimates, fusoes, definicoes: h.definicoes, veiculos, erros: [...l.erros, ...h.erros.map((e) => `ultimates.json: ${e}`)] };
}

/** A ultimate da família de dois papéis, em qualquer ordem (null se nenhuma família tem o par). */
export function ultimateDosPapeis(ultimates: ReadonlyMap<string, Ultimate>, a: Papel, b: Papel): Ultimate | null {
  const chave = chaveDosPapeis(a, b);
  for (const u of ultimates.values()) if (chaveDosPapeis(u.papeis[0], u.papeis[1]) === chave) return u;
  return null;
}

/** Benefícios e campos que nascem uma vez por lançamento, mesmo se a área não encontrou vítimas. */
export function aoLancarUltimate(id: string, tipo: string): boolean {
  switch (id) {
    case 'ult_santuario': return tipo === 'campo_cura';
    case 'ult_renascer': return tipo === 'levantar';
    case 'ult_peregrino': return tipo === 'campo_cura' || tipo === 'rastro_efeito';
    case 'ult_cometa_1': return tipo === 'campo_veneno';
    case 'ult_armadilha_viva': return tipo === 'rastro_efeito';
    case 'ult_avanco_blindado': return tipo === 'escudo';
    case 'ult_inabalavel': return tipo === 'imune_dano';
    case 'ult_exercito_em_furia': return tipo === 'comandar_mortos' || tipo === 'explodir_ao_cair';
    default: return false;
  }
}
