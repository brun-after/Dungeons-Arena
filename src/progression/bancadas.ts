import { passavel } from '../world/fase';
import { ticksDe } from '../core/tempo';
import type { EstadoJogo } from '../core/estado';
import type { ContextoSimulacao } from '../core/contexto';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import type { Entidade } from '../entities/entidade';
import { ehDeAcampamento } from '../world/fogo-aceso';

export type Oficio = 'Magias' | 'Poções' | 'Forja';
export interface Bancada {
  oficio: Oficio;
  x: number;
  y: number;
  ativa: boolean;
  acampamento?: string;
  interrompida?: number;
}

export function atacado(ev: EventoSimulacao, id: string): boolean {
  switch (ev.t) {
    case 'impacto': return ev.alvoId === id && ev.fonteId !== id && (ev.dano > 0 || !!ev.absorvidoEscudo || ev.d20 > 0 || ev.falha || ev.imune);
    case 'esquivou': return ev.alvoId === id;
    case 'efeitoResultado': return ev.alvoId === id && ev.dano > 0;
    default: return false;
  }
}

// Só o servidor escolhe as coordenadas. A mesa não bloqueia passagem nem serve como loja.
export function chamarBancada(s: EstadoJogo, ctx: ContextoSimulacao, j: Entidade, oficio: Oficio | null) {
  if (!j.bolsa || (!j.bancadas && !oficio)) return;
  const mesas = (j.bancadas ?? []).filter(m => m.oficio !== oficio && (m.acampamento || m.interrompida !== undefined));
  for (const m of mesas) m.ativa = false;
  if (oficio) {
    const raio = ctx.balance.mundo.acampamento.raioDescanso;
    const local = s.objetos.find(o => (o.tipo === 'fogueira' || o.tipo === 'barraca_acampamento' || o.tipo === 'caixa_acampamento')
      && ehDeAcampamento(o) && Math.max(Math.abs(o.x - j.x), Math.abs(o.y - j.y)) <= raio);
    let x = j.x, y = j.y;
    if (local) {
      // Uma mesa por ofício. Ao abrir outra sem sair do lugar, preserve as que já estão montadas.
      const ocupada = (cx: number, cy: number) => mesas.some(m => m.x === cx && m.y === cy)
        || s.objetos.some(o => o.x === cx && o.y === cy);
      if (ocupada(x,y)) {
        for (const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]] as const) {
          const cx = x + dx, cy = y + dy;
          if (passavel(ctx.fase,cx,cy) && !ocupada(cx,cy)) { x = cx; y = cy; break; }
        }
      }
    }
    mesas.push({ oficio, ativa: true, x, y, ...(local && { acampamento: local.objetoId }) });
  }
  if (mesas.length) j.bancadas = mesas;
  else delete j.bancadas;
}

export function conferirBancadas(s: EstadoJogo, eventos: EventoSimulacao[], inicio: number) {
  for (const j of s.entidades) {
    if (!j.bancadas) continue;
    for (const m of j.bancadas) {
      if (!m.ativa) continue;
      let interromper = j.hp <= 0;
      for (let i = inicio; !interromper && i < eventos.length; i++) {
        const ev = eventos[i];
        if (ev) interromper = atacado(ev, j.id);
      }
      if (interromper) {
        m.ativa = false;
        delete m.acampamento;
        m.interrompida = s.tick;
      }
    }
    for (let i = j.bancadas.length - 1; i >= 0; i--) {
      const m = j.bancadas[i];
      if (m && ((m.interrompida !== undefined && s.tick - m.interrompida > ticksDe(1300))
        || (!m.ativa && m.acampamento && !s.objetos.some(o => o.objetoId === m.acampamento)))) j.bancadas.splice(i, 1);
    }
    if (!j.bancadas.length) delete j.bancadas;
  }
}

export const forjaPortatil = (j: Entidade) => !j.interacao && !!j.bancadas?.some(m => m.ativa && m.oficio === 'Forja');
