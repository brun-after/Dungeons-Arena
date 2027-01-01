import { arvoreNatural } from '../entities/arvore';
import { celulaOcupada } from '../combat/geometria';
import { podeTransportar } from '../combat/alquimista/portadores';
import { lancaDoMago } from '../combat/mago';
import { especieInspecionavel } from '../combat/segredos-especie';
import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import type { Entidade } from '../entities/entidade';
import { podeFerir, relacao } from '../modos/relacao';
import type { Camera } from '../render/camera';
import type { CamadaObjetos } from '../render/objetos';
import type { CamadaEntidades } from '../render/sprites';
import type { AlvoDeSuporte } from './alvo-suporte';
import { criarCliqueEmObjeto, objetoClicado } from './clique-objeto';
import { tocarCirculo } from './escolha-de-circulo';
import { fichaDoAliado, fichaDoNpc } from './ficha-npc';
import type { GolpeNoQuebravel } from './golpe-quebravel';
import { alvoDaLanca } from './mago';
import type { Inspecao } from './mochila-monstruario';
import type { MovimentoToque } from './movimento-toque';
import type { mirarPocao } from './pocoes';
import { tocarViagem } from './viagem-necro';

const DUPLO_MS = 240;

interface Opcoes {
  referenciasMapa?: import('./referencias-mapa').ReferenciasMapa | undefined;
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  jogador: () => Entidade | undefined;
  emitir: (cmd: Comando) => void;
  camera: Camera;
  sprites: Pick<CamadaEntidades, 'inspecionar' | 'npcEm'>;
  objetos: Pick<CamadaObjetos, 'npcEm'>;
  suporte: AlvoDeSuporte;
  movToque: Pick<MovimentoToque, 'tocar'>;
  miraPocao: Pick<ReturnType<typeof mirarPocao>, 'tocar'>;
  golpeQuebravel: GolpeNoQuebravel;
  abrir: (ficha: Inspecao) => void;
  bloqueado: () => boolean;
}

/** A intenção fica na cena por uma janela curta. A simulação só recebe o clique confirmado. */
export function criarCliquesDoMapa(o: Opcoes) {
  const { ctx, estado, jogador, emitir, camera, suporte, golpeQuebravel } = o;
  const objeto = criarCliqueEmObjeto(ctx, estado, jogador, emitir);
  let pendente: { chave: string; ate: number; executar: (agora: number) => void } | null = null;
  function cancelar() {
    pendente = null;
    objeto.esquecer();
    golpeQuebravel.esquecer();
  }
  function atualizar(agora: number) {
    if (pendente) {
      const eu = jogador();
      if (!eu || eu.morto || eu.interacao || o.bloqueado()) cancelar();
      else if (agora >= pendente.ate) {
        const { executar } = pendente;
        pendente = null;
        executar(agora);
      }
    }
    objeto.atualizar(agora);
  }
  function selecionar(id: string) {
    const eu = jogador();
    const alvo = estado().entidades.find(e => e.id === id);
    if (!eu || !alvo || alvo.morto || !podeFerir(eu, alvo, ctx.modo)) return;
    suporte.esquecer();
    if (eu.alvoSelecionado === id && eu.alvoTravado) emitir({ t: 'selecionarAlvo', alvo: id, travar: false });
    else emitir({ t: 'selecionarAlvo', alvo: id });
  }
  function temFicha(eu: Entidade, e: Entidade) {
    return !e.morto && !e.bonecoAte && especieInspecionavel(ctx, e)
      && (e.arvore ? e.arvore.modo !== 'dormindo' : relacao(eu, e, ctx.modo) === 'hostil');
  }
  function abrirCriatura(e: Entidade) {
    const eu = jogador();
    if (!eu || !temFicha(eu, e)) return;
    cancelar();
    o.abrir({ criatura: e.preset, nivel: e.nivel, chefe: e.arquetipo === 'boss' });
  }
  function tocar(c: Celula, ponto: Celula, tela: Celula, seguindo = false, agora = performance.now()): boolean {
    const eu = jogador();
    const mundo = estado();
    const anterior = pendente;
    pendente = null;
    objeto.esquecer();
    const clicar = (chave: string, simples: (ms: number) => void, duplo: () => void) => {
      golpeQuebravel.esquecer();
      if (seguindo) simples(agora);
      else if (anterior?.chave === chave && agora < anterior.ate) duplo();
      else pendente = { chave, ate: agora + DUPLO_MS, executar: simples };
      return false;
    };
    const acerto = eu && !eu.morto && !seguindo ? o.sprites.inspecionar(tela) : null;
    const visivel = acerto && mundo.entidades.find(e => e.id === acerto.id && e.preset === acerto.preset);
    const hostil = visivel ?? mundo.entidades.find(e => {
      const oc = celulaOcupada(e);
      return oc.x === c.x && oc.y === c.y && !!eu && podeFerir(eu, e, ctx.modo) && !e.morto;
    });
    // Lançamentos que já estavam em mira não entram na espera do clique duplo.
    if (eu && lancaDoMago(mundo, eu)?.manual) {
      emitir({ t: 'usarHabilidade', id: 'lanca_errante', alvo: alvoDaLanca(mundo, ctx, eu, camera, ponto) ?? hostil?.id ?? c });
      return false;
    }
    const arvore = visivel ?? mundo.entidades.find(e => !e.morto && arvoreNatural(e) && e.x === c.x && e.y === c.y);
    const natural = arvore && arvoreNatural(arvore) ? arvore : undefined;
    if (o.miraPocao.tocar(natural?.id ?? hostil?.id, natural ? celulaOcupada(natural) : c) || o.movToque.tocar(c)) return false;
    if (eu?.retorta?.preparo && visivel && podeTransportar(mundo, ctx, eu, visivel)) {
      suporte.tocar(celulaOcupada(visivel), visivel.id);
      return false;
    }
    if (visivel && acerto.ponto) {
      abrirCriatura(visivel);
      return false;
    }
    if (natural && eu && !seguindo && !eu.retorta?.preparo) {
      const escolher = (ms: number) => {
        const atual = estado().entidades.find(e => e.id === natural.id && !e.morto && arvoreNatural(e));
        if (!atual) return;
        const onde = celulaOcupada(atual);
        if (suporte.escolhido === atual.id) {
          suporte.esquecer();
          if (podeFerir(eu, atual, ctx.modo)) selecionar(atual.id);
          else golpeQuebravel.tocar(onde, ms);
        } else suporte.tocar(onde, atual.id);
      };
      if (visivel && temFicha(eu, visivel)) return clicar('criatura:' + visivel.id, escolher, () => { abrirCriatura(visivel); });
      golpeQuebravel.esquecer();
      escolher(agora);
      return false;
    }
    if (!visivel && golpeQuebravel.tocar(c, agora)) return false;
    golpeQuebravel.esquecer();
    const aliado = !visivel && !seguindo && o.sprites.npcEm(tela);
    const conversando = visivel?.emDialogo ? visivel : aliado;
    const alvo = (!visivel || conversando) && eu && !eu.morto && !eu.interacao
      ? o.objetos.npcEm(mundo.objetos, tela) ?? objetoClicado(mundo, conversando ? celulaOcupada(conversando) : c, camera.projecaoAtual.visao === 'iso')
      : null;
    if (alvo) {
      const id = alvo.objetoId;
      const ficha = fichaDoNpc(alvo, ctx, mundo);
      if (ficha) return clicar('npc:' + id, ms => objeto.tocar(id, ms), () => { o.abrir({ npc: ficha }); });
      if (objeto.tocar(id, agora)) return false;
    }
    if (aliado) {
      const ficha = fichaDoAliado(aliado, ctx, mundo);
      if (ficha) return clicar('aliado:' + aliado.id, () => {
        const atual = estado().entidades.find(e => e.id === aliado.id && !e.morto);
        if (atual) suporte.tocar(celulaOcupada(atual));
      }, () => { o.abrir({ npc: ficha }); });
    }
    if (!visivel && eu && !eu.retorta?.preparo && tocarViagem(mundo, ctx, eu, camera, ponto, emitir)) {
      suporte.esquecer();
      return false;
    }
    if (!hostil) {
      // O primeiro toque continua escolhendo o alvo da cura. Repetir no mesmo aliado abre as pedras.
      if (!seguindo && !eu?.retorta?.preparo && o.referenciasMapa?.abrirAliado && suporte.escolhido) {
        const refs = o.referenciasMapa;
        const m = refs.membros().find(m => !m.eu && m.personagemId && m.atual?.id === suporte.escolhido &&
          (refs.atlas ? m.lugar?.startsWith('regiao:') : m.lugar === refs.lugar()));
        const alvo = m && mundo.entidades.find(e => e.id === suporte.escolhido && !e.morto && e.grupo && e.grupo === eu?.grupo);
        if (m && alvo && celulaOcupada(alvo).x === c.x && celulaOcupada(alvo).y === c.y) {
          o.referenciasMapa.abrirAliado(m);
          return false;
        }
      }
      if (suporte.tocar(c) || suporte.mirarChao(c) || tocarCirculo(mundo, ctx, eu, c, emitir)) return false;
      emitir({ t: 'irPara', x: ponto.x, y: ponto.y });
      return true;
    }
    if (visivel && eu && temFicha(eu, visivel)) {
      return clicar('criatura:' + visivel.id, ms => {
        if (visivel.arvore && visivel.arvore.modo !== 'perseguindo') golpeQuebravel.tocar(celulaOcupada(visivel), ms);
        else selecionar(visivel.id);
      }, () => { abrirCriatura(visivel); });
    }
    selecionar(hostil.id);
    return false;
  }
  function tocarObjeto(id: string) {
    cancelar();
    if (!o.bloqueado()) objeto.tocar(id, performance.now());
  }
  return { tocar, tocarObjeto, atualizar, cancelar, abrirCriatura, temFicha };
}
