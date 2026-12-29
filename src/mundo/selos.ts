import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { Bolsa, Entidade, ItemNaMochila } from '../entities/entidade';
import type { AcampamentoDaFicha } from './acampamento-sala';
import type { Balcao } from './balcao';
import { definicaoDe } from '../combat/compilar-habilidade';
import { habilidadeDoAtor } from '../combat/perfil';
import { ultimateDe } from '../combat/ultimate-do-par';
import { pontasDaSkill, type PontaElemental } from '../progression/vinculo';
import { diaDoCiclo, duracaoDoCiclo, type RegrasDoCiclo } from './ciclo';
import { gastarParaManter, noBauDaParty } from './acampamento-party';
import { chaveDoDono } from './objetos-mundo';

export const SELOS = {
  vigilia: { nome: 'Vigília · neutra', modo: 'neutra', elemento: null, nivel: 15, material: 'erva_lunar' },
  guarda: { nome: 'Guarda · neutra', modo: 'neutra', elemento: null, nivel: 35, material: 'minerio_ferro' },
  bastiao: { nome: 'Bastião · neutra', modo: 'neutra', elemento: null, nivel: 60, material: 'cristal_arcano' },
  fortaleza: { nome: 'Fortaleza · neutra', modo: 'neutra', elemento: null, nivel: 100, material: 'cinza_de_alma' },
  brasa: { nome: 'Orbe de fogo · ataque', modo: 'ataque', elemento: 'fogo', nivel: 35, material: 'pano_cultista' },
  incendio: { nome: 'Aura de fogo · queimadura', modo: 'efeito', elemento: 'fogo', nivel: 35, material: 'pano_cultista' },
  geada: { nome: 'Orbe de gelo · ataque', modo: 'ataque', elemento: 'gelo', nivel: 35, material: 'cristal_de_gelo' },
  frio: { nome: 'Aura de gelo · lentidão', modo: 'efeito', elemento: 'gelo', nivel: 35, material: 'cristal_de_gelo' },
  estaca: { nome: 'Estacas de terra · ataque', modo: 'ataque', elemento: 'terra', nivel: 60, material: 'madeira_antiga' },
  raizes: { nome: 'Aura de terra · enraizamento', modo: 'efeito', elemento: 'terra', nivel: 60, material: 'madeira_antiga' },
  trovao: { nome: 'Orbe de raio · ataque', modo: 'ataque', elemento: 'raio', nivel: 100, material: 'escama_trovejante' },
  tempestade: { nome: 'Aura de raio · descarga nos ataques aliados', modo: 'efeito', elemento: 'raio', nivel: 100, material: 'escama_trovejante' },
  radiante: { nome: 'Orbe de sagrado · ataque', modo: 'ataque', elemento: 'sagrado', nivel: 60, material: 'erva_lunar' },
  santuario: { nome: 'Santuário · aura sagrada de cura a 10 células', modo: 'efeito', elemento: 'sagrado', nivel: 60, material: 'erva_lunar' },
  orbe_sombrio: { nome: 'Orbe de trevas · ataque', modo: 'ataque', elemento: 'trevas', nivel: 60, material: 'cinza_de_alma' },
  eclipse: { nome: 'Aura de trevas · aumento de dano aliado', modo: 'efeito', elemento: 'trevas', nivel: 60, material: 'cinza_de_alma' },
  orbe_toxico: { nome: 'Orbe de veneno · ataque', modo: 'ataque', elemento: 'veneno', nivel: 35, material: 'seiva_venenosa' },
  miasma: { nome: 'Aura de veneno · envenenamento', modo: 'efeito', elemento: 'veneno', nivel: 35, material: 'seiva_venenosa' },
  orbe_mental: { nome: 'Orbe de psiquico · ataque', modo: 'ataque', elemento: 'psiquico', nivel: 60, material: 'essencia_psiquico' },
  vertigem: { nome: 'Aura psíquica · confusão de movimento', modo: 'efeito', elemento: 'psiquico', nivel: 60, material: 'essencia_psiquico' },
  orbe_vento: { nome: 'Orbe de vento · ataque', modo: 'ataque', elemento: 'vento', nivel: 35, material: 'pluma_de_vento' },
  vendaval: { nome: 'Aura de vento · arrasto', modo: 'efeito', elemento: 'vento', nivel: 35, material: 'pluma_de_vento' },
} as const;
export type Selo = keyof typeof SELOS;
export type ElementoDeSelo = NonNullable<(typeof SELOS)[Selo]['elemento']>;
export function lerTipoDeSelo(tipo: unknown): Selo | undefined {
  if (tipo === 'cacador') return 'estaca';
  if (tipo === 'umbral') return 'fortaleza';
  return typeof tipo === 'string' && Object.hasOwn(SELOS, tipo) ? tipo as Selo : undefined;
}

/** A resistência de um selo novo (o reforço soma o grau por cima). */
export const VIDA_DO_SELO = 60;
/** O círculo do dia (o reforço soma o grau por cima). */
export const CIRCULO_DO_DIA = 12;

export interface SeloAtivo { tipo: Selo; inicio?: number; ate: number; vida: number }

/** Converte os prazos paralelos das fichas antigas uma única vez, preservando o saldo. */
export function filaDeSelos(a: AcampamentoDaFicha, agora: number): SeloAtivo[] {
  let cauda = agora;
  for (const s of a.selos ?? []) {
    if (s.inicio === undefined && s.ate > agora) {
      const restante = s.ate - agora;
      s.inicio = cauda;
      s.ate = cauda + restante;
    }
    cauda = Math.max(cauda, s.ate);
  }
  a.selos = (a.selos ?? []).filter(s => s.ate > agora);
  // A ruptura antecipa o restante da fila pelo tempo que sobrou do selo destruído.
  while (a.selos[0] && a.selos[0].vida <= 0) {
    const antecipacao = a.selos[0].ate - agora;
    a.selos.shift();
    for (const seguinte of a.selos) {
      seguinte.inicio = (seguinte.inicio ?? agora) - antecipacao;
      seguinte.ate -= antecipacao;
    }
  }
  return a.selos;
}

export function seloAtual(a: AcampamentoDaFicha, agora: number): SeloAtivo | undefined {
  const primeiro = filaDeSelos(a, agora)[0];
  if (primeiro && primeiro.vida > 0 && (primeiro.inicio ?? agora) <= agora) return primeiro;
  return undefined;
}

/** 04/12/2026: um selo da fila como o totem o mostra (a posição, o prazo e a resistência). */
export interface SeloNaFila {
  tipo: Selo;
  nome: string;
  modo: (typeof SELOS)[Selo]['modo'];
  elemento: ElementoDeSelo | null;
  nivel: number;
  ativo: boolean;
  /** Quanto falta para começar (0 no ativo) e quanto dura a partir daí, em ms. */
  comecaEmMs: number;
  restanteMs: number;
  vida: number;
}

export function itensDaFila(a: AcampamentoDaFicha, agora: number): SeloNaFila[] {
  return filaDeSelos(a, agora).map((s, i) => {
    const def = SELOS[s.tipo];
    const inicio = Math.max(agora, s.inicio ?? agora);
    return { tipo: s.tipo, nome: def.nome.split(' · ')[0] ?? def.nome, modo: def.modo, elemento: def.elemento, nivel: def.nivel, ativo: i === 0 && inicio <= agora, comecaEmMs: inicio - agora, restanteMs: Math.max(0, s.ate - inicio), vida: s.vida };
  });
}

/**
 * 14/12/2026: a saúde do acampamento. A real é tudo o que ainda segura um ataque antes do saque: o círculo do dia e a
 * resistência de cada selo da fila (o que rompe adianta o seguinte). O escudo é só a camada que apanha agora: o
 * círculo enquanto dura, depois o selo ativo. O máximo conta o reforço (`grau`), que soma no círculo e em cada selo.
 */
export interface SaudeDoAcampamento {
  atual: number;
  max: number;
  escudo: { camada: 'circulo' | 'selo' | 'nenhuma'; tipo?: Selo; vida: number; max: number };
}

export function saudeDoAcampamento(a: AcampamentoDaFicha, agora: number, ciclo: RegrasDoCiclo): SaudeDoAcampamento {
  const grau = a.grau ?? 0;
  const maxCirculo = CIRCULO_DO_DIA + grau, maxSelo = VIDA_DO_SELO + grau;
  // O círculo renova na virada do dia (a sala só o refaz quando alguém chega perto).
  const circulo = a.dia === undefined || a.dia !== diaDoCiclo(agora, ciclo) ? maxCirculo : Math.max(0, a.circulo ?? maxCirculo);
  const fila = filaDeSelos(a, agora);
  const atual = circulo + fila.reduce((n, s) => n + Math.max(0, s.vida), 0);
  const max = Math.max(maxCirculo, circulo) + fila.reduce((n, s) => n + Math.max(maxSelo, s.vida), 0);
  const ativo = seloAtual(a, agora);
  const escudo: SaudeDoAcampamento['escudo'] = circulo > 0 ? { camada: 'circulo', vida: circulo, max: Math.max(maxCirculo, circulo) }
    : ativo ? { camada: 'selo', tipo: ativo.tipo, vida: ativo.vida, max: Math.max(maxSelo, ativo.vida) }
      : { camada: 'nenhuma', vida: 0, max: 0 };
  return { atual: Math.round(atual * 10) / 10, max, escudo: { ...escudo, vida: Math.round(escudo.vida * 10) / 10 } };
}

/** Refaz os prazos da fila na ordem em que ela está: cada selo leva o tempo que ainda lhe restava. */
function reprogramar(fila: SeloAtivo[], agora: number): void {
  let cauda = agora;
  for (const s of fila) {
    const restante = Math.max(0, s.ate - Math.max(agora, s.inicio ?? agora));
    s.inicio = cauda;
    s.ate = cauda + restante;
    cauda = s.ate;
  }
}

/**
 * 04/12/2026: a gestão da fila pelo totem. Mover troca a ordem e refaz os prazos (ninguém ganha nem perde tempo);
 * apagar um selo que ainda não começou devolve o material, e o ativo apagado some sem devolução. O `tipo` confere
 * que o selo da posição ainda é o que o jogador via (a fila pode ter andado entre o clique e a sala).
 */
export function mexerNaFila(b: Balcao, a: AcampamentoDaFicha, i: number, tipo: string, para: number | 'remover'): boolean {
  const fila = filaDeSelos(a, b.agora);
  const s = fila[i];
  if (!s || s.tipo !== tipo) return false;
  if (para === 'remover') {
    const naoComecou = (s.inicio ?? b.agora) > b.agora;
    fila.splice(i, 1);
    if (naoComecou) b.dar(SELOS[s.tipo].material);
  } else {
    if (para < 0 || para >= fila.length || para === i) return false;
    fila.splice(i, 1);
    fila.splice(para, 0, s);
  }
  reprogramar(fila, b.agora);
  return true;
}

export function gastarMaterial(b: Bolsa, id: string, unidades: number): boolean {
  if (b.mochila.reduce((n, i) => n + (i.itemId === id ? i.qtd : 0), 0) < unidades) return false;
  for (const i of b.mochila) {
    if (i.itemId !== id) continue;
    const qtd = Math.min(unidades, i.qtd);
    i.qtd -= qtd;
    unidades -= qtd;
    if (!unidades) break;
  }
  b.mochila = b.mochila.filter(i => i.qtd > 0);
  return true;
}

export const reforcos = { madeira_antiga: 4, minerio_ferro: 6, cristal_arcano: 10 };

const contar = (itens: readonly ItemNaMochila[], id: string): number => itens.reduce((n, i) => n + (i.itemId === id ? i.qtd : 0), 0);

/**
 * 14/12/2026: quanto há do material: na mochila e nos baús do acampamento (o total é o máximo que se inscreve). O baú
 * pessoal do acampamento só conta para o dono; o da party, para quem gere (D-217).
 */
export function estoqueDoMaterial(bolsa: Bolsa, a: AcampamentoDaFicha, id: string, dono: boolean): { mochila: number; bau: number; total: number } {
  const mochila = contar(bolsa.mochila, id);
  const bau = (dono ? contar(a.caixa.itens, id) : 0) + noBauDaParty(a, id);
  return { mochila, bau, total: mochila + bau };
}

/**
 * 14/12/2026: gasta `unidades` do material, primeiro da mochila, depois do baú pessoal (só o dono) e por fim do da
 * party, descontando da cota de `chave` (`gastarParaManter`). Nada sai se não houver tudo.
 */
export function gastarDoAcampamento(bolsa: Bolsa, a: AcampamentoDaFicha, chave: string, id: string, unidades: number, dono: boolean): boolean {
  const estoque = estoqueDoMaterial(bolsa, a, id, dono);
  if (estoque.total < unidades) return false;
  let doPessoal = dono ? Math.min(unidades - Math.min(unidades, estoque.mochila), contar(a.caixa.itens, id)) : 0;
  // A mochila e o baú da party saem por `gastarParaManter` (a mochila primeiro; a party pela cota); o pessoal fica no meio.
  if (!gastarParaManter(bolsa, a, chave, id, unidades - doPessoal)) return false;
  for (const i of a.caixa.itens) {
    if (!doPessoal) break;
    if (i.itemId !== id) continue;
    const qtd = Math.min(doPessoal, i.qtd);
    i.qtd -= qtd;
    doPessoal -= qtd;
  }
  a.caixa.itens = a.caixa.itens.filter(i => i.qtd > 0);
  return true;
}

/** O totem aceita o elemento aprendido e os que a habilidade usa com as runas, evoluções e fusões da ficha. */
function elementosConhecidos(b: Balcao): Set<PontaElemental> {
  const elementos = new Set<PontaElemental>();
  const conhecidas = new Set(b.bolsa.conhecidas.map(h => h.id));
  // A ultimate atual é uma magia do próprio personagem, mas não fica salva na lista de aprendidas.
  const ultimate = ultimateDe(b.ctx, b.e);
  if (ultimate && conhecidas.size && (!ultimate.par || ultimate.par.every(id => conhecidas.has(id)))) conhecidas.add(ultimate.id);
  for (const id of conhecidas) {
    const base = definicaoDe(b.ctx, id)?.base;
    if (!base) continue;
    if (base.elemento) elementos.add(base.elemento);
    for (const ponta of pontasDaSkill(habilidadeDoAtor(b.ctx, b.e, id) ?? base)) elementos.add(ponta);
  }
  return elementos;
}

function conheceMagia(elementos: ReadonlySet<PontaElemental>, elemento: ElementoDeSelo | null): boolean {
  return elemento === null ? elementos.size > 0 : elementos.has(elemento);
}

/** Uma opção do totem; `estoque` diz quanto do material há (mochila e baú), o máximo que se pode inscrever. */
export interface OpcaoDoAcampamento { chave: string; nome: string; indisponivel?: boolean; material?: string; estoque?: { mochila: number; bau: number } }

/**
 * O que o totem oferece. `gere`: o dono ou o membro com a gestão liberada (D-217); só o dono troca entre o baú pessoal
 * e o da party. 14/12/2026: cada selo e reforço leva o estoque do material (mochila e baú), o máximo que se inscreve.
 */
export function opcoesDoAcampamento(b: Balcao, a: AcampamentoDaFicha, propria: boolean, compartilhada: boolean, gere = propria): OpcaoDoAcampamento[] {
  const ops: OpcaoDoAcampamento[] = [];
  if (propria) {
    if (compartilhada) ops.push({ chave: 'pessoal', nome: 'Abrir meu baú pessoal' });
    else if (b.e.grupo || a.compartilhado) ops.push({ chave: 'party', nome: 'Abrir baú compartilhado' });
  }
  if (!gere) return ops;
  const nomeDe = (id: string) => b.ctx.conteudo.itens.get(id)?.nome ?? id;
  for (const [id, ganho] of Object.entries(reforcos)) {
    const { mochila, bau, total } = estoqueDoMaterial(b.bolsa, a, id, propria);
    ops.push({ chave: id, indisponivel: total <= 0, material: nomeDe(id), estoque: { mochila, bau }, nome: `Reforçar +${ganho} · 1 ${nomeDe(id)}` });
  }
  const elementos = elementosConhecidos(b);
  for (const [id, def] of Object.entries(SELOS)) {
    if (!conheceMagia(elementos, def.elemento)) continue;
    const { mochila, bau, total } = estoqueDoMaterial(b.bolsa, a, def.material, propria);
    ops.push({ chave: id, indisponivel: total <= 0, material: nomeDe(def.material), estoque: { mochila, bau }, nome: `${def.nome} · até nv. ${def.nivel} · inscrever por 1 dia · 1 ${nomeDe(def.material)}` });
  }
  // Cada aba preserva a ordem do catálogo dentro dos grupos com e sem material.
  return ops.sort((a, b) => Number(!!a.indisponivel) - Number(!!b.indisponivel));
}

/**
 * Reforça ou inscreve `qtd` vezes (14/12/2026: de uma vez, com o material da mochila e depois do baú do acampamento).
 * Recusa tudo se faltar material para as `qtd` ou se passar do teto `balance.mundo.acampamento.inscricaoMax`. `dono`:
 * quem mantém é o dono (só ele gasta do baú pessoal do acampamento).
 */
export function manterDefesa(b: Balcao, a: AcampamentoDaFicha, id: string, qtd = 1, dono = true): boolean {
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > b.ctx.balance.mundo.acampamento.inscricaoMax) return false;
  if (Object.hasOwn(reforcos, id)) {
    if (!gastarDoAcampamento(b.bolsa, a, chaveDoDono(b.e), id, qtd, dono)) return false;
    const incremento = reforcos[id as keyof typeof reforcos] * qtd;
    a.grau = (a.grau ?? 0) + incremento;
    a.circulo = (a.circulo ?? 12) + incremento;
    for (const s of a.selos ?? []) if (s.vida > 0 && s.ate > b.agora) s.vida += incremento;
    return true;
  }
  if (!Object.hasOwn(SELOS, id)) return false;
  const tipo = id as Selo, def = SELOS[tipo];
  if (!conheceMagia(elementosConhecidos(b), def.elemento) || !gastarDoAcampamento(b.bolsa, a, chaveDoDono(b.e), def.material, qtd, dono)) return false;
  const fila = filaDeSelos(a, b.agora);
  const dia = duracaoDoCiclo(b.ctx.balance.mundo.ciclo);
  for (let n = 0; n < qtd; n++) {
    const inicio = fila.at(-1)?.ate ?? b.agora;
    fila.push({ tipo, inicio, ate: inicio + dia, vida: VIDA_DO_SELO + (a.grau ?? 0) });
  }
  return true;
}

export function protege(s: Selo, nivel: number): boolean {
  return nivel <= SELOS[s].nivel;
}

const barreirasPorEstado = new WeakMap<EstadoJogo, { tick: number; tamanho: number; fogos: ObjetoNoMundo[] }>();

export function aliadoDoEscudo(estado: EstadoJogo, fogo: ObjetoNoMundo, e: Entidade): boolean {
  const donoId = e.invocacao?.donoId ?? e.criatura?.donoId;
  const jogador = donoId ? estado.entidades.find(p => p.id === donoId) : e;
  const chave = jogador?.bolsa?.personagemId || jogador?.id || '';
  // 06/12/2026 (D-218): os outros personagens da mesma conta do dono (`aliados`, postos pela sala) são aliados também.
  return !!jogador && (fogo.ref === 'acampamento:' + chave || (!!jogador.grupo && jogador.grupo === fogo.protecao?.grupo) || !!fogo.protecao?.aliados?.includes(chave));
}

/**
 * 13/12/2026: a barreira também para o que vem de fora: o tiro (ou o golpe) de quem está fora dela e não é aliado não
 * entra até a posição `x`,`y` que está dentro. Vale para quem a barreira barraria no passo (o círculo pega todos; os
 * selos, os jogadores e os monstros até o nível deles). Sem o atirador (morto ou sumido), a barreira barra também.
 */
export function barreiraBarraTiro(estado: EstadoJogo, atirador: Entidade | undefined, x: number, y: number): boolean {
  for (const o of estado.objetos) {
    const escudo = o.protecao;
    if (!escudo) continue;
    const raio = escudo.raio ?? 3;
    if (Math.hypot(o.x - x, o.y - y) >= raio) continue;
    if (atirador && (Math.hypot(o.x - atirador.px, o.y - atirador.py) < raio || aliadoDoEscudo(estado, o, atirador))) continue;
    if (escudo.circulo || escudo.selos.some(s => !atirador || atirador.controlador !== 'ia' || protege(s, atirador.nivel))) {
      o.impactoRunicoTick = estado.tick;
      return true;
    }
  }
  return false;
}

function barreirasDoTick(estado: EstadoJogo): ObjetoNoMundo[] {
  let cache = barreirasPorEstado.get(estado);
  if (cache?.tick !== estado.tick || cache.tamanho !== estado.objetos.length) {
    cache = { tick: estado.tick, tamanho: estado.objetos.length, fogos: estado.objetos.filter(o => o.protecao) };
    barreirasPorEstado.set(estado, cache);
  }
  return cache.fogos;
}

/** A fogueira delimita o acampamento mesmo com a defesa esgotada. */
export function noRaioDaFogueira(o: ObjetoNoMundo, e: Entidade): boolean {
  return o.tipo === 'fogueira' && !!o.protecao && Math.hypot(e.px - o.x, e.py - o.y) < (o.protecao.raio ?? 3);
}

export function dentroDoAcampamento(estado: EstadoJogo, e: Entidade): boolean {
  return barreirasDoTick(estado).some(o => noRaioDaFogueira(o, e));
}

/** A defesa de pé deste acampamento barra `e`: o círculo barra todos; os selos, os jogadores e os monstros até o nível deles. */
export function escudoBarra(estado: EstadoJogo, fogo: ObjetoNoMundo, e: Entidade): boolean {
  const escudo = fogo.protecao;
  return !!escudo && !aliadoDoEscudo(estado, fogo, e) && (escudo.circulo || escudo.selos.some(s => e.controlador !== 'ia' || protege(s, e.nivel)));
}

/** 23/12/2026 (D-234): o ponto está dentro de um acampamento cuja defesa barra `e`, venha ele de onde vier (o renascer). */
export function acampamentoBarra(estado: EstadoJogo, e: Entidade, x: number, y: number): boolean {
  return barreirasDoTick(estado).some(o => Math.hypot(o.x - x, o.y - y) < (o.protecao?.raio ?? 3) && escudoBarra(estado, o, e));
}

/** Consultar um possível lugar de chegada não conta como bater na barreira. */
export function seloImpedePasso(estado: EstadoJogo, e: Entidade, x: number, y: number, registrarImpacto = true): boolean {
  for (const o of barreirasDoTick(estado)) {
    const escudo = o.protecao;
    // D-217: a barreira alarga com as barracas da party (`raio`).
    const raio = escudo?.raio ?? 3;
    if (!escudo || Math.abs(o.x - x) >= raio || Math.abs(o.y - y) >= raio) continue;
    const distancia = Math.hypot(o.x - x, o.y - y);
    if (distancia >= raio || distancia >= Math.hypot(o.x - e.px, o.y - e.py)) continue;
    if (escudoBarra(estado, o, e)) {
      if (!registrarImpacto) return true;
      o.impactoRunicoTick = estado.tick;
      if (e.controlador !== 'ia') e.agressaoAcampamento = { objetoId: o.objetoId, tick: estado.tick };
      return true;
    }
  }
  return false;
}
