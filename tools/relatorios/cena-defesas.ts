import { iniciarAcao, processarAcoes, usarUltimate } from '../../src/combat/acao';
import { processarCampos } from '../../src/combat/tatica';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { gravarPreferencias, lerPreferencias } from '../../src/plataforma/preferencias';
import { montarCena } from '../../src/ui/cena';
import { contexto, faseDeTexto, SALA_ABERTA, comKit } from '../../tests/apoio/fases';

export async function preparar(tipo: 'santuario' | 'barreira', reduzido: boolean) {
  gravarPreferencias({ ...lerPreferencias(), qualidade: 'alto', movimentoReduzido: reduzido ? 'sempre' : 'nunca' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const grupo = ctx.conteudo.classes.get(tipo === 'santuario' ? 'aventureiro' : 'mago')!;
  const ator = criarJogador(grupo, 'conjurador', 4, 5, ctx.balance);
  const aliado = criarJogador(ctx.conteudo.classes.get('guerreiro')!, 'aliado', tipo === 'santuario' ? 6 : 5, 5, ctx.balance);
  const inimigo = criarInimigo(ctx.conteudo.presets.get('boneco')!, 'hostil', tipo === 'santuario' ? 8 : 9, 5, ctx.balance);
  const centro = criarInimigo(ctx.conteudo.presets.get('boneco')!, 'centro', 6, 6, ctx.balance);
  for (const e of [aliado, inimigo, centro]) e.hp = 10;
  if (tipo === 'santuario') ator.bolsa!.barra = ['grito_do_falcao', 'retorno_ao_punho', null, null, null, null];
  else comKit(ator, ['muro_sagrado']);
  ator.cargaUltimate = ctx.balance.ultimate.max;
  estado.entidades.push(ator, aliado, inimigo, ...(tipo === 'santuario' ? [centro] : []));
  const cena = await montarCena({ raiz: document.querySelector('main')!, ctx, idLocal: ator.id, estado: () => estado, emitir: () => undefined });
  if (!cena) throw Error('Cena indisponível');
  const eventos: EventoSimulacao[] = [];
  const quadro = () => cena.quadro({ alpha: 1, agoraMs: performance.now(), posicao: e => ({ x: e.x, y: e.y }) });
  const mostrar = () => { for (const ev of eventos.splice(0)) cena.bus.emitir(ev.t, ev); quadro(); };
  const dados = () => ({
    aliado: aliado.hp, inimigo: inimigo.hp, centro: centro.hp,
    enraizado: inimigo.efeitos.some(e => e.tipo === 'enraizado' && e.ateTick > estado.tick),
    centroPreso: centro.efeitos.some(e => e.tipo === 'enraizado' && e.ateTick > estado.tick),
    paredes: (estado.camposTaticos ?? []).filter(c => c.tipo === 'muralha').map(c => [c.x, c.y]),
    cura: (estado.camposTaticos ?? []).find(c => c.tipo === 'cura')?.raio ?? 0,
  });
  quadro();
  return { quadro, dados, usar: () => {
    const mira = { x: 6, y: 5 };
    const ok = tipo === 'santuario' ? usarUltimate(estado, ctx, ator, mira, eventos) : iniciarAcao(estado, ctx, ator, 'muro_sagrado', mira, eventos);
    if (!ok || !ator.acao) throw Error('Ação recusada: ' + JSON.stringify(eventos));
    const fim = ator.acao.lancamentoTick;
    mostrar();
    while (estado.tick < fim) { estado.tick++; processarAcoes(estado, ctx, eventos); mostrar(); }
    processarCampos(estado, ctx, eventos);
    mostrar();
  } };
}
