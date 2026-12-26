import { monstroDoErmo } from './magias-fogueira';
import { raioDoAcampamento } from './acampamento-party';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo, ObjetoNoMundo } from '../core/estado';
import { posicionar, vivo, type Entidade } from '../entities/entidade';
import { atacarPeloSelo } from './ataques-de-selo';
import { construirEfeito } from '../combat/registro-efeitos';
import { planejarCaminho } from '../world/movimento';
import { fogoAceso } from '../world/fogo-aceso';
import type { AcampamentoDaFicha } from './acampamento-sala';
import { diaDoCiclo } from './ciclo';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { anotarDeslocamento, aplicarEfeito, multiplicadorCuraRecebida } from '../combat/efeitos';
import { invalidarVizinhanca } from '../entities/vizinhanca';
import { celulaLivrePara } from '../world/colisao';
import { passavel } from '../world/fase';
import { emPassagem } from '../world/passagem';
import { emRefugio } from '../world/refugio';
import { temTronco } from '../world/troncos';
import { donoDoAcampamento } from './acampamento';
import { CIRCULO_DO_DIA, SELOS, acampamentoBarra, aliadoDoEscudo, escudoBarra, protege, seloAtual, type SeloAtivo } from './selos';

import type { RegiaoDoMundo } from './reino';
import { aleatorio, escolher, criarRng, hashTexto, inteiro } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { novoObjeto } from '../world/objeto-novo';

import { largarDropDoSelo, limparDropsAusentes, lootDaIncursao } from './loot-de-selo';
import { registrarGolpeNoAcampamento } from './painel-acampamentos';
import { pvpEm } from '../modos/regras-por-zona';
import { ALCANCE_DA_FOGUEIRA, chanceDeAfastar, recuaDaFogueira } from './repulsao-fogueira';

import { atualizarEspalhados } from './saque-compartilhado';
import { saquear, type Resgate, type RedeSaque } from './resgate-saque';

type RegrasDoSaque = Pick<ContextoSimulacao, 'conteudo' | 'balance'>;

function atualizarCirculo(a: AcampamentoDaFicha, agora: number, ctx: RegrasDoSaque): void {
  const dia = diaDoCiclo(agora, ctx.balance.mundo.ciclo);
  if (a.dia !== dia) { a.dia = dia; a.circulo = CIRCULO_DO_DIA + (a.grau ?? 0); }
}

/** D-218: `agora` anota o golpe na investida do acampamento (o painel Acampamentos mostra o ataque e a projeção). */
export function atingirDefesa(a: AcampamentoDaFicha, selo: SeloAtivo | undefined, nivel: number, jogador = false, agora?: number, reducaoPct = 0): boolean {
  const fator = jogador ? 0.5 : 1 - reducaoPct / 100;
  if ((a.circulo ?? 0) > 0) {
    const desgaste = Math.min(3, Math.max(1, Math.ceil(nivel / 8)));
    const antes = a.circulo ?? 0;
    a.circulo = Math.max(0, antes - desgaste * fator);
    if (agora !== undefined) registrarGolpeNoAcampamento(a, agora, antes - a.circulo);
    return true;
  }
  if (!selo || selo.vida <= 0) return false;
  const regra = SELOS[selo.tipo];
  // Cada quarto do nível protegido acrescenta 0,25 de desgaste ao neutro ou 0,5 ao elemental.
  const faixa = Math.max(1, Math.ceil(4 * nivel / regra.nivel));
  const desgaste = faixa * (regra.modo === 'neutra' ? 0.25 : 0.5);
  const antes = selo.vida;
  selo.vida = Math.max(0, selo.vida - desgaste * fator);
  if (agora !== undefined) registrarGolpeNoAcampamento(a, agora, antes - selo.vida);
  return true;
}

// Cada janela pertence ao relógio do mundo. Restaurar a mesma ficha não sorteia outra incursão.
export function simularAusencia(a: AcampamentoDaFicha, agora: number, dono: string, regiao: RegiaoDoMundo, ctx: ContextoSimulacao | (RegrasDoSaque & { contextoDosDrops: () => ContextoSimulacao }), ponto = { x: a.x, y: a.y }, resgates: Resgate[] = [], rede?: RedeSaque): void {
  if (a.mesclado) { a.simuladoAteMs = Math.max(agora, a.simuladoAteMs ?? 0); return; }
  const inicio = a.simuladoAteMs ?? agora;
  if (inicio > agora) return;
  seloAtual(a, inicio);
  const intervalo = 5 * 60000;
  const candidatos = regiao.inimigos.length ? regiao.inimigos : ctx.balance.mundo.noite.presetsDaMata;
  for (let t = (Math.floor(inicio / intervalo) + 1) * intervalo; t <= agora && candidatos.length; t += intervalo) {
    if (a.ateMs <= t && !a.caixa.itens.length && !a.compartilhado?.bau.itens.length && !a.caixa.ouro && !a.compartilhado?.bau.ouro && !a.compartilhado?.mesclados?.length) break;
    const rng = criarRng(hashTexto(`${dono}/${a.regiao}/${a.x}/${a.y}/${t}`));
    const magia = a.acesoAteMs > t ? a.magiaFogueira : undefined;
    const chance = magia === 'atrair' ? 100 : a.acesoAteMs > t ? 80 : 35;
    if (inteiro(rng, 1, 100) > chance) continue;
    const preset = ctx.conteudo.presets.get(escolher(rng, candidatos));
    if (!preset) continue;
    const nivel = inteiro(rng, ...regiao.nivel);
    if (a.acesoAteMs > t && aleatorio(rng) * 100 < chanceDeAfastar(a.nivelFogueira ?? 1, nivel, magia)) continue;
    atualizarCirculo(a, t, ctx);
    let atual = seloAtual(a, t);
    let hp = preset.hpBase;
    for (let golpe = 0; golpe < 18; golpe++) {
      const selo = atual && protege(atual.tipo, nivel) ? atual : undefined;
      const regra = selo && SELOS[selo.tipo];
      const elemento = regra?.elemento;
      const efeito = elemento && ctx.conteudo.elementos.get(elemento)?.estado;
      const aplicaEstado = efeito && !preset.imunidades.includes(elemento === 'psiquico' && regra.modo === 'efeito' ? 'confuso' : efeito.tipo);
      let dano = regra?.modo === 'ataque' ? 12 : 0;
      if (aplicaEstado && golpe > 0 && (elemento === 'fogo' || elemento === 'veneno')) {
        const camadas = elemento === 'veneno' ? Math.min(golpe, ctx.balance.elementosFerem.camadasMax.envenenado ?? 1) : 1;
        dano += efeito.valor * camadas;
      }
      if (elemento && dano) {
        hp -= Math.round(dano * (1 - (preset.resistencias[elemento] ?? 0) / 100));
        if (hp <= 0) {
          const anterior = a.xpAusente;
          const acumulado = anterior && anterior.instante + ctx.balance.xp.orbe.prazoMs > t ? anterior.valor : 0;
          lootDaIncursao(a, 'contextoDosDrops' in ctx ? ctx.contextoDosDrops() : ctx, ponto, preset, nivel, t, dono);
          a.xpAusente = { instante: t, valor: acumulado + Math.max(1, preset.xp) };
          break;
        }
      }
      if (regra?.modo === 'efeito' && (elemento === 'psiquico' || elemento === 'terra' || elemento === 'gelo' || elemento === 'vento') && golpe % 2 === 1
        && aplicaEstado) continue;
      const reducao = magia === 'enfraquecer' && a.acesoAteMs > t ? ctx.balance.mundo.acampamento.magias.fraquezaPct : 0;
      if (!atingirDefesa(a, selo, nivel, false, undefined, reducao)) {
        if (a.acesoAteMs > t) { a.acesoAteMs = t; continue; }
        if (saquear(a, t, ctx.conteudo, preset.id, nivel, resgates, rede)) a.ateMs = Math.max(a.ateMs, t + ctx.balance.mundo.acampamento.duraMin * 60000);
        break;
      }
      if (selo?.vida === 0) atual = seloAtual(a, t);
    }
  }
  limparDropsAusentes(a, agora);
  if (a.espalhados) a.espalhados = a.espalhados.filter(d => d.ate > agora && d.qtd > 0);
  if (a.xpAusente && a.xpAusente.instante + ctx.balance.xp.orbe.prazoMs <= agora) delete a.xpAusente;
  atualizarCirculo(a, agora, ctx);
  seloAtual(a, agora);
  a.simuladoAteMs = agora;
}

/** A célula livre mais perto de `e` logo além da borda da barreira. */
function foraDaBarreira(estado: EstadoJogo, ctx: ContextoSimulacao, fogo: ObjetoNoMundo, raio: number, e: Entidade): { x: number; y: number } | null {
  const alcance = Math.ceil(raio) + 4;
  let melhor: { x: number; y: number } | null = null, menor = Infinity;
  for (let dy = -alcance; dy <= alcance; dy++) for (let dx = -alcance; dx <= alcance; dx++) {
    const x = fogo.x + dx, y = fogo.y + dy, d = Math.hypot(x - e.px, y - e.py);
    if (d >= menor || Math.hypot(dx, dy) < raio || !passavel(ctx.fase, x, y) || temTronco(ctx.fase, x, y) || emRefugio(ctx.fase, x, y) || emPassagem(ctx.fase, x, y)
      || acampamentoBarra(estado, e, x, y) || !celulaLivrePara(e, x, y, estado.entidades, ctx.balance.colisao)) continue;
    melhor = { x, y };
    menor = d;
  }
  return melhor;
}

/**
 * 23/12/2026 (D-234): a barreira só segurava quem viesse de fora. O monstro que ela barra e que já estava dentro quando
 * ela se ergueu (a sala refeita sobre a origem dele, o círculo que renova, o selo novo, a barraca que alarga) é posto
 * para fora. A árvore que dorme fica: é parte do lugar.
 */
function porParaFora(estado: EstadoJogo, ctx: ContextoSimulacao, fogo: ObjetoNoMundo, raio: number, saida: EventoSimulacao[]): void {
  for (const e of estado.entidades) {
    if (Math.hypot(e.px - fogo.x, e.py - fogo.y) >= raio || !vivo(e) || e.emDialogo || e.quedaPortal || e.arvore?.modo === 'dormindo'
      || !monstroDoErmo(e, ctx) || !escudoBarra(estado, fogo, e)) continue;
    const lugar = foraDaBarreira(estado, ctx, fogo, raio, e);
    if (!lugar) continue;
    const { x, y } = e;
    posicionar(e, lugar.x, lugar.y);
    invalidarVizinhanca(estado);
    fogo.impactoRunicoTick = estado.tick;
    anotarDeslocamento(saida, estado.tick, e, x, y, { id: 'selo:' + fogo.objetoId, x: fogo.x, y: fogo.y }, 'empurrao');
  }
}

/** D-218: `aliados` são as chaves dos outros personagens da conta do dono (aliados sem precisar de party). */
export function defenderAcampamento(estado: EstadoJogo, ctx: ContextoSimulacao, fogo: ObjetoNoMundo, a: AcampamentoDaFicha, agora: number, saida: EventoSimulacao[] = [], grupoDoDono?: string | null, aliados: readonly string[] = [], resgates: Resgate[] = [], rede?: RedeSaque): void {
  atualizarCirculo(a, agora, ctx);
  let atual = seloAtual(a, agora);
  a.simuladoAteMs = Math.max(a.simuladoAteMs ?? agora, agora);
  if (a.dropsNoChao) {
    a.dropsNoChao = a.dropsNoChao.filter(drop => !largarDropDoSelo(estado, ctx, fogo, drop, agora, saida));
    if (!a.dropsNoChao.length) delete a.dropsNoChao;
  }
  if (a.xpAusente) {
    const idade = agora - a.xpAusente.instante;
    if (idade < ctx.balance.xp.orbe.prazoMs) {
      estado.objetos.push(novoObjeto(`d:${estado.proximoId++}`, 'orbe_xp', fogo.x, fogo.y, {
        valor: a.xpAusente.valor, largadoTick: estado.tick - ticksDe(idade),
      }));
    }
    delete a.xpAusente;
  }
  if (atual?.tipo === 'santuario' || atual?.tipo === 'eclipse') {
    const dono = donoDoAcampamento(fogo);
    const jogadores = estado.entidades.filter(e => e.controlador !== 'ia');
    const proprietario = jogadores.find(e => (e.bolsa?.personagemId || e.id) === dono);
    const grupo = grupoDoDono === undefined ? proprietario?.grupo : grupoDoDono;
    const doLado = new Set(jogadores.filter(e => e === proprietario || (grupo && e.grupo === grupo) || aliados.includes(e.bolsa?.personagemId || e.id)).map(e => e.id));
    for (const aliado of estado.entidades) {
      if (!doLado.has(aliado.invocacao?.donoId ?? aliado.criatura?.donoId ?? aliado.id) || !vivo(aliado)) continue;
      if (Math.hypot(aliado.px - fogo.x, aliado.py - fogo.y) > (atual.tipo === 'santuario' ? 10 : 6)) continue;
      if (atual.tipo === 'eclipse') {
        aplicarEfeito(estado, ctx, aliado, construirEfeito('bonus_dano', { duracaoMs: 1100, pct: 25 }), { id: 'selo:' + fogo.objetoId, x: fogo.x, y: fogo.y }, null, saida);
        continue;
      }
      if (aliado.hp >= aliado.hpMax) continue;
      const cura = Math.round(12 * multiplicadorCuraRecebida(aliado, estado.tick));
      if (cura <= 0) continue;
      aliado.hp = Math.min(aliado.hpMax, aliado.hp + cura);
      saida.push({ t: 'pulsoDeSelo', efeito: 'cura', tick: estado.tick, alvoId: aliado.id, x: aliado.px, y: aliado.py, origem: { x: fogo.x, y: fogo.y } });
    }
  }
  fogo.nivelFogueira = a.nivelFogueira ?? fogo.nivelFogueira ?? 1;
  const limite = raioDoAcampamento(a, ctx.balance.mundo.acampamento.party);
  const regras = ctx.balance.mundo.acampamento.magias;
  const raioApagado = Math.max(limite + 1, 6);
  const raioAceso = Math.max(raioApagado, fogo.magiaFogueira === 'atrair' ? regras.raioAtracao : ALCANCE_DA_FOGUEIRA);
  for (const e of estado.entidades) {
    if (!vivo(e) || e.invocacao || e.criatura?.donoId) continue;
    const jogador = e.controlador !== 'ia';
    // D-218: entre jogadores, o acampamento só revida (e só é atacado) onde há PvP.
    if (jogador && (!pvpEm(ctx.modo, fogo) || !e.agressaoAcampamento || e.agressaoAcampamento.objetoId !== fogo.objetoId || estado.tick - e.agressaoAcampamento.tick > ticksDe(2000) || aliadoDoEscudo(estado, fogo, e))) continue;
    const d = Math.hypot(e.px - fogo.x, e.py - fogo.y);
    // Uma criatura anterior pode ter apagado o fogo neste mesmo pulso.
    const aceso = fogoAceso(fogo, estado.tick);
    if (d > (aceso ? raioAceso : raioApagado) || (!jogador && !monstroDoErmo(e, ctx))) continue;
    const magia = aceso ? fogo.magiaFogueira : undefined;
    const enfraquece = !jogador && magia === 'enfraquecer' && d <= ALCANCE_DA_FOGUEIRA;
    if (enfraquece) {
      aplicarEfeito(estado, ctx, e, construirEfeito('definhando', { duracaoMs: 1100, pct: regras.fraquezaPct }),
        { id: 'fogo:' + fogo.objetoId, x: fogo.x, y: fogo.y }, null, saida, false);
    }
    const selo = atual && atual.vida > 0 && (jogador || protege(atual.tipo, e.nivel)) ? atual : undefined;
    const elemento = selo && SELOS[selo.tipo].elemento;
    if (d <= 6 && selo && elemento) {
      if (SELOS[selo.tipo].modo === 'ataque') {
        fogo.ataqueRunicoTick = estado.tick;
        atacarPeloSelo(estado, ctx, fogo, e, elemento, saida);
        if (!e.hp) continue;
      } else if (elemento !== 'sagrado' && elemento !== 'trevas' && elemento !== 'raio') {
        const efeito = elemento === 'psiquico' ? construirEfeito('confuso') : ctx.conteudo.elementos.get(elemento)?.estado;
        if (efeito) {
          const origem = { id: 'selo:' + fogo.objetoId, x: fogo.x, y: fogo.y };
          const frio = elemento === 'gelo' && e.efeitos.find(f => f.tipo === 'resfriado' && f.origemId === origem.id && f.ateTick > estado.tick);
          if (frio) frio.ateTick = estado.tick + ticksDe(1050);
          else aplicarEfeito(estado, ctx, e, { ...efeito, duracaoMs: elemento === 'gelo' ? 1050 : efeito.duracaoMs }, origem, null, saida);
        }
      }
    }
    if (jogador || recuaDaFogueira(e, fogo, estado.tick)) continue;
    if (d <= limite + 1 && atingirDefesa(a, selo, e.nivel, false, agora, enfraquece ? regras.fraquezaPct : 0)) {
      fogo.impactoRunicoTick = estado.tick;
      const borda = Math.min(limite, d * 0.95) / Math.max(d, 0.01);
      saida.push({ t: 'investidaNoEscudo', tick: estado.tick, fonteId: e.id,
        x: fogo.x + (e.px - fogo.x) * borda, y: fogo.y + (e.py - fogo.y) * borda, ...(elemento && { elemento }) });
      e.caminho = [];
      e.waypoints = [];
      if (selo?.vida === 0) atual = seloAtual(a, agora);
      continue;
    }
    if (d <= 2 && aceso) {
      fogo.valor = -1;
      a.acesoAteMs = Math.max(1, agora);
      registrarGolpeNoAcampamento(a, agora, 0); // D-218: o fogo apagado também é ataque
      continue;
    }
    const temSaque = a.caixa.itens.length || a.caixa.ouro || a.compartilhado?.bau.itens.length || a.compartilhado?.bau.ouro || a.compartilhado?.mesclados?.length;
    if (d <= 2 && temSaque && saquear(a, agora, ctx.conteudo, e.preset, e.nivel, resgates, rede)) {
      a.ateMs = Math.max(a.ateMs, agora + ctx.balance.mundo.acampamento.duraMin * 60000);
      registrarGolpeNoAcampamento(a, agora, 0);
    }
    else if (d > 2 && !e.ia?.alvoId && (temSaque || aceso || selo || a.circulo)) {
      // O canto redireciona até patrulhas em curso, sem refazer a rota de quem já vem ao fogo.
      const destino = e.caminho.at(-1) ?? e.waypoints.at(-1);
      if (!destino || (magia === 'atrair' && (destino.x !== fogo.x || destino.y !== fogo.y))) planejarCaminho(e, fogo, ctx, estado.tick, []);
    }

  }
  fogo.protecao = { grupo: grupoDoDono === undefined ? estado.entidades.find(e => e.bolsa?.personagemId === donoDoAcampamento(fogo))?.grupo ?? null : grupoDoDono, circulo: (a.circulo ?? 0) > 0, selos: atual && atual.vida > 0 ? [atual.tipo] : [], raio: limite, ...(aliados.length && { aliados: [...aliados] }) };
  atualizarEspalhados(estado, ctx, fogo, a, agora, saida);
  porParaFora(estado, ctx, fogo, limite, saida);
}
