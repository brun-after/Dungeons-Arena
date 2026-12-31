// O Artífice joga com a oficina aberta (25/12/2026, D-237): fica a meia distância com o Canhão vestido e bate andando em
// volta da horda. A peça que não atira é a carga: vai para o meio do bolo e desmonta em cima dele, e a sucata que sobra
// volta no Arremesso em Massa. Cercado, escorrega para longe, de preferência por cima de uma peça, que se veste no caminho.
// Na máquina, entra no meio da horda, alterna os dois golpes e salta para quem está longe.

import { ehPlantado, obraDe, pecaDaSkill, pecasDoDono, regrasDe } from '../../combat/artifice/estado';
import { golpeDaTecla } from '../../combat/artifice/maquina';
import { celulaOcupada } from '../../combat/geometria';
import { habilidadeDoAtor } from '../../combat/perfil';
import { RAIO_DESTROCOS, TELECINESE } from '../../combat/telecinese-catalogo';
import type { Celula, Comando } from '../../core/comandos';
import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import { inicioDaVolta } from '../../world/reconstrucao';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, rumoAte, unitario, type Rumo } from './rumos';
import type { Visao } from './visao';

/** A distância que ele mantém da horda: dentro do conserto (6) e fora do soco. */
const RAIO_DA_VOLTA = 4.5;
/** Dentro da máquina, a volta é colada no bolo. */
const RAIO_NA_MAQUINA = 1.5;
/** Mais perto que isto, recua. */
const APERTADO = 2;
/** Encostado por tantos, usa o Deslize. */
const CERCO = 2;
/** Ferido assim, foge até com a Monorroda. */
const FERIDO = 0.5;
/** Uma peça com menos vida que isto já vale mais como golpe e sucata. */
const PECA_GASTA = 0.35;
/** Plantada como carga, espera este tempo por mais gente antes de estourar com um só. */
const CARGA_ESPERA_MS = 1200;
/** Um arremesso cheio. */
const MONTE = 5;
/** Longe assim, vai de roda. */
const LONGE = 10;
/** Até onde o Remanejar joga uma carga sozinha. */
const ALCANCE_DO_REMANEJAR = 8;

export class EstiloArtifice implements Estilo {
  private sentido: 1 | -1 = 1;

  decidir(v: Visao): Plano {
    const alvo = escolherAlvo(v, v.alcanceDoBasico());
    const bolo = v.bolo(1);
    if (!alvo || !bolo) return {};
    if (v.eu.tecno?.maquina) return this.pilotar(v, alvo, bolo);
    const passo = v.perto > RAIO_DA_VOLTA + 3 ? irAte(alvo) : andar(v.perto <= APERTADO ? v.recuo(RAIO_DA_VOLTA) : this.volta(v, RAIO_DA_VOLTA));
    return { alvo, movimento: this.mover(v, bolo), acao: this.agir(v, bolo), passo };
  }

  private agir(v: Visao, bolo: Entidade): Comando | null {
    if (!v.maoLivre) return null;
    // Enquanto a máquina existe, a tecla da ultimate só entra e sai dela.
    const livre = !v.estado.entidades.some((e) => e.tecno?.maquina?.donoId === v.eu.id);
    // Explorar a janela antes de sobrepor outra peça. A próxima ação depois de Remanejar é compartilhada.
    if (v.placas && (v.janela || v.eu.perfuracao?.aposRemanejar)) {
      const golpe = this.arremessar(v, bolo) ?? this.comum(v);
      if (golpe && v.vida() >= FERIDO) return golpe;
    }
    return (livre ? v.ultimateNaHorda() : null) ?? suporte(v) ?? this.arremessar(v, bolo) ?? this.construir(v, bolo) ?? this.comum(v);
  }

  private comum(v: Visao): Comando | null {
    const s = melhorSkill(v.ofensivas(0, (id) => !!pecaDaSkill(v.ctx, id) || TELECINESE.has(id)));
    return s ? v.usar(s) : null;
  }

  /** O monte de sucata perto dele, jogado no meio do bolo. */
  private arremessar(v: Visao, bolo: Entidade): Comando | null {
    const id = v.eu.habilidades.find((x) => TELECINESE.has(x));
    const s = id ? v.pronta(id) : null;
    if (!s?.mira) return null;
    let sucata = 0;
    for (const o of v.estado.objetos) {
      if ((o.destrocos ?? 0) > 0 && o.abertoTick && v.tick < inicioDaVolta(o) && Math.hypot(o.x - v.eu.x, o.y - v.eu.y) <= RAIO_DESTROCOS) sucata += o.destrocos ?? 0;
    }
    if (sucata < MONTE) return null;
    return v.usar(s, v.celulas(bolo) <= s.h.alcanceCelulas ? celulaOcupada(bolo) : s.mira.celula);
  }

  /** O ciclo das peças: a que atira fica no corpo, a outra vira carga; plantada e com gente em volta, desmonta. */
  private construir(v: Visao, bolo: Entidade): Comando | null {
    const { ctx, eu } = v;
    const bastante = Math.min(2, v.luta.length);
    const postas = pecasDoDono(v.estado, eu.id);
    for (const id of eu.habilidades) {
      const peca = pecaDaSkill(ctx, id);
      if (!peca || !habilidadeDoAtor(ctx, eu, id, v.tick)) continue;
      const usar = (alvo: Celula | string): Comando => ({ t: 'usarHabilidade', id, alvo });
      const posta = postas.find((p) => p.peca.peca === peca);
      if (v.placas && v.janela && v.vida() >= FERIDO && (!posta || posta.portador === eu)) continue;
      if (!posta) {
        if (v.pronta(id)) return usar(eu.id);
        continue;
      }
      if (eu.mana < v.custo(id)) continue;
      const { portador } = posta;
      if (ehPlantado(portador)) {
        const nela = v.quantos(1, celulaOcupada(portador));
        const gasta = portador.hp < portador.hpMax * PECA_GASTA;
        const velha = v.tick - posta.peca.desdeTick > ticksDe(CARGA_ESPERA_MS);
        // Manter o canhão na linha de tiro para reposicioná-lo, em vez de desmontá-lo inteiro.
        if (v.placas && !gasta && ctx.conteudo.artifice.pecas.get(peca)?.plantado.golpes.length) continue;
        if (nela >= bastante || (nela > 0 && (gasta || velha))) return usar(eu.id);
        continue;
      }
      if (portador !== eu) continue;
      const atira = (ctx.conteudo.artifice.pecas.get(peca)?.plantado.golpes.length ?? 0) > 0;
      const quebrando = posta.peca.integridade < posta.peca.max * PECA_GASTA;
      const alcanca = v.celulas(bolo) <= regrasDe(ctx).plantarAlcance;
      if ((v.placas || !atira || quebrando) && alcanca && v.quantos(1, celulaOcupada(bolo)) >= bastante) return usar(celulaOcupada(bolo));
    }
    return null;
  }

  private mover(v: Visao, bolo: Entidade): Comando | null {
    if (!v.maoLivre || v.modo) return null;
    if (v.perto >= LONGE) return v.mover('monorroda', { rumo: rumoAte(v.eu, { x: bolo.px, y: bolo.py }) });
    const minhas = pecasDoDono(v.estado, v.eu.id).filter((p) => ehPlantado(p.portador)).map((p) => p.portador);
    const ferido = v.vida() < FERIDO;
    if (v.quantos(1) >= CERCO || (v.perto <= 1 && ferido)) {
      const fuga = v.fuga();
      const alcance = v.alcanceDoMovimento('deslize_de_engate');
      const peca = minhas.find((p) => {
        const r = rumoAte(v.eu, { x: p.px, y: p.py });
        return v.longe(p) <= alcance && r.dx * fuga.dx + r.dy * fuga.dy > 0.3 && v.quantos(1, celulaOcupada(p)) === 0;
      });
      const rumo = peca ? rumoAte(v.eu, { x: peca.px, y: peca.py }) : fuga;
      return v.mover('deslize_de_engate', { rumo }) ?? (ferido ? v.mover('monorroda', { rumo: fuga }) : null);
    }
    // A carga que ficou sem ninguém voa para o bolo.
    const sozinha = minhas.some((p) => v.quantos(2, celulaOcupada(p)) === 0);
    const vale = v.celulas(bolo) <= ALCANCE_DO_REMANEJAR && v.quantos(1, celulaOcupada(bolo)) >= Math.min(2, v.luta.length);
    if (v.placas && !v.janela && !v.eu.perfuracao?.aposRemanejar && minhas.length &&
        v.celulas(bolo) <= ALCANCE_DO_REMANEJAR) {
      // Mudar de lado mesmo com o adversário parado. A própria célula não conta.
      const lado = minhas[0] && minhas[0].x > bolo.x ? -1 : 1;
      return v.mover('remanejar', { alvo: { x: bolo.x + lado, y: bolo.y } });
    }
    return sozinha && vale ? v.mover('remanejar', { alvo: celulaOcupada(bolo) }) : null;
  }

  private pilotar(v: Visao, alvo: Entidade, bolo: Entidade): Plano {
    const m = v.eu.tecno?.maquina;
    if (!m) return { alvo };
    const raio = Math.max(1, obraDe(v.ctx, m)?.ia.distancia ?? 2);
    const salta = v.celulas(bolo) >= 4 && m.saltos[0] <= v.tick;
    return {
      alvo,
      acao: v.maoLivre ? suporte(v) ?? this.golpeDaMaquina(v, m.prontos) ?? this.arremessar(v, bolo) ?? this.comum(v) : null,
      movimento: salta ? { t: 'movimentoClasse', botao: 0, ...emInteiros(rumoAte(v.eu, { x: bolo.px, y: bolo.py })) } : null,
      passo: v.celulas(bolo) > Math.min(2, raio) ? irAte(bolo) : andar(this.volta(v, RAIO_NA_MAQUINA)),
    };
  }

  /** Dos dois golpes da máquina, o que está pronto e pega mais gente. */
  private golpeDaMaquina(v: Visao, prontos: readonly number[]): Comando | null {
    let melhor: { id: string; alvo: Celula | string; n: number } | null = null;
    for (const id of v.eu.habilidades) {
      const g = golpeDaTecla(v.ctx, v.eu, id);
      const h = g && (prontos[g.indice] ?? 0) <= v.tick ? habilidadeDoAtor(v.ctx, v.eu, g.golpe, v.tick) : undefined;
      const mira = h ? v.mirar(h) : null;
      if (mira && mira.acertos > (melhor?.n ?? 0)) melhor = { id, alvo: mira.alvo, n: mira.acertos };
    }
    return melhor ? { t: 'usarHabilidade', id: melhor.id, alvo: melhor.alvo } : null;
  }

  /** Atira andando de lado, em volta da horda; batendo na parede, inverte. */
  private volta(v: Visao, raio: number): Rumo {
    const centro = v.centro() ?? { x: v.eu.px, y: v.eu.py };
    const fora = rumoAte({ px: centro.x, py: centro.y }, { x: v.eu.px, y: v.eu.py });
    const sobra = raio - Math.min(v.perto + 1, Math.hypot(v.eu.px - centro.x, v.eu.py - centro.y));
    const pedido = (s: number) => unitario({ dx: -fora.dy * s + fora.dx * sobra * 0.6, dy: fora.dx * s + fora.dy * sobra * 0.6 });
    const quer = pedido(this.sentido);
    const r = v.desviando(quer);
    if (r.dx * quer.dx + r.dy * quer.dy > 0.4) return r;
    this.sentido = this.sentido === 1 ? -1 : 1;
    return v.desviando(pedido(this.sentido));
  }
}

const emInteiros = (r: Rumo): Rumo => ({ dx: Math.round(r.dx * 1000), dy: Math.round(r.dy * 1000) });
