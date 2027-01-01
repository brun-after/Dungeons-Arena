// Marco 45 (16/11/2026, D-182): as mecânicas de arena dos governantes das dimensões. Cada chefe tem uma (`chefe.mecanica`
// no preset, com os números dele) — o plano de escravidão vira a regra da luta. Este arquivo tem o que todas
// partilham (a arena que começa no primeiro encontro, os objetos que o chefe põe nela, as marcas no chão e a proteção);
// as mecânicas ficam em chefes-mecanicas.ts, uma função pequena por id. Hostilidade só por `relacao()`.

import type { ContextoSimulacao } from '../../core/contexto';
import type { EstadoJogo } from '../../core/estado';
import type { EventoSimulacao } from '../../core/eventos-simulacao';
import { celulaOcupada, chebyshev } from '../../combat/geometria';
import { vivo, type Entidade } from '../entidade';
import { criaturaDoChefe, marcarZona, objetosVivos } from './chefes-base';
import { buscarEntidade } from '../../core/estado';
import { ticksDe } from '../../core/tempo';
import { aplicarEfeito } from '../../combat/efeitos';
import { construirEfeito } from '../../combat/registro-efeitos';
import { tiroLivre } from '../../combat/linha-de-tiro';
import { ocultoDosMonstros } from '../../combat/movimento-classe';
import { podeFerir } from '../../modos/relacao';
import { vizinhosDe } from '../vizinhanca';
import { abrirGuarda, guardaDoChefe, NIVEL, romperGuarda, sobControle, veterano } from './postura';
import { protegidoPorObjetivos } from './placas-vida';
import { atualizarVinculos, processarVinculos } from './vinculos';
import { chamarReforcos } from './reforcos';
import { MECANICAS } from './chefes-mecanicas';
import { presetDe } from './terreno';

function posturaDeChefe(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[], mecanica?: string): void {
  const ia = e.ia, t = estado.tick;
  if (!ia || ia.modo !== 'perseguindo' || !ia.alvoId) return;
  const c = criaturaDoChefe(e);
  if (e.hp <= e.hpMax * 0.25) { romperGuarda(e, t); return; }
  if ((c.brechaAte ?? 0) > t || (c.expostoAteTick ?? 0) > t || sobControle(e, t)) return;
  const alvo = buscarEntidade(estado, ia.alvoId);
  if (!alvo || (!alvo.bolsa && !alvo.invocacao) || !vivo(alvo)) return;
  const pressao = (ia.janelaDano ?? 0) > t && (ia.danoNaJanela ?? 0) >= e.hpMax * 0.2;
  if (guardaDoChefe(mecanica) && (ia.defesaPronta === undefined || (t >= ia.defesaPronta && pressao))) {
    abrirGuarda(e, alvo, t);
    ia.proximoAtaqueTick = Math.max(ia.proximoAtaqueTick, t + ticksDe(650));
  }
  if (e.nivel < NIVEL.cooperacao || (ia.ondaPronta ?? 0) > t || t % 15 !== 0 || e.acao || c.zonas?.length) return;
  let cercado = 0;
  for (const a of vizinhosDe(estado, e.x, e.y, 2)) {
    if ((a.bolsa || a.invocacao) && vivo(a) && chebyshev(e, a) <= 2 && !ocultoDosMonstros(e, a, t) && podeFerir(e, a, ctx.modo)) cercado++;
  }
  // Sem outra zona de abertura, o Rei pode expulsar quem prepara a rajada
  // de longe. A marca fica no chão e o jogador tem os mesmos 1,2 s para sair.
  const distante = mecanica === 'bandoArmadura' && chebyshev(e,alvo) > 2 && chebyshev(e,alvo) <= 7
    && tiroLivre(estado,ctx,celulaOcupada(e),celulaOcupada(alvo),e);
  if (cercado < 3 && !(pressao && cercado >= 1) && !distante) return;
  ia.origemOnda = celulaOcupada(e);
  marcarZona(estado, e, 'repulsao', celulaOcupada(distante ? alvo : e), distante ? 1 : 2, 1200, saida);
  ia.ondaPronta = t + ticksDe(8500);
  if (!distante) ia.proximoAtaqueTick = Math.max(ia.proximoAtaqueTick, t + ticksDe(1450));
}

/** O aviso não segue o jogador. Interromper ou deslocar o chefe cancela a onda. */
function repulsao(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, z: { x: number; y: number; raio: number }, saida: EventoSimulacao[]): void {
  if (sobControle(e, estado.tick) || e.ia?.modo !== 'perseguindo') return;
  for (const a of vizinhosDe(estado, z.x, z.y, z.raio)) {
    if ((!a.bolsa && !a.invocacao) || !vivo(a) || chebyshev(z, a) > z.raio || !podeFerir(e, a, ctx.modo)
      || !tiroLivre(estado, ctx, celulaOcupada(e), celulaOcupada(a), e)) continue;
    aplicarEfeito(estado, ctx, a, construirEfeito('empurrao', { valor: 2 }), { id: e.id, x: z.x, y: z.y }, null, saida);
  }
}

/** O tick das mecânicas: começa no primeiro encontro (a arena) e acaba com o chefe (os objetos somem). */
export function processarChefes(estado: EstadoJogo, ctx: ContextoSimulacao, acordada: (e: Entidade) => boolean, saida: EventoSimulacao[]): void {
  for (const e of estado.entidades) {
    if (e.bonecoAte || e.quedaPortal || e.arquetipo !== 'boss' || e.controlador !== 'ia' || !acordada(e) || !vivo(e)) continue;
    const m = presetDe(ctx, e)?.chefe;
    chamarReforcos(estado,ctx,e,saida);
    const experiente = veterano(ctx, e);
    if (!m && !experiente) continue;
    const c = criaturaDoChefe(e);
    if (!c.arena) {
      if (e.ia?.modo !== 'perseguindo') continue;
      c.arena = celulaOcupada(e);
      if (m) MECANICAS[m.mecanica]?.inicio?.(estado, ctx, e, m, saida);
      if (experiente && m && (m.numeros.aCadaMs ?? 0) > 4000) {
        // Só a estreia é antecipada. As demais rodadas mantêm a cadência da espécie.
        const regra = ctx.balance.veteranos.chefe;
        const estreia = m.mecanica === 'zonasSilencio' ? Math.max(regra.silencioMinMs, 3500 - regra.silencioPorNivelMs * (e.nivel - 20))
          : Math.max(1800, 3500 - 40 * (e.nivel - 20));
        c.proximoCicloTick = estado.tick + ticksDe(estreia);
      }
    }
    processarVinculos(estado, e);
    if (experiente) posturaDeChefe(estado, ctx, e, saida, m?.mecanica);
    c.zonas = (c.zonas ?? []).filter((z) => {
      if (z.tipo === 'repulsao' && (sobControle(e, estado.tick) || chebyshev(e, e.ia?.origemOnda ?? z) > 1
        || (c.brechaAte ?? 0) > estado.tick || e.ia?.modo !== 'perseguindo')) return false;
      if (z.ateTick > estado.tick) return true;
      if (z.tipo === 'repulsao') repulsao(estado, ctx, e, z, saida);
      else if (m) MECANICAS[m.mecanica]?.fimDaZona?.(estado, ctx, e, m, z, saida);
      return false;
    });
    if (m) MECANICAS[m.mecanica]?.tick(estado, ctx, e, m, saida);
  }
}

/** O fator do dano que o chefe leva (o bando, as torres, os reféns, o geodo, as máscaras, os braseiros, o voo). */
export function protecaoDoChefe(estado: EstadoJogo, ctx: ContextoSimulacao, alvo: Entidade, contexto: { costas: boolean; contato: boolean } = { costas: false, contato: false }): number {
  if (alvo.arquetipo !== 'boss') return 1;
  if (protegidoPorObjetivos(alvo)) return 0;
  const m = presetDe(ctx, alvo)?.chefe;
  const f = m ? MECANICAS[m.mecanica]?.protecao : undefined;
  return m && f ? f(estado, ctx, alvo, m, contexto) : 1;
}

/** O fator do dano que o chefe causa (o Apagador enfraquece com os braseiros acesos). */
export function forcaDoChefe(estado: EstadoJogo, ctx: ContextoSimulacao, chefe: Entidade): number {
  if (chefe.arquetipo !== 'boss') return 1;
  const m = presetDe(ctx, chefe)?.chefe;
  const f = m ? MECANICAS[m.mecanica]?.forca : undefined;
  return m && f ? f(estado, ctx, chefe, m) : 1;
}

/** Quando algo cai: o objeto de arena avisa o dono; o chefe leva os objetos com ele; o aliado que cai perto da
 * Imperatriz vira estátua. */
export function aoCairNaArena(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, saida: EventoSimulacao[]): void {
  if (e.criatura?.reforcoDoChefe) return;
  const donoId = e.criatura?.donoId;
  const dono = donoId ? estado.entidades.find((x) => x.id === donoId) : undefined;
  if (dono && vivo(dono)) {
    if (e.criatura?.vinculo) atualizarVinculos(estado, dono);
    const m = presetDe(ctx, dono)?.chefe;
    if (m) MECANICAS[m.mecanica]?.objetoCaiu?.(estado, ctx, dono, m, e, saida);
  }
  if (e.arquetipo === 'boss') {
    for (const o of objetosVivos(estado, e)) o.hp = 0;
    for (const o of estado.entidades) if (o.criatura?.reforcoDoChefe && o.criatura.donoId === e.id) o.hp = 0;
    return;
  }
  for (const chefe of estado.entidades) {
    if (e.criatura?.donoId || chefe.arquetipo !== 'boss' || !vivo(chefe) || chebyshev(chefe, e) > 12) continue;
    const m = presetDe(ctx, chefe)?.chefe;
    if (m) MECANICAS[m.mecanica]?.alguemCaiu?.(estado, ctx, chefe, m, e, saida);
  }
}
