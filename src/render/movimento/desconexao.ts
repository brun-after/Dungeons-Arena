// A desconexão vista pelos outros (23/12/2026, D-231): o corpo de quem sai do Mundo se desfaz em grãos dourados, como o do
// Alquimista ao subir o relevo, só que os grãos sobem e se perdem no ar em vez de se juntar do outro lado. Quem volta
// dentro da reserva se refaz deles, ao contrário. Vale para qualquer classe e para as invocações, que saem com o dono.
// A simulação já tirou a entidade: aqui fica só a última aparência dela, no último lugar desenhado, até o efeito acabar.
// Os grãos são de cena3d/passagens3d.ts (o mundo em 3D) e de rastros-movimento.ts (a cena 2D).

import type { Entidade, PontoVisual } from '../../entities/entidade';
import type { Escalada } from '../../world/escalada';
import { rampa, type TravessiaVisual } from './travessia-visual';

export const DESCONEXAO_MS = 1300;
const VOLTA_MS = 900;
/** O evento e o estado sem a entidade chegam em mensagens separadas: quem acabou de sumir ainda pode se desfazer. */
const LEMBRAR_MS = 700;
/** A "classe" da travessia de quem se desfaz (a pose e os grãos olham para ela). */
export const CLASSE_DESCONEXAO = 'desconexao';

/** O que a camada das entidades sabe de cada corpo desenhado. */
export interface CorpoDesenhado { anterior?: Entidade; visualX?: number; visualY?: number }

interface Desfazendo {
  inicioMs: number;
  volta: boolean;
  /** O corpo de quem já saiu do estado (null: ainda está nele). */
  corpo: Entidade | null;
}

/** Quanto do corpo aparece no instante `t` (0 a 1) da desconexão: some antes de os grãos chegarem ao alto. */
export const alfaDoDesfeito = (t: number): number => 1 - rampa(.06, .4, t);

export class Desconexoes {
  private readonly ativas = new Map<string, Desfazendo>();
  private readonly lembrados = new Map<string, { corpo: Entidade; ateMs: number }>();

  desconectou(ids: readonly string[], agoraMs: number): void {
    for (const id of ids) this.ativas.set(id, { inicioMs: agoraMs, volta: false, corpo: null });
  }

  reconectou(id: string, agoraMs: number): void {
    this.ativas.set(id, { inicioMs: agoraMs, volta: true, corpo: null });
  }

  /** O corpo saiu da tela neste quadro (morreu, foi para longe, trocou de sala ou se desconectou: o evento é que diz). */
  lembrar(id: string, m: CorpoDesenhado, agoraMs: number): void {
    for (const [k, l] of this.lembrados) if (l.ateMs < agoraMs) this.lembrados.delete(k);
    const corpo = !this.ativas.has(id) && m.anterior ? ultimaAparencia(m.anterior, m) : null;
    if (corpo) this.lembrados.set(id, { corpo, ateMs: agoraMs + LEMBRAR_MS });
  }

  /** Os corpos do quadro: os do estado e os que ainda estão se desfazendo. */
  corpos(estado: Entidade[], desenhados: ReadonlyMap<string, CorpoDesenhado>, agoraMs: number): Entidade[] {
    if (!this.ativas.size) return estado;
    let corpos = estado;
    for (const [id, d] of this.ativas) {
      if (agoraMs - d.inicioMs >= (d.volta ? VOLTA_MS : DESCONEXAO_MS)) { this.ativas.delete(id); continue; }
      if (d.volta || estado.some(e => e.id === id)) continue;
      const m = desenhados.get(id);
      d.corpo ??= m?.anterior ? ultimaAparencia(m.anterior, m) : this.lembrados.get(id)?.corpo ?? null;
      this.lembrados.delete(id);
      if (!d.corpo) { this.ativas.delete(id); continue; } // nunca esteve à vista
      if (corpos === estado) corpos = estado.slice();
      corpos.push(d.corpo);
    }
    return corpos;
  }

  /** O corpo se desfazendo, no formato da travessia da borda (o mesmo caminho até a pose, a transparência e os grãos). */
  travessia(e: Entidade, pos: PontoVisual, agoraMs: number, reduzido: boolean): TravessiaVisual | null {
    const d = this.ativas.get(e.id);
    if (!d) return null;
    const u = Math.min(1, Math.max(0, (agoraMs - d.inicioMs) / (d.volta ? VOLTA_MS : DESCONEXAO_MS)));
    const t = d.volta ? 1 - u : u;
    const { x, y } = d.corpo ? { x: d.corpo.px, y: d.corpo.py } : pos;
    const alfa = alfaDoDesfeito(t);
    const percurso: Escalada = { tipo: 'subir', deX: x, deY: y, paraX: x, paraY: y, desdeTick: 0, ateTick: 0, niveis: 0 };
    return { classe: CLASSE_DESCONEXAO, percurso, t, x, y, alturaPx: reduzido ? 0 : 5 * (1 - alfa), alfa, reduzido };
  }

  /** Os corpos em cena que estão se desfazendo ou se refazendo (os grãos da cena 2D). */
  visiveis(estado: { entidades: readonly Entidade[] }): Entidade[] {
    return [...this.ativas].flatMap(([id, d]) => d.corpo ?? estado.entidades.find(e => e.id === id) ?? []);
  }

  limpar(): void {
    this.ativas.clear();
    this.lembrados.clear();
  }
}

/** Parado onde foi visto por último. Os efeitos ficam: quem estava escondido segue escondido. */
function ultimaAparencia(e: Entidade, m: CorpoDesenhado): Entidade {
  const visto = (v: number | undefined, base: number) => v === undefined || Number.isNaN(v) ? base : v;
  const corpo = { ...e };
  delete corpo.escalada;
  delete corpo.movimentoClasse;
  return { ...corpo, px: visto(m.visualX, e.px), py: visto(m.visualY, e.py), acao: null };
}

/** Um grão da desconexão, em células a partir dos pés (`alto` é a altura) e o tamanho relativo (0: não aparece). */
export interface GraoDesfeito { dx: number; dy: number; alto: number; tamanho: number }

const semente = (n: number) => (n * .61803398875) % 1;

/** Saem da silhueta, dos pés à cabeça, sobem em espiral, abrem-se e somem no alto. */
export function graoDesfeito(i: number, t: number, reduzido: boolean, g: GraoDesfeito): GraoDesfeito {
  const h = semente(i * 13 + 3);
  // De baixo para cima: os pés se soltam primeiro, a cabeça por último.
  const atraso = .16 * h + .1 * semente(i);
  const p = rampa(.05 + atraso, .74 + atraso, t);
  const giro = i * 2.4 + (reduzido ? 1 : 5) * p;
  const raio = ((h < .5 ? .105 : .18) + .34 * p) * (.48 + .52 * semente(i * 7));
  g.dx = raio * Math.cos(giro);
  g.dy = raio * Math.sin(giro);
  g.alto = .08 + h * .96 + (reduzido ? .45 : 1.25) * p * p;
  g.tamanho = rampa(.02, .22, t) * (1 - rampa(.55, 1, p)) * (.35 + .65 * semente(i * 11));
  return g;
}
