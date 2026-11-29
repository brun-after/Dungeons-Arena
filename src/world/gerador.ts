// Geração procedural de fases (§2.1). Marco 10A-2 (14/10/2026), D-053. Pura e semeada: os mesmos
// parâmetros dão sempre a mesma fase, então o save guarda só os parâmetros. A saída passa pela mesma
// `validarFase` do conteúdo oficial.
//   1. grid de parede;
//   2. até `salas` salas (4–10 × 3–8), em até `salas × 20` tentativas, sem sobrepor (margem de 2);
//   3. corredores em L ligando os centros de salas consecutivas;
//   4. um par de portas internas a cada 10 salas, extremos a Chebyshev ≥ 20 (relaxa para 15 e 10);
//   5. início e loja na primeira sala; boss na última (com mais de 2 salas) e a saída trancada por ele;
//      nas demais, `1 + floor(rand × min(3, floor(l × a / 8)))` inimigos do nível pedido.
//   6. marco 14 (14/10/2026), D-059: habilidades geradas por semente — o chefe ganha 2 e cada inimigo comum,
//      com chance que cresce com o nível, 1. Num fluxo de PRNG **separado** (`semente:habilidades`): o mapa, os
//      inimigos e os objetos das fases geradas já salvas não mudam.
//   7. marco 11A (16/10/2026), D-066: com `estilo` (regras do perfil do jogador, guardadas nos parâmetros), uma
//      passada de `aplicarEstilo` no fim, num PRNG próprio; sem `estilo`, a fase é a mesma de antes.
//   8. marco 23 (24/10/2026), D-092: com `tema`, os inimigos comuns saem dos pesos do tema, uma parte nasce com
//      afinidade elemental (o chefe do tema elemental, sempre, na variante extrema), as áreas de terreno seguem o
//      tema e as salas grandes ganham pilares. Tudo em PRNGs próprios; sem `tema`, a fase é a mesma de antes.

import { idItemBase } from '../progression/gerar-item-base';
import { ehDragao, porteDoDragao } from './porte-dragoes';
import { idGerada } from '../combat/chave-habilidade';
import type { Celula } from '../core/comandos';
import type { Conteudo } from '../core/conteudo';
import { BALANCE_PADRAO, type Balance } from '../core/contexto';
import { aleatorio, criarRng, escolher, hashTexto, inteiro, proximoU32, type EstadoRng } from '../core/rng';
import { enriquecerFase, salasEmEspiral } from './geracao-viva';
import { erguerPilares } from './decoracao';
import { porPeso, type Tema } from './temas';
import { aplicarEstilo } from './estilo';
import type { FaseJson, InimigoPosicionado, ObjetoPosicionadoJson, PortaInterna } from './fase';
import { celulasDaEscadaria } from './escadaria';
import type { EsbocoDoSubsolo } from './subsolo/esboco';

export interface ParametrosGeracao {
  id: string;
  nome: string;
  semente: number;
  salas: number;
  nivelInimigos: number;
  matizGraus: number;
  largura?: number;
  altura?: number;
  /** Marco 11A: regras de estilo (`[PFD]{8}[01]`), opcionais, só neste aparelho (aprendizado por aparelho). */
  estilo?: string[];
  /** Marco 18 (D-070): eventos da fase (lua sangrenta, mercador errante, sala secreta). */
  eventos?: string[];
  /** Reproduz o terreno original do enxame antes de retirar sua população extra na revisita. */
  enxameConcluido?: boolean;
  ambientesVivos?: boolean;
  formato?: 'salas' | 'espiral';
  /** 06/11/2026 (D-135): armadilhas por sala (o Mundo pede mais); ausente, uma a cada duas salas, como antes. */
  armadilhasPorSala?: number;
  /** Marco 23 (D-092): o tema da fase (data/temas.json); ausente nas fases geradas antes dele. */
  tema?: string;
  /** Marco 56 (27/11/2026, D-209): o andar de cima de uma masmorra: sem chefe (a saída é livre, a escada para baixo). */
  semChefe?: boolean;
  /** Marco 56 (D-209): sem a loja da primeira sala (os andares de baixo da masmorra). */
  semLoja?: boolean;
  /** Marco 57 (28/11/2026, D-210): inimigos a mais por área (os andares mais fundos). */
  inimigosExtra?: number;
  /** Marco 57 (29/11/2026, D-211): dungeon dominada por uma dimensão: os comuns são só os do catálogo, sem a troca pelos pesos do tema. */
  dominada?: boolean;
}

/** O que o gerador precisa do catálogo: presets comuns e de chefe, e o estoque da loja. */
export interface CatalogoGeracao {
  comuns: readonly string[];
  boss: string;
  estoque: readonly string[];
  /** Marco 14: chances das habilidades geradas. */
  geracao: Balance['geracao'];
  /** Marco 18 (D-070): os livros de grau S (o mercador errante) e as bases (a peça Lendária e a de conjunto). */
  livrosRaros: readonly string[];
  bases: readonly string[];
  basesDeConjunto: readonly string[];
  /** Marco 23 (D-092): os temas, e a chance da variante extrema entre os afins. */
  temas: ReadonlyMap<string, Tema>;
  chanceExtrema: number;
}

/** Presets comuns (sem chefe, boneco de treino nem invocações, marco 10A-3) e o chefe, tirados do catálogo. */
export function catalogoDeGeracao(conteudo: Conteudo, estoque: readonly string[], geracao: Balance['geracao'] = BALANCE_PADRAO.geracao): CatalogoGeracao {
  const presets = [...conteudo.presets.values()].filter((p) => p.invocacao === null);
  // 06/11/2026 (D-135): quem é só do Mundo não entra na geração da campanha; quem é só por tema, só pelos pesos dele.
  const comuns = presets.filter((p) => p.arquetipo !== 'boss' && p.arquetipo !== 'boneco' && !p.soMundo && !p.soPorTema).map((p) => p.id);
  const boss = presets.find((p) => p.arquetipo === 'boss')?.id ?? comuns[0] ?? '';
  const livrosRaros = [...conteudo.itens.values()]
    .filter((i) => i.tipo === 'livro' && i.dropavel && i.ensina !== null && conteudo.definicoes.get(i.ensina)?.base.grau === 'S')
    .map((i) => i.id);
  const bases = [...conteudo.itensComFormas.bases.keys()];
  const basesDeConjunto = [...new Set([...conteudo.conjuntos.values()].flatMap((c) => c.pecas))];
  return { comuns, boss, estoque: [...estoque], geracao, livrosRaros, bases, basesDeConjunto, temas: conteudo.temas, chanceExtrema: BALANCE_PADRAO.afinidade.chanceExtrema };
}

/** Chance de um inimigo comum ter uma habilidade gerada no nível (§D-057: cresce com a profundidade). */
export function chanceDeHabilidade(nivel: number, g: Balance['geracao']): number {
  return Math.min(g.chanceMax, g.chanceInimigo + g.chancePorNivel * nivel);
}

/**
 * Marco 23 (D-092): os inimigos da fase com tema. Os comuns trocam de preset pelos pesos do tema (a posição e o
 * nível ficam), e uma parte (`chanceElemental`) nasce afim a um dos elementos do tema; o chefe do tema elemental
 * nasce afim ao elemento dele, na variante extrema. Num PRNG próprio (`semente:tema`).
 */
function temperarInimigos(inimigos: InimigoPosicionado[], tema: Tema, catalogo: CatalogoGeracao, p: ParametrosGeracao): void {
  const rng = criarRng(hashTexto(`${p.semente}:tema`));
  for (const ini of inimigos) {
    if (ini.preset === catalogo.boss) {
      if (tema.elemento) ini.afinidade = { elemento: tema.elemento, extrema: true };
      continue;
    }
    if (p.dominada) continue;
    ini.preset = porPeso(tema.inimigos, aleatorio(rng)) ?? ini.preset;
    if (tema.elementosInimigos.length === 0 || aleatorio(rng) >= tema.chanceElemental) continue;
    ini.afinidade = { elemento: escolher(rng, tema.elementosInimigos), extrema: aleatorio(rng) < catalogo.chanceExtrema };
  }
}

/** Habilidades geradas dos inimigos, num PRNG próprio (não mexe na sequência do mapa). */
function distribuirHabilidades(inimigos: InimigoPosicionado[], catalogo: CatalogoGeracao, p: ParametrosGeracao): void {
  const rng = criarRng(hashTexto(`${p.semente}:habilidades`));
  const g = catalogo.geracao;
  for (const ini of inimigos) {
    const quantas = ini.preset === catalogo.boss ? g.habilidadesBoss : aleatorio(rng) < chanceDeHabilidade(p.nivelInimigos, g) ? 1 : 0;
    if (quantas > 0) ini.habilidades = Array.from({ length: quantas }, () => idGerada(proximoU32(rng), p.nivelInimigos));
  }
}

interface Sala {
  x: number;
  y: number;
  l: number;
  a: number;
}

const MARGEM = 2;
const DISTANCIAS_PORTA = [20, 15, 10] as const;

const centro = (s: Sala): Celula => ({ x: s.x + Math.floor(s.l / 2), y: s.y + Math.floor(s.a / 2) });
const chebyshev = (a: Celula, b: Celula) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const normalizado = (c: number, tamanho: number) => (c + 0.5) / tamanho;

/** Dimensões: as informadas ou `area = max(352, salas × 60)`, largura `round(√(area × 1,4))`. */
export function dimensoes(p: ParametrosGeracao): { largura: number; altura: number } {
  if (p.largura && p.altura) return { largura: p.largura, altura: p.altura };
  const area = Math.max(352, p.salas * 60);
  const largura = Math.round(Math.sqrt(area * 1.4));
  return { largura, altura: Math.round(area / largura) };
}

function sobrepoe(a: Sala, b: Sala): boolean {
  return a.x < b.x + b.l + MARGEM && a.x + a.l + MARGEM > b.x && a.y < b.y + b.a + MARGEM && a.y + a.a + MARGEM > b.y;
}

function posicionarSalas(rng: EstadoRng, n: number, largura: number, altura: number, salaMin?: number): Sala[] {
  const salas: Sala[] = [];
  for (let tentativa = 0; tentativa < n * 20 && salas.length < n; tentativa++) {
    const l = inteiro(rng, salaMin ?? 4, salaMin ? salaMin+BALANCE_PADRAO.dragoes.salaExtra : 10);
    const a = inteiro(rng, salaMin ?? 3, salaMin ? salaMin+BALANCE_PADRAO.dragoes.salaExtra : 8);
    if (l + 2 > largura || a + 2 > altura) continue;
    const s: Sala = { x: inteiro(rng, 1, largura - l - 1), y: inteiro(rng, 1, altura - a - 1), l, a };
    if (!salas.some((o) => sobrepoe(s, o))) salas.push(s);
  }
  return salas;
}

/**
 * Marco 57 (28/11/2026, D-210): com o `esboco` (um andar do subsolo do Mundo, world/subsolo/), a forma e as escadarias
 * vêm dele: sem salas nem corredores daqui, o início na chegada e a saída no fim da escadaria de baixo; o povoamento é
 * o mesmo, pelas áreas dele (a última é a do chefe).
 */
export function gerarFase(p: ParametrosGeracao, catalogo: CatalogoGeracao, esboco?: EsbocoDoSubsolo): FaseJson {
  if (esboco) p = { ...p, largura: esboco.largura, altura: esboco.altura };
  // 03/11/2026: o tamanho do recinto acompanha o nível do dragão, também nos covis antigos pequenos.
  const porte=ehDragao(catalogo.boss)?porteDoDragao(p.nivelInimigos,BALANCE_PADRAO):null;
  // Marco 57 (D-210): no subsolo, o andar já vem do tamanho do dragão (world/subsolo/).
  if(porte&&!esboco){const base=dimensoes(p),area=p.salas*(porte.sala+BALANCE_PADRAO.dragoes.salaExtra)**2*BALANCE_PADRAO.dragoes.areaPorSala;
    p={...p,largura:Math.max(base.largura,Math.ceil(Math.sqrt(area*1.4))),altura:Math.max(base.altura,Math.ceil(Math.sqrt(area/1.4)))};}
  const rng = criarRng(p.semente);
  const { largura, altura } = dimensoes(p);
  const grade: string[][] = esboco ? esboco.grade.map((l) => [...l]) : Array.from({ length: altura }, () => Array.from({ length: largura }, () => '#'));
  const cavar = (x: number, y: number) => {
    const linha = grade[y];
    if (linha && x > 0 && y > 0 && x < largura - 1 && y < altura - 1) linha[x] = '.';
  };

  const salas = esboco ? esboco.salas : p.formato === 'espiral' ? salasEmEspiral(largura, altura, p.salas, cavar,porte) : posicionarSalas(rng, Math.max(1, p.salas), largura, altura,porte?.sala);
  if (!esboco) for (const s of salas) for (let y = s.y; y < s.y + s.a; y++) for (let x = s.x; x < s.x + s.l; x++) cavar(x, y);
  // Corredores em L: horizontal e vertical, em ordem sorteada.
  for (let i = 1; !esboco && p.formato !== 'espiral' && i < salas.length; i++) {
    const de = centro(salas[i - 1] as Sala);
    const para = centro(salas[i] as Sala);
    const horizontalPrimeiro = inteiro(rng, 0, 1) === 0;
    const curva = horizontalPrimeiro ? { x: para.x, y: de.y } : { x: de.x, y: para.y };
    for (const [a, b] of [
      [de, curva],
      [curva, para],
    ] as const) {
      const raio=porte?Math.floor(porte.corredor/2):0;
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++)
        for(let dy=-raio;dy<=raio;dy++)for(let dx=-raio;dx<=raio;dx++)cavar(x+dx,y+dy);
    }
  }

  const ocupadas = new Set<string>();
  const ocupar = (c: Celula) => ocupadas.add(`${c.x},${c.y}`);
  const livre = (c: Celula) => grade[c.y]?.[c.x] === '.' && !ocupadas.has(`${c.x},${c.y}`);
  const celulaNaSala = (s: Sala): Celula | null => {
    for (let t = 0; t < 30; t++) {
      const c = { x: inteiro(rng, s.x, s.x + s.l - 1), y: inteiro(rng, s.y, s.y + s.a - 1) };
      if (livre(c)) return c;
    }
    return null;
  };

  const primeira = salas[0] ?? { x: 1, y: 1, l: 1, a: 1 };
  const spawn = esboco ? esboco.inicio : centro(primeira);
  ocupar(spawn);
  // Ninguém nasce nem se arma numa escadaria.
  for (const e of esboco?.escadarias ?? []) for (const c of celulasDaEscadaria(e)) ocupar(c);
  const objetos: ObjetoPosicionadoJson[] = [];
  // Marco 57 (28/11/2026, D-210): no andar esboçado, a loja fica perto da chegada (o canto da área pode ser rocha). Dia 29/11
  // (D-211): mas nunca encostada nas escadarias (ela tapava o pé da escada de chegada): a pelo menos 3 células delas.
  const dasEscadas = (esboco?.escadarias ?? []).filter((e) => e.papel !== 'interna').flatMap((e) => celulasDaEscadaria(e));
  const longeDasEscadas = (c: Celula) => dasEscadas.every((s) => Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y)) >= 3);
  const pertoDaChegada = (): Celula => {
    const pe = esboco?.escadarias.find((e) => e.papel === 'chegada');
    const ao = pe ? { x: pe.x - pe.dx, y: pe.y - pe.dy } : spawn;
    for (let r = 4; r <= 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const c = { x: ao.x + dx, y: ao.y + dy };
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && livre(c) && longeDasEscadas(c)) return c;
    }
    return { x: primeira.x, y: primeira.y };
  };
  const loja = esboco ? pertoDaChegada() : { x: primeira.x, y: primeira.y };
  if (!p.semLoja && livre(loja)) {
    ocupar(loja);
    objetos.push({ tipo: 'loja', x: normalizado(loja.x, largura), y: normalizado(loja.y, altura), estoque: [...catalogo.estoque] });
  }

  const inimigos: InimigoPosicionado[] = [];
  const ultima = salas.length > 1 ? salas[salas.length - 1] : undefined;
  const comBoss = !p.semChefe && salas.length > 2 && ultima !== undefined;
  let portaSaida: FaseJson['portaSaida'];
  if (ultima && (!esboco || esboco.fim)) {
    const s = esboco?.fim ?? { x: ultima.x + ultima.l - 1, y: ultima.y + ultima.a - 1 };
    const linha = grade[s.y];
    if (linha) linha[s.x] = 'S';
    ocupar(s);
    if (comBoss) {
      const b = esboco ? (livre(centro(ultima)) ? centro(ultima) : (celulaNaSala(ultima) ?? centro(ultima))) : centro(ultima);
      ocupar(b);
      inimigos.push({ preset: catalogo.boss, x: b.x, y: b.y, nivel: p.nivelInimigos });
      portaSaida = { x: s.x, y: s.y, tranca: 'boss', bossIndice: 0 };
    } else {
      portaSaida = { x: s.x, y: s.y, tranca: 'livre' };
    }
  }
  // Demais salas (nem a do início, nem a do boss).
  for (const s of salas.slice(1, comBoss ? -1 : undefined)) {
    const n = 1 + Math.floor(aleatorio(rng) * Math.min(3, Math.floor((s.l * s.a) / 8))) + (p.inimigosExtra ?? 0);
    for (let i = 0; i < n; i++) {
      const c = celulaNaSala(s);
      if (!c || catalogo.comuns.length === 0) continue;
      ocupar(c);
      inimigos.push({ preset: escolher(rng, catalogo.comuns), x: c.x, y: c.y, nivel: p.nivelInimigos });
    }
  }

  const tema = p.tema ? catalogo.temas.get(p.tema) : undefined;
  if (tema) temperarInimigos(inimigos, tema, catalogo, p);
  distribuirHabilidades(inimigos, catalogo, p);

  const portasInternas: PortaInterna[] = [];
  for (let par = 0; par < Math.floor(salas.length / 10); par++) {
    const achado = sortearParDePortas(rng, salas, celulaNaSala);
    if (!achado) continue;
    ocupar(achado.a);
    ocupar(achado.b);
    portasInternas.push({ numero: par + 1, nome: `Passagem ${par + 1}`, a: achado.a, b: achado.b });
  }

  const json: FaseJson = {
    id: p.id,
    nome: p.nome,
    ordem: 1000,
    tipo: 'campanha',
    mapa: grade.map((l) => l.join('')),
    spawns: [spawn],
    inimigos,
    objetos,
    ...(portaSaida && { portaSaida }),
    ...(portasInternas.length > 0 && { portasInternas }),
    matizGraus: p.matizGraus,
  };
  const geracao = p.enxameConcluido ? { ...p, eventos: [...(p.eventos ?? []), 'enxame'] } : p;
  aplicarEventos(json, geracao, catalogo, salas, livre, ocupar);
  const populacaoNormal = inimigos.length;
  if (p.ambientesVivos) enriquecerFase(json, geracao, catalogo, salas, livre, ocupar);
  if (tema) {
    json.tema = tema.id;
    if (!esboco && p.formato !== 'espiral' && !porte) erguerPilares(grade, salas, (c) => !livre(c), criarRng(hashTexto(`${p.semente}:pilares`)));
    json.mapa = grade.map((l) => l.join(''));
  }
  const final = p.estilo && p.estilo.length > 0 ? aplicarEstilo(json, p.estilo, p.semente) : json;
  if (p.enxameConcluido) {
    final.inimigos = (final.inimigos ?? []).slice(0, populacaoNormal);
    final.eventos = (final.eventos ?? []).filter((e) => e !== 'enxame');
    final.nome = final.nome.replace(' · Enxame', '');
  }
  return final;
}

/**
 * Marco 18 (D-070): os eventos da fase, com um sorteio à parte (a fase sem evento sai igual a antes).
 * - Lua sangrenta: os inimigos sobem 3 níveis (mais perigo, drops melhores) e o nome avisa;
 * - Mercador errante: uma loja a mais, numa sala do meio, com livros de grau S e uma peça Lendária;
 * - Sala secreta: um baú trancado pela chave da cripta, com uma peça de conjunto (forma Épica).
 */
function aplicarEventos(
  json: FaseJson,
  p: ParametrosGeracao,
  catalogo: CatalogoGeracao,
  salas: readonly Sala[],
  livre: (c: Celula) => boolean,
  ocupar: (c: Celula) => void,
): void {
  const eventos = p.eventos ?? [];
  if (eventos.length === 0) return;
  const rng = criarRng((p.semente ^ 0x5eed18) >>> 0);
  const { largura, altura } = dimensoes(p);
  const nome = (id: string) => ({ lua_sangrenta: 'Lua sangrenta', mercador_errante: 'Mercador errante', sala_secreta: 'Sala secreta', enxame: 'Enxame' })[id] ?? id;
  json.eventos = [...eventos];
  json.nome = `${json.nome} · ${eventos.map(nome).join(' · ')}`;
  const celulaLivre = (): Celula | null => {
    for (let t = 0; t < 80; t++) {
      const s = salas[inteiro(rng, Math.min(1, salas.length - 1), salas.length - 1)];
      if (!s) return null;
      const c = { x: inteiro(rng, s.x, s.x + s.l - 1), y: inteiro(rng, s.y, s.y + s.a - 1) };
      if (livre(c)) return c;
    }
    return null;
  };
  const objetos = (json.objetos ??= []);
  if (eventos.includes('lua_sangrenta')) for (const i of json.inimigos ?? []) i.nivel = Math.min(BALANCE_PADRAO.xp.nivelMax, (i.nivel ?? p.nivelInimigos) + 3);
  if (eventos.includes('mercador_errante')) {
    const c = celulaLivre();
    const base = catalogo.bases.length > 0 ? escolher(rng, catalogo.bases) : null;
    if (c) {
      ocupar(c);
      const livros = catalogo.livrosRaros.length > 0 ? [...new Set([escolher(rng, catalogo.livrosRaros), escolher(rng, catalogo.livrosRaros)])] : [];
      const peca = base ? [idItemBase(base, 'lendaria', null, Math.min(BALANCE_PADRAO.xp.nivelMax, p.nivelInimigos), inteiro(rng, 0, 0x7fffffff))] : [];
      objetos.push({ tipo: 'loja', x: normalizado(c.x, largura), y: normalizado(c.y, altura), estoque: [...livros, ...peca, 'pocao_vida'] });
    }
  }
  if (eventos.includes('sala_secreta')) {
    const c = celulaLivre();
    const base = catalogo.basesDeConjunto.length > 0 ? escolher(rng, catalogo.basesDeConjunto) : null;
    if (c && base) {
      ocupar(c);
      const peca = idItemBase(base, 'epica', null, Math.min(BALANCE_PADRAO.xp.nivelMax, p.nivelInimigos), inteiro(rng, 0, 0x7fffffff));
      objetos.push({ tipo: 'bau', x: normalizado(c.x, largura), y: normalizado(c.y, altura), loot: [peca], ouro: 60, chave: 'chave_cripta' });
    }
  }
}

function sortearParDePortas(rng: EstadoRng, salas: readonly Sala[], celulaNaSala: (s: Sala) => Celula | null): { a: Celula; b: Celula } | null {
  for (const minima of DISTANCIAS_PORTA) {
    for (let t = 0; t < 60; t++) {
      const a = celulaNaSala(escolher(rng, salas));
      const b = celulaNaSala(escolher(rng, salas));
      if (a && b && chebyshev(a, b) >= minima) return { a, b };
    }
  }
  return null;
}
