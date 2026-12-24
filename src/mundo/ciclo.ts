// O dia e a noite do Mundo (marco 42, 15/11/2026, D-176). A hora sai do relógio de parede, como os eventos de região
// (mundo/eventos-mundo.ts): igual no servidor e no cliente, em todo canal e todo processo, sem estado guardado. O ciclo
// passa por amanhecer, dia, entardecer e noite; `noite` vai de 0 (dia claro) a 1 (noite fechada), subindo no
// entardecer e descendo no amanhecer. 24/12/2026 (D-242): ela sai devagar, corre no meio e chega devagar, e a cor e o
// escuro da tela seguem a mesma curva, sem quina em nenhum ponto. O escuro do lugar é o maior entre a noite, o escuro
// próprio da região (a floresta densa, sempre escura) e o interior (caverna, masmorra). Tudo o que muda à noite lê esse
// número. Puro.

export type FaseDoDia = 'amanhecer' | 'dia' | 'entardecer' | 'noite';
export const FASES_DO_DIA: readonly FaseDoDia[] = ['amanhecer', 'dia', 'entardecer', 'noite'];

/** A cor do escuro (#rrggbb) e quanto escurece fora da luz (0 a 1). */
export interface QuadroDeLuz {
  ambiente: string;
  nivel: number;
}

export interface RegrasDoCiclo {
  /** A duração de cada fase, em minutos (o ciclo é a soma, na ordem de `FASES_DO_DIA`). */
  minutos: Record<FaseDoDia, number>;
  /** O escuro do dia e da noite inteiros, e o do meio do entardecer e do amanhecer; entre eles, uma curva só. */
  quadros: Record<FaseDoDia, QuadroDeLuz>;
  /**
   * Marco 43 (15/11/2026, D-177): o mínimo de luz fora das luzes na noite fechada (o `realceMinimo` das masmorras é
   * alto demais para o céu aberto: a noite ficava clara e a tocha, inútil). Entre o dia e a noite, interpola.
   */
  realceNoite: number;
}

export interface HoraDoMundo {
  fase: FaseDoDia;
  /** 0 a 1 dentro da fase. */
  progresso: number;
  /** Hora (ms) em que a fase acaba. */
  fim: number;
  /** 0 = dia claro; 1 = noite fechada. */
  noite: number;
}

const MINUTO = 60_000;

/** A duração de um dia inteiro do Mundo (ms). */
export const duracaoDoCiclo = (r: RegrasDoCiclo): number => FASES_DO_DIA.reduce((s, f) => s + Math.max(0, r.minutos[f]) * MINUTO, 0);

/** Marco 47 (20/11/2026, D-190): o número do dia do Mundo (sobe a cada ciclo, no começo do amanhecer). */
export function diaDoCiclo(agoraMs: number, r: RegrasDoCiclo): number {
  const ciclo = duracaoDoCiclo(r);
  return ciclo > 0 ? Math.floor(agoraMs / ciclo) : 0;
}

/** A hora do mundo agora. */
export function horaDoMundo(agoraMs: number, r: RegrasDoCiclo): HoraDoMundo {
  const duracoes = FASES_DO_DIA.map((f) => Math.max(0, r.minutos[f]) * MINUTO);
  const ciclo = duracoes.reduce((a, b) => a + b, 0);
  if (ciclo <= 0) return { fase: 'dia', progresso: 0, fim: Number.MAX_SAFE_INTEGER, noite: 0 };
  const inicioCiclo = Math.floor(agoraMs / ciclo) * ciclo;
  let t = agoraMs - inicioCiclo;
  let inicio = inicioCiclo;
  for (let i = 0; i < FASES_DO_DIA.length; i++) {
    const d = duracoes[i] ?? 0;
    const fase = FASES_DO_DIA[i] ?? 'dia';
    if (t < d) {
      const progresso = d > 0 ? t / d : 0;
      return { fase, progresso, fim: inicio + d, noite: noiteDa(fase, progresso) };
    }
    t -= d;
    inicio += d;
  }
  return { fase: 'dia', progresso: 0, fim: inicioCiclo + ciclo, noite: 0 };
}

/** A passagem suave de 0 a 1 (parada nas duas pontas, metade no meio). */
const suave = (t: number): number => t * t * (3 - 2 * t);

function noiteDa(fase: FaseDoDia, progresso: number): number {
  if (fase === 'noite') return 1;
  if (fase === 'entardecer') return suave(progresso);
  if (fase === 'amanhecer') return suave(1 - progresso);
  return 0;
}

/** O escuro do lugar (0 a 1): o maior entre a noite, o escuro próprio da região e o interior. */
export function escuroDoLugar(hora: HoraDoMundo, escuroBase: number, interior: boolean): number {
  return Math.max(0, Math.min(1, Math.max(hora.noite, escuroBase, interior ? 1 : 0)));
}

const canais = (v: number): [number, number, number] => [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
const hexParaNumero = (hex: string): number => Number.parseInt(hex.slice(1), 16) || 0;

interface LuzDaTela {
  ambiente: number;
  nivel: number;
}

function misturar(a: LuzDaTela, b: LuzDaTela, t: number): LuzDaTela {
  const [ar, ag, ab] = canais(a.ambiente);
  const [br, bg, bb] = canais(b.ambiente);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return { ambiente: (m(ar, br) << 16) | (m(ag, bg) << 8) | m(ab, bb), nivel: a.nivel + (b.nivel - a.nivel) * t };
}

/**
 * D-242: a curva que sai do `dia` (n = 0), passa pelo `meio` (n = 0,5) e chega à `noite` (n = 1). Dois trechos retos
 * mudavam de velocidade no meio do entardecer; a parábola pelos três pontos não tem essa quina.
 */
function pelosTres(dia: LuzDaTela, meio: LuzDaTela, noite: LuzDaTela, n: number): LuzDaTela {
  if (n <= 0) return dia;
  if (n >= 1) return noite;
  const [d, m, f] = [2 * (n - 0.5) * (n - 1), 4 * n * (1 - n), 2 * n * (n - 0.5)];
  const [dr, dg, db] = canais(dia.ambiente);
  const [mr, mg, mb] = canais(meio.ambiente);
  const [nr, ng, nb] = canais(noite.ambiente);
  const canal = (x: number, y: number, z: number) => Math.max(0, Math.min(255, Math.round(x * d + y * m + z * f)));
  return {
    ambiente: (canal(dr, mr, nr) << 16) | (canal(dg, mg, ng) << 8) | canal(db, mb, nb),
    nivel: Math.max(0, Math.min(1, dia.nivel * d + meio.nivel * m + noite.nivel * f)),
  };
}

const quadro = (q: QuadroDeLuz): LuzDaTela => ({ ambiente: hexParaNumero(q.ambiente), nivel: q.nivel });

/**
 * O escuro da tela na hora. Marco 44 (15/11/2026, D-178): o dia e a noite ficam inteiros no seu quadro (antes a noite
 * só chegava ao breu no meio dela, misturada metade a metade com o entardecer e o amanhecer); a passagem acontece no
 * entardecer e no amanhecer, pelo quadro dela no meio do caminho. D-242: a tela segue `hora.noite`, a mesma curva das
 * regras e da visão no escuro. Um lugar sempre escuro (`escuroBase`, a floresta densa) puxa para o quadro da noite na
 * mesma medida.
 */
export function luzDaHora(hora: HoraDoMundo, r: RegrasDoCiclo, escuroBase = 0): { ambiente: number; nivel: number } {
  const noite = quadro(r.quadros.noite);
  const base = pelosTres(quadro(r.quadros.dia), quadro(r.quadros[hora.fase === 'amanhecer' ? 'amanhecer' : 'entardecer']), noite, hora.noite);
  const b = Math.max(0, Math.min(1, escuroBase));
  if (b <= hora.noite) return base;
  return misturar(base, noite, (b - hora.noite) / Math.max(0.0001, 1 - hora.noite));
}

/** Dez ciclos fechados e um ciclo aberto, a partir do amanhecer. */
export function calendarioDaVila(agora: number, regras: RegrasDoCiclo) {
  const dia = diaDoCiclo(agora, regras);
  return { dia, fechada: dia % 11 !== 0, abertura: Math.floor(dia / 11), amanhecer: (dia + 1) * duracaoDoCiclo(regras) };
}

export function fimDoTurno(agora: number, ciclo: RegrasDoCiclo) {
  const duracao = duracaoDoCiclo(ciclo);
  const inicio = diaDoCiclo(agora,ciclo)*duracao;
  const noite = inicio + duracao - ciclo.minutos.noite*60_000;
  return agora < noite ? noite : inicio + duracao;
}
