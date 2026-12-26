import { iniciarAcao, processarAcoes, usarUltimate } from '../../src/combat/acao';
import { simular } from '../../src/core/simulacao';
import { DT_MS } from '../../src/core/loop';
import { ticksDe } from '../../src/core/tempo';
import { ativarForma, receitasPocoes } from '../../src/progression/pocoes';
import type { Comando } from '../../src/core/comandos';
import { alfaDoCorpo, sumidoPara } from '../../src/render/movimento-visual';
import { processarCampos } from '../../src/combat/tatica';
import { criarEstado } from '../../src/core/estado';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { criarInimigo, criarJogador } from '../../src/entities/fabrica';
import { gravarPreferencias, lerPreferencias } from '../../src/plataforma/preferencias';
import { montarCena } from '../../src/ui/cena';
import { contexto, faseDeTexto, SALA_ABERTA, comKit } from '../../tests/apoio/fases';

function exigir<T>(valor: T | null | undefined, nome: string): T {
  if (valor == null) throw new Error('Indisponível na demonstração: ' + nome);
  return valor;
}

export async function preparar(tipo: 'santuario' | 'barreira', reduzido: boolean) {
  gravarPreferencias({ ...lerPreferencias(), qualidade: 'alto', movimentoReduzido: reduzido ? 'sempre' : 'nunca' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const grupo = exigir(ctx.conteudo.classes.get(tipo === 'santuario' ? 'aventureiro' : 'mago'), 'classe do conjurador');
  const ator = criarJogador(grupo, 'conjurador', 4, 5, ctx.balance);
  const aliado = criarJogador(exigir(ctx.conteudo.classes.get('guerreiro'), 'guerreiro'), 'aliado', tipo === 'santuario' ? 6 : 5, 5, ctx.balance);
  const inimigo = criarInimigo(exigir(ctx.conteudo.presets.get('boneco'), 'boneco'), 'hostil', tipo === 'santuario' ? 8 : 9, 5, ctx.balance);
  const centro = criarInimigo(exigir(ctx.conteudo.presets.get('boneco'), 'boneco'), 'centro', 6, 6, ctx.balance);
  for (const e of [aliado, inimigo, centro]) e.hp = 10;
  if (tipo === 'santuario') exigir(ator.bolsa, 'bolsa do conjurador').barra = ['forma_lobo', 'forma_cervo', null, null, null, null];
  else comKit(ator, ['muro_sagrado']);
  ator.cargaUltimate = ctx.balance.ultimate.max;
  estado.entidades.push(ator, aliado, inimigo, ...(tipo === 'santuario' ? [centro] : []));
  const cena = await montarCena({ raiz: exigir(document.querySelector('main'), 'palco'), ctx, idLocal: ator.id, estado: () => estado, emitir: () => undefined });
  if (!cena) throw Error('Cena indisponível');
  const eventos: EventoSimulacao[] = [];
  const quadro = () => { cena.quadro({ alpha: 1, agoraMs: performance.now(), posicao: e => ({ x: e.x, y: e.y }) }); };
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

export async function prepararCamuflagem(lado: 'dono' | 'hostil') {
  gravarPreferencias({ ...lerPreferencias(), qualidade: 'alto', movimentoReduzido: 'nunca' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA), undefined, 'livre');
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const arqueiro = criarJogador(exigir(ctx.conteudo.classes.get('arqueiro'), 'arqueiro'), 'arqueiro', 4, 6, ctx.balance, 'um');
  const mago = criarJogador(exigir(ctx.conteudo.classes.get('mago'), 'mago'), 'oponente', 7, 6, ctx.balance, 'dois');
  arqueiro.equipe = arqueiro.id;
  mago.equipe = mago.id;
  arqueiro.autoAtaque = false;
  mago.autoAtaque = false;
  comKit(arqueiro, ['projetil_fogo']);
  estado.entidades.push(arqueiro, mago);
  const local = lado === 'dono' ? arqueiro : mago;
  const cena = await montarCena({ raiz: exigir(document.querySelector('main'), 'palco'), ctx, idLocal: local.id, estado: () => estado, emitir: () => undefined });
  if (!cena) throw Error('Cena PvP indisponível');
  const quadro = () => { cena.quadro({ alpha: 1, agoraMs: performance.now(), posicao: e => ({ x: e.px, y: e.py }) }); };
  const passo = (comandos: Comando[] = []) => {
    const eventos: EventoSimulacao[] = [];
    simular(estado, ctx, comandos.map(cmd => ({ tick: estado.tick, entidadeId: arqueiro.id, cmd })), eventos, DT_MS);
    for (const ev of eventos) cena.bus.emitir(ev.t, ev);
    quadro();
  };
  const dados = () => ({ x: arqueiro.x, y: arqueiro.y, oculto: sumidoPara(arqueiro, local, estado.tick, ctx.modo), alfa: alfaDoCorpo(arqueiro, estado.tick) });
  quadro();
  return { quadro, dados, andar: async () => {
    // D-251 (26/12/2026): a camuflagem agora é só a da poção.
    ativarForma(arqueiro, exigir(receitasPocoes.get('pocao_camuflagem'), 'poção de camuflagem'), estado.tick);
    arqueiro.invisivelAteTick = estado.tick + ticksDe(20_000);
    passo([{ t: 'mover', dir: 'N' }]);
    for (let i = 0; i < 32; i++) {
      await new Promise(requestAnimationFrame);
      passo();
    }
    passo([{ t: 'mover', dir: 'parado' }]);
  }, revelar: () => { passo([{ t: 'usarHabilidade', id: 'projetil_fogo', alvo: mago.id }]); } };
}
