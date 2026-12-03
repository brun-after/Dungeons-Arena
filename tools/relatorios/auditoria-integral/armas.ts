import { iniciarAcao } from '../../../src/combat/acao';
import type { ContextoSimulacao } from '../../../src/core/contexto';
import type { EstadoJogo } from '../../../src/core/estado';
import type { EventoSimulacao } from '../../../src/core/eventos-simulacao';
import { posicionar, type Entidade } from '../../../src/entities/entidade';
import { criarInimigo } from '../../../src/entities/fabrica';
import { planejarCaminho } from '../../../src/world/movimento';

const CICLO = ['basico_montante', 'basico_orbital'];
const LINHA = ['basico_lanca', 'basico_besta', 'basico_estelar'];
const SALTO = ['basico_chakram', 'basico_praga', 'basico_tomo'];
const MOVEL = ['basico_elfico', 'basico_machadinha', 'basico_espectro', 'solo_amaldicoado'];

export function prepararProvaDaArma(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, alvo: Entidade, id: string): void {
  const presa = (x: number, y: number, nome: string) => {
    const def = ctx.conteudo.presets.get('boneco');
    if (!def) throw Error('Preset boneco ausente na prova da arma');
    const e = criarInimigo(def, nome, x, y, ctx.balance);
    e.controlador = 'remoto'; e.equipe = alvo.equipe; e.autoAtaque = false; e.hp = e.hpMax = 2000;
    estado.entidades.push(e);
    return e;
  };
  if (LINHA.includes(id) || id === 'basico_arco') presa(alvo.x - 1, alvo.y, 'presa_no_caminho');
  if (SALTO.includes(id) || id === 'basico_cajado' || id === 'basico_foice' || id === 'basico_machado') presa(alvo.x, alvo.y - 1, 'presa_lateral');
  if (id === 'basico_montante') presa(ator.x - 1, ator.y, 'presa_as_costas');
  if (id === 'basico_colheita') {
    posicionar(ator,3,6);
    posicionar(alvo,8,6);
    // O segundo ou terceiro pulso alcança a vítima de IA. O conjurador sai dos seis
    // quadrados de colheita da passiva para que o renascimento prove a propriedade da arma.
    const preset = ctx.conteudo.presets.get('goblin');
    if (!preset) throw Error('Falta a criatura da colheita.');
    const ferida = criarInimigo(preset,'presa_ferida',9,8,ctx.balance);
    ferida.hp=1; ferida.emDialogo=true; ferida.autoAtaque=false;
    estado.entidades.push(ferida);
    presa(8,5,'presa_que_sai').hp = 1;
  }
  if (id === 'basico_arcoguerra') presa(alvo.x + 2, alvo.y + 1, 'presa_lateral');
  if (id === 'basico_chifre' || id === 'basico_adaga') {
    posicionar(ator, 8, 6);
    posicionar(alvo, 8, 8);
  }
  if (id === 'basico_arcocaca') {
    posicionar(ator, 7, 6);
    posicionar(alvo, 10, 6);
  }
  if (['basico_falcoeiro','basico_arpeu','basico_shuriken','bumerangue'].includes(id)) {
    const fera = estado.entidades.find(e => e.invocacao?.companheiro && e.invocacao.donoId === ator.id);
    if (fera) posicionar(fera, ator.x+1, ator.y - 2);
    posicionar(alvo, ator.x+5,ator.y);
  }
  if (id === 'basico_arcocaca') alvo.controlador = 'remoto';
  if (id === 'basico_sanguineo') ator.hp = Math.round(ator.hpMax / 2);
}

export function continuarProvaDaArma(ctx: ContextoSimulacao, estado: EstadoJogo, ator: Entidade, alvo: Entidade, id: string, t: number, eventos: EventoSimulacao[]): void {
  if (id === 'basico_colheita') {
    if (t===0) {
      const sai=estado.entidades.find(e=>e.id==='presa_que_sai');
      if (sai) planejarCaminho(sai,{x:8,y:3},ctx,estado.tick,eventos);
    }
    if (t===32) planejarCaminho(ator,{x:1,y:6},ctx,estado.tick,eventos);
    if (t===48) {
      const entra=estado.entidades.find(e=>e.id==='presa_ferida');
      if (entra) planejarCaminho(entra,{x:9,y:7},ctx,estado.tick,eventos);
    }
  }
  if (CICLO.includes(id) && (t === 130 || t === 260)) iniciarAcao(estado, ctx, ator, id, alvo.id, eventos);
  if (id === 'basico_rapieira' && t === 105) iniciarAcao(estado, ctx, alvo, alvo.ataqueBasico, ator.id, eventos);
  if (id === 'basico_rapieira' && t === 150) iniciarAcao(estado, ctx, ator, id, alvo.id, eventos);
  if (MOVEL.includes(id) && t === 38) planejarCaminho(alvo, { x: alvo.x, y: alvo.y - 3 }, ctx, estado.tick, eventos);
  if (id === 'bumerangue' && t === 32) planejarCaminho(ator, { x: ator.x, y: ator.y + 2 }, ctx, estado.tick, eventos);
  if (id === 'basico_arcocaca' && (t === 76 || t === 140)) planejarCaminho(alvo, { x: alvo.x, y: alvo.y - 2 }, ctx, estado.tick, eventos);
}

export function duracaoDaProvaDaArma(id: string): number {
  return CICLO.includes(id) ? 380 : id === 'basico_rapieira' ? 230 : 0;
}

export function quadrosDoEventoDeArma(id: string, ev: EventoSimulacao): { tick: number; etapa: string }[] {
  if (id === 'basico_colheita') {
    if (ev.t === 'morreu' && ev.id === 'presa_ferida') return [{tick:ev.tick+2,etapa:'Morte no segundo pulso'}];
    if (ev.t === 'invocou') return [{tick:ev.tick+11,etapa:'Reanimado erguido perto do dono'}];
  }
  if (id === 'basico_arpeu' && ev.t === 'deslocado' && ev.causa === 'puxao') return [
    {tick:ev.tick-4,etapa:'Gancho se aproxima da presa'}, {tick:ev.tick+8,etapa:'Presa puxada na volta do arpéu'},
  ];
  if (id === 'basico_falcoeiro' && ev.t === 'impacto' && ev.habilidadeId === id && ev.indice === 1) {
    return [{tick:ev.tick-3,etapa:'Início da volta à ave'}, {tick:ev.tick-1,etapa:'Lâmina sobe ao corpo do falcão'}, {tick:ev.tick+3,etapa:'Golpe adicional do falcão'}];
  }
  if (id === 'bumerangue' && ev.t === 'impacto' && ev.habilidadeId === id) {
    return [{tick:ev.tick-6,etapa:'Arremesso do osso'}, {tick:ev.tick+9,etapa:'Osso volta à mão em movimento'}];
  }
  return [];
}

export function momentosDaProvaDaArma(id: string, inicio: number, liberacao: number): { tick: number; etapa: string }[] {
  if (id === 'basico_arco') return [{tick:liberacao+2,etapa:'Subida da flecha'}, {tick:liberacao+7,etapa:'Acima da presa intermediária'}, {tick:liberacao+11,etapa:'Descida junto ao segundo boneco'}];
  if (id === 'basico_shuriken') return [{tick:liberacao+29,etapa:'Estrela ao lado da vítima'}, {tick:liberacao+35,etapa:'Órbita no lado oposto'}, {tick:liberacao+106,etapa:'Mão depois da volta'}];
  if (id === 'basico_colheita') return [{tick:liberacao+5,etapa:'Uma presa deixou o primeiro pulso'}, {tick:liberacao+68,etapa:'Vítima colhida, controle fora do solo'}];
  if (CICLO.includes(id)) return [{ tick: liberacao + 135, etapa: 'Segundo uso da arma' }, { tick: liberacao + 265, etapa: 'Terceiro uso da arma' }];
  if (id === 'basico_rapieira') return [{ tick: inicio + 148, etapa: 'Janela de resposta' }, { tick: liberacao + 155, etapa: 'Estocada de resposta' }];
  if (id === 'basico_arcocaca') return [{ tick: inicio + 92, etapa: 'Presa cravada na parede' }, { tick: inicio + 164, etapa: 'Marcha após soltar a flecha' }];
  if (MOVEL.includes(id) || id === 'bumerangue') return [{ tick: inicio + 68, etapa: 'Deslocamento durante o ataque' }];
  return [];
}
