import { ticksDe } from '../core/tempo';
// 29/12/2026. Benefícios separados do impacto para que um projétil, pulso ou eco
// nunca multiplique a recompensa de lançar a habilidade.
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { vivo, type Entidade } from '../entities/entidade';
import { vizinhosDe } from '../entities/vizinhanca';
import { podeAjudar, podeFerir } from '../modos/relacao';
import { bonusMaestria, duracaoMaestria, maestriaAtiva } from '../progression/maestria-classe';
import { aplicarEfeito } from './efeitos';
import { chebyshev } from './geometria';
import { construirEfeito, type TipoEfeito } from './registro-efeitos';

export function efeitosDeMaestria(s: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, id: string, saida: EventoSimulacao[], atingido?: Entidade) {
  const m = maestriaAtiva(ctx, e, id);
  if (!m || !e.bolsa) return;
  if (atingido && (!vivo(atingido) || atingido === e || !podeFerir(e, atingido, ctx.modo))) return;
  const r = ctx.balance.maestriaClasse;
  const origem = { id: e.id, x: e.x, y: e.y, habilidadeId: id };
  if (!atingido && (m.lendaria || m.efeitos.length)) {
    saida.push({ t: 'seloMaestria', tick: s.tick, fonteId: e.id, habilidadeId: id, classe: e.bolsa.classeId,
      opcoes: m.opcoes, lendaria: m.lendaria, x: e.x, y: e.y });
  }
  let grupo: Entidade[] | undefined;
  const proximos = () => grupo ??= [e, ...vizinhosDe(s, e.x, e.y, r.raio).filter(a =>
    a !== e && vivo(a) && podeAjudar(e, a, ctx.modo) && chebyshev(e, a) <= r.raio)];
  if (!atingido && m.ficha.apoio) {
    const apoio = m.ficha.apoio;
    const pct = r.apoioPct * bonusMaestria(r, e.nivel) / 100;
    const escudo = apoio === 'barreira' || apoio === 'baluarte';
    for (const a of apoio === 'baluarte' || apoio === 'socorro' ? proximos() : [e]) {
      const valor = Math.max(1, Math.round(a.hpMax * pct / 100));
      const ef = escudo ? construirEfeito('escudo_acumulado', { valor, pct: valor, duracaoMs: r.efeitos.barreira.ms })
        : construirEfeito('cura', { valor });
      aplicarEfeito(s, ctx, a, ef, origem, null, saida);
    }
  }
  for (const efeito of m.efeitos) {
    if (efeito === 'integridade' || efeito === 'duracao') continue;
    const { destino, tipo, ms, escala, n } = r.efeitos[efeito];
    if ((destino === 'alvo') !== !!atingido) continue;
    const alvos = atingido ? [atingido] : destino === 'grupo' ? proximos() : [e];
    for (const alvo of alvos) {
      const valor = escala === 'vida' ? Math.max(1, Math.round(alvo.hpMax * n / 100))
        : escala === 'nivel' ? Math.max(1, Math.round(e.nivel * n / 100)) : n;
      const ef = construirEfeito(tipo as TipoEfeito, { duracaoMs: duracaoMaestria(r, ms, m.lendaria), valor, pct: escala === 'pct' ? n : 0 });
      // O crítico físico também pode sangrar. Preserve o estado nativo mais forte
      // e ainda entregue a duração ou o valor da escolha quando forem maiores.
      const atual = atingido?.efeitos.find(f => f.tipo === tipo && f.ateTick > s.tick && f.origemId === e.id);
      if (atual && (tipo !== 'sangrando' || (atual.valor >= valor && atual.ateTick - atual.inicioTick >= ticksDe(ef.duracaoMs)))) continue;
      aplicarEfeito(s, ctx, alvo, ef, origem, null, saida);
    }
  }
}
