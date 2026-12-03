import { iniciarAcao } from '../../../src/combat/acao';
import { aplicarEfeito } from '../../../src/combat/efeitos';
import { invocar } from '../../../src/combat/efeitos-fluxo';
import { construirEfeito } from '../../../src/combat/registro-efeitos';
import type { Celula } from '../../../src/core/comandos';
import type { ContextoSimulacao } from '../../../src/core/contexto';
import type { EstadoJogo } from '../../../src/core/estado';
import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { posicionar, type Entidade } from '../../../src/entities/entidade';
import { criarInimigo } from '../../../src/entities/fabrica';
import { planejarCaminho } from '../../../src/world/movimento';

const dreno = (id: string) => id === 'raio_vampirico' || id === 'cura_trevas';
const SEGUNDO_DRENO = 640;

export function prepararCondicional(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, alvo: Entidade, aliado: Entidade, id: string, mira: Celula): void {
  if (id === 'circulo_de_amparo') {
    if (!estado.entidades.includes(aliado)) estado.entidades.push(aliado);
    posicionar(aliado, mira.x, mira.y - 1);
    aliado.hp = Math.floor(aliado.hpMax / 2);
  }
  if (id === 'dissipar') {
    aplicarEfeito(estado, ctx, alvo, construirEfeito('acelerado', { pct: 15, duracaoMs: 8000 }), alvo, null, []);
    aplicarEfeito(estado, ctx, alvo, construirEfeito('bonus_dano', { pct: 20, duracaoMs: 8000 }), alvo, null, []);
  }
  if (id === 'purificacao' || id === 'impulso') {
    aplicarEfeito(estado, ctx, aliado, construirEfeito('enraizado', { duracaoMs: 8000 }), alvo, null, []);
  }
  if (id === 'incinerar') {
    aplicarEfeito(estado, ctx, alvo, construirEfeito('queimando', { valor: 2, duracaoMs: 8000 }), ator, null, []);
  }
  if (id === 'leitura_detonar') {
    invocar(estado, ctx, ator, construirEfeito('invocar_temporario', { ref: 'esqueleto', valor: 1, duracaoMs: 8000 }), []);
    const servo = estado.entidades.find(e => e.invocacao?.donoId === ator.id);
    if (servo) posicionar(servo, alvo.x, alvo.y - 1);
  }
  if (id === 'dizimo_vital') {
    const servo = estado.entidades.find(e => e.invocacao?.donoId === ator.id);
    if (servo) posicionar(servo, ator.x - 1, ator.y + 1);
  }
  if (id === 'tiro_em_leque' || id === 'rolamento' || id === 'ceifa_de_almas') {
    posicionar(alvo, ator.x + 2, ator.y);
    mira.x = alvo.x;
    mira.y = alvo.y;
  }
  if (dreno(id)) ator.hp = Math.max(1, Math.floor(ator.hpMax / 2));
  if (id === 'armadilha_de_caca' || id === 'muralha_de_pedra' || id === 'leitura_armadilha') {
    mira.x = ator.x + 2;
    mira.y = ator.y + 1;
  }
  if (id !== 'fusao_borda') return;
  const preset = ctx.conteudo.presets.get('boneco');
  if (!preset) throw Error('Falta o boneco para testar a área de controle.');
  posicionar(alvo, mira.x, mira.y);
  for (const [nome, distancia] of [['borda', 2], ['fora', 3]] as const) {
    const e = criarInimigo(preset, nome, mira.x, mira.y - distancia, ctx.balance);
    e.controlador = 'remoto';
    e.equipe = alvo.equipe;
    e.autoAtaque = false;
    estado.entidades.push(e);
  }
}

export function avancarCondicional(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, alvo: Entidade, aliado: Entidade, id: string, t: number, eventos: EventoSimulacao[]): void {
  if (['contragolpe', 'postura_de_aparo', 'seiva_corrosiva', 'pressagio'].includes(id) && t === 24) {
    if (!iniciarAcao(estado, ctx, alvo, alvo.ataqueBasico, ator.id, eventos)) throw Error('Ataque de resposta recusado: ' + id);
  }
  if ((id === 'armadilha_de_caca' || id === 'leitura_armadilha') && t === 110) {
    const a = estado.armadilhas.find(obj => obj.habilidadeId === id && obj.donoId === ator.id);
    if (a) planejarCaminho(alvo, a, ctx, estado.tick, eventos);
  }
  if (id === 'impulso' && t === 27) planejarCaminho(aliado, { x: aliado.x + 2, y: aliado.y }, ctx, estado.tick, eventos);
  if (id === 'rastro_igneo' && t === 24) planejarCaminho(ator, { x: ator.x, y: ator.y - 3 }, ctx, estado.tick, eventos);
  if (dreno(id) && t === SEGUNDO_DRENO) {
    ator.hp = ator.hpMax;
    if (!iniciarAcao(estado, ctx, ator, id, alvo.id, eventos)) throw Error('Segundo uso recusado: ' + id);
  }
}

export function duracaoMinimaCondicional(id: string): number {
  return dreno(id) ? SEGUNDO_DRENO + 180 : id === 'armadilha_de_caca' ? 245 : 0;
}

export function quadrosCondicionais(id: string, inicio: number, liberacao: number): { tick: number; etapa: string }[] {
  if (['contragolpe', 'postura_de_aparo', 'seiva_corrosiva', 'pressagio'].includes(id)) return [
    { tick: inicio + 22, etapa: 'Guarda antes do golpe inimigo' },
    { tick: inicio + 64, etapa: 'Depois do golpe de contato' },
  ];
  if (id === 'armadilha_de_caca' || id === 'leitura_armadilha') return [{ tick: inicio + 95, etapa: 'Armada, antes de a presa entrar' }];
  if (id === 'rastro_igneo') return [{ tick: inicio + 61, etapa: 'Rastro deixado no percurso' }];
  if (id === 'impulso') return [{ tick: inicio + 63, etapa: 'Aliado livre caminhando' }];
  if (id === 'fusao_borda') return [{ tick: inicio + 7, etapa: 'Centro, limite e exterior' }];
  if (!dreno(id)) return [];
  const ateChegar = id === 'raio_vampirico' ? 23 : 0;
  const tempoAteRetorno = Math.max(0, liberacao - inicio) + ateChegar + 12;
  return [
    { tick: inicio + tempoAteRetorno, etapa: 'Primeiro uso, portador ferido' },
    { tick: inicio + SEGUNDO_DRENO + tempoAteRetorno, etapa: 'Segundo uso, portador cheio' },
  ];
}
