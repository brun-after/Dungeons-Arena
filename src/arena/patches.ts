import type { CampoTatico } from '../combat/estado-tatico';
// Patches de estado (§3.6): depois do snapshot completo (entrada, reconexão, ressincronização), a
// sala manda só o que mudou desde a última transmissão — entidades novas, removidas e, das que
// continuam, **só os campos alterados**; as listas pequenas (objetos, projéteis, respawns,
// recargas) quando mudam. Cada patch diz de qual tick parte (`base`); o cliente que não estiver
// nesse tick pede o estado completo (D-035). Marco 8A-2: rastros e efeitos atrasados também.

import type { Solo } from '../combat/solos';
import type { CirculoAlquimico } from '../combat/circulos/tipos';
import type { TerrenoVivo } from '../world/ambiente-tipos';
import type { Entidade } from '../entities/entidade';
import type { Atrasado, EstadoJogo, FaseAgendada, ObjetoNoMundo, Projetil, Rastro, RespawnPendente } from '../core/estado';

export interface EntidadeAlterada {
  id: string;
  campos: Partial<Entidade>;
  /** Campos opcionais que deixaram de existir, como o sono ao acordar. */
  removidos?: string[];
}

export interface PatchDeEstado {
  aliadosMapa?: EstadoJogo['aliadosMapa'] | null;
  rituaisAtivos?: NonNullable<EstadoJogo['rituaisAtivos']> | null;
  raizesRituais?: NonNullable<EstadoJogo['raizesRituais']> | null;
  pactosDeSangue?: NonNullable<EstadoJogo['pactosDeSangue']> | null;
  supernovas?: NonNullable<EstadoJogo['supernovas']> | null;
  coroasDoInverno?: NonNullable<EstadoJogo['coroasDoInverno']> | null;
  encantos?: import('../combat/mago').Encanto[] | null;
  telecineses?: import('../combat/telecinese').Telecinese[] | null;
  flechasCravadas?: NonNullable<EstadoJogo['flechasCravadas']> | null;
  bombas?: NonNullable<EstadoJogo['bombas']> | null;
  trampolins?: NonNullable<EstadoJogo['trampolins']> | null;
  residuos?: NonNullable<EstadoJogo['residuos']> | null;
  ultimatesAlquimicas?: NonNullable<EstadoJogo['ultimatesAlquimicas']> | null;
  cargasEmprestadas?: NonNullable<EstadoJogo['cargasEmprestadas']> | null;
  camposTaticos?: CampoTatico[] | null;
  zonasControle?: NonNullable<EstadoJogo['zonasControle']> | null;
  /** Marco 27 (29/10/2026, D-126): o solo amaldiçoado e a runa; ausente = sem mudança, null = nenhum. */
  solos?: Solo[] | null;
  /** Marco 60 (05/12/2026, D-215): os círculos do Alquimista; ausente = sem mudança, null = nenhum. */
  circulos?: CirculoAlquimico[] | null;
  /** 08/11/2026 (D-138): os terrenos vivos; ausente = sem mudança, null = nenhum. */
  terrenos?: TerrenoVivo[] | null;
  /** Marco 25 (25/10/2026, D-102): as fases agendadas (o golpe do falcão em voo); ausente = sem mudança, null = nenhuma. */
  fases?: FaseAgendada[] | null;
  /** Tick do estado de onde o patch parte. */
  base: number;
  tick: number;
  proximoId: number;
  /** Marco 15: campos pequenos do estado, sempre junto (a dificuldade e a saída aberta mudam o que se vê). */
  dificuldade: EstadoJogo['dificuldade'];
  saidaAberta: boolean;
  entidades: { novas: Entidade[]; alteradas: EntidadeAlterada[]; removidas: string[] };
  objetos: ObjetoNoMundo[] | null;
  projeteis: Projetil[] | null;
  respawns: RespawnPendente[] | null;
  rastros: Rastro[] | null;
  atrasados: Atrasado[] | null;
  recargas: { alteradas: Record<string, number>; removidas: string[] } | null;
}

type Campos = Map<string, string>;

/**
 * Marco 29 (30/10/2026, D-128): o trabalho comum de uma transmissão. Com a área de interesse, cada sessão gera o seu
 * patch sobre as mesmas entidades; sem o cache, cada uma serializava e comparava tudo de novo. Os campos de cada
 * entidade saem uma vez, e a diferença também, pelo mapa anterior (as sessões que viram a mesma versão o dividem).
 */
export interface CacheDeCampos {
  campos: WeakMap<Entidade, ReadonlyMap<string, string>>;
  diferencas: WeakMap<ReadonlyMap<string, string>, EntidadeAlterada | null>;
}

export const novoCacheDeCampos = (): CacheDeCampos => ({ campos: new WeakMap(), diferencas: new WeakMap() });

function camposDe(e: Entidade): Campos {
  const campos: Campos = new Map();
  for (const [k, v] of Object.entries(e)) if (v !== undefined) campos.set(k, JSON.stringify(v));
  return campos;
}

/** Os campos que mudaram (null se nenhum). */
function diferenca(e: Entidade, campos: ReadonlyMap<string, string>, anteriores: ReadonlyMap<string, string>): EntidadeAlterada | null {
  let mudados: Record<string, unknown> | null = null;
  let novos = 0;
  for (const [k, texto] of campos) {
    const antes = anteriores.get(k);
    if (antes === texto) continue;
    if (antes === undefined) novos++;
    mudados ??= {};
    mudados[k] = (e as unknown as Record<string, unknown>)[k];
  }
  // Só percorre as chaves antigas quando houve remoção. Uma adição no mesmo
  // tick (por exemplo, o bônus de descanso) pode manter o tamanho do mapa.
  if (anteriores.size + novos > campos.size) {
    const removidos = [...anteriores.keys()].filter(k => !campos.has(k));
    return { id: e.id, campos: mudados ?? {}, removidos };
  }
  return mudados ? { id: e.id, campos: mudados } : null;
}

/** Gera patches sucessivos a partir dos estados públicos transmitidos. */
export class GeradorDePatches {
  private entidades = new Map<string, ReadonlyMap<string, string>>();
  private objetos = '';
  private projeteis = '';
  private respawns = '';
  private aliadosMapa = '[]';
  private rastros = '';
  private atrasados = '';
  private encantos = '';
  private telecineses = '';
  private flechasCravadas = '';
  private bombas = '';
  private trampolins = '';
  private residuos = '';
  private ultimatesAlquimicas = '';
  private cargasEmprestadas = '';
  private camposTaticos = '';
  private zonasControle = '';
  private solos = '';
  private circulos = '';
  private rituaisAtivos = '';
  private raizesRituais = '';
  private pactosDeSangue = '';
  private supernovas = '';
  private coroasDoInverno = '';
  private terrenos = '';
  private fases = '';
  private recargas: Record<string, number> = {};
  private tickAnterior = -1;

  /** Patch do estado anterior para `publico`; a primeira chamada parte do "vazio". */
  gerar(publico: EstadoJogo, cache?: CacheDeCampos): PatchDeEstado {
    const atuais = new Map<string, ReadonlyMap<string, string>>();
    const novas: Entidade[] = [];
    const alteradas: EntidadeAlterada[] = [];
    for (const e of publico.entidades) {
      let campos = cache?.campos.get(e);
      if (!campos) {
        campos = camposDe(e);
        cache?.campos.set(e, campos);
      }
      atuais.set(e.id, campos);
      const anteriores = this.entidades.get(e.id);
      if (!anteriores) {
        novas.push(e);
        continue;
      }
      let mudados = cache?.diferencas.get(anteriores);
      if (mudados === undefined) {
        mudados = diferenca(e, campos, anteriores);
        cache?.diferencas.set(anteriores, mudados);
      }
      if (mudados) alteradas.push(mudados);
    }
    const removidas = [...this.entidades.keys()].filter((id) => !atuais.has(id));

    const lista = <T>(valor: T[], anterior: string): [T[] | null, string] => {
      const texto = JSON.stringify(valor);
      return [texto === anterior ? null : valor, texto];
    };
    const textoEncantos = JSON.stringify(publico.encantos ?? null);
    const textoTelecineses = JSON.stringify(publico.telecineses ?? null);
    const textoFlechasCravadas = JSON.stringify(publico.flechasCravadas ?? null);
    const textoBombas = JSON.stringify(publico.bombas ?? null);
    const textoTrampolins = JSON.stringify(publico.trampolins ?? null);
    const textoResiduos = JSON.stringify(publico.residuos ?? null);
    const textoUltimatesAlquimicas = JSON.stringify(publico.ultimatesAlquimicas ?? null);
    const textoCargasEmprestadas = JSON.stringify(publico.cargasEmprestadas ?? null);
    const textoCampos = JSON.stringify(publico.camposTaticos ?? null);
    const textoZonasControle = JSON.stringify(publico.zonasControle ?? null);
    const encantos = textoEncantos === this.encantos ? undefined : publico.encantos ?? null;
    const telecineses = textoTelecineses === this.telecineses ? undefined : publico.telecineses ?? null;
    const flechasCravadas = textoFlechasCravadas === this.flechasCravadas ? undefined : publico.flechasCravadas ?? null;
    const bombas = textoBombas === this.bombas ? undefined : publico.bombas ?? null;
    const trampolins = textoTrampolins === this.trampolins ? undefined : publico.trampolins ?? null;
    const residuos = textoResiduos === this.residuos ? undefined : publico.residuos ?? null;
    const ultimatesAlquimicas = textoUltimatesAlquimicas === this.ultimatesAlquimicas ? undefined : publico.ultimatesAlquimicas ?? null;
    const cargasEmprestadas = textoCargasEmprestadas === this.cargasEmprestadas ? undefined : publico.cargasEmprestadas ?? null;
    const camposTaticos = textoCampos === this.camposTaticos ? undefined : publico.camposTaticos ?? null;
    const zonasControle = textoZonasControle === this.zonasControle ? undefined : publico.zonasControle ?? null;
    const textoSolos = JSON.stringify(publico.solos ?? null);
    const solos = textoSolos === this.solos ? undefined : publico.solos ?? null;
    const textoCirculos = JSON.stringify(publico.circulos ?? null);
    const circulos = textoCirculos === this.circulos ? undefined : publico.circulos ?? null;
    const textoRituaisAtivos = JSON.stringify(publico.rituaisAtivos ?? null);
    const rituaisAtivos = textoRituaisAtivos === this.rituaisAtivos ? undefined : publico.rituaisAtivos ?? null;
    const textoRaizesRituais = JSON.stringify(publico.raizesRituais ?? null);
    const raizesRituais = textoRaizesRituais === this.raizesRituais ? undefined : publico.raizesRituais ?? null;
    const textoPactosDeSangue = JSON.stringify(publico.pactosDeSangue ?? null);
    const pactosDeSangue = textoPactosDeSangue === this.pactosDeSangue ? undefined : publico.pactosDeSangue ?? null;
    const textoSupernovas = JSON.stringify(publico.supernovas ?? null);
    const supernovas = textoSupernovas === this.supernovas ? undefined : publico.supernovas ?? null;
    const textoCoroasDoInverno = JSON.stringify(publico.coroasDoInverno ?? null);
    const coroasDoInverno = textoCoroasDoInverno === this.coroasDoInverno ? undefined : publico.coroasDoInverno ?? null;
    const textoTerrenos = JSON.stringify(publico.terrenos ?? null);
    const terrenos = textoTerrenos === this.terrenos ? undefined : publico.terrenos ?? null;
    const textoFases = JSON.stringify(publico.fases ?? null);
    const fases = textoFases === this.fases ? undefined : publico.fases ?? null;
    const [objetos, textoObjetos] = lista(publico.objetos, this.objetos);
    const [projeteis, textoProjeteis] = lista(publico.projeteis, this.projeteis);
    const [respawns, textoRespawns] = lista(publico.respawns, this.respawns);
    const [aliadosMapa, textoAliados] = lista(publico.aliadosMapa ?? [], this.aliadosMapa);
    const [rastros, textoRastros] = lista(publico.rastros, this.rastros);
    const [atrasados, textoAtrasados] = lista(publico.atrasados, this.atrasados);

    const recargasAlteradas: Record<string, number> = {};
    for (const [k, v] of Object.entries(publico.recargas)) if (this.recargas[k] !== v) recargasAlteradas[k] = v;
    const recargasRemovidas = Object.keys(this.recargas).filter((k) => !(k in publico.recargas));
    const recargas =
      Object.keys(recargasAlteradas).length > 0 || recargasRemovidas.length > 0 ? { alteradas: recargasAlteradas, removidas: recargasRemovidas } : null;

    const patch: PatchDeEstado = {
      ...(aliadosMapa && { aliadosMapa: aliadosMapa.length ? aliadosMapa : null }),
      ...(encantos !== undefined ? { encantos } : {}),
      ...(telecineses !== undefined ? { telecineses } : {}),
      ...(flechasCravadas !== undefined ? { flechasCravadas } : {}),
      ...(bombas !== undefined ? { bombas } : {}),
      ...(trampolins !== undefined ? { trampolins } : {}),
      ...(residuos !== undefined ? { residuos } : {}),
      ...(ultimatesAlquimicas !== undefined ? { ultimatesAlquimicas } : {}),
      ...(cargasEmprestadas !== undefined ? { cargasEmprestadas } : {}),
      ...(camposTaticos !== undefined ? { camposTaticos } : {}),
      ...(zonasControle !== undefined ? { zonasControle } : {}),
      ...(solos !== undefined ? { solos } : {}),
      ...(circulos !== undefined ? { circulos } : {}),
      ...(rituaisAtivos !== undefined ? { rituaisAtivos } : {}),
      ...(raizesRituais !== undefined ? { raizesRituais } : {}),
      ...(pactosDeSangue !== undefined ? { pactosDeSangue } : {}),
      ...(supernovas !== undefined ? { supernovas } : {}),
      ...(coroasDoInverno !== undefined ? { coroasDoInverno } : {}),
      ...(terrenos !== undefined ? { terrenos } : {}),
      ...(fases !== undefined ? { fases } : {}),
      base: this.tickAnterior,
      tick: publico.tick,
      proximoId: publico.proximoId,
      dificuldade: publico.dificuldade,
      saidaAberta: publico.saidaAberta,
      entidades: { novas, alteradas, removidas },
      objetos,
      projeteis,
      respawns,
      rastros,
      atrasados,
      recargas,
    };
    this.encantos = textoEncantos;
    this.telecineses = textoTelecineses;
    this.flechasCravadas = textoFlechasCravadas;
    this.bombas = textoBombas;
    this.trampolins = textoTrampolins;
    this.residuos = textoResiduos;
    this.ultimatesAlquimicas = textoUltimatesAlquimicas;
    this.cargasEmprestadas = textoCargasEmprestadas;
    this.camposTaticos = textoCampos;
    this.zonasControle = textoZonasControle;
    this.solos = textoSolos;
    this.circulos = textoCirculos;
    this.rituaisAtivos = textoRituaisAtivos;
    this.raizesRituais = textoRaizesRituais;
    this.pactosDeSangue = textoPactosDeSangue;
    this.supernovas = textoSupernovas;
    this.coroasDoInverno = textoCoroasDoInverno;
    this.terrenos = textoTerrenos;
    this.fases = textoFases;
    this.entidades = atuais;
    this.rastros = textoRastros;
    this.atrasados = textoAtrasados;
    this.objetos = textoObjetos;
    this.projeteis = textoProjeteis;
    this.respawns = textoRespawns;
    this.aliadosMapa = textoAliados;
    this.recargas = { ...publico.recargas };
    this.tickAnterior = publico.tick;
    return patch;
  }
}

/** Aplica o patch sobre a base (que precisa estar no tick `patch.base`) e devolve o novo estado. */
export function aplicarPatch(base: EstadoJogo, patch: PatchDeEstado): EstadoJogo {
  if (base.tick !== patch.base) throw new Error(`patch parte do tick ${patch.base}, base está no ${base.tick}`);
  const removidas = new Set(patch.entidades.removidas);
  const alteradas = new Map(patch.entidades.alteradas.map((a) => [a.id, a]));
  const entidades = base.entidades
    .filter((e) => !removidas.has(e.id))
    .map((e) => {
      const alteracao = alteradas.get(e.id);
      if (!alteracao) return e;
      const atual = { ...e, ...alteracao.campos };
      if (alteracao.removidos) for (const k of alteracao.removidos) Reflect.deleteProperty(atual, k);
      return atual;
    });
  entidades.push(...patch.entidades.novas);

  let recargas = base.recargas;
  if (patch.recargas) {
    const removidas = new Set(patch.recargas.removidas);
    recargas = Object.fromEntries(Object.entries(base.recargas).filter(([k]) => !removidas.has(k)));
    Object.assign(recargas, patch.recargas.alteradas);
  }
  const resultado: EstadoJogo = {
    ...base,
    ...(patch.aliadosMapa && { aliadosMapa: patch.aliadosMapa }),
    ...(patch.encantos ? { encantos: patch.encantos } : {}),
    ...(patch.telecineses ? { telecineses: patch.telecineses } : {}),
    ...(patch.flechasCravadas ? { flechasCravadas: patch.flechasCravadas } : {}),
    ...(patch.bombas ? { bombas: patch.bombas } : {}),
    ...(patch.trampolins ? { trampolins: patch.trampolins } : {}),
    ...(patch.residuos ? { residuos: patch.residuos } : {}),
    ...(patch.ultimatesAlquimicas ? { ultimatesAlquimicas: patch.ultimatesAlquimicas } : {}),
    ...(patch.cargasEmprestadas ? { cargasEmprestadas: patch.cargasEmprestadas } : {}),
    ...(patch.camposTaticos ? { camposTaticos: patch.camposTaticos } : {}),
    ...(patch.zonasControle ? { zonasControle: patch.zonasControle } : {}),
    ...(patch.solos ? { solos: patch.solos } : {}),
    ...(patch.circulos ? { circulos: patch.circulos } : {}),
    ...(patch.rituaisAtivos ? { rituaisAtivos: patch.rituaisAtivos } : {}),
    ...(patch.raizesRituais ? { raizesRituais: patch.raizesRituais } : {}),
    ...(patch.pactosDeSangue ? { pactosDeSangue: patch.pactosDeSangue } : {}),
    ...(patch.supernovas ? { supernovas: patch.supernovas } : {}),
    ...(patch.coroasDoInverno ? { coroasDoInverno: patch.coroasDoInverno } : {}),
    ...(patch.terrenos ? { terrenos: patch.terrenos } : {}),
    ...(patch.fases ? { fases: patch.fases } : {}),
    tick: patch.tick,
    proximoId: patch.proximoId,
    dificuldade: patch.dificuldade,
    saidaAberta: patch.saidaAberta,
    entidades,
    objetos: patch.objetos ?? base.objetos,
    projeteis: patch.projeteis ?? base.projeteis,
    respawns: patch.respawns ?? base.respawns,
    rastros: patch.rastros ?? base.rastros,
    atrasados: patch.atrasados ?? base.atrasados,
    recargas,
  };
  if (patch.encantos === null) delete resultado.encantos;
  if (patch.telecineses === null) delete resultado.telecineses;
  if (patch.aliadosMapa === null) delete resultado.aliadosMapa;
  if (patch.flechasCravadas === null) delete resultado.flechasCravadas;
  if (patch.bombas === null) delete resultado.bombas;
  if (patch.trampolins === null) delete resultado.trampolins;
  if (patch.residuos === null) delete resultado.residuos;
  if (patch.ultimatesAlquimicas === null) delete resultado.ultimatesAlquimicas;
  if (patch.cargasEmprestadas === null) delete resultado.cargasEmprestadas;
  if (patch.camposTaticos === null) delete resultado.camposTaticos;
  if (patch.zonasControle === null) delete resultado.zonasControle;
  if (patch.solos === null) delete resultado.solos;
  if (patch.circulos === null) delete resultado.circulos;
  if (patch.rituaisAtivos === null) delete resultado.rituaisAtivos;
  if (patch.raizesRituais === null) delete resultado.raizesRituais;
  if (patch.pactosDeSangue === null) delete resultado.pactosDeSangue;
  if (patch.supernovas === null) delete resultado.supernovas;
  if (patch.coroasDoInverno === null) delete resultado.coroasDoInverno;
  if (patch.terrenos === null) delete resultado.terrenos;
  if (patch.fases === null) delete resultado.fases;
  return resultado;
}
