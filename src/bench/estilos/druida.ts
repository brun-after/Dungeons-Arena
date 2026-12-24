// O Druida joga por turnos, com as formas (23/12/2026, D-237): entra transformado (o golpe de entrada), monta a quimera,
// bate sem parar de se mexer e solta cada animal logo que o golpe dele saiu, para a recarga correr. Sem forma pronta e
// ferido, sai de perto. A ultimate fica para quando ele precisa da cura dela.

import { ticksDe } from '../../core/tempo';
import type { Entidade } from '../../entities/entidade';
import { escolherAlvo, irAte, melhorSkill, suporte, type Estilo, type Plano } from './estilo';
import { andar, rumoAte, type Rumo } from './rumos';
import type { SkillPronta, Visao } from './visao';

/** Com menos vida que isto, a Forma Primordial cura inteira o que falta. */
const VIDA_PARA_PRIMORDIAL = 0.65;
/** Numa luta grande vale antes: o que sobra da cura vira escudo. */
const VIDA_NA_LUTA_GRANDE = 0.85;
const LUTA_GRANDE = 4;
/** Cercado e ferido assim, sai pisando neles. */
const VIDA_PARA_ESQUIVAR = 0.7;
/** Ferido assim e sem forma pronta, recua. */
const VIDA_PARA_RECUAR = 0.5;
/** Quanto a quimera fica montada antes de soltar o animal que veio antes. */
const QUIMERA_FICA_MS = 1000;
/** Quanto a forma sozinha fica batendo antes de o Druida soltá-la, se a outra não volta logo. */
const FORMA_FICA_MS = 2000;
const LONGE = 6;
const ENCOSTADO = 2;

export class EstiloDruida implements Estilo {
  private sentido: 1 | -1 = 1;

  decidir(v: Visao): Plano {
    const alcance = v.alcanceDoBasico();
    const alvo = escolherAlvo(v, Math.max(2, alcance));
    if (!alvo) return {};
    const formas = this.formas(v);
    const entrada = this.entrada(v, formas);
    const recuando = !entrada && v.vida() < VIDA_PARA_RECUAR && !this.primordial(v);
    const passo = recuando && v.perto < LONGE - 1 ? andar(v.fuga()) : v.celulas(alvo) > alcance ? irAte(alvo) : andar(this.aoRedor(v, alvo));
    return { alvo, acao: this.agir(v, entrada), movimento: this.movimento(v, alvo, recuando), passo };
  }

  private primordial(v: Visao): boolean {
    return (v.eu.giganteAteTick ?? 0) > v.tick;
  }

  private formas(v: Visao): string[] {
    return v.eu.habilidades.filter((id) => v.ctx.conteudo.druida.porSkill.has(id));
  }

  /** A forma pronta que ainda não está vestida e pega alguém no golpe de entrada. */
  private entrada(v: Visao, formas: readonly string[]): SkillPronta | undefined {
    const vestidos = [v.eu.formaCorpo, v.eu.formaDoador];
    if (vestidos[0] && vestidos[1]) return undefined;
    return melhorSkill(formas.flatMap((id) => {
      const s = vestidos.includes(v.ctx.conteudo.druida.porSkill.get(id) ?? null) ? null : v.pronta(id);
      return s ? [s] : [];
    }));
  }

  private agir(v: Visao, entrada: SkillPronta | undefined) {
    if (!v.maoLivre) return null;
    const u = v.ultimate();
    if (u && v.vida() < (v.luta.length >= LUTA_GRANDE ? VIDA_NA_LUTA_GRANDE : VIDA_PARA_PRIMORDIAL) && v.perto <= ENCOSTADO + 1) return { t: 'usarUltimate' as const, alvo: u.mira?.alvo ?? v.eu.id };
    if (this.primordial(v)) {
      const s = melhorSkill(v.ofensivas());
      return s ? v.usar(s) : suporte(v);
    }
    const cura = suporte(v);
    if (cura) return cura;
    if (entrada) return v.usar(entrada);
    const solta = this.soltar(v);
    if (solta) return { t: 'usarHabilidade' as const, id: solta, alvo: v.eu.id };
    const comum = melhorSkill(v.ofensivas(0, (id) => v.ctx.conteudo.druida.porSkill.has(id)));
    return comum ? v.usar(comum) : null;
  }

  /** A skill que solta um animal: na quimera, o corpo (o doador fica); sozinha, a forma que já bateu o bastante. */
  private soltar(v: Visao): string | null {
    const { formaCorpo: corpo, formaDoador: doador } = v.eu;
    if (!corpo) return null;
    const ha = v.tick - (v.eu.formaDesdeTick ?? v.tick);
    if (ha < ticksDe(doador ? QUIMERA_FICA_MS : FORMA_FICA_MS)) return null;
    return v.ctx.conteudo.druida.animais.get(corpo)?.skill ?? null;
  }

  private movimento(v: Visao, alvo: Entidade, recuando: boolean) {
    if (!v.maoLivre) return null;
    if (recuando) {
      if (v.perto > ENCOSTADO) return null;
      return v.mover('salto_druida', { rumo: v.fuga() }) ?? v.mover('disparada', { rumo: v.fuga() });
    }
    if (v.perto >= LONGE) return v.mover('disparada', { rumo: rumoAte(v.eu, alvo) });
    if (v.perto > ENCOSTADO) return v.mover('salto_druida', { alvo });
    // Cercado, pisa em um deles e sai do outro lado.
    return v.quantos(ENCOSTADO) >= 3 && v.vida() < VIDA_PARA_ESQUIVAR ? v.mover('esquiva', { alvo }) : null;
  }

  /** Bate andando: contorna o alvo sem sair do alcance. */
  private aoRedor(v: Visao, alvo: Entidade): Rumo {
    const r = rumoAte(v.eu, { x: alvo.px, y: alvo.py });
    const longe = Math.hypot(alvo.px - v.eu.px, alvo.py - v.eu.py);
    const quer = { dx: -r.dy * this.sentido + r.dx * (longe - 1.1), dy: r.dx * this.sentido + r.dy * (longe - 1.1) };
    const rumo = v.desviando(quer, 1);
    if (rumo.dx * quer.dx + rumo.dy * quer.dy < 0) this.sentido = this.sentido === 1 ? -1 : 1;
    return rumo;
  }
}
