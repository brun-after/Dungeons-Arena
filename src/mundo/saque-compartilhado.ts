import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { novoObjeto } from '../world/objeto-novo';
import { chaoAVista } from '../world/geografia';
import type { AcampamentoDaFicha } from './acampamento-sala';

export interface Espalhado {
  itemId: string | null;
  ref: string | null;
  qtd: number;
  ate: number;
  x: number;
  y: number;
}

export function derrubarCompartilhado(a: AcampamentoDaFicha, agora: number, bau = a.compartilhado?.bau): void {
  if (!bau || (!bau.ouro && !bau.itens.length)) return;
  const ate = agora + 7200000;
  const lista = a.espalhados ??= [];
  const ponto = { ate, x: a.x, y: a.y };
  for (const { itemId, qtd, ref } of bau.itens.splice(0)) lista.push({ ...ponto, itemId, qtd, ref });
  if (bau.ouro) lista.push({ ...ponto, itemId: null, qtd: bau.ouro, ref: null });
  bau.ouro = 0;
  a.ateMs = Math.max(a.ateMs, ate);
}

// A ficha guarda o saldo. A associação com o objeto existe só durante a vida da sala.
const ativos = new WeakMap<EstadoJogo, Map<string, Espalhado>>();
export function registrarColetaDoSaque(estado: EstadoJogo, eventos: EventoSimulacao[]): void {
  const mapa = ativos.get(estado);
  if (!mapa?.size) return;
  for (const ev of eventos) {
    if (ev.t !== 'coletou') continue;
    const d = mapa.get(ev.objetoId);
    if (!d) continue;
    d.qtd = Math.max(0, d.qtd - ev.ganho);
    if (!d.qtd) mapa.delete(ev.objetoId);
  }
}

export function expirarEspalhados(estado: EstadoJogo, agora: number): void {
  const mapa = ativos.get(estado);
  if (!mapa?.size) return;
  const vencidos = new Set<string>();
  for (const [id, d] of mapa) if (d.ate <= agora) {
    vencidos.add(id);
    d.qtd = 0;
    mapa.delete(id);
  }
  if (vencidos.size) estado.objetos = estado.objetos.filter(o => !vencidos.has(o.objetoId));
}

export function atualizarEspalhados(estado: EstadoJogo, ctx: ContextoSimulacao, fogo: ObjetoNoMundo, a: AcampamentoDaFicha,
  agora: number, eventos: EventoSimulacao[]): void {
  if (!a.espalhados) return;
  const mapa = ativos.get(estado) ?? new Map<string, Espalhado>();
  ativos.set(estado, mapa);
  expirarEspalhados(estado, agora);
  const presentes = new Set(mapa.values());
  a.espalhados = a.espalhados.filter(d => d.ate > agora && d.qtd > 0);
  if (!a.espalhados.length) { delete a.espalhados; return; }
  const novos = a.espalhados.filter(d => !presentes.has(d));
  if (!novos.length) return;
  const ocupadas = new Set(estado.objetos.map(o => String(o.x) + '/' + String(o.y)));
  const pontos = [];
  for (let raio = 1; raio <= 6; raio++) {
    for (let p = -raio; p < raio; p++) {
      pontos.push({ dx: p, dy: -raio }, { dx: -p, dy: raio }, { dx: raio, dy: p }, { dx: -raio, dy: -p });
    }
  }
  for (const d of novos) {
    const x0 = fogo.x + d.x - a.x, y0 = fogo.y + d.y - a.y;
    let x = x0, y = y0;
    for (const p of pontos) {
      const px = x0 + p.dx, py = y0 + p.dy;
      if (chaoAVista(ctx.fase, px, py) && !ocupadas.has(String(px) + '/' + String(py))) { x = px; y = py; break; }
    }
    ocupadas.add(String(x) + '/' + String(y));
    const objetoId = 'saque-party-' + String(estado.proximoId++);
    const tipo = d.itemId === null ? 'ouro' : 'item';
    estado.objetos.push(novoObjeto(objetoId, tipo, x, y, { valor: d.qtd, ref: d.ref, itemId: d.itemId,
      largadoTick: estado.tick, prazoMs: d.ate - agora }));
    mapa.set(objetoId, d);
    eventos.push({ t: 'objetoSurgiu', tick: estado.tick, objetoId, tipo, x, y });
  }
}
