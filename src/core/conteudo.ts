// Conteúdo oficial (§3.9): todos os catálogos lidos, validados e com referências cruzadas
// conferidas. Conteúdo oficial inválido quebra o teste no CI; no jogo, a carga lança erro claro.
// Marco 14 (14/10/2026): elementos, interações entre efeitos, caminhos de evolução e as definições de
// habilidade (D-059). `habilidades` continua sendo o catálogo compilado no rank 1 (arena, render e áudio).

import classesJson from '../data/classes.json';
import caminhosJson from '../data/caminhos.json';
import elementosJson from '../data/elementos.json';
import interacoesJson from '../data/interacoes.json';
import inimigosJson from '../data/inimigos.json';
import itensJson from '../data/itens.json';
import itensBaseJson from '../data/itens-base.json';
import itensFormasJson from '../data/itens-formas.json';
import conjuntosJson from '../data/conjuntos.json';
import estilosJson from '../data/estilos.json';
import papeisJson from '../data/papeis.json';
import nucleosJson from '../data/nucleos.json';
import { expandirNucleos } from '../combat/nucleos';
import { ehObjeto } from './validar';
import combosJson from '../data/combos.json';
import combosPapelJson from '../data/combos-papel.json';
import ressonanciasJson from '../data/ressonancias.json';
import { lerRessonancias, type Ressonancia } from '../combat/ressonancias-dados';
import movimentosJson from '../data/movimentos.json';
import druidaJson from '../data/druida.json';
import artificeJson from '../data/artifice.json';
import { conferirArtifice, lerArtifice, type DadosArtifice } from '../combat/artifice/dados';
import { conferirDruida, lerDruida, type DadosDruida } from '../combat/druida/dados';
import pecasJson from '../data/pecas.json';
import sorteioJson from '../data/equipamento-sorteio.json';
import interacoesBuffJson from '../data/interacoes-buff.json';
import missoesJson from '../data/missoes.json';
import origensJson from '../data/origens.json';
import forjaJson from '../data/forja.json';
import campanhaJson from '../data/modos/campanha.json';
import cooperativoJson from '../data/modos/cooperativo.json';
import livreJson from '../data/modos/livre.json';
import mundoJson from '../data/modos/mundo.json';
import skillsJson from '../data/skills.json';
import ultimatesJson from '../data/ultimates.json';
import sintoniaJson from '../data/sintonia.json';
import sinergiasJson from '../data/sinergias.json';
import temasJson from '../data/temas.json';
import afinidadesJson from '../data/afinidades.json';
import dimensoesJson from '../data/dimensoes.json';
import { conferirDimensoes, lerDimensoes, type Dimensao } from '../entities/criaturas/dimensoes';
import armasJson from '../data/armas.json';
import reinoCentralJson from '../data/mundo/reino-central.json';
import reinoEclipseJson from '../data/mundo/reino-eclipse.json';
// Marco 38 (08/11/2026, D-142): o deserto a pé entre o Centro e o Eclipse.
import travessiaJson from '../data/mundo/travessia-das-areias.json';
import { conferirReino, lerReino, type Reino } from '../mundo/reino';
import { lerArmas, type RegrasDeArmas } from '../progression/armas';
import { derivarArremessos } from '../combat/arremesso';
import { lerUltimates, type RegraDaClasse, type Ultimate } from '../combat/ultimates';
import { lerSintonia, type RegrasSintonia } from '../progression/sintonia';
import { lerSinergias, type SinergiaPassiva } from '../progression/sinergias-passivas';
import { conferirClassesEUltimates } from './conteudo-classes';
import { lerAfinidades, type CatalogoAfinidades } from '../combat/afinidade';
import { lerTemas, type Tema } from '../world/temas';
import { lerInteracoes, type Interacoes } from '../combat/acumulo';
import { lerElementos, type DefinicaoElemento, type Elemento } from '../combat/elementos';
import { compilarHabilidade, lerCaminhos, type Caminho, type FontesCompilacao } from '../combat/compilar-habilidade';
import { orcamentoNoNivel, poderDaHabilidade } from '../combat/orcamento';
import { lerHabilidades, type Catalogo, type DefinicaoHabilidade, type Habilidade } from '../combat/habilidades';
import { lerClasses, lerPresets, type ClasseJogador, type PresetInimigo } from '../entities/presets';
import { lerModo, RARIDADES, type ModoDeJogo } from '../modos/modo';
import { CatalogoDeItens, lerBasesDeItem, type BasesDeItem } from '../progression/gerar-item';
import { lerItensComFormas, type ItensComFormas } from '../progression/gerar-item-base';
import { lerConjuntos, type Conjunto } from '../progression/conjuntos';
import { lerEstilos, type Estilo } from '../progression/estilos';
import { lerPapeis, type TabelaDePapeis } from '../combat/papeis';
import { lerCombos, lerRegrasDeBuff, type Combo, type RegraDeBuff } from '../combat/combos';
import { lerCombosDePapel, type CombosDePapel } from '../combat/combos-papel';
import { lerAssinados, type ComboAssinado } from '../combat/combos-assinados';
import { lerMovimentos, type MovimentoDaClasse } from '../combat/movimento-classe';
import { lerMissoes, lerOrigens, type Missao, type OrigemRara } from '../progression/missoes';
import { lerForja, type ReceitaDeForja } from '../progression/forja';
import { lerMoldes, type Molde } from '../progression/moldes';
import { registrarElixires } from '../progression/elixires';
import { registrarReceitas } from '../progression/receitas-pocao';
import { lerItens, type Item } from '../progression/itens';
import { lerPecas, type RegrasDePecas } from '../progression/pecas';
import { lerSorteioDePecas, type RegrasDoSorteio } from '../progression/sorteio-pecas';
import naturezasJson from '../data/naturezas.json';
import { lerNaturezas, type CatalogoNaturezas } from '../combat/naturezas';
import alquimiaJson from '../data/alquimia.json';
import { lerAlquimia, type CatalogoAlquimia } from '../combat/fusao/catalogo';
import { BALANCE_PADRAO } from './contexto';

export interface Conteudo {
  /** Marco 50 (21/11/2026, D-196): a alquimia (pares de elementos, formas naturais, assinaturas e materiais). */
  alquimia: CatalogoAlquimia;
  /** O catálogo compilado no rank 1, sem caminhos (o que a arena e a apresentação leem). */
  habilidades: Catalogo<Habilidade>;
  /** Marco 14: as definições (camadas, ranks e evoluções) e os moldes de caminho. */
  definicoes: Catalogo<DefinicaoHabilidade>;
  ingredientesAntigos: Catalogo<DefinicaoHabilidade>;
  magiasRetiradas: ReadonlyMap<string, string>;
  caminhos: Catalogo<Caminho>;
  presets: Catalogo<PresetInimigo>;
  /** Marco 48 (20/11/2026, D-193): as naturezas das criaturas (fraquezas, imunidades e reações aos estados). */
  naturezas: CatalogoNaturezas;
  classes: Catalogo<ClasseJogador>;
  modos: Catalogo<ModoDeJogo>;
  modoCampanha: ModoDeJogo;
  itens: Catalogo<Item>;
  /** Marco 17: as bases do equipamento gerado por semente (o catálogo de itens resolve os ids `gi_`). */
  itensBase: BasesDeItem;
  /** Marco 14: os 5 elementos e as regras de acúmulo, oposição, transformação e sinergia. */
  elementos: ReadonlyMap<Elemento, DefinicaoElemento>;
  interacoes: Interacoes;
  /** Marco 18 (D-069): os itens base com formas (o catálogo resolve os ids `ib_`) e os conjuntos. */
  itensComFormas: ItensComFormas;
  conjuntos: Catalogo<Conjunto>;
  /** Marco 18 (D-068): as ressonâncias de atributo. */
  /** Marco 39 (D-147): os cinco estilos de cada classe (o pentagrama), na ordem do radar. */
  estilos: ReadonlyMap<string, readonly Estilo[]>;
  /** Marco 40 (D-157): a função secundária do elemento pelo papel do núcleo. */
  papeis: TabelaDePapeis;
  /** Marco 18 (D-068): os combos de sequência. */
  combos: Catalogo<Combo>;
  /** Marco 40 (13/11/2026, D-163): os combos de papel e os desdobramentos por eixo. */
  combosDePapel: CombosDePapel;
  /** D-163: os combos assinados das classes (seis por classe). */
  combosAssinados: ReadonlyMap<string, ComboAssinado>;
  /** D-173 (14/11/2026): as 30 ressonâncias (eixo de estilo × elemento da sintonia), por id `eixo_elemento`. */
  ressonancias: ReadonlyMap<string, Ressonancia>;
  /** Marco 40 (13/11/2026, D-164): o movimento de cada classe (três mecânicas, uma ativa). */
  movimentos: ReadonlyMap<string, readonly MovimentoDaClasse[]>;
  /** Marco 61 (12/12/2026, D-223): as formas do Druida (data/druida.json). */
  druida: DadosDruida;
  /** Marco 63 (23/12/2026, D-239): os construtos e as máquinas do Artífice (data/artifice.json). */
  artifice: DadosArtifice;
  /** Marco 46 (16/11/2026, D-189): propósitos, estilos e efeitos das peças de armadura (data/pecas.json). */
  pecas: RegrasDePecas;
  /** Marco 47 (20/11/2026, D-190): o sorteio das peças de armadura, para a vitrine e o loot (data/equipamento-sorteio.json). */
  sorteio: RegrasDoSorteio;
  /** Marco 18 (camada 6): as regras de buff × habilidade. */
  regrasDeBuff: Catalogo<RegraDeBuff>;
  /** Marco 18 (D-070): missões, origens raras e as receitas da forja. */
  missoes: Catalogo<Missao>;
  origens: Catalogo<OrigemRara>;
  forja: Catalogo<ReceitaDeForja>;
  /** Marco 51 (21/11/2026, D-197): as receitas da forja como loot (o item `receita_<id>`), partindo de peça pronta. */
  moldes: Catalogo<Molde>;
  /** Marco 23 (D-092): os 20 temas de fase e as afinidades elementais dos inimigos. */
  temas: Catalogo<Tema>;
  afinidades: CatalogoAfinidades;
  /** Marco 23 (D-093): as famílias de arma e o básico de cada uma. */
  armas: RegrasDeArmas;
  /**
   * Marco 24 (D-094): as ultimates (as definições delas e das etapas ficam em `definicoes`). Marco 59 (05/12/2026,
   * D-214): uma por par das skills de cada classe.
   */
  ultimates: Catalogo<Ultimate>;
  /** Marco 59 (06/12/2026, D-214): o que toda ultimate de uma classe faz além da própria (o Círculo Maior do Alquimista). */
  ultimatesDaClasse: Catalogo<RegraDaClasse>;
  /** Marco 24 (D-095): data/sintonia.json (Domínios, sintonias por classe, vertentes e encarnações duplas). */
  sintonia: RegrasSintonia;
  /** Marco 24 (D-096): data/sinergias.json (as sinergias passivas). */
  sinergias: readonly SinergiaPassiva[];
  /** Marco 29 (D-128): os reinos do modo Mundo (src/data/mundo). */
  reinos: Catalogo<Reino>;
  /** Marco 40 (D-158): geral antiga -> skill comum que a substitui (saves, fichas e livros). */
  legadoDeSkills: ReadonlyMap<string, string>;
  /** Marco 40 (D-159): as skills de classe que saíram do kit (saem do personagem sem devolver ponto). */
  skillsQueSairam: ReadonlySet<string>;
  /** Marco 61 (D-223): a skill de classe antiga -> a que a substitui (`classes.json`, campo `renomeadas`). */
  skillsRenomeadas: ReadonlyMap<string, string>;
  /** Marco 45 (D-182): as nove dimensões que invadem Filo (data/dimensoes.json). */
  dimensoes: Catalogo<Dimensao>;
}

export interface FontesDeConteudo {
  skills: unknown;
  /** Marco 24: data/ultimates.json. */
  ultimates: unknown;
  sintonia: unknown;
  sinergias: unknown;
  inimigos: unknown;
  classes: unknown;
  itens: unknown;
  /** Marco 17: data/itens-base.json. */
  itensBase: unknown;
  elementos: unknown;
  interacoes: unknown;
  caminhos: unknown;
  /** Marco 18: data/itens-formas.json e data/conjuntos.json. */
  itensFormas: unknown;
  conjuntos: unknown;
  estilos: unknown;
  /** Marco 40: data/papeis.json (opcional: sem ele, a tabela fica vazia). */
  papeis?: unknown;
  /** Marco 40 (D-158): data/nucleos.json, as skills comuns (opcional: sem ele, o oficial). */
  nucleos?: unknown;
  combos: unknown;
  /** Marco 40 (D-163): data/combos-papel.json (opcional: sem ele, o oficial). */
  combosPapel?: unknown;
  interacoesBuff: unknown;
  missoes: unknown;
  origens: unknown;
  forja: unknown;
  temas: unknown;
  afinidades: unknown;
  armas: unknown;
  /** Arquivo -> JSON de cada modo em src/data/modos. */
  modos: Readonly<Record<string, unknown>>;
  /** Marco 46: data/pecas.json (opcional: sem ele, o oficial). */
  pecas?: unknown;
  /** Marco 47: data/equipamento-sorteio.json (opcional: sem ele, o oficial). */
  sorteio?: unknown;
  /** Marco 45: data/dimensoes.json (opcional nos testes). */
  dimensoes?: unknown;
  /** Marco 48: data/naturezas.json (opcional: sem ele, o oficial). */
  naturezas?: unknown;
  /** Marco 50: data/alquimia.json (opcional: sem ele, o oficial). */
  alquimia?: unknown;
  /** Marco 29: arquivo -> JSON de cada reino em src/data/mundo (opcional nos testes). */
  reinos?: Readonly<Record<string, unknown>>;
}

export function lerConteudo(fontes: FontesDeConteudo): { conteudo: Conteudo; erros: string[] } {
  // Marco 40 (12/11/2026, D-158): as skills comuns saem dos núcleos e entram junto das do skills.json.
  const nu = expandirNucleos(fontes.nucleos ?? nucleosJson);
  const skills = ehObjeto(fontes.skills) && Array.isArray(fontes.skills.habilidades)
    ? { ...fontes.skills, habilidades: [...(fontes.skills.habilidades as unknown[]), ...nu.habilidades] } : fontes.skills;
  const h = lerHabilidades(skills);
  const ingredientesAntigos = lerHabilidades({ habilidades: nu.ingredientesAntigos });
  h.erros.push(...ingredientesAntigos.erros);
  const ul = lerUltimates(fontes.ultimates);
  const si = lerSintonia(fontes.sintonia);
  const sg = lerSinergias(fontes.sinergias);
  for (const [id, def] of ul.definicoes) {
    if (h.definicoes.has(id)) ul.erros.push(`ultimates.json: "${id}" já existe em skills.json`);
    h.definicoes.set(id, def);
  }
  // Marco 63 (D-239): os golpes dos construtos e das máquinas do Artífice.
  const af63 = lerArtifice(artificeJson);
  for (const [id, def] of af63.definicoes) {
    if (h.definicoes.has(id)) af63.erros.push(`artifice.json: "${id}" já existe`);
    h.definicoes.set(id, def);
  }
  const p = lerPresets(fontes.inimigos);
  const c = lerClasses(fontes.classes);
  const it = lerItens(fontes.itens);
  registrarReceitas(it.itens);
  registrarElixires(it.itens);
  const ib = lerBasesDeItem(fontes.itensBase);
  const el = lerElementos(fontes.elementos);
  const ia = lerInteracoes(fontes.interacoes);
  const cm = lerCaminhos(fontes.caminhos);
  const fo = lerItensComFormas(fontes.itensFormas);
  const cj = lerConjuntos(fontes.conjuntos);
  const es = lerEstilos(fontes.estilos);
  const pa = lerPapeis(fontes.papeis ?? papeisJson);
  const cb = lerCombos(fontes.combos);
  const cp = lerCombosDePapel(fontes.combosPapel ?? combosPapelJson);
  const ca = lerAssinados(fontes.combosPapel ?? combosPapelJson);
  const mv = lerMovimentos(movimentosJson);
  const dr = lerDruida(druidaJson);
  const pc = lerPecas(fontes.pecas ?? pecasJson);
  const lj = lerSorteioDePecas(fontes.sorteio ?? sorteioJson);
  const rs = lerRessonancias(ressonanciasJson);
  const rb = lerRegrasDeBuff(fontes.interacoesBuff);
  const mi = lerMissoes(fontes.missoes);
  const og = lerOrigens(fontes.origens);
  const fj = lerForja(fontes.forja);
  const tm = lerTemas(fontes.temas, new Set([...p.presets.values()].filter((x) => x.invocacao === null).map((x) => x.id)));
  const af = lerAfinidades(fontes.afinidades);
  const ar = lerArmas(fontes.armas);
  ar.erros.push(...derivarArremessos(h.definicoes, ar.armas)); // D-251: tudo vira flecha na mão do Arqueiro.
  const dm = lerDimensoes(fontes.dimensoes ?? dimensoesJson);
  const nt = lerNaturezas(fontes.naturezas ?? naturezasJson, new Set(p.presets.keys()));
  const nucleos = new Set([...h.definicoes.values()].map((d) => d.nucleo).filter((n): n is string => !!n));
  const aq = lerAlquimia(fontes.alquimia ?? alquimiaJson, nucleos, new Set(it.itens.keys()));
  const md = lerMoldes(fontes.forja, new Set(it.itens.keys()), new Set(aq.alquimia.materiais.keys()));
  // Marco 51 (D-197): a receita cai de criaturas e dimensões que existem.
  for (const m of md.moldes.values()) {
    for (const x of m.cai.presets) if (!p.presets.has(x)) md.erros.push(`forja ${m.id}: preset desconhecido "${x}"`);
    for (const x of m.cai.dimensoes) if (!dm.dimensoes.has(x)) md.erros.push(`forja ${m.id}: dimensão desconhecida "${x}"`);
  }
  const erros = [...aq.erros, ...nt.erros, ...dm.erros, ...conferirDimensoes(dm.dimensoes, p.presets), ...nu.erros, ...ul.erros, ...tm.erros, ...af.erros, ...ar.erros, ...h.erros, ...p.erros, ...c.erros, ...it.erros, ...ib.erros, ...el.erros, ...ia.erros, ...cm.erros, ...fo.erros, ...cj.erros, ...es.erros, ...pa.erros, ...cb.erros, ...cp.erros, ...ca.erros, ...mv.erros, ...dr.erros, ...conferirDruida(dr.druida, (id) => h.definicoes.has(id)), ...af63.erros, ...(ul.ultimates.size > 0 ? conferirArtifice(af63.artifice, h.definicoes, ul.ultimates) : []), ...pc.erros, ...lj.erros, ...rs.erros, ...rb.erros, ...mi.erros, ...og.erros, ...fj.erros, ...md.erros];
  // Marco 46 (D-189): o propósito e o estilo escolhidos nos itens fixos existem em pecas.json.
  for (const item of it.itens.values()) {
    if (item.proposito !== undefined && !pc.pecas.propositos.has(item.proposito)) erros.push(`item ${item.id}: propósito desconhecido "${item.proposito}"`);
    if (item.estilo !== undefined && !pc.pecas.estilos.has(item.estilo)) erros.push(`item ${item.id}: estilo desconhecido "${item.estilo}"`);
  }
  for (const conj of cj.conjuntos.values()) {
    for (const peca of conj.pecas) if (!fo.dados.bases.has(peca)) erros.push(`conjunto ${conj.id}: base desconhecida "${peca}"`);
  }
  const fontesCompilacao = { caminhos: cm.caminhos, elementos: el.elementos, papeis: pa.papeis };
  const habilidades = new Map<string, Habilidade>();
  for (const [id, def] of h.definicoes) {
    habilidades.set(id, compilarHabilidade(def, { rank: 1, caminhos: [], mods: [] }, fontesCompilacao, BALANCE_PADRAO.habilidades));
    for (const [rank, caminhos] of Object.entries(def.evolucoes)) {
      for (const c of caminhos) if (!cm.caminhos.has(c)) erros.push(`habilidade ${id}: caminho desconhecido "${c}" no rank ${rank}`);
    }
  }

  const modos = new Map<string, ModoDeJogo>();
  for (const [arquivo, json] of Object.entries(fontes.modos)) {
    const m = lerModo(json, `modos/${arquivo}`);
    erros.push(...m.erros);
    if (modos.has(m.modo.id)) erros.push(`modos/${arquivo}: id repetido "${m.modo.id}"`);
    modos.set(m.modo.id, m.modo);
  }
  // Marco 29 (30/10/2026, D-128): os reinos do Mundo, conferidos contra presets, itens e temas.
  const reinos = new Map<string, Reino>();
  for (const [arquivo, json] of Object.entries(fontes.reinos ?? {})) {
    const r = lerReino(json);
    erros.push(...r.erros.map((e) => `mundo/${arquivo}: ${e}`));
    if (!r.reino) continue;
    // Marco 30 (D-129): invocação (xp 0, comportamento de servo) não serve de monstro do Mundo.
    const existe = {
      preset: (id: string) => p.presets.get(id)?.invocacao === null,
      item: (id: string) => it.itens.has(id),
      tema: (id: string) => tm.temas.has(id),
      // Marco 38 (D-142): o protegido da escolta é uma invocação que só segue (comportamento `escoltado`).
      protegido: (id: string) => p.presets.get(id)?.invocacao?.comportamento === 'escoltado',
    };
    erros.push(...conferirReino(r.reino, existe).map((e) => `mundo/${arquivo}: ${e}`));
    // Marco 57 (29/11/2026, D-211): a dimensão que domina cada dungeon (a explícita, ou a do chefe) e a conferência dela.
    const dimensaoDe = (id: string, boss: string, explicita: string | undefined): { dimensao?: string } => {
      const dim = explicita ?? p.presets.get(boss)?.dimensao ?? undefined;
      if (dim !== undefined && !dm.dimensoes.has(dim)) erros.push(`mundo/${arquivo}: ${id}: dimensão desconhecida "${dim}"`);
      if (explicita !== undefined && p.presets.get(boss)?.dimensao !== explicita) erros.push(`mundo/${arquivo}: ${id}: o chefe "${boss}" não é da dimensão "${explicita}"`);
      return dim === undefined ? {} : { dimensao: dim };
    };
    reinos.set(r.reino.id, {
      ...r.reino,
      masmorras: r.reino.masmorras.map((m) => ({ ...m, ...dimensaoDe(m.id, m.boss, m.dimensao) })),
      covis: r.reino.covis.map((c) => ({ ...c, ...dimensaoDe(c.id, c.boss, c.dimensao) })),
    });
  }
  const modoCampanha = modos.get('campanha');
  if (!modoCampanha) erros.push('modo "campanha" ausente');

  const conferir = (dono: string, ids: readonly string[]) => {
    for (const id of ids) if (!h.definicoes.has(id)) erros.push(`${dono}: habilidade desconhecida "${id}"`);
  };
  for (const preset of p.presets.values()) {
    conferir(`preset ${preset.id}`, [preset.ataqueBasico, ...preset.habilidades, ...preset.habilidadesPorNivel.map((h) => h.id)]);
    if (preset.general) conferir(`general ${preset.id}`, [preset.general.habilidade, preset.general.comum]);
  }
  for (const classe of c.classes.values()) {
    conferir(`classe ${classe.id}`, [classe.ataqueBasico, ...classe.habilidades, ...classe.exclusivas]);
    if (classe.iniciais.length !== 2) erros.push(`classe ${classe.id}: são 2 skills de classe iniciais (as teclas 1 e 2)`);
    for (const { id } of classe.itensIniciais) if (!it.itens.has(id)) erros.push(`classe ${classe.id}: item inicial desconhecido "${id}"`);
    // Marco 27 (D-126): a arma de partida é uma arma de mão principal com desenho em armas.json.
    const arma = classe.armaInicial ? it.itens.get(classe.armaInicial) : undefined;
    if (classe.armaInicial && (arma?.slotPadrao !== 'arma_principal' || !arma.arma)) erros.push(`classe ${classe.id}: arma inicial inválida "${classe.armaInicial}"`);
  }
  for (const item of it.itens.values()) if (item.ensina !== null) conferir(`item ${item.id}`, [item.ensina]);
  for (const combo of cb.combos.values()) conferir(`combo ${combo.id}`, combo.sequencia.filter((s) => s !== '@ultimate'));
  // Marco 40 (D-163): os assinados ligam skills e etapas que existem.
  for (const k of ca.assinados.values()) conferir(`combo assinado ${k.id}`, [k.antes, k.depois, ...k.fases.map((f) => f.ref)].filter((x) => !x.startsWith('@')));
  erros.push(...conferirClassesEUltimates(h.definicoes, c.classes, ul.ultimates, p.presets, it.itens, es.estilos, BALANCE_PADRAO.ultimate.duracaoMinMs));
  erros.push(...si.erros, ...sg.erros);
  for (const s of sg.sinergias) {
    if (!h.definicoes.get(s.passiva)?.base.passiva) erros.push(`sinergias.json: ${s.id} pede a passiva "${s.passiva}"`);
    for (const id of s.sequencia) if (!h.definicoes.has(id)) erros.push(`sinergias.json: ${s.id} com skill desconhecida "${id}"`);
  }
  for (const v of si.sintonia.vertentes) if (!c.classes.has(v.classe)) erros.push(`sintonia.json: vertente ${v.id} de classe desconhecida "${v.classe}"`);
  for (const [e, a] of af.afinidades.elementos) conferir(`afinidade ${e}`, [a.habilidade]);
  conferir('armas.json', Object.values(ar.armas.basicoDaFamilia));
  for (const id of c.classes.keys()) if (!ar.armas.naturalDaClasse.has(id)) erros.push(`armas.json: classe sem família natural "${id}"`);
  for (const r of fj.receitas.values()) {
    for (const x of r.entrada) if (!it.itens.has(x.item)) erros.push(`forja ${r.id}: item desconhecido "${x.item}"`);
    if (r.saida.tipo === 'item' && !it.itens.has(r.saida.item)) erros.push(`forja ${r.id}: item desconhecido "${r.saida.item}"`);
  }
  for (const m of mi.missoes.values()) {
    const rec = m.recompensa;
    if ('id' in rec ? !it.itens.has(rec.id) : !fo.dados.bases.has(rec.base)) erros.push(`missão ${m.id}: recompensa desconhecida`);
  }
  for (const o of og.origens.values()) {
    const item = o.item;
    if ('id' in item ? !it.itens.has(item.id) : !fo.dados.bases.has(item.base)) erros.push(`origem ${o.id}: item desconhecido`);
  }
  if (!RARIDADES.includes(BALANCE_PADRAO.drops.raridadeMinBoss)) erros.push('balance.json: drops.raridadeMinBoss desconhecida');
  const metade = BALANCE_PADRAO.combate.defesaParaMetade;
  if (!Number.isFinite(metade) || metade <= 0) erros.push('balance.json: combate.defesaParaMetade deve ser positiva');
  const leitura = BALANCE_PADRAO.veteranos.leitura;
  if (Object.values(leitura).some(x => !Number.isFinite(x) || x <= 0) ||
      leitura.avisoMinMs > leitura.avisoMs || leitura.intervaloMs <= leitura.duracaoMs + leitura.avisoMs ||
      Math.max(leitura.comumPct, leitura.chefePct) >= 100) {
    erros.push('balance.json: tempos ou reduções inválidos em veteranos.leitura');
  }
  const pen = BALANCE_PADRAO.veteranos.penetracao;
  const percentuais = [pen.limiteFixoPct, pen.aberturaPct, pen.parcialPct, pen.completoPct, pen.maxPct];
  if (percentuais.some(x => !Number.isFinite(x) || x < 0 || x > 100) || pen.parcialPct > pen.completoPct ||
      !Number.isInteger(pen.nivelMax) || pen.nivelMax <= 20 ||
      [pen.comumPorNivel, pen.chefePorNivel, pen.encadearMs, pen.formaMs].some(x => !Number.isFinite(x) || x <= 0)) {
    erros.push('balance.json: curva de Defesa ou Penetração inválida em veteranos.penetracao');
  }
  // Marco 14: o que o jogador alcança (classes e livros) cabe no orçamento de poder, em todo rank e caminho.
  const jogaveis = new Set<string>();
  for (const classe of c.classes.values()) for (const id of [...classe.habilidades, ...classe.exclusivas]) jogaveis.add(id);
  for (const item of it.itens.values()) if (item.ensina) jogaveis.add(item.ensina);
  for (const id of jogaveis) {
    const def = h.definicoes.get(id);
    if (def && !def.basico && !def.interna) erros.push(...foraDoOrcamento(def, fontesCompilacao));
  }
  for (const modo of modos.values()) {
    const clamp = modo.clamp;
    if (clamp && clamp.habilidadesPermitidas !== 'qualquer') conferir(`modo ${modo.id}`, clamp.habilidadesPermitidas);
    if (clamp?.presetClasse && !c.classes.has(clamp.presetClasse)) {
      erros.push(`modo ${modo.id}: presetClasse desconhecida "${clamp.presetClasse}"`);
    }
  }

  return {
    conteudo: {
      habilidades,
      definicoes: h.definicoes,
      ingredientesAntigos: ingredientesAntigos.definicoes,
      magiasRetiradas: nu.retiradas,
      caminhos: cm.caminhos,
      presets: p.presets,
      naturezas: nt.naturezas,
      alquimia: aq.alquimia,
      classes: c.classes,
      modos,
      modoCampanha: modoCampanha ?? lerModo(campanhaJson, 'campanha').modo,
      itens: new CatalogoDeItens(it.itens, ib.bases, BALANCE_PADRAO.itensGerados, fo.dados, el.elementos, BALANCE_PADRAO.mundo.fusao, pc.pecas, { alquimia: aq.alquimia, regras: BALANCE_PADRAO.engaste }),
      itensBase: ib.bases,
      elementos: el.elementos,
      interacoes: ia.interacoes,
      itensComFormas: fo.dados,
      conjuntos: cj.conjuntos,
      estilos: es.estilos,
      papeis: pa.papeis,
      combos: cb.combos,
      combosDePapel: cp.combosDePapel,
      combosAssinados: ca.assinados,
      ressonancias: rs.ressonancias,
      movimentos: mv.movimentos,
      druida: dr.druida,
      artifice: af63.artifice,
      pecas: pc.pecas,
      sorteio: lj.sorteio,
      regrasDeBuff: rb.regras,
      missoes: mi.missoes,
      origens: og.origens,
      forja: fj.receitas,
      moldes: md.moldes,
      temas: tm.temas,
      afinidades: af.afinidades,
      armas: ar.armas,
      ultimates: ul.ultimates,
      ultimatesDaClasse: ul.classes,
      sintonia: si.sintonia,
      sinergias: sg.sinergias,
      reinos,
      // Marco 50 (D-196): e as 4 fusões fixas antigas, que viram a fusão aberta das mesmas partes.
      legadoDeSkills: new Map([...nu.legado, ...aq.alquimia.legado]),
      skillsQueSairam: new Set([...c.classes.values()].flatMap((k) => k.saidas)),
      skillsRenomeadas: new Map([...c.classes.values()].flatMap((k) => Object.entries(k.renomeadas))),
      dimensoes: dm.dimensoes,
    },
    erros,
  };
}

/** Todas as combinações de rank e caminhos que passam do orçamento do nível mínimo do rank. */
export function foraDoOrcamento(def: DefinicaoHabilidade, fontes: FontesCompilacao): string[] {
  const regras = BALANCE_PADRAO.habilidades;
  const erros: string[] = [];
  let combinacoes: string[][] = [[]];
  for (let rank = 1; rank <= regras.rankMax; rank++) {
    const opcoes = regras.ranksEvolucao.includes(rank) ? (def.evolucoes[rank] ?? []) : [];
    if (opcoes.length > 0) combinacoes = combinacoes.flatMap((c) => opcoes.map((o) => [...c, o]));
    const nivel = Math.max(regras.ranks[rank - 1]?.nivelMinimo ?? 1, def.base.nivelMinimo);
    const limite = orcamentoNoNivel(nivel, BALANCE_PADRAO.orcamento);
    for (const caminhos of combinacoes) {
      const poder = poderDaHabilidade(compilarHabilidade(def, { rank, caminhos, mods: [] }, fontes, regras), BALANCE_PADRAO.orcamento);
      if (poder > limite + 1e-9) {
        erros.push(`habilidade ${def.base.id}: rank ${rank} ${caminhos.join('+') || '(base)'} passa do orçamento (${poder.toFixed(2)} > ${limite.toFixed(2)})`);
      }
    }
  }
  return erros;
}

export const FONTES_OFICIAIS: FontesDeConteudo = {
  skills: skillsJson,
  ultimates: ultimatesJson,
  sintonia: sintoniaJson,
  sinergias: sinergiasJson,
  inimigos: inimigosJson,
  classes: classesJson,
  itens: itensJson,
  itensBase: itensBaseJson,
  elementos: elementosJson,
  interacoes: interacoesJson,
  caminhos: caminhosJson,
  itensFormas: itensFormasJson,
  conjuntos: conjuntosJson,
  estilos: estilosJson,
  papeis: papeisJson,
  nucleos: nucleosJson,
  combos: combosJson,
  interacoesBuff: interacoesBuffJson,
  missoes: missoesJson,
  origens: origensJson,
  forja: forjaJson,
  temas: temasJson,
  afinidades: afinidadesJson,
  armas: armasJson,
  modos: { 'campanha.json': campanhaJson, 'cooperativo.json': cooperativoJson, 'livre.json': livreJson, 'mundo.json': mundoJson },
  reinos: { 'reino-central.json': reinoCentralJson, 'travessia-das-areias.json': travessiaJson, 'reino-eclipse.json': reinoEclipseJson },
};

export function conteudoOficial(): Conteudo {
  const { conteudo, erros } = lerConteudo(FONTES_OFICIAIS);
  if (erros.length > 0) throw new Error(`conteúdo oficial inválido:\n${erros.join('\n')}`);
  return conteudo;
}

export function modoPorId(conteudo: Conteudo, id: string): ModoDeJogo {
  const modo = conteudo.modos.get(id);
  if (!modo) throw new Error(`modo desconhecido: ${id}`);
  return modo;
}
