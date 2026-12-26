// Marco 63 (23/12/2026, D-239): a técnica principal dos cinco estilos do Artífice, chamada por combat/tecnicas.ts. Cada uma
// mexe nos construtos e na máquina dele, e não só no corpo: os plantados e a máquina vazia contam como servos. Puro.

import { aplicar, ativar, distancia, escudo, type Uso } from '../subclasses';
import { podeAjudar } from '../../modos/relacao';
import { ticksDe } from '../../core/tempo';
import { celulaOcupada } from '../geometria';
import { skillDaPeca } from './construtos';
import { consertar, ehPlantado, regrasDe } from './estado';
import { PECAS } from './dados';
import { consertarPerto } from './golpes';
import { arrancarSucata, juntarSucata } from './sucata';

/** Quanto o Canteiro adianta a recarga das teclas dos construtos e quanto a Revisão devolve de integridade. */
const ADIANTA_MS = 3000;
const REVISAO_PCT = 20;

/** Faz a técnica do estilo. Devolve false se ela não teve o que fazer (não gasta a recarga). */
export function tecnicaDoArtifice(u: Uso, id: string): boolean {
  const { estado, ctx, e, saida } = u;
  const corpos = estado.entidades.filter((c) => c.invocacao?.tecno && c.invocacao.donoId === e.id && c.hp > 0 && distancia(e, c) <= 8);
  switch (id) {
    case 'canhoneiro':
      // Fogo Casado: todos os canos no mesmo compasso.
      ativar(u, 'rajada', []);
      for (const c of corpos) aplicar(u, c, 'bonus_dano', 8000, 30);
      return true;
    case 'blindado':
      // Couraça Fechada: a placa fecha em quem veste e no que está no chão.
      escudo(u, e, 12, 8000);
      aplicar(u, e, 'firme', 4000, 80);
      for (const c of corpos) escudo(u, c, 20, 8000);
      return true;
    case 'engenheiro_de_campo': {
      // Canteiro: as peças que estão na bancada voltam antes e as que estão em uso, no corpo ou no chão, duram mais.
      const voltando = PECAS.map((peca) => `${e.id}_${skillDaPeca(ctx, peca)}`).filter((k) => (estado.recargas[k] ?? 0) > estado.tick);
      const vestidas = e.tecno?.pecas ?? [];
      if (!voltando.length && !corpos.length && !vestidas.length) return false;
      for (const k of voltando) estado.recargas[k] = Math.max(estado.tick, (estado.recargas[k] ?? 0) - ticksDe(ADIANTA_MS));
      for (const c of corpos) if (ehPlantado(c)) c.hp = Math.min(c.hpMax, c.hp + Math.round(c.hpMax * 0.15));
      if (vestidas.length) consertar(vestidas, Math.round(vestidas.reduce((s, p) => s + p.max, 0) * 0.15));
      ativar(u, 'pressa', []);
      return true;
    }
    case 'mecanico':
      // Revisão Geral: conserta o que é dele e cuida de quem está perto.
      consertarPerto(estado, ctx, e, e, 6, REVISAO_PCT, saida);
      for (const a of estado.entidades) if (a.hp > 0 && !a.invocacao && distancia(a, e) <= 6 && (a === e || podeAjudar(e, a, ctx.modo))) aplicar(u, a, 'cura', 0, 6);
      return true;
    case 'sucateiro':
      // Ímã de Sucata: a sucata solta vem para perto, num monte só, e o próximo golpe é crítico. Sem nenhuma, o ímã arranca uma.
      if (juntarSucata(estado, celulaOcupada(e), 8, regrasDe(ctx).destrocos.duracaoMs) === 0) arrancarSucata(estado, celulaOcupada(e), regrasDe(ctx).destrocos.duracaoMs);
      ativar(u, 'critico', []);
      return true;
    default:
      return false;
  }
}
