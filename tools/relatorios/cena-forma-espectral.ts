import { DT_MS } from '../../src/core/loop';
import type { Comando } from '../../src/core/comandos';
import { criarEstado } from '../../src/core/estado';
import { simular } from '../../src/core/simulacao';
import type { EventoSimulacao } from '../../src/core/eventos-simulacao';
import { invocar } from '../../src/combat/efeitos-fluxo';
import { construirEfeito } from '../../src/combat/registro-efeitos';
import { posicionar } from '../../src/entities/entidade';
import { criarJogador } from '../../src/entities/fabrica';
import { gravarPreferencias, lerPreferencias } from '../../src/plataforma/preferencias';
import { montarCena } from '../../src/ui/cena';
import { bloqueia } from '../../src/world/colisao';
import { comKit, contexto, faseDeTexto, SALA_ABERTA } from '../../tests/apoio/fases';

export async function prepararEspectral() {
  gravarPreferencias({ ...lerPreferencias(), qualidade: 'alto', movimentoReduzido: 'nunca' });
  const ctx = contexto(faseDeTexto(SALA_ABERTA));
  const estado = criarEstado({ semente: 9, faseId: ctx.fase.id });
  const classe = ctx.conteudo.classes.get('guerreiro');
  const raiz = document.querySelector('main');
  if (!raiz || !classe) throw Error('Faltou a cena ou a classe de Guerreiro.');
  const ator = criarJogador(classe, 'guerreiro', 7, 7, ctx.balance);
  ator.autoAtaque = false;
  comKit(ator, ['postura_trevas']);
  estado.entidades.push(ator);
  // O Espantalho é um avatar do catálogo e bloqueia jogadores com a configuração normal da campanha.
  invocar(estado, ctx, ator, construirEfeito('invocar_temporario', { ref: 'espantalho', valor: 1, duracaoMs: 60_000 }), []);
  const avatar = estado.entidades.find(e => e.tipo === 'avatar');
  if (!avatar) throw Error('O Espantalho não foi invocado.');
  posicionar(ator, avatar.px - 1.25, avatar.py);
  const cena = await montarCena({ raiz, ctx, idLocal: ator.id, estado: () => estado, emitir: () => undefined });
  if (!cena) throw Error('Cena isométrica indisponível.');

  const inicio = performance.now();
  const habilidade = 'postura_trevas';
  let aplicacao = -1;
  let expiracao = -1;
  const quadro = () => { cena.quadro({ alpha: 1, agoraMs: inicio + estado.tick * DT_MS, posicao: e => ({ x: e.px, y: e.py }) }); };
  const passo = (comandos: Comando[] = []) => {
    const eventos: EventoSimulacao[] = [];
    simular(estado, ctx, comandos.map(cmd => ({ tick: estado.tick, entidadeId: ator.id, cmd })), eventos, DT_MS);
    for (const ev of eventos) {
      if (ev.t === 'efeitoAplicado' && ev.habilidadeId === habilidade && ev.tipo === 'fantasma' && ev.alvoId === ator.id) {
        aplicacao = ev.tick;
        expiracao = ev.ateTick;
      }
      cena.bus.emitir(ev.t, ev);
    }
    quadro();
  };
  const ativo = () => ator.efeitos.some(f => f.habilidadeId === habilidade && f.tipo === 'fantasma' && f.ateTick > estado.tick);
  const dados = () => ({
    tick: estado.tick, aplicacao, expiracao, ativo: ativo(),
    esquiva: ator.efeitos.find(f => f.tipo === 'esquiva' && f.habilidadeId === habilidade && f.ateTick > estado.tick)?.pct ?? 0,
    bloqueado: bloqueia(ator, avatar, ctx.balance.colisao), x: ator.px, y: ator.py, avatarX: avatar.px, avatarY: avatar.py,
  });
  const avancarAte = async (pronto: () => boolean, limite: number) => {
    for (let i = 0; !pronto() && i < limite; i++) {
      passo();
      if (i % 12 === 0) await new Promise(requestAnimationFrame);
    }
    if (!pronto()) throw Error('A demonstração não chegou à etapa esperada: ' + JSON.stringify(dados()));
  };
  return {
    dados, quadro, aquecer: () => { passo(); },
    ativar: async () => {
      if (!dados().bloqueado) throw Error('A criatura escolhida precisa bloquear a passagem antes da postura.');
      passo([{ t: 'usarHabilidade', id: habilidade }]);
      await avancarAte(ativo, 90);
      // A abertura de duas runas dura 1,2 segundo; este quadro isola o estado sustentado.
      await avancarAte(() => estado.tick >= aplicacao + 105, 110);
    },
    cruzar: async () => {
      passo([{ t: 'mover', dir: 'E' }]);
      await avancarAte(() => ator.px > avatar.px + .22, 100);
      passo([{ t: 'mover', dir: 'parado' }]);
      if (!ativo() || dados().bloqueado || Math.abs(ator.px - avatar.px) >= .6) throw Error('A travessia não coincidiu com a postura ativa.');
    },
    expirar: async () => {
      passo([{ t: 'mover', dir: 'E' }]);
      await avancarAte(() => ator.px >= avatar.px + 1.35, 100);
      passo([{ t: 'mover', dir: 'parado' }]);
      await avancarAte(() => estado.tick >= expiracao + 32, 420);
      if (ativo() || !dados().bloqueado) throw Error('A colisão com o avatar não foi restaurada.');
    },
  };
}
