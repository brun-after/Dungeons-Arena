// Área de interesse (marco 29, 30/10/2026, D-128): no Mundo, cada sessão recebe só o que está a até `raio` células
// (Chebyshev) do seu personagem: as entidades, os objetos, os projéteis, os rastros e os respawns. A entidade que sai
// do raio vai como "removida" no patch daquela sessão (cada uma tem o seu GeradorDePatches) e volta como "nova" ao
// entrar de novo. A própria entidade sempre vai, mesmo morta ou longe da câmera. Puro.

import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';

interface Posicionado {
  x: number;
  y: number;
  posseId?: string;
}

function perto(a: Posicionado, b: Posicionado, raio: number): boolean {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= raio;
}

/** D-218: o objeto restrito (o Portal temporário) é do personagem dono e de quem é do grupo dele. */
function mostraA(so: { dono: string; grupo: string | null }, chave: string, grupo: Entidade['grupo']): boolean {
  return chave === so.dono || (!!so.grupo && so.grupo === grupo);
}

/** D-217: os objetos que só o dono (`ref`) recebe. */
const SO_DO_DONO: ReadonlySet<string> = new Set(['orbe_xp', 'lobo_entregador']);

/** O recorte do estado público visto por uma sessão; sem a própria entidade no mundo, só as listas vazias. */
export function recortarPorInteresse(publico: EstadoJogo, propriaId: string, raio: number, personagemId?: string, camerasParty = false): EstadoJogo {
  const propria = publico.entidades.find((e) => e.id === propriaId);
  if (!propria) return {
    ...publico,
    ...(publico.aliadosMapa && { aliadosMapa: [] }),
    ...(publico.pactosDeSangue && { pactosDeSangue: [] }),
    ...(publico.raizesRituais && { raizesRituais: [] }),
    ...(publico.rituaisAtivos && { rituaisAtivos: [] }),
    ...(publico.supernovas && { supernovas: [] }),
    ...(publico.coroasDoInverno && { coroasDoInverno: [] }),
    entidades: [], ...(publico.flechasCravadas && { flechasCravadas: [] }), ...(publico.trampolins && { trampolins: [] }), ...(publico.bombas && { bombas: [] }), ...(publico.residuos && { residuos: [] }), ...(publico.ultimatesAlquimicas && { ultimatesAlquimicas: [] }), ...(publico.cargasEmprestadas && { cargasEmprestadas: [] }), ...(publico.encantos && { encantos: [] }), ...(publico.telecineses && { telecineses: [] }), objetos: [], projeteis: [], rastros: [], respawns: [] };
  const chave = personagemId || propria.bolsa?.personagemId || propriaId;
  // Só as câmeras ampliam o recorte. O servidor escolhe os focos pelo grupo da própria entidade.
  const aliado = (e: Entidade) => !!propria.grupo && e.grupo === propria.grupo && e.arquetipo === 'jogador';
  const focos = [propria];
  if (camerasParty && propria.grupo) {
    for (const e of publico.entidades) if (e !== propria && aliado(e)) focos.push(e);
  }
  if (propria.posseId) {
    const foco = publico.entidades.find(e => e.id === propria.posseId && e.invocacao?.donoId === propriaId);
    if (foco) focos.push(foco);
  }
  const ve = (p: Posicionado) => {
    for (const f of focos) if (perto(p, f, raio)) return true;
    return false;
  };
  const veRitual = (p: Posicionado & { atorId: string; origemX: number; origemY: number }) =>
    p.atorId === propriaId || ve(p) || ve({ x: p.origemX, y: p.origemY });
  // O Posto pode continuar válido além do recorte. O dono precisa do servo para ver a segunda ativação.
  const ocultas=new Set<string>();
  const aliadosMapa: NonNullable<EstadoJogo['aliadosMapa']> = [];
  const entidades = publico.entidades.filter((e) => {
    if(e.id.startsWith('sino-') && e.expedicaoSino!==propria.expedicaoSino){ocultas.add(e.id);return false;}
    if (e.id === propriaId || (e.invocacao?.donoId === propriaId && e.invocacao.posto) || ve(e)) return true;
    if (aliado(e)) aliadosMapa.push({ id: e.id, nome: e.nome, x: e.x, y: e.y, morto: e.morto });
    return false;
  });
  return {
    ...publico,
    ...(aliadosMapa.length && { aliadosMapa }),
    ...(publico.pactosDeSangue && { pactosDeSangue: publico.pactosDeSangue.filter(p =>
      p.atorId === propriaId || entidades.some(e => e.id === p.aliadoId || e.id === p.vitimaId)) }),
    ...(publico.supernovas && { supernovas: publico.supernovas.filter(ve) }),
    ...(publico.raizesRituais && { raizesRituais: publico.raizesRituais.filter(veRitual) }),
    ...(publico.rituaisAtivos && { rituaisAtivos: publico.rituaisAtivos.filter(veRitual) }),
    ...(publico.coroasDoInverno && { coroasDoInverno: publico.coroasDoInverno.filter(ve) }),
    ...(publico.cargasEmprestadas && { cargasEmprestadas: publico.cargasEmprestadas.filter(ve) }),
    ...(publico.flechasCravadas && { flechasCravadas: publico.flechasCravadas.filter(ve) }),
    ...(publico.bombas && { bombas: publico.bombas.filter(b => b.donoId === propriaId || ve(b)) }),
    ...(publico.trampolins && { trampolins: publico.trampolins.filter(ve) }),
    ...(publico.residuos && { residuos: publico.residuos.filter(ve) }),
    ...(publico.ultimatesAlquimicas && { ultimatesAlquimicas: publico.ultimatesAlquimicas.filter(u => ve(u) || ve(u.mira) || ve(u.origem)) }),
    ...(publico.encantos && { encantos: publico.encantos.filter(c => c.donoId === propriaId || ve(c)) }),
    ...(publico.telecineses && { telecineses: publico.telecineses.filter(t => ve(t) || ve(t.mira)) }),
    entidades,
    // 16/11/2026 (D-184): a luz de XP só vai ao dono; 06/12/2026: o lobo entregador também (D-217), e o objeto
    // `soPara` só ao dono e ao grupo dele (D-218).
    objetos: publico.objetos.filter((o) => (o.ref!=='ultimo_sino'||o.objetoId==='sino-portal-'+(propria.expedicaoSino??'')) && (ve(o) || o.ref === 'errante') && (!SO_DO_DONO.has(o.tipo) || !o.ref || o.ref === propriaId) && (!o.soPara || mostraA(o.soPara, chave, propria.grupo))),
    projeteis: publico.projeteis.filter(p=>!ocultas.has(p.donoId)&&ve(p)),
    rastros: publico.rastros.filter(ve),
    respawns: publico.respawns.filter(ve),
  };
}

type EventoComPosicao = { x?: number; y?: number; id?: string; fonteId?: string | null; alvoId?: string | null; porId?: string | null };

/**
 * Marco 54 (26/11/2026, D-207): os eventos do tique que a sessão vê. No Mundo contínuo a sala é o atlas inteiro, e o
 * golpe do outro lado do reino não interessa a ninguém aqui. Vai o evento sem posição nem entidade (os gerais), o que
 * é da própria entidade, e o que acontece (ou envolve quem está) a até `raio` células dela.
 */
export function eventosPorInteresse<E extends object>(eventos: readonly E[], posicoes: ReadonlyMap<string, Posicionado>, propriaId: string, raio: number): E[] {
  const eu = posicoes.get(propriaId);
  if (!eu) return [];
  const posse = eu.posseId && posicoes.get(eu.posseId);
  const visivel = (p: Posicionado) => perto(eu, p, raio) || (!!posse && perto(posse, p, raio));
  return eventos.filter((ev) => {
    const e = ev as EventoComPosicao;
    const ids = [e.id, e.fonteId, e.alvoId, e.porId].filter((x): x is string => typeof x === 'string' && x !== '');
    if (ids.includes(propriaId)) return true;
    if (typeof e.x === 'number' && typeof e.y === 'number') return visivel({ x: e.x, y: e.y });
    const quem = ids.map((id) => posicoes.get(id)).filter((p): p is Posicionado => p !== undefined);
    return quem.length === 0 ? ids.length === 0 : quem.some(visivel);
  });
}
