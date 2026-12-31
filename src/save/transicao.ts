import { novaMemoria } from '../combat/estado-tatico';
import { limparProtecoesDeControle } from '../combat/controle-jogador';
import { largarPontas } from '../combat/flechas';
import { recargasDeItensAoViajar } from '../progression/recargas-itens';
// Troca de fase da campanha (§2.1 "Transições", §3.5). Marco 10A-1 (14/10/2026), D-052.
// Pura: recebe o registro atual e devolve o da fase nova. A fase que fica para trás é guardada sem
// o jogador (e sem as invocações dele) em `fasesVisitadas`; a de destino volta de lá, se já foi
// visitada, ou nasce de `novoEstado`. O personagem leva ficha, mochila e ouro, com vida e mana cheias.

import type { Celula } from '../core/comandos';
import { clonarEntidade, clonarEstado, type Entidade, type EstadoJogo } from '../core/estado';
import { chaveDaFase, jogadorDoSave, type RefFase, type RegistroProgresso } from './esquema';

/** Leva um personagem para o início de outra fase: mesma ficha e mochila, vida e mana cheias. */
export function personagemNoInicio(e: Entidade, c: Celula, id = e.id, relogios?: { origem: number; destino: number }): Entidade {
  const p = clonarEntidade(e);
  Object.assign(p, {
    id,
    x: c.x,
    y: c.y,
    px: c.x,
    py: c.y,
    origemX: c.x,
    origemY: c.y,
    direcao: 'parado',
    rumoX: 0,
    rumoY: 0,
    waypoints: [],
    caminho: [],
    hp: p.hpMax,
    mana: p.manaMax,
    morto: false,
    reviverEmTick: 0,
    invisivelAteTick: 0,
    efeitos: [],
    acao: null,
    alvoSelecionado: null,
    alvoTravado: false,
    participacao: [],
    interacao: null,
  });
  // Posições, vínculos e bloqueios temporários pertencem ao mapa e relógio anteriores.
  delete p.naPortaDesdeTick;
  delete p.seguindo;
  delete p.seguirCanceladoDe;
  delete p.origemSeguimento;
  delete p.escalada;
  delete p.montariaDruida;
  delete p.quedaPortal;
  delete p.bonecoAte;
  delete p.sono;
  delete p.canal;
  delete p.paralelo;
  delete p.recuoAteTick;
  delete p.recuoPct;
  delete p.posseId;
  delete p.dominioMortos;
  delete p.fracaoManaZona;
  delete p.encontro;
  delete p.deslize;
  delete p.guardia;
  const recargas = relogios && recargasDeItensAoViajar(e.recargasItens, relogios.origem, relogios.destino);
  if (recargas) p.recargasItens = recargas;
  else delete p.recargasItens;
  // 23/12/2026: modos, alvos e posições pertencem à fase anterior. Só a escolha e as cargas pendentes viajam.
  if (p.movimentoClasse) {
    const cargas: Record<string, number[]> = {};
    if (relogios) {
      const { origem, destino } = relogios;
      for (const [mov, fins] of Object.entries(p.movimentoClasse.cargas)) {
        const pendentes = fins.filter(t => t > origem).map(t => destino + (t - origem));
        if (pendentes.length) cargas[mov] = pendentes;
      }
    }
    p.movimentoClasse = { ativo: p.movimentoClasse.ativo, cargas };
  }
  // Marco 63 (23/12/2026, D-239): os construtos e a máquina ficam para trás; na fase nova, voltam prontos à barra.
  delete p.tecno;
  delete p.imuneTeiaAteTick;
  limparProtecoesDeControle(p);
  delete p.concentracaoArcana;
  delete p.auraFracoes;
  delete p.auraCuraFracao;
  delete p.bastiaoAte;
  delete p.travaMarcial;
  delete p.ordemMarcial;
  delete p.protecaoMarcial;
  delete p.vulneravelMarcial;
  if (p.guerreiro) {
    const { postura, aura, proxima, efeitoAte = 0, efeitoDesde = 0 } = p.guerreiro;
    // D-254: o que falta do efeito da postura viaja junto com a recarga dela.
    const vai = relogios && efeitoAte > relogios.origem ? relogios.destino - relogios.origem : null;
    p.guerreiro = { postura, aura, proxima, ...(vai !== null && { efeitoAte: efeitoAte + vai, efeitoDesde: efeitoDesde + vai }) };
  }
  delete p.protecaoMarcial;
  delete p.ordemMarcial;
  delete p.travaMarcial;
  delete p.bastiaoAte;
  delete p.furia;
  delete p.encarnacao;
  delete p.encarnacaoAteTick;
  delete p.sobrecarga; // Marco 62 (D-225)
  delete p.sobrecargaCheiaTick;
  // Marco 61 (D-223): o Druida começa a fase em humano (a última forma fica lembrada para a ultimate).
  delete p.formaCorpo;
  delete p.formaDoador;
  delete p.quimerasSeguidas; // D-247
  delete p.formaDesdeTick;
  delete p.formaPrazoDesdeTick;
  delete p.formaPausaTick;
  delete p.formaAteTick;
  delete p.giganteAteTick;
  delete p.mira;
  delete p.miraChuva;
  delete p.miraPrecisao;
  delete p.ultimoElemento;
  delete p.flechasProntas;
  if (p.tatica) p.tatica = novaMemoria();
  p.ultimaHabilidade = null;
  return p;
}

export interface DestinoDaTransicao {
  ref: RefFase;
  nome: string;
  spawn: Celula;
  /** Estado inicial da fase (inimigos e objetos), sem jogador; só é chamado se ela não foi visitada. */
  novoEstado: () => EstadoJogo;
  preservarRecursos?: boolean;
}

/** Marco 26 (D-122): quantas fases deixadas o save guarda (a ordem de inserção é a da visita). */
export const MAX_FASES_GUARDADAS = 8;

export function avancarFase(r: RegistroProgresso, destino: DestinoDaTransicao, agora: number): RegistroProgresso {
  const jogador = jogadorDoSave(r.estado);
  if (!jogador) throw new Error('save sem jogador');
  const deixada = clonarEstado(r.estado);
  // D-253: as pontas da corda não voltam; na fase guardada fica só a recarga normal das skills delas.
  const antes = jogadorDoSave(deixada);
  if (antes) largarPontas(deixada, antes);
  deixada.entidades = deixada.entidades.filter((e) => e.id !== jogador.id && e.invocacao?.donoId !== jogador.id);
  deixada.projeteis = [];
  delete deixada.pulsosForja;
  if (deixada.encantos) deixada.encantos = deixada.encantos.filter(c => c.donoId !== jogador.id);
  if (deixada.camposTaticos) deixada.camposTaticos = deixada.camposTaticos.filter((c) => c.donoId !== jogador.id);
  const chaveDestino = chaveDaFase(destino.ref);
  const guardada = r.fasesVisitadas[chaveDestino];
  const visitadas: Record<string, EstadoJogo> = Object.fromEntries(Object.entries(r.fasesVisitadas).filter(([k]) => k !== chaveDestino));
  visitadas[chaveDaFase(r.faseRef)] = deixada;
  // Marco 26 (29/10/2026, D-122): guarda só as últimas fases deixadas (cada uma é um estado inteiro, gravado em todo
  // salvamento). A mais antiga sai; revisitada, é gerada de novo.
  const guardadas = Object.fromEntries(Object.entries(visitadas).slice(-MAX_FASES_GUARDADAS));
  const estado = guardada ? clonarEstado(guardada) : destino.novoEstado();
  // Marco 15: a dificuldade escolhida vale na fase nova (e na revisitada).
  estado.dificuldade = r.estado.dificuldade;
  const personagem = personagemNoInicio(jogador, destino.spawn, jogador.id, { origem: r.estado.tick, destino: estado.tick });
  // 17/10/2026: só a primeira passagem mantém a recuperação antiga; ir e voltar não cura.
  if (guardada || destino.preservarRecursos) {
    personagem.hp = Math.min(personagem.hpMax, jogador.hp);
    personagem.mana = Math.min(personagem.manaMax, jogador.mana);
  }
  estado.entidades.push(personagem);
  return { ...r, faseRef: destino.ref, nomeFase: destino.nome, estado, fasesVisitadas: guardadas, referenciasFases: { ...r.referenciasFases, [chaveDaFase(r.faseRef)]: r.faseRef, [chaveDestino]: destino.ref }, atualizadoEm: agora };
}
