import { lerLinha, flanquear } from './tatica-horda';
import { avisarMestre } from '../combat/dominio-mortos';
// Inteligência artificial (§2.6) — etapa 2 do tick, só na simulação (no servidor, na arena).
// Patrulha, hesitação e perseguição usam as ações e caminhos do núcleo.
// Alvo, detecção e dano passam sempre por `relacao()` (via alvoOfensivoValido).
import { vizinhosDe } from './vizinhanca';
import { concluirApoio, tentarApoio } from './ia-apoio';
import { raioDaEspecie } from './percepcao';
import { conduzirZona } from './criaturas/zonas-controle';
import { tentarSeloDoOcaso } from './criaturas/bruxos';
import { avaliarFormacao, controla, controleOcupado, escolherGolpe, fecharLinha, manobrar, reconheceu } from './ia-veterana';
import { encerrarLeitura, revisarLeitura } from './criaturas/leitura';
import { moralDaEspecie, NIVEL, revisarGuarda, veterano } from './criaturas/postura';
import { pensarArvore } from './arvores-vivas';
import { presetDe } from './criaturas/terreno';
import { npcCercado } from './npc-aliado';
import type { Celula, Dir8 } from '../core/comandos';
import type { ContextoSimulacao, RegrasIa } from '../core/contexto';
import { buscarEntidade, type EstadoJogo } from '../core/estado';
import type { EventoSimulacao } from '../core/eventos-simulacao';
import { aleatorio, criarRng, escolher, hashTexto, type EstadoRng } from '../core/rng';
import { ticksDe } from '../core/tempo';
import { alvoOfensivoValido, custoDaHabilidade, iniciarAcao, podePagar, prioridadeDeAlvo, recargaRestante } from '../combat/acao';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { fatoresDoMundo, perfilDaIa, type PerfilIa } from '../modos/dificuldade';
import { excedeLimite } from '../combat/efeitos-fluxo';
import { REGISTRO_EFEITOS } from '../combat/registro-efeitos';
import { celulaOcupada, chebyshev } from '../combat/geometria';
import { ordemRotativa } from '../world/colisao';
import { passavel } from '../world/fase';
import { temTronco } from '../world/troncos';
import { ninhoDe } from '../world/ninhos';
import { celulaDeParada, celulaLivre, pararMovimento, planejarCaminho, rumoPretendido, velocidadeAgora, VETOR_DIR } from '../world/movimento';
import { emPasso, vivo, type Entidade, type EstadoIa, type ModoIa } from './entidade';
import { emCamuflagem, ocultoDosMonstros } from '../combat/movimento-classe';
import { podeFerir } from '../modos/relacao';
import { portadores } from './luzes-do-lugar';
import { magiaAtivaDaTocha, monstroDoErmo } from '../mundo/magias-fogueira';
import { ALCANCE_DA_FOGUEIRA, recuaDaFogueira } from '../mundo/repulsao-fogueira';
import { ehDeAcampamento, fogoAceso } from '../world/fogo-aceso';
import { fogoQueAfasta, processarExercitoNecromante, raioContra, raioDeAtencao } from './ia-mundo';
import { processarInvocacao } from './ia-invocacao';
import { encerrarProtecaoDaSaida } from '../combat/pausa-automatica';
import { alvoMaisFerido, celulaDeCerco, destinoDeCura, fugaDoAviso, perigoDoCaminho } from './ia-tatica';
import { emPerigo, naAreaAfim } from '../world/perigos';
import type { PresetInimigo } from './presets';
import { perseguirEspecial } from './ia-especiais';
import { cacarComoCriatura, COM_SKILLS_PROPRIAS } from './criaturas/comportamentos';
import { semLinha, tiroLivre } from '../combat/linha-de-tiro';
import { fracaoHabilidadePct, intervaloComAura, intervaloDeAtaqueMs, vezDaHabilidade } from './ia-cadencia';
import { alvoDaIa, sortearEstranhamento } from './ia-estranhamento';
import type { Habilidade } from '../combat/habilidades';

const CARDINAIS: readonly Dir8[] = ['N', 'E', 'S', 'O'];
const REVERSA: Readonly<Partial<Record<Dir8, Dir8>>> = { N: 'S', S: 'N', E: 'O', O: 'E' };

const manhattan = (a: Celula, b: Celula) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * Hesitação ao detectar o alvo pela primeira vez (§2.6). A tabela da spec vale para 10 s; o tempo
 * sorteado é escalado pela hesitação do preset (D-024). Carisma do alvo acima do neutro multiplica
 * as chances das opções curtas por `fatorCarisma` por ponto: hesita-se mais diante de quem tem Carisma.
 */
export function sortearHesitacaoS(rng: EstadoRng, carismaAlvo: number, carismaNeutro: number, hesitacaoPresetS: number, regras: RegrasIa): number {
  const fator = regras.fatorCarisma ** (carismaAlvo - carismaNeutro);
  const u = aleatorio(rng);
  let acumulado = 0;
  let escolhido = regras.hesitacaoBaseS;
  for (const opcao of regras.hesitacao) {
    acumulado += opcao.chance * fator;
    if (u < acumulado) {
      escolhido = opcao.s;
      break;
    }
  }
  return (escolhido * hesitacaoPresetS) / regras.hesitacaoBaseS;
}

/** Marco 26 (28/10/2026, D-118): o "?" curto — o inimigo reage em no máximo `hesitacaoMaxS`. */
export function hesitacaoComTeto(segundos: number, regras: RegrasIa): number {
  return Math.min(segundos, regras.hesitacaoMaxS);
}

export function criarEstadoIa(estado: EstadoJogo, e: Entidade, regras: RegrasIa): EstadoIa {
  // Desvio por id: inimigos da mesma sala não andam todos no mesmo tick.
  const desvio = hashTexto(e.id) % Math.max(1, ticksDe(regras.patrulhaPassoMs));
  return {
    modo: 'patrulha',
    modoDesdeTick: estado.tick,
    alvoId: null,
    hesitacaoAteTick: 0,
    detectados: [],
    foraDaZonaTicks: 0,
    proximaAvaliacaoTick: estado.tick,
    proximoPassoTick: estado.tick + desvio,
    direcaoPatrulha: null,
    recentes: [],
    proximaChecagemDesistenciaTick: 0,
    falhasCaminho: 0,
    alvoCacheX: -1,
    alvoCacheY: -1,
    proximoAtaqueTick: 0,
    ataquesFeitos: 0,
    ultimaAgressaoVista: estado.tick - 2, // um golpe pode anteceder o primeiro tique de IA
    rng: criarRng(hashTexto(`${estado.faseId}:${e.id}:${e.geracao}`)),
  };
}

function mudarModo(ia: EstadoIa, modo: ModoIa, tick: number): void {
  ia.modo = modo;
  ia.modoDesdeTick = tick;
}

/** Hostil válido mais próximo dentro do raio Manhattan; empate por menor HP e depois id. */
function detectar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, raio: number): Entidade | null {
  const origem = celulaOcupada(e);
  let melhor: Entidade | null = null;
  let melhorDist = Infinity;
  // Marco 54 (26/11/2026, D-207): a distância antes das contas caras (no Mundo contínuo há centenas acordados por perto).
  // O raio contra o alvo nunca passa de `raio` vezes o da tocha que atrai (raioContra), então quem está além nem conta.
  const alcanceMax = raio * Math.max(1, ctx.balance.mundo.tocha.atraiMult);
  for (const outro of vizinhosDe(estado, e.x, e.y, alcanceMax)) {
    if (outro.id === e.id) continue;
    const d = manhattan(origem, celulaOcupada(outro));
    if (d > alcanceMax || !alvoDaIa(estado, ctx, e, outro)) continue;
    if (npcCercado(estado, ctx, e, outro)) continue; // 06/12/2026 (D-218): o NPC aliado tem no máximo 3 perseguidores.
    // Marco 44 (D-178): no Mundo, o raio depende do alvo (o escuro, a tocha).
    if (d > raioContra(estado, ctx, e, outro, raio)) continue;
    // Avatar hostil primeiro (§2.9, marco 10A-3); depois o mais próximo, menor HP e id.
    const p = prioridadeDeAlvo(outro);
    const pm = melhor ? prioridadeDeAlvo(melhor) : Infinity;
    if (!melhor || p < pm || (p === pm && (d < melhorDist || (d === melhorDist && (outro.hp < melhor.hp || (outro.hp === melhor.hp && outro.id < melhor.id)))))) {
      melhor = outro;
      melhorDist = d;
    }
  }
  return melhor;
}

/** Último tick em que `e` deu dano ao alvo ou recebeu dano dele. */
function ultimaInteracao(e: Entidade, alvo: Entidade): number {
  const dei = alvo.participacao.find((p) => p.id === e.id)?.tick ?? -Infinity;
  const recebi = e.participacao.find((p) => p.id === alvo.id)?.tick ?? -Infinity;
  return Math.max(dei, recebi);
}

export function processarIa(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[]): void {
  const acordada = filtroDeAtivacao(estado, ctx.modo.iaRaioAtivacao);
  const repelentes = ctx.modo.acampamento ? portadores(estado).filter(p => magiaAtivaDaTocha(estado, ctx, p) === 'afastar') : [];
  const fogueiras = ctx.modo.acampamento ? estado.objetos.filter(o => ehDeAcampamento(o) && fogoAceso(o, estado.tick)) : [];
  for (const e of ordemRotativa(estado.entidades, estado.tick)) {
    if (e.bonecoAte || e.quedaPortal || e.emDialogo || e.controlador !== 'ia' || !vivo(e) || e.arquetipo === 'boneco') continue;
    if (e.arvore && !e.invocacao) {
      if (e.arvore.modo !== 'dormindo' || estado.tick >= e.arvore.proximoTick) pensarArvore(estado, ctx, e, saida);
      continue;
    }
    const fogueira = fogueiras.find(o => recuaDaFogueira(e, o, estado.tick, ctx))
      ?? repelentes.find(p => e.arquetipo !== 'boss' && Math.hypot(e.px - p.px, e.py - p.py) <= ALCANCE_DA_FOGUEIRA && monstroDoErmo(e, ctx));
    if (!fogueira && !acordada(e)) continue;
    const preset = presetDe(ctx, e);
    if (!preset) continue;
    e.ia ??= criarEstadoIa(estado, e, ctx.balance.ia);
    const ia = e.ia;
    if (e.criatura?.leitura) revisarLeitura(e, estado.tick);
    if (e.criatura?.canal) {
      if (fogueira || e.invocacao) e.criatura.canal = null;
      else if (concluirApoio(estado, ctx, e, e.criatura.canal, saida)) continue;
    }
    // Marco 10A-3: invocações e dominados têm IA própria (§2.9).
    if (e.invocacao && !e.invocacao.exercitoBoss) {
      processarInvocacao(estado, ctx, e, ia, preset, saida);
      continue;
    }
    processarExercitoNecromante(estado,ctx,e,saida);
    if (fogueira) {
      const passo = e.waypoints[0] ?? e.caminho[0];
      if (ia.modo !== 'patrulha') voltarAPatrulhar(estado, e, ia);
      else if (passo && manhattan(passo, fogueira) <= manhattan({ x: e.px, y: e.py }, fogueira)) pararMovimento(e);
      recuar(estado, ctx, e, fogueira);
      continue;
    }
    if (e.criatura?.guardaAte) revisarGuarda(e, estado.tick);
    revidar(estado, ctx, e, ia, saida);
    // 09/11/2026 (D-143): onde há fogo amigo, às vezes dois monstros se estranham e brigam.
    const estranho = sortearEstranhamento(estado, ctx, e, ia);
    if (estranho) comecarPerseguicao(estado, ctx, e, ia, estranho.id, saida);
    if (reagirAoEstado(estado, ctx, e, ia, saida)) continue;
    // Marco 44 (D-178): o monstro mais fraco não chega perto de quem leva a tocha (a menos que provocado).
    const fogo = ia.modo === 'perseguindo' ? null : fogoQueAfasta(estado, ctx, e);
    if (fogo) {
      if (ia.modo === 'hesitando') voltarAPatrulhar(estado, e, ia);
      recuar(estado, ctx, e, celulaOcupada(fogo));
      continue;
    }
    switch (ia.modo) {
      case 'patrulha':
        if (!tentarDetectar(estado, ctx, e, ia, preset, saida)) patrulhar(estado, ctx, e, ia);
        break;
      case 'hesitando':
        hesitar(estado, ctx, e, ia, preset, saida);
        break;
      case 'perseguindo':
        perseguir(estado, ctx, e, ia, preset, saida);
        break;
    }
  }
}

/**
 * Marco 29 (30/10/2026, D-128): no Mundo, a IA só pensa a até `raio` células de algum jogador; as outras dormem
 * paradas onde estão (a região tem centenas de inimigos). Sem raio na regra do modo, todas pensam, como antes.
 */
export function filtroDeAtivacao(estado: EstadoJogo, raio: number | undefined): (e: Entidade) => boolean {
  if (raio === undefined) return () => true;
  const jogadores = estado.entidades.filter((j) => j.controlador !== 'ia' && vivo(j));
  // 27/12/2026 (D-257): um laço seco. É a conta mais repetida do tique (cada criatura acordada contra cada jogador, duas vezes).
  return (e) => {
    for (const j of jogadores) if (Math.abs(j.x - e.x) <= raio && Math.abs(j.y - e.y) <= raio) return true;
    return false;
  };
}

/**
 * Marco 18 (17/10/2026): revide imediato. Quem leva um golpe persegue o agressor na hora — sem hesitação, saindo da
 * patrulha ou do "?" — e troca de alvo se outro bater depois. Lê a participação (quem deu dano e quando) e só olha os
 * golpes mais novos que o último já revidado. Regra em `balance.ia.revide`.
 */
function revidar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, saida: EventoSimulacao[]): void {
  if (!ctx.balance.ia.revide) return;
  let ultimo: { id: string; tick: number } | null = null;
  for (const p of e.participacao) if (p.tick > ia.ultimaAgressaoVista && (!ultimo || p.tick > ultimo.tick)) ultimo = p;
  if (!ultimo) return;
  ia.ultimaAgressaoVista = ultimo.tick;
  if (ia.modo === 'perseguindo' && (ia.alvoId === ultimo.id || (ia.focoAte ?? 0) > estado.tick)) return;
  const agressor = buscarEntidade(estado, ultimo.id);
  if (!agressor || !alvoDaIa(estado, ctx, e, agressor)) return;
  comecarPerseguicao(estado, ctx, e, ia, agressor.id, saida);
}

/** Aderência e impacto num escudo de arena provocam revide sem crédito de dano. */
export function provocarSemDano(estado: EstadoJogo, ctx: ContextoSimulacao, dono: Entidade, alvo: Entidade, saida: EventoSimulacao[]): void {
  if (!ctx.balance.ia.revide || alvo.controlador !== 'ia' || alvo.arquetipo === 'boneco' || !vivo(alvo)
    || alvo.bonecoAte || alvo.quedaPortal || alvo.emDialogo || alvo.arvore || (alvo.invocacao && !alvo.invocacao.exercitoBoss)
    || !presetDe(ctx, alvo) || !alvoDaIa(estado, ctx, alvo, dono)) return;
  const ia = alvo.ia ??= criarEstadoIa(estado, alvo, ctx.balance.ia);
  ia.ultimaAgressaoVista = estado.tick - 1;
  if (ia.modo !== 'perseguindo' || ia.alvoId !== dono.id) comecarPerseguicao(estado, ctx, alvo, ia, dono.id, saida);
}

/** O golpe avisa os demais guardiões antes de a vítima sair da sala, mesmo se for fatal.
 * Não inventa participação no dano nem propaga o alerta para outras hordas. */
export function alertarNinhos(estado: EstadoJogo, ctx: ContextoSimulacao, saida: EventoSimulacao[], inicio: number): void {
  const ninhos = ctx.fase.ninhos;
  if (ctx.modo.id !== 'mundo' && (!ninhos?.length || !ctx.balance.ia.revide)) return;
  const fim = saida.length;
  for (let i = inicio; i < fim; i++) {
    const ev = saida[i];
    if (!ev || (ev.t !== 'impacto' && ev.t !== 'efeitoResultado') || ev.dano <= 0) continue;
    const alvo = buscarEntidade(estado, ev.t === 'impacto' ? ev.fonteId : ev.origemId);
    if (!alvo) continue;
    // Dano indireto também revela o responsável, mesmo em golpe fatal ou fora de um ninho.
    if (alvo.id !== ev.alvoId) encerrarProtecaoDaSaida(estado, alvo);
    if (!ninhos?.length || !ctx.balance.ia.revide) continue;
    const vitima = buscarEntidade(estado, ev.alvoId);
    if (!vitima || vitima.controlador !== 'ia' || vitima.invocacao) continue;
    const n = ninhoDe(ninhos, vitima.preset, vitima.x, vitima.y);
    if (!n) continue;
    for (const e of vizinhosDe(estado, n.x, n.y, n.raio)) {
      if (e === vitima || e.preset !== n.preset || e.controlador !== 'ia' || e.invocacao || e.emDialogo || !vivo(e)) continue;
      if (Math.hypot(e.x - n.x, e.y - n.y) > n.raio || chebyshev(e, alvo) > ctx.balance.ia.perseguicaoMaxCelulas) continue;
      if (e.ia?.modo === 'perseguindo' || !alvoDaIa(estado, ctx, e, alvo) || npcCercado(estado, ctx, e, alvo)) continue;
      e.efeitos = e.efeitos.filter(f => f.tipo !== 'adormecido' || f.origemId !== e.id);
      e.ia ??= criarEstadoIa(estado, e, ctx.balance.ia);
      pararMovimento(e);
      comecarPerseguicao(estado, ctx, e, e.ia, alvo.id, saida);
    }
  }
}

/**
 * Marco 24 (24/10/2026, D-097): os estados que mandam na IA. Aterrorizado foge de quem aplicou; confuso vaga sem
 * atacar; desafiado persegue quem desafiou (e só ele). Devolve se o estado tomou o tick (a IA normal não roda).
 */
function reagirAoEstado(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, saida: EventoSimulacao[]): boolean {
  const f = e.efeitos.find((x) => x.ateTick > estado.tick && REGISTRO_EFEITOS[x.tipo].ia !== null);
  if (!f) return false;
  const modo = REGISTRO_EFEITOS[f.tipo].ia;
  const quem = buscarEntidade(estado, f.origemId);
  if (modo === 'foge') {
    if (quem && vivo(quem)) recuar(estado, ctx, e, celulaOcupada(quem));
    return true;
  }
  if (modo === 'vaga') {
    patrulhar(estado, ctx, e, ia);
    return true;
  }
  if (quem && alvoOfensivoValido(estado, ctx, e, quem) && (ia.modo !== 'perseguindo' || ia.alvoId !== quem.id)) comecarPerseguicao(estado, ctx, e, ia, quem.id, saida);
  return false;
}

function voltarAPatrulhar(estado: EstadoJogo, e: Entidade, ia: EstadoIa): void {
  encerrarLeitura(e);
  delete ia.acertoVisto;
  mudarModo(ia, 'patrulha', estado.tick);
  ia.alvoId = null;
  delete ia.enganoAte;
  delete ia.alertaDoBando;
  delete ia.observandoDono;
  delete ia.perceberDonoTick;
  if (ia.focoAte) ia.focoAte = 0;
  if (ia.lembrarAte) ia.lembrarAte = 0;
  ia.falhasCaminho = 0;
  ia.direcaoPatrulha = null;
  marcarCaca(estado, e, ia, null, false);
  pararMovimento(e);
}

/** Cada inimigo precisa observar os lacaios. Trocar entre servos do mesmo dono preserva a leitura. */
export function leituraDoComando(nivel: number) {
  const progresso = Math.min(1, Math.max(0, (nivel - 1) / 99));
  return { intervalo: ticksDe(4000 - 3000 * progresso), chance: 0.15 + 0.7 * progresso };
}

function perceberComando(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Entidade): Entidade | null {
  const id = ia.observandoDono;
  const t = estado.tick;
  if (!id || id !== alvo.invocacao?.donoId) return null;
  const quando = ia.perceberDonoTick ?? Infinity;
  if (t < quando - ticksDe(700)) return null;
  const dono = buscarEntidade(estado, id);
  if (!dono || dono.posseId || dono.movimentoClasse?.modo?.tipo === 'nevoa' || !alvoDaIa(estado, ctx, e, dono)
    || chebyshev(e, dono) > ctx.balance.ia.perseguicaoMaxCelulas || !tiroLivre(estado, ctx, celulaOcupada(e), celulaOcupada(dono), e)) {
    ia.perceberDonoTick = t + leituraDoComando(e.nivel).intervalo;
    return null;
  }
  if (t < quando) {
    avisarMestre(dono, t, quando);
    return null;
  }
  if (e.acao || (ia.focoAte ?? 0) > t || e.efeitos.some(f => f.tipo === 'desafiado' && f.ateTick > t)) return null;
  const regra = leituraDoComando(e.nivel);
  ia.perceberDonoTick = t + regra.intervalo;
  const avisado = (ia.alertaDoBando ?? 0) > t;
  const isolado = e.nivel >= 61 && !estado.entidades.some(a => a.invocacao?.donoId === dono.id &&
    a.invocacao.necromancia && !a.invocacao.copiaPostoDe && !ocultoDosMonstros(e, a, t) && vivo(a) && chebyshev(a,dono) <= 3);
  if (!avisado && aleatorio(ia.rng) >= regra.chance * (isolado ? 1.4 : 1)) return null;
  if (!avisado && e.nivel >= 41) {
    // Um aliado móvel contorna a frente. Os demais continuam segurando os mortos.
    const batedor = estado.entidades.find(a => {
      if (a === e || a.equipe !== e.equipe || a.nivel < 41 || !a.ia?.alvoId || a.acao || a.invocacao || !vivo(a)
        || a.arquetipo === 'boss' || ctx.conteudo.presets.get(a.preset)?.apoio || chebyshev(e,a) > 6
        || (a.ia.focoAte ?? 0) > t || a.efeitos.some(f => f.tipo === 'desafiado' && f.ateTick > t)) return false;
      const servo = buscarEntidade(estado, a.ia.alvoId)?.invocacao;
      return servo?.donoId === dono.id && !servo.copiaPostoDe && alvoDaIa(estado, ctx, a, dono);
    });
    if (batedor?.ia) {
      batedor.ia.alertaDoBando = t + ticksDe(3000);
      batedor.ia.perceberDonoTick = t + ticksDe(750);
      avisarMestre(dono, t, batedor.ia.perceberDonoTick);
    }
  }
  if (e.nivel >= 41) ia.desvioHordaAte = t + ticksDe(1400);
  ia.focoAte = t + ticksDe(2100);
  return dono;
}

export function comecarPerseguicao(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvoId: string, saida: EventoSimulacao[]): void {
  // Ajuste de 15/10/2026: quem já foi perseguido volta a ser perseguido sem hesitar.
  if (!ia.detectados.includes(alvoId)) ia.detectados.push(alvoId);
  ia.foraDaZonaTicks = 0;
  mudarModo(ia, 'perseguindo', estado.tick);
  if (alvoId !== ia.alvoId) {
    delete ia.enganoAte;
    if (alvoId !== ia.observandoDono) delete ia.alertaDoBando;
  }
  ia.alvoId = alvoId;
  const inv = !e.invocacao && buscarEntidade(estado, alvoId)?.invocacao;
  const dono = inv && !inv.copiaPostoDe && buscarEntidade(estado, inv.donoId);
  if (dono && (dono.bolsa?.classeId ?? dono.classeId) === 'necromante') {
    if (ia.observandoDono !== dono.id) {
      ia.observandoDono = dono.id;
      ia.perceberDonoTick = estado.tick + leituraDoComando(e.nivel).intervalo;
    }
  } else {
    delete ia.observandoDono;
    delete ia.perceberDonoTick;
  }
  ia.falhasCaminho = 0;
  ia.alvoCacheX = -1;
  ia.alvoCacheY = -1;
  marcarCaca(estado, e, ia, null, false);
  ia.proximaChecagemDesistenciaTick = estado.tick + ticksDe(ctx.balance.ia.checagemDesistenciaMs);
  saida.push({ t: 'iaPerseguindo', tick: estado.tick, id: e.id, alvoId });
}

function tentarDetectar(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  e: Entidade,
  ia: EstadoIa,
  preset: PresetInimigo,
  saida: EventoSimulacao[],
): boolean {
  const alvo = detectar(estado, ctx, e, raioDeAtencao(estado, ctx, e, raioDaEspecie(e, preset)));
  if (!alvo) return false;
  pararMovimento(e);
  if (ia.detectados.includes(alvo.id)) {
    comecarPerseguicao(estado, ctx, e, ia, alvo.id, saida);
    return true;
  }
  ia.foraDaZonaTicks = 0;
  // Marco 15: a dificuldade encurta ou alonga o "?".
  const segundos = hesitacaoComTeto(sortearHesitacaoS(ia.rng, alvo.atributos.carisma, ctx.balance.combate.carismaNeutro, preset.hesitacaoS, ctx.balance.ia) * fatoresDoMundo(estado, ctx).hesitacao, ctx.balance.ia);
  mudarModo(ia, 'hesitando', estado.tick);
  ia.alvoId = alvo.id;
  const regra = ctx.balance.veteranos.reacao;
  const treino = veterano(ctx,e) && (alvo.bolsa || alvo.invocacao) ? Math.min(1,(e.nivel - 20) / regra.rampaNiveis) : 0;
  const prontidao = preset.apoio || e.arquetipo === 'boss' ? regra.reducaoEspecial : regra.reducaoComum;
  ia.hesitacaoAteTick = estado.tick + ticksDe(segundos * 1000 * (1 - treino * prontidao));
  saida.push({ t: 'iaNotou', tick: estado.tick, id: e.id, alvoId: alvo.id, hesitacaoAteTick: ia.hesitacaoAteTick });
  return true;
}

/**
 * Hesitação (§2.6). Ajuste de 15/10/2026 (D-060): é preciso **ficar** na zona de atenção. Dentro do raio, a contagem
 * anda; fora, ela pausa e, passada a graça, o inimigo desiste e volta a patrulhar. Quem golpeia o inimigo durante o
 * "?" é perseguido na hora.
 */
function hesitar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, preset: PresetInimigo, saida: EventoSimulacao[]): void {
  const alvo = ia.alvoId ? buscarEntidade(estado, ia.alvoId) : undefined;
  // Desarmada se o alvo sumir, morrer ou ficar invisível (§2.6).
  if (!alvo || !alvoDaIa(estado, ctx, e, alvo)) {
    voltarAPatrulhar(estado, e, ia);
    return;
  }
  // Um tick depois da detecção, os vizinhos também já receberam EstadoIa.
  if (estado.tick === ia.modoDesdeTick + 1) fecharLinha(estado,ctx,e,alvo);
  if (ultimaInteracao(e, alvo) >= ia.modoDesdeTick) {
    comecarPerseguicao(estado, ctx, e, ia, alvo.id, saida);
    return;
  }
  if (manhattan(celulaOcupada(e), celulaOcupada(alvo)) > raioContra(estado, ctx, e, alvo, raioDeAtencao(estado,ctx,e,raioDaEspecie(e, preset)))) {
    ia.foraDaZonaTicks++;
    ia.hesitacaoAteTick++;
    if (ia.foraDaZonaTicks >= ticksDe(ctx.balance.ia.gracaForaDaZonaMs)) {
      saida.push({ t: 'iaDesistiu', tick: estado.tick, id: e.id, alvoId: alvo.id });
      voltarAPatrulhar(estado, e, ia);
    }
    return;
  }
  ia.foraDaZonaTicks = 0;
  if (estado.tick >= ia.hesitacaoAteTick) comecarPerseguicao(estado, ctx, e, ia, alvo.id, saida);
}

function patrulhar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa): void {
  const regras = ctx.balance.ia;
  const ninho = ninhoDe(ctx.fase.ninhos, e.preset, e.origemX, e.origemY);
  if (ninho && Math.hypot(e.x - ninho.x, e.y - ninho.y) > ninho.raio) {
    if (estado.tick >= ia.proximoPassoTick && !emPasso(e) && !e.caminho.length && !e.waypoints.length) {
      ia.proximoPassoTick = estado.tick + ticksDe(regras.patrulhaPassoMs);
      planejarCaminho(e, { x: e.origemX, y: e.origemY }, ctx, estado.tick, [], regras.maxPassosPerseguicao);
    }
    return;
  }
  if (estado.tick >= ia.proximaAvaliacaoTick) {
    ia.proximaAvaliacaoTick = estado.tick + ticksDe(regras.patrulhaAvaliacaoMs);
    ia.direcaoPatrulha = escolherDirecaoPatrulha(estado, ctx, e, ia);
  }
  // Só age com a fila de movimento vazia (§2.6).
  if (estado.tick < ia.proximoPassoTick || emPasso(e) || e.caminho.length > 0 || e.waypoints.length > 0) return;
  ia.proximoPassoTick = estado.tick + ticksDe(regras.patrulhaPassoMs);
  if (!ia.direcaoPatrulha) return;
  const [dx, dy] = VETOR_DIR[ia.direcaoPatrulha];
  const destino = { x: e.x + dx, y: e.y + dy };
  if (ninho && Math.hypot(destino.x - ninho.x, destino.y - ninho.y) > ninho.raio) {
    ia.direcaoPatrulha = null;
    return;
  }
  // Marco 25 (25/10/2026, D-100): a patrulha não pisa em chão que fere (antes pisava, mesmo sem perseguir).
  if (!celulaDeParada(e, destino.x, destino.y, estado, ctx) || emPerigo(estado, ctx, e, destino.x, destino.y)) {
    ia.direcaoPatrulha = null;
    return;
  }
  e.caminho = [destino];
  ia.recentes = [...ia.recentes, { x: e.x, y: e.y }].slice(-3);
}

function escolherDirecaoPatrulha(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa): Dir8 | null {
  const regras = ctx.balance.ia;
  const u = aleatorio(ia.rng);
  if (u < regras.chanceAproximar) {
    // Aproxima do hostil mais próximo, pelo eixo de maior distância. Marco 26 (29/10/2026, D-122): só num raio; sem
    // limite, o mapa inteiro convergia sobre o jogador com o tempo (as multidões pesavam no celular).
    const alvo = detectar(estado, ctx, e, regras.raioAproximar);
    if (alvo) {
      const dx = alvo.x - e.x;
      const dy = alvo.y - e.y;
      const d: Dir8 | null = Math.abs(dx) >= Math.abs(dy) && dx !== 0 ? (dx > 0 ? 'E' : 'O') : dy !== 0 ? (dy > 0 ? 'S' : 'N') : null;
      const [vx, vy] = d ? VETOR_DIR[d] : [0, 0];
      if (d && !emPerigo(estado, ctx, e, e.x + vx, e.y + vy)) return d;
    }
  } else if (u < regras.chanceAproximar + regras.chanceManter && ia.direcaoPatrulha) {
    return ia.direcaoPatrulha;
  }
  const reversa = ia.direcaoPatrulha ? REVERSA[ia.direcaoPatrulha] : undefined;
  const andaveis = CARDINAIS.filter((d) => {
    const [dx, dy] = VETOR_DIR[d];
    const c = { x: e.x + dx, y: e.y + dy };
    return passavel(ctx.fase, c.x, c.y) && !temTronco(ctx.fase, c.x, c.y) && !ia.recentes.some((r) => r.x === c.x && r.y === c.y);
  });
  // Marco 25 (D-100): fora do perigo; só se não houver outra saída (nasceu no meio das brasas) passa por ele.
  const seguras = andaveis.filter((d) => !emPerigo(estado, ctx, e, e.x + VETOR_DIR[d][0], e.y + VETOR_DIR[d][1]));
  const validas = seguras.length > 0 ? seguras : andaveis;
  const preferidas = validas.filter((d) => d !== reversa);
  const opcoes = preferidas.length > 0 ? preferidas : validas;
  return opcoes.length > 0 ? escolher(ia.rng, opcoes) : null;
}

/**
 * Qual habilidade a IA usa agora (§2.6). Revezamento (marco 8A-2): parte dos ataques usa as habilidades do preset em
 * rodízio; se a da vez estiver em recarga ou estourar o limite do modo, usa o ataque básico (nunca trava tentando).
 * 08/11/2026 (D-139): a parte que vira skill sobe com o nível (`balance.ia.cadencia`; no nível 1, os ímpares, como antes).
 */
function habilidadeDaVez(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, preset: PresetInimigo): string {
  // 06/11/2026 (D-135): quem tem comportamento próprio usa as habilidades dele por lá (o salto, a runa).
  // Marco 45 (D-182): só os comportamentos que usam as skills do jeito deles (a torre, o galgo e o vigia revezam).
  if (e.habilidades.length === 0 || (preset.comportamento && COM_SKILLS_PROPRIAS.has(preset.comportamento))) return e.ataqueBasico;
  const vez = vezDaHabilidade(ia.ataquesFeitos, fracaoHabilidadePct(e, ctx.balance.ia.cadencia));
  if (!vez.habilidade) return e.ataqueBasico;
  const id = e.habilidades[vez.indice % e.habilidades.length];
  const hab = id ? resolverHabilidade(ctx, id) : undefined;
  if (!hab || recargaRestante(estado, e.id, hab.id) > 0 || excedeLimite(estado, ctx, e, hab.efeitos)) return e.ataqueBasico;
  return hab.id;
}

function perseguir(
  estado: EstadoJogo,
  ctx: ContextoSimulacao,
  e: Entidade,
  ia: EstadoIa,
  preset: PresetInimigo,
  saida: EventoSimulacao[],
): void {
  const regras = ctx.balance.ia;
  const alvo = ia.alvoId ? buscarEntidade(estado, ia.alvoId) : undefined;
  if (ia.enganoAte !== undefined && (estado.tick >= ia.enganoAte || !alvo || !vivo(alvo))) {
    delete ia.enganoAte;
    const mestre = alvo?.invocacao?.copiaPostoDe ? buscarEntidade(estado, alvo.invocacao.donoId) : undefined;
    if (mestre && !mestre.posseId && mestre.movimentoClasse?.modo?.tipo !== 'nevoa' && alvoDaIa(estado, ctx, e, mestre)
      && tiroLivre(estado, ctx, celulaOcupada(e), celulaOcupada(mestre), e)) {
      comecarPerseguicao(estado, ctx, e, ia, mestre.id, saida);
      return;
    }
    voltarAPatrulhar(estado, e, ia);
    return;
  }
  // D-170: quem já perseguia o camuflado (D-251: hoje, só pela poção) segue atrás dele, mas não consegue atacá-lo (a camuflagem só impede
  // que novos inimigos o vejam).
  const escondido = !!alvo && vivo(alvo) && emCamuflagem(alvo) && podeFerir(e, alvo, ctx.modo);
  if (!alvo || (!escondido && !alvoDaIa(estado, ctx, e, alvo))) {
    voltarAPatrulhar(estado, e, ia);
    return;
  }
  // 09/11/2026 (D-144): o alvo que se afasta mais de `perseguicaoMaxCelulas` escapa (a perseguição acaba).
  if (chebyshev(celulaOcupada(e), celulaOcupada(alvo)) > Math.max(regras.perseguicaoMaxCelulas, raioDaEspecie(e, preset))) {
    saida.push({ t: 'iaDesistiu', tick: estado.tick, id: e.id, alvoId: alvo.id });
    voltarAPatrulhar(estado, e, ia);
    return;
  }
  // Desiste após um tempo sem interação, checando periodicamente com uma chance (§2.6).
  if (estado.tick >= ia.proximaChecagemDesistenciaTick) {
    ia.proximaChecagemDesistenciaTick = estado.tick + ticksDe(regras.checagemDesistenciaMs);
    const semInteracao = estado.tick - Math.max(ultimaInteracao(e, alvo), ia.modoDesdeTick);
    if (semInteracao >= ticksDe(regras.desistirAposMs) && aleatorio(ia.rng) < regras.chanceDesistir) {
      saida.push({ t: 'iaDesistiu', tick: estado.tick, id: e.id, alvoId: alvo.id });
      voltarAPatrulhar(estado, e, ia);
      return;
    }
  }

  const controlador = !escondido && (perceberComando(estado, ctx, e, ia, alvo) ?? lerLinha(estado,ctx,e,ia,alvo));
  if (controlador) {
    comecarPerseguicao(estado, ctx, e, ia, controlador.id, saida);
    return;
  }
  if (conduzirZona(estado, ctx, e, alvo, escondido, saida)) return;
  if (!escondido && estado.tick === ia.modoDesdeTick + 1) fecharLinha(estado,ctx,e,alvo);
  if (preset.apoio && !escondido && (alvo.bolsa || alvo.invocacao)
    && tentarApoio(estado, ctx, e, ia, preset.apoio, alvo, saida)) return;
  if (!escondido && e.preset.startsWith('bruxo_') && tentarSeloDoOcaso(estado, ctx, e, ia, alvo, saida)) return;

  const experiente = !escondido && veterano(ctx, e) && !!(alvo.bolsa || alvo.invocacao);
  const perfilBase = perfilDaIa(estado, ctx);
  const repetiu = experiente && reconheceu(ia, estado.tick) && alvo.acao?.habilidadeId === ia.golpeVisto;
  const reacao = ctx.balance.veteranos.reacao;
  const alerta = experiente && e.nivel >= NIVEL.cooperacao && alvo.acao && e.arquetipo !== 'boss'
    ? Math.min(reacao.esquivaMaxPct, (e.nivel - 30) * reacao.esquivaPorNivelPct) : 0;
  const perfil = repetiu || alerta
    ? { ...perfilBase, esquivaAvisoPct: Math.min(95, perfilBase.esquivaAvisoPct + alerta + (repetiu ? 30 : 0)) } : perfilBase;
  const fixo = experiente && e.efeitos.some(f => f.tipo === 'desafiado' && f.ateTick > estado.tick);
  const prioridade = experiente && !ia.enganoAte && (ia.alertaDoBando ?? 0) <= estado.tick ? avaliarFormacao(estado, ctx, e, ia, alvo) : null;
  const maisFerido = prioridade ?? (!fixo && perfil.focoFracoPct > 0 && (ia.focoAte ?? 0) <= estado.tick ? alvoMaisFerido(estado, ctx, e, alvo, raioDaEspecie(e, preset), perfil) : null);
  if (maisFerido) {
    comecarPerseguicao(estado, ctx, e, ia, maisFerido.id, saida);
    return;
  }
  // Quem já conjura o próprio golpe não larga a conjuração para se esquivar.
  const fuga = emPasso(e) || e.acao ? null : fugaDoAviso(estado, ctx, e, perfil);
  if (fuga) {
    const fim = e.caminho.at(-1);
    if (fim?.x !== fuga.x || fim.y !== fuga.y) planejarCaminho(e, fuga, ctx, estado.tick, saida, 4);
    return;
  }

  // 06/11/2026 (D-135): o saltador e o armadilheiro (entities/ia-especiais.ts).
  // Marco 45 (16/11/2026, D-182): os jeitos de caçar das criaturas de Filo (entities/criaturas/comportamentos.ts).
  if (cacarComoCriatura(estado, ctx, e, ia, preset, alvo, saida)) return;
  if (preset.comportamento && perseguirEspecial(estado, ctx, e, ia, preset, alvo, saida)) return;
  const basico = resolverHabilidade(ctx, e.ataqueBasico);
  if (!basico) return;
  const origem = celulaOcupada(e);
  const celulaAlvo = celulaOcupada(alvo);
  const distancia = chebyshev(origem, celulaAlvo);
  // 06/11/2026 (D-135): com o alvo atrás da parede, o básico de projétil não sai: o atirador dá a volta até vê-lo.
  const semVisao = semLinha(estado, ctx, e, basico, alvo);
  if (experiente && !preset.apoio && e.arquetipo !== 'boss' && manobrar(estado, ctx, e, ia, alvo, saida)) return;
  const mantemDistancia = e.arquetipo === 'atirador' || e.arquetipo === 'controlador';
  const distanciaMax = mantemDistancia ? Math.min(regras.distanciaMaxAtirador, basico.alcanceCelulas) : basico.alcanceCelulas;

  // Atirador e controlador recuam antes de atacar; só atacam de perto se estiverem encurralados. Marco 25: ferido
  // (abaixo de `recuaHpPct`), o atirador mantém a distância máxima.
  const ferido = e.hp * 100 < e.hpMax * perfil.recuaHpPct;
  const distanciaMin = ferido ? distanciaMax : regras.distanciaMinAtirador;
  const cura = destinoDeCura(estado, ctx, e, ia, perfil);
  marcarCaca(estado, e, ia, alvo, !mantemDistancia && !cura && distancia > distanciaMax);
  let recuando = false;
  if (cura) {
    // O afim ferido vai à área do próprio elemento e fica nela (ataca se o alvo vier).
    if (!naAreaAfim(ctx, e)) aproximar(estado, ctx, e, ia, cura, saida, perfil);
    else if (!emPasso(e)) pararMovimento(e);
  } else if (mantemDistancia && distancia < distanciaMin) {
    recuando = recuar(estado, ctx, e, celulaAlvo);
  } else if (distancia > distanciaMax || semVisao) {
    // O corpo a corpo cerca: cada perseguidor do alvo mira uma célula em volta dele.
    const cerco = perfil.cercar && !mantemDistancia ? celulaDeCerco(estado, ctx, e, alvo) : null;
    aproximar(estado, ctx, e, ia, cerco ?? celulaAlvo, saida, perfil);
  } else if (!emPasso(e)) {
    pararMovimento(e);
  }

  if (recuando || escondido || e.acao || estado.tick < ia.proximoAtaqueTick) return;
  const previsto = resolverHabilidade(ctx, habilidadeDaVez(estado, ctx, e, ia, preset));
  if (!previsto) return;
  const tatico = experiente && e.habilidades.length > 0 && !(preset.comportamento && COM_SKILLS_PROPRIAS.has(preset.comportamento));
  if (tatico && (ia.tentarEm ?? 0) > estado.tick && distancia > basico.alcanceCelulas) return;
  const daVez = tatico ? escolherGolpe(estado, ctx, e, ia, alvo, previsto, distancia, basico) : previsto;
  // D-139: se a skill não alcançar ou for recusada, ainda cabe o básico no mesmo tick.
  const cabeBasico = distancia <= basico.alcanceCelulas && !semVisao;
  let iniciou = false;
  if (daVez.id !== basico.id && alcancaAlvo(estado, ctx, e, daVez, alvo, distancia)) {
    iniciou = iniciarAcao(estado, ctx, e, daVez.id, miraDaArea(estado, ctx, e, daVez, alvo), saida);
  }
  const usado = iniciou ? daVez : basico;
  if (!iniciou && cabeBasico && !(experiente && controla(basico) && controleOcupado(estado, ctx, e, alvo))) {
    iniciou = iniciarAcao(estado, ctx, e, basico.id, alvo.id, saida);
  }
  if (tatico && !iniciou) ia.tentarEm = estado.tick + ticksDe(160);
  if (!tatico && !iniciou && e.arquetipo === 'boss' && distancia > basico.alcanceCelulas && !semVisao) {
    iniciou = atacarNaPerseguicao(estado, ctx, e, ia, alvo, distancia, daVez.id, saida);
  }
  if (iniciou) {
    // A reserva inclui a preparação e uma janela curta após o impacto.
    if (experiente && controla(usado)) {
      ia.reservouControle = alvo.id;
      ia.controleAte = estado.tick + ticksDe(Math.max(550, usado.conjuracaoMs) + 1450);
    }
    const furia = (e.criatura?.moralAte ?? 0) > estado.tick && moralDaEspecie(e.preset) === 'furia';
    const final = experiente && e.arquetipo === 'boss' && e.hp <= e.hpMax * 0.25;
    const intervalo = intervaloDeAtaqueMs(e, preset.intervaloAtaqueMs, regras.cadencia) * (furia || final ? 0.85 : 1);
    ia.proximoAtaqueTick = estado.tick + ticksDe(intervaloComAura(e, estado.tick, intervalo));
    ia.ataquesFeitos++;
  }
}

/** Fora do alcance do básico, o chefe pode antecipar um ataque do rodízio enquanto persegue. */
function atacarNaPerseguicao(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, alvo: Entidade, distancia: number, tentada: string, saida: EventoSimulacao[]): boolean {
  // Dá tempo de encostar antes de trocar o básico por magia. Se o alvo já foge, reage de imediato.
  const rumo = rumoPretendido(alvo);
  const foge = rumo && (alvo.px - e.px) * rumo.dx + (alvo.py - e.py) * rumo.dy >= 0;
  if (!foge && estado.tick - (ia.cacaDesdeTick ?? estado.tick) < ticksDe(ctx.balance.ia.caca.carenciaMs)) return false;
  for (let i = 0; i < e.habilidades.length; i++) {
    const id = e.habilidades[(ia.ataquesFeitos + i) % e.habilidades.length];
    if (!id || id === tentada || recargaRestante(estado, e.id, id) > 0) continue;
    const h = resolverHabilidade(ctx, id);
    if (!h || (h.politicaAlvo !== 'hostil' && h.politicaAlvo !== 'celula') || distancia > h.alcanceCelulas) continue;
    if (!tiroLivre(estado, ctx, celulaOcupada(e), celulaOcupada(alvo), e)) return false;
    const custo = custoDaHabilidade(ctx, e, h);
    if (!podePagar(e, custo.custoMana, custo.custoVida) || excedeLimite(estado, ctx, e, h.efeitos)) continue;
    if (iniciarAcao(estado, ctx, e, id, miraDaArea(estado, ctx, e, h, alvo), saida)) return true;
  }
  return false;
}

/** O chefe adianta o centro da área uma única vez. O aviso fica fixo, mesmo que o alvo mude de rumo. */
function miraDaArea(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, h: Habilidade, alvo: Entidade): Celula | string {
  if (h.politicaImpacto !== 'area' || h.tipoArea !== 'quadrado' || h.entrega) return alvo.id;
  if (e.arquetipo !== 'boss' && (!veterano(ctx, e) || e.nivel < NIVEL.cooperacao || !e.ia || (e.nivel < NIVEL.mestre && !reconheceu(e.ia, estado.tick) && e.arquetipo !== 'controlador'))) return alvo.id;
  const rumo = rumoPretendido(alvo);
  if (!rumo) return alvo.id;
  const norma = Math.hypot(rumo.dx, rumo.dy);
  if (!norma) return alvo.id;
  const passo = Math.min(ctx.balance.ia.cadencia.antecipacaoChefeCelulas, velocidadeAgora(alvo, estado, ctx) * h.conjuracaoMs / 1000);
  const mira = { x: Math.round(alvo.px + passo * rumo.dx / norma), y: Math.round(alvo.py + passo * rumo.dy / norma) };
  const de = celulaOcupada(e);
  return chebyshev(de, mira) <= h.alcanceCelulas && passavel(ctx.fase, mira.x, mira.y) && tiroLivre(estado, ctx, de, mira, e) ? mira : alvo.id;
}

/** 08/11/2026 (D-139): se a skill sai agora contra o alvo — em si mesmo, sempre; senão, no alcance e com linha. */
function alcancaAlvo(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, hab: Habilidade, alvo: Entidade, distancia: number): boolean {
  if (hab.politicaAlvo === 'proprio') return true;
  return distancia <= hab.alcanceCelulas && !semLinha(estado, ctx, e, hab, alvo);
}

/**
 * 04/11/2026 (D-132): o fôlego de caça. Marca desde quando o corpo a corpo persegue sem alcançar (e quantos níveis
 * está acima do alvo); ao alcançar, trocar de alvo ou largar, zera (-1, nunca apagado: o patch leva o valor).
 */
function marcarCaca(estado: EstadoJogo, e: Entidade, ia: EstadoIa, alvo: Entidade | null, longe: boolean): void {
  if (!longe || !alvo) {
    if ((ia.cacaDesdeTick ?? -1) >= 0) {
      ia.cacaDesdeTick = -1;
      ia.cacaNiveis = 0;
    }
    return;
  }
  if ((ia.cacaDesdeTick ?? -1) < 0) ia.cacaDesdeTick = estado.tick;
  ia.cacaNiveis = Math.max(0, e.nivel - alvo.nivel);
}

function aproximar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, ia: EstadoIa, celulaAlvo: Celula, saida: EventoSimulacao[], perfil: PerfilIa): void {
  const regras = ctx.balance.ia;
  celulaAlvo = flanquear(estado,ctx,e,ia,celulaAlvo);
  if ((ia.alertaDoBando ?? 0) > estado.tick && e.nivel >= 61 && chebyshev(e, celulaAlvo) >= 4 && ia.alvoId) {
    const d = buscarEntidade(estado, ia.alvoId);
    if (d?.bolsa && d.dominioMortos) {
      const rota = d.caminho[0] ?? celulaAlvo;
      const lado = e.x < rota.x ? -1 : 1;
      const corte = { x: rota.x + (Math.abs(rota.x - e.x) < Math.abs(rota.y - e.y) ? lado : 0),
        y: rota.y + (Math.abs(rota.x - e.x) >= Math.abs(rota.y - e.y) ? (e.y < rota.y ? -1 : 1) : 0) };
      if (celulaLivre(e, corte.x, corte.y, estado, ctx)) celulaAlvo = corte;
    }
  }
  const proxima = e.waypoints[0] ?? e.caminho[0];
  const bloqueado = proxima !== undefined && !emPasso(e) && !celulaLivre(e, proxima.x, proxima.y, estado, ctx);
  const semCaminho = !proxima;
  const alvoAndou = ia.alvoCacheX < 0 || manhattan({ x: ia.alvoCacheX, y: ia.alvoCacheY }, celulaAlvo) >= regras.recalcularDistancia;
  if (!semCaminho && !bloqueado && !alvoAndou) return;

  ia.alvoCacheX = celulaAlvo.x;
  ia.alvoCacheY = celulaAlvo.y;
  if (planejarCaminho(e, celulaAlvo, ctx, estado.tick, saida, regras.maxPassosPerseguicao, perigoDoCaminho(estado, ctx, e, perfil))) {
    ia.falhasCaminho = 0;
    return;
  }
  // Após algumas falhas seguidas, desiste deste alvo (§2.3: cache do perseguidor).
  ia.falhasCaminho++;
  if (ia.falhasCaminho >= regras.maxFalhasCaminho) {
    saida.push({ t: 'iaDesistiu', tick: estado.tick, id: e.id, alvoId: ia.alvoId ?? '' });
    voltarAPatrulhar(estado, e, ia);
  }
}

/**
 * Atirador e controlador recuam para a vizinha livre que mais se afasta do alvo.
 * Retorna se está recuando (passo em curso ou vizinha melhor encontrada); false = encurralado.
 */
function recuar(estado: EstadoJogo, ctx: ContextoSimulacao, e: Entidade, celulaAlvo: Celula): boolean {
  if (emPasso(e)) return true;
  let melhor: Celula | null = null;
  let melhorCheb = chebyshev({ x: e.x, y: e.y }, celulaAlvo);
  let melhorMan = manhattan({ x: e.x, y: e.y }, celulaAlvo);
  for (const d of CARDINAIS) {
    const [dx, dy] = VETOR_DIR[d];
    const c = { x: e.x + dx, y: e.y + dy };
    if (!celulaDeParada(e, c.x, c.y, estado, ctx)) continue;
    const cheb = chebyshev(c, celulaAlvo);
    const man = manhattan(c, celulaAlvo);
    if (cheb > melhorCheb || (cheb === melhorCheb && man > melhorMan)) {
      melhor = c;
      melhorCheb = cheb;
      melhorMan = man;
    }
  }
  e.direcao = 'parado';
  e.waypoints = [];
  e.caminho = melhor ? [melhor] : [];
  return melhor !== null;
}

