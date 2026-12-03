import { iniciarAcao } from '../../../src/combat/acao';
import { aplicarEfeito } from '../../../src/combat/efeitos';
import { invocar } from '../../../src/combat/efeitos-fluxo';
import { processarCompanheiros } from '../../../src/combat/companheiro';
import { trocarPara } from '../../../src/combat/feras';
import { construirEfeito } from '../../../src/combat/registro-efeitos';
import type { Celula } from '../../../src/core/comandos';
import type { ContextoSimulacao } from '../../../src/core/contexto';
import type { EstadoJogo } from '../../../src/core/estado';
import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { posicionar, type Entidade } from '../../../src/entities/entidade';
import { criarInimigo, criarJogador } from '../../../src/entities/fabrica';
import { planejarCaminho } from '../../../src/world/movimento';
import { comKit } from '../../../tests/apoio/fases';
import { prepararProvaDaArma, continuarProvaDaArma, duracaoDaProvaDaArma, momentosDaProvaDaArma } from './armas';

const dreno = (id: string) => id === 'raio_vampirico' || id === 'cura_trevas';
const SEGUNDO_DRENO = 640;
const VEUS = ['veu_da_noite', 'mortalha_funebre'];
const ARMADILHAS_COM_PRESA = ['armadilha_de_caca', 'leitura_armadilha', 'vigia', 'armadilha_fisico', 'armadilha_fogo', 'armadilha_veneno'];
const COMPANHEIROS = ['comando_sepulcral', 'mortalha_funebre', 'retorno_ao_punho', 'grito_do_falcao', 'garras_cegantes', 'presa_dupla', 'presa_dupla_falcao', 'troca_de_companheiro', 'tempestade_de_penas'];

export function prepararCondicional(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, alvo: Entidade, aliado: Entidade, id: string, mira: Celula): void {
  prepararProvaDaArma(ctx, estado, ator, alvo, id);
  if (id === 'ult_muralha_viva') {
    posicionar(aliado, ator.x - 1, ator.y);
    if (!estado.entidades.includes(aliado)) estado.entidades.push(aliado);
    if (!alvo.habilidades.includes('flecha')) alvo.habilidades.push('flecha');
    posicionar(alvo, ator.x + 4, ator.y);
  }
  if (id === 'cura_veneno') aplicarEfeito(estado, ctx, aliado, construirEfeito('envenenado', { valor: 2, duracaoMs: 8000 }), alvo, null, []);
  if (id === 'grito_psiquico') {
    posicionar(alvo, ator.x + 1, ator.y);
    alvo.emDialogo = false;
    mira.x = alvo.x; mira.y = alvo.y;
  }
  if (id === 'acelerar') {
    posicionar(aliado, ator.x, ator.y - 1);
    if (!estado.entidades.includes(aliado)) estado.entidades.push(aliado);
    const classe = ctx.conteudo.classes.get('arqueiro');
    if (!classe) throw Error('Falta o arqueiro de comparação');
    const controle = criarJogador(classe, 'fora_da_aura', ator.x, ator.y - 3, ctx.balance, 'fora_da_aura');
    estado.entidades.push(controle);
  }
  if (id === 'contencao') {
    posicionar(alvo, ator.x + 5, ator.y);
    if (!alvo.habilidades.includes('dardo_arcano')) alvo.habilidades.push('dardo_arcano');
  }
  if (COMPANHEIROS.includes(id)) {
    const servo = estado.entidades.find(e => e.invocacao?.donoId === ator.id && !e.morto);
    if (servo) posicionar(servo, ator.x + 1, ator.y - 1.4);
    if (id === 'comando_sepulcral') ator.alvoSelecionado = alvo.id;
  }
  if (VEUS.includes(id)) {
    if (!alvo.habilidades.includes('flecha')) alvo.habilidades.push('flecha');
    posicionar(alvo, ator.x + 3, ator.y);
  }
  if (id === 'afinidade_elemental') comKit(ator, [id, 'lanca_de_gelo']);
  if (id === 'vigia') {
    mira.x = ator.x + 2; mira.y = ator.y - 1;
    posicionar(alvo, mira.x, mira.y + 2);
  }
  if (id === 'retorno_ao_punho') posicionar(alvo, ator.x + 1, ator.y);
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
    const efeito = id === 'purificacao' ? construirEfeito('envenenado', {valor:2,duracaoMs:8000}) : construirEfeito('enraizado', {duracaoMs:8000});
    aplicarEfeito(estado, ctx, aliado, efeito, alvo, null, []);
  }
  if (id === 'telecinese') {
    posicionar(ator, 3, 6);
    posicionar(alvo, 5, 6);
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
    if (servo) {
      posicionar(servo, ator.x - 1, ator.y + 2);
      servo.emDialogo = true;
      posicionar(alvo, ator.x + 2, ator.y + 2);
      ator.alvoSelecionado = alvo.id;
    }
  }
  if (id === 'tiro_em_leque' || id === 'rolamento' || id === 'ceifa_de_almas') {
    posicionar(alvo, ator.x + 2, ator.y);
    mira.x = alvo.x;
    mira.y = alvo.y;
  }
  if (dreno(id)) ator.hp = Math.max(1, Math.floor(ator.hpMax / 2));
  if ((ARMADILHAS_COM_PRESA.includes(id) && id !== 'vigia') || id === 'muralha_de_pedra') {
    mira.x = ator.x + 2;
    mira.y = ator.y + 1;
    if (id !== 'muralha_de_pedra') posicionar(alvo, mira.x + 1, mira.y + 2);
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
  if (id === 'telecinese' && t === 670) {
    posicionar(ator, 7, 6);
    posicionar(alvo, 9, 6);
    if (!iniciarAcao(estado, ctx, ator, id, alvo.id, eventos)) throw Error('Telecinese recusada na prova de colisão.');
  }
  continuarProvaDaArma(ctx, estado, ator, alvo, id, t, eventos);
  if (id === 'ult_muralha_viva' && t === 24) {
    const guardas = estado.entidades.filter(e => e.invocacao?.donoId === ator.id);
    guardas.forEach((e,i) => { posicionar(e, ator.x - 1 + i, ator.y - 2); e.emDialogo = true; });
    iniciarAcao(estado, ctx, alvo, 'flecha', aliado.id, eventos);
  }
  if (id === 'ult_muralha_viva' && t === 152) {
    posicionar(alvo, aliado.x, aliado.y + 1);
    iniciarAcao(estado, ctx, alvo, alvo.ataqueBasico, aliado.id, eventos);
  }
  if (t === 2 && id === 'acelerar') {
    for (const e of estado.entidades.filter(e => e === aliado || e.id === 'fora_da_aura')) planejarCaminho(e, { x: e.x + 5, y: e.y }, ctx, estado.tick, eventos);
  }
  if (id === 'contencao' && t === 6) iniciarAcao(estado, ctx, alvo, 'dardo_arcano', ator.id, eventos);
  if (id === 'contencao' && t === 90) planejarCaminho(alvo, { x: ator.x, y: ator.y }, ctx, estado.tick, eventos);
  if (id === 'afinidade_elemental' && t === 65) iniciarAcao(estado, ctx, ator, 'lanca_de_gelo', alvo.id, eventos);
  if (id === 'desafio' && t === 660) {
    alvo.hp = Math.max(1, Math.floor(alvo.hpMax * 0.15));
    iniciarAcao(estado, ctx, ator, id, alvo.id, eventos);
  }
  if (VEUS.includes(id) && t === 34) iniciarAcao(estado, ctx, alvo, 'flecha', ator.id, eventos);
  if (id === 'retorno_ao_punho' && t === 16) iniciarAcao(estado, ctx, alvo, alvo.ataqueBasico, ator.id, eventos);
  if (id === 'mergulho' && (t === 300 || t === 600)) {
    trocarPara(estado, ator, t === 300 ? 'lobo' : 'urso', eventos);
    processarCompanheiros(estado, ctx, eventos);
    const fera = estado.entidades.find(e => e.invocacao?.donoId === ator.id && e.invocacao.companheiro && e.hp > 0);
    if (fera) posicionar(fera, ator.x + 1, ator.y - 1);
    iniciarAcao(estado, ctx, ator, id, alvo.id, eventos);
  }
  if (['contragolpe', 'postura_de_aparo', 'seiva_corrosiva', 'pressagio'].includes(id) && t === 24) {
    if (!iniciarAcao(estado, ctx, alvo, alvo.ataqueBasico, ator.id, eventos)) throw Error('Ataque de resposta recusado: ' + id);
  }
  if (ARMADILHAS_COM_PRESA.includes(id) && t === 110) {
    const a = estado.armadilhas.find(obj => obj.habilidadeId === id && obj.donoId === ator.id);
    if (a) planejarCaminho(alvo, a, ctx, estado.tick, eventos);
  }
  if (id === 'impulso' && t === 27) planejarCaminho(aliado, { x: aliado.x + 2, y: aliado.y }, ctx, estado.tick, eventos);
  if (id === 'rastro_igneo' && t === 24) planejarCaminho(ator, { x: ator.x, y: ator.y - 3 }, ctx, estado.tick, eventos);
  if (id === 'rastro_igneo' && t === 47) planejarCaminho(alvo, { x: ator.x, y: ator.y + 1 }, ctx, estado.tick, eventos);
  if (dreno(id) && t === SEGUNDO_DRENO) {
    ator.hp = ator.hpMax;
    if (!iniciarAcao(estado, ctx, ator, id, alvo.id, eventos)) throw Error('Segundo uso recusado: ' + id);
  }
}

export function duracaoMinimaCondicional(id: string): number {
  if (id === 'telecinese') return 760;
  if (dreno(id)) return SEGUNDO_DRENO + 180;
  if (id === 'desafio' || id === 'mergulho') return 730;
  if (ARMADILHAS_COM_PRESA.includes(id)) return 245;
  return duracaoDaProvaDaArma(id);
}

export function quadrosCondicionais(id: string, inicio: number, liberacao: number): { tick: number; etapa: string }[] {
  if (id === 'asas_da_aurora') return [{tick:inicio+102,etapa:'Beneficiário afastado durante a cura'}];
  if (['voo_arcano','marcha_de_guerra','disparada','acelerar'].includes(id)) return [{ tick: inicio+32, etapa: 'Durante o percurso' }, { tick: inicio+70, etapa: 'Extremidade do percurso' }, { tick: inicio+93, etapa: 'Depois do deslocamento' }];
  if (id === 'contencao') return [{tick: inicio + 30, etapa: 'Conjuração inimiga fora da guarda'}, {tick: inicio + 82, etapa: 'Círculo após a chegada do dardo'}, {tick: inicio + 138, etapa: 'Aproximação do adversário'}];
  if (['arremesso','salto_atras','chamado','troca_de_companheiro'].includes(id)) return [{ tick: inicio+6, etapa: 'Partida' }, { tick: inicio+16, etapa: 'Durante a ordem' }, { tick: inicio+110, etapa: 'Posições finais' }];
  if (id === 'afinidade_elemental') return [{ tick: inicio + 120, etapa: 'Magia glacial durante o bônus' }];
  if (id === 'desafio') return [{ tick: inicio + 659, etapa: 'Primeiro contato resolvido' }, { tick: liberacao + 666, etapa: 'Segundo contato sob o limiar' }];
  if (id === 'mergulho') return [{ tick: liberacao + 304, etapa: 'Ataque do lobo' }, { tick: liberacao + 604, etapa: 'Ataque do urso' }];
  if (VEUS.includes(id)) return [{ tick: inicio + 77, etapa: 'Flecha lançada contra o portador' }, { tick: inicio + (id === 'mortalha_funebre' ? 83 : 98), etapa: 'Após a chegada da flecha' }];
  if (id === 'retorno_ao_punho') return [{ tick: inicio + 56, etapa: 'Contato inimigo na janela de proteção' }];
  if (id === 'orbe_instavel') return [{ tick: liberacao - 6, etapa: 'Últimos instantes de preparo' }, { tick: liberacao + 13, etapa: 'Instante da contração' }];
  if (['garras_cegantes', 'grito_do_falcao', 'presa_dupla', 'presa_dupla_falcao'].includes(id)) return [{ tick: Math.max(inicio, liberacao - 4), etapa: 'Aproximação lateral' }, { tick: liberacao + 21, etapa: 'Saída após o contato' }];
  if (id === 'tempestade_de_penas' || id === 'comando_sepulcral') return [{ tick: liberacao + 27, etapa: 'Posição dos invocados depois da ordem' }];
  if (['contragolpe', 'postura_de_aparo', 'seiva_corrosiva', 'pressagio'].includes(id)) return [
    { tick: inicio + 22, etapa: 'Guarda antes do golpe inimigo' },
    { tick: inicio + 64, etapa: 'Depois do golpe de contato' },
  ];
  if (ARMADILHAS_COM_PRESA.includes(id)) return [{ tick: inicio + 95, etapa: 'Armada, antes de a presa entrar' }];
  if (id === 'rastro_igneo') return [{ tick: inicio + 61, etapa: 'Rastro deixado no percurso' }];
  if (id === 'impulso') return [{ tick: inicio + 63, etapa: 'Aliado livre caminhando' }];
  if (id === 'fusao_borda') return [{ tick: inicio + 7, etapa: 'Centro, limite e exterior' }];
  if (!dreno(id)) return momentosDaProvaDaArma(id, inicio, liberacao);
  const ateChegar = id === 'raio_vampirico' ? 23 : 0;
  const tempoAteRetorno = Math.max(0, liberacao - inicio) + ateChegar + 12;
  return [
    { tick: inicio + tempoAteRetorno, etapa: 'Primeiro uso, portador ferido' },
    { tick: inicio + SEGUNDO_DRENO + tempoAteRetorno, etapa: 'Segundo uso, portador cheio' },
  ];
}
