// A região do Mundo montada na página, sem servidor (09/12/2026, D-220: saiu de bench/mundo-local.ts). 12/12/2026: o
// protótipo (bench/mundo-3d.ts) saiu, com o mundo 3D já no jogo; a cena 2D e a 3D usam a mesma geração, o mesmo
// jogador, a mesma simulação e o mesmo passeio: só quem desenha muda.

import { conteudoOficial, modoPorId, type Conteudo } from '../core/conteudo';
import type { Comando, ComandoDoTick } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { simular, type EventoSimulacao } from '../core/simulacao';
import { ticksDe } from '../core/tempo';
import type { Entidade } from '../entities/entidade';
import { criarInimigo, criarJogador } from '../entities/fabrica';
import { catalogoDeGeracao } from '../world/gerador';
import { lerLugar, montarLugar } from '../mundo/lugares';
import { reinoDoConteudo } from '../mundo/reino';
import { passavel } from '../world/fase';
import { ensaioDoArqueiro } from './ensaio-arqueiro';
import { ensaioDaChegada } from './ensaio-chegada';
import { ensaioDoArtifice } from './ensaio-artifice';
import { ensaioDoDruida } from './ensaio-druida';
import { ensaioDoGuerreiro } from './ensaio-guerreiro';
import { ensaioDeSkills } from './ensaio-skills';

export interface MundoLocal {
  regiao: string;
  classeId: string;
  ctx: ContextoSimulacao;
  estado: EstadoJogo;
  jogador: Entidade;
  fila: Comando[];
  /** Um passo da simulação (com os comandos da fila e o passeio, se pedido); os eventos saem em `aoEvento`. */
  passo: (dtMs: number, aoEvento: (ev: EventoSimulacao) => void) => void;
}

/** Raio (células) e velocidade (células/s) do passeio: uma volta em torno do ponto de partida. */
const RAIO_PASSEIO = 9;
const VEL_PASSEIO = 3.5;

/**
 * Monta a região de `?regiao=` (ou o lugar de `&lugar=`) com o jogador no ponto pedido; `&tocha=1` acende a tocha e
 * `&passeio=1` faz o jogador dar voltas em torno da partida (a câmera passa por chão e cenário novos), sem colisão,
 * como a rota de bench/mundo-rota.ts. Null se a região não existe.
 */
export function prepararMundoLocal(params: URLSearchParams): MundoLocal | null {
  const conteudo = conteudoOficial();
  const reino = reinoDoConteudo(conteudo);
  const id = params.get('regiao') ?? 'vila_do_centro';
  const regiao = reino.regioes.find((r) => r.id === id) ?? reino.regioes[0];
  if (!regiao) return null;
  const pedido = lerLugar(reino, params.get('lugar'));
  const { ctx, estado } = montarLugar(conteudo, reino, pedido && pedido.tipo !== 'mundo' ? pedido : { tipo: 'regiao', regiao }, modoPorId(conteudo, 'mundo'));
  const classe = conteudo.classes.get(params.get('classe') ?? 'guerreiro') ?? [...conteudo.classes.values()][0];
  if (!classe) return null;
  const chegada = ctx.fase.spawns[0] ?? { x: 2, y: 2 };
  let x = Number(params.get('x') ?? chegada.x);
  let y = Number(params.get('y') ?? chegada.y);
  // O ponto pedido pode cair na rocha ou na água: o chão andável mais perto.
  if (!passavel(ctx.fase, x, y)) {
    let melhor = chegada;
    let dist = Infinity;
    for (let j = 0; j < ctx.fase.altura; j++) for (let i = 0; i < ctx.fase.largura; i++) {
      const d = Math.hypot(i - x, j - y);
      if (d < dist && passavel(ctx.fase, i, j)) {
        dist = d;
        melhor = { x: i, y: j };
      }
    }
    ({ x, y } = melhor);
  }
  const jogador = criarJogador(classe, 'local', x, y, ctx.balance);
  // Marco 43 (D-177): `&tocha=1` acende a tocha (para ver a tocha portada e a luz dela sem o item).
  if (params.get('tocha') === '1') jogador.efeitos.push({ tipo: 'tocha', ateTick: 10_000_000, origemId: jogador.id, valor: 0, pct: 0, proximoTick: 0, interno: null, ref: null, inicioTick: 0, acumulos: 1 });
  estado.entidades.push(jogador);
  // 10/12/2026 (D-221): `&monstros=N` põe N monstros comuns (parados: controlador remoto sem comandos) em volta da partida: a cena cheia.
  const comuns = catalogoDeGeracao(conteudo, []).comuns;
  const n = Math.min(200, Math.max(0, Number(params.get('monstros') ?? 0)));
  for (let i = 0, tentativa = 0; i < n && tentativa < n * 20; tentativa++) {
    const a = tentativa * 2.39996;
    const r = 2 + Math.sqrt(tentativa) * 0.9;
    const mx = Math.round(x + Math.cos(a) * r);
    const my = Math.round(y + Math.sin(a) * r);
    const preset = conteudo.presets.get(comuns[i % comuns.length] ?? 'goblin');
    if (!preset || !passavel(ctx.fase, mx, my)) continue;
    const m = criarInimigo(preset, `bench-monstro-${i}`, mx, my, ctx.balance, { nivel: 3 });
    m.controlador = 'remoto'; // sem comandos: ficam parados (a medida é do desenho, não do combate)
    estado.entidades.push(m);
    i++;
  }
  // 24/12/2026 (D-243): `&chefes=sino_haldora,sino_vaelthor` põe essas criaturas, paradas, em filas de cinco (de lado na
  // tela) em volta do jogador, para conferir o modelo na luz e na escala do jogo. `&nivel=N` dá o nível delas (o porte dos
  // dragões muda com ele) e `&vao=N`, as células entre uma e outra (D-256).
  const nivelDosChefes = Math.min(100, Math.max(1, Number(params.get('nivel')) || 3)), vao = Math.min(8, Math.max(2, Number(params.get('vao')) || 2));
  for (const [i, idChefe] of (params.get('chefes') ?? '').split(',').filter(Boolean).slice(0, 12).entries()) {
    const preset = conteudo.presets.get(idChefe);
    if (!preset) continue;
    const fundo = Math.floor(i / 5) * 4 - 3;
    const m = criarInimigo(preset, `bench-chefe-${i}`, Math.round(x) + (i % 5 - 2) * vao + fundo, Math.round(y) - (i % 5 - 2) * vao + fundo, ctx.balance, { nivel: nivelDosChefes });
    m.controlador = 'remoto';
    estado.entidades.push(m);
  }
  const saidas = params.get('desconexao') === '1' ? ensaioDaDesconexao(estado, ctx, conteudo, x, y) : null;
  const chegadas = ensaioDaChegada(estado, ctx, conteudo, jogador, params); // D-240: `&chega=mago,necromante`
  const artifice = ensaioDoArtifice(estado, ctx, conteudo, jogador, params); // Marco 63 (D-239)
  const arqueiro = ensaioDoArqueiro(estado, ctx, conteudo, jogador, params); // 26/12/2026 (D-251)
  const druida = arqueiro ? null : ensaioDoDruida(estado, ctx, conteudo, jogador, params); // 26/12/2026 (D-248): os dois leem `armas`
  const guerreiro = ensaioDoGuerreiro(estado, ctx, conteudo, jogador, params); // 26/12/2026 (D-254)
  const skills = ensaioDeSkills(estado, ctx, conteudo, jogador, params); // 26/12/2026 (D-255): `&ensaia=lanca_errante`
  const fila: Comando[] = [];
  const passeio = params.get('passeio') === '1';
  const centro = { x: Math.min(ctx.fase.largura - RAIO_PASSEIO - 2, Math.max(RAIO_PASSEIO + 2, x)), y: Math.min(ctx.fase.altura - RAIO_PASSEIO - 2, Math.max(RAIO_PASSEIO + 2, y)) };
  let angulo = 0;
  const eventos: EventoSimulacao[] = [];
  return {
    regiao: regiao.id,
    classeId: classe.id,
    ctx,
    estado,
    jogador,
    fila,
    passo: (dtMs, aoEvento) => {
      eventos.length = 0;
      if (arqueiro?.parado() || guerreiro?.parado() || skills?.parado()) return;
      chegadas?.();
      const comandos: ComandoDoTick[] = fila.splice(0).map((cmd) => ({ tick: estado.tick, entidadeId: jogador.id, cmd }));
      if (artifice) comandos.push(...artifice());
      if (druida) comandos.push(...druida());
      if (arqueiro) comandos.push(...arqueiro.comandos());
      if (guerreiro) comandos.push(...guerreiro.comandos());
      if (skills) comandos.push(...skills.comandos());
      simular(estado, ctx, comandos, eventos, dtMs);
      saidas?.(eventos);
      if (passeio) {
        angulo += (VEL_PASSEIO * dtMs) / 1000 / RAIO_PASSEIO;
        jogador.px = centro.x + Math.cos(angulo) * RAIO_PASSEIO;
        jogador.py = centro.y + Math.sin(angulo) * RAIO_PASSEIO;
        jogador.x = Math.round(jogador.px);
        jogador.y = Math.round(jogador.py);
      }
      for (const ev of eventos) aoEvento(ev);
    },
  };
}

/**
 * 23/12/2026 (D-231): `&desconexao=1` põe uma pessoa de cada classe e uma invocação perto do jogador; todas saem do Mundo
 * e voltam, em ciclo de 5 s, para rever a animação sem dois navegadores.
 */
function ensaioDaDesconexao(estado: EstadoJogo, ctx: ContextoSimulacao, conteudo: Conteudo, x: number, y: number): (eventos: EventoSimulacao[]) => void {
  const pessoas: Entidade[] = [];
  const pontos = [...conteudo.classes.keys(), null].map((id, i) => ({ id, x: x - 3 + 2 * (i % 4), y: y - 3 + 5 * Math.floor(i / 4) }));
  for (const p of pontos) {
    const classe = p.id && conteudo.classes.get(p.id), esqueleto = conteudo.presets.get('esqueleto_do_ossuario');
    if (!passavel(ctx.fase, p.x, p.y) || (!classe && !esqueleto)) continue;
    const e = classe ? criarJogador(classe, `ensaio-${classe.id}`, p.x, p.y, ctx.balance) : esqueleto && criarInimigo(esqueleto, 'ensaio-servo', p.x, p.y, ctx.balance, { nivel: 3 });
    if (!e) continue;
    e.controlador = 'remoto';
    pessoas.push(e);
  }
  estado.entidades.push(...pessoas);
  const [sai, volta, ciclo] = [ticksDe(1500), ticksDe(3500), ticksDe(5000)];
  return (eventos) => {
    const t = estado.tick % ciclo;
    if (t !== sai && t !== volta) return;
    const fora = t === sai;
    estado.entidades = estado.entidades.filter(e => !pessoas.includes(e));
    if (!fora) estado.entidades.push(...pessoas);
    for (const e of pessoas) eventos.push({ t: fora ? 'desconectou' : 'reconectou', tick: estado.tick, id: e.id, x: e.px, y: e.py });
  };
}
