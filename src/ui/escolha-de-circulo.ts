import { receita } from './formulas-alquimicas';
import { contem, formulaDe, livre } from '../combat/alquimista/tipos';
import { recargaRestante } from '../combat/acao';
// A escolha do círculo do Alquimista como alvo (marco 60, 05/12/2026, D-215). Separado de ui/cena.ts (o limite de
// linhas). Clicar num círculo seu (onde não há hostil) o escolhe; clicar de novo no escolhido larga. O Q passa pelos
// hostis em volta e, depois deles, pelos círculos que o jogador pode alimentar, e volta ao primeiro hostil.

import { proximoHostil } from '../combat/acao';
import type { EstadoBotao } from './habilidades';
import { duracaoNaBarra } from './duracao-skill';
import { circuloDaSkill, podeAlimentar } from '../combat/circulos/nucleo';
import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import type { Habilidade } from '../combat/habilidades';
import { t } from '../i18n';
import { podeFerir } from '../modos/relacao';
import { circuloSob } from '../render/circulos-alquimicos';

/** Os círculos que quem joga pode alimentar (os dele; no Círculo Maior, os do aliado), em ordem de id. */
function alimentaveis(estado: EstadoJogo, ctx: ContextoSimulacao, local: Entidade): number[] {
  return (estado.circulos ?? []).filter((c) => podeAlimentar(estado, ctx, c, local)).map((c) => c.id).sort((a, b) => a - b);
}

/** O clique numa célula sem hostil: escolhe (ou larga) o círculo que está ali. Devolve se tratou o clique. */
export function tocarCirculo(estado: EstadoJogo, ctx: ContextoSimulacao, local: Entidade | null | undefined, c: Celula, emitir: (cmd: Comando) => void): boolean {
  if (!local || !estado.circulos) return false;
  const circulo = circuloSob(estado, c.x, c.y);
  if (!circulo || !podeAlimentar(estado, ctx, circulo, local)) return false;
  emitir({ t: 'selecionarAlvo', alvo: null, circulo: local.alquimia?.alvoCirculo === circulo.id ? -1 : circulo.id });
  return true;
}

/** O Q (e o botão de alvo): o próximo da roda de hostis e círculos. Devolve se escolheu algo. */
export function trocarAlvoComCirculos(estado: EstadoJogo, ctx: ContextoSimulacao, local: Entidade, sentido: 1 | -1, raio: number, emitir: (cmd: Comando) => void): boolean {
  const circulos = alimentaveis(estado, ctx, local);
  if (circulos.length === 0) return false;
  // A roda: os hostis em volta (na ordem do Q de sempre) e depois os círculos.
  const hostis: string[] = [];
  for (let atual: string | null = null, i = 0; i < 24; i++) {
    const p = proximoHostil(estado, ctx, local, atual, 1, raio);
    if (!p || hostis.includes(p.id)) break;
    hostis.push(p.id);
    atual = p.id;
  }
  const roda = [...hostis.map((id) => ({ hostil: id })), ...circulos.map((id) => ({ circulo: id }))];
  const escolhido = local.alquimia?.alvoCirculo;
  const i = roda.findIndex((x) => ('circulo' in x ? x.circulo === escolhido : x.hostil === local.alvoSelecionado && escolhido === undefined));
  const base = i < 0 ? (sentido === 1 ? -1 : roda.length) : i;
  const proximo = roda[(base + sentido + roda.length) % roda.length];
  if (!proximo) return false;
  emitir('circulo' in proximo ? { t: 'selecionarAlvo', alvo: null, circulo: proximo.circulo } : { t: 'selecionarAlvo', alvo: proximo.hostil });
  return true;
}

/** O botão da skill com o círculo dela no chão: o ícone de Liberar e quanto ele já foi alimentado (05/12/2026). */
export function modoDoCirculo(estado: EstadoJogo, j: Entidade, h: Habilidade): Partial<Pick<EstadoBotao, 'icone' | 'dica' | 'duracao' | 'ligada' | 'semMana' | 'cargas'>> {
  const f = formulaDe(h.id);
  if (f) {
    const restante = recargaRestante(estado,j.id,h.id);
    const slot = j.bolsa?.barra.indexOf(h.id) ?? j.habilidades.indexOf(h.id);
    if (restante && estado.bombas?.some(b=>b.donoId===j.id && livre(b))) {
      return { icone: slot===0 ? 'hab_telecinese_puxao':'hab_onda_de_repulsao', dica: slot===0 ? 'Atrair bombas':'Repelir bombas',
        semMana: false, cargas: Math.ceil(restante / 60) };
    }
    const preparo = j.retorta?.preparo;
    const ligada = !!preparo && contem(preparo,f);
    const r = receita(ligada ? preparo : preparo ? { a:preparo.a, b:f } : { a:f });
    const verbo = ligada ? 'Repita para arremessar.' : preparo ? 'Misture com a fórmula preparada.' : 'Prepare e repita para arremessar.';
    return { ligada, dica: `${r.nome} · ${verbo} ${r.jogar}\nBeber · ${r.beber}\nEm aliado · ${r.aliado}` };
  }
  const c = h.circulo ? circuloDaSkill(estado, j.id, h.id) : undefined;
  if (!c) return {};
  // Em passos de 10%, para a barra não se refazer a cada alimentação fraca.
  const pct = Math.round((10 * c.carga) / Math.max(1, c.cargaMax)) * 10;
  const dica = t('circulo.liberar', { pct });
  return { icone: 'hab_liberar_circulo', dica, ...duracaoNaBarra(c.desdeTick, c.ateTick, estado.tick, dica) };
}

/** Quem é hostil a quem vê: a borda vermelha nos círculos dos outros lados. */
export function donoHostil(estado: EstadoJogo, ctx: ContextoSimulacao, local: Entidade | null | undefined, donoId: string): boolean {
  const dono = estado.entidades.find((e) => e.id === donoId);
  return !!local && !!dono && dono.id !== local.id && podeFerir(local, dono, ctx.modo);
}
