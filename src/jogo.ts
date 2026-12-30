import { iniciarViagem } from './progression/viagem';
import { recalcularFicha as atualizarViagem } from './progression/derivados';
// Sessão de campanha no navegador: simulação local (offline) + a cena compartilhada.
// A simulação só recebe comandos pela fila; a apresentação só lê o estado e os eventos.
// Marco 6B (13/10/2026): a sessão nasce de um slot de save (ou de um jogo novo nele) e grava
// sozinha (§3.5): a cada 30 s, ao subir de nível, equipar, pegar item, derrotar inimigo, ao
// suspender ou sair da página, e pelo botão "Menu".
// Marco 6C: fases do editor. "Testar agora" (`teste`) joga a fase com uma cópia do personagem do
// último save, sem gravar nada (D-042); um jogo novo também pode começar numa fase do jogador.
// Marco 10A-1 (14/10/2026): chegar à saída aberta leva à próxima fase da campanha (data/campanha.json):
// o registro novo é montado por `avancarFase` (pura), gravado, e a sessão recarrega a partir dele (D-052).
// Marco 14 (14/10/2026): o jogo novo num slot começa pela escolha de classe (ui/escolha-classe.ts); sem slot
// (pesquisa, jogar sem salvar) e no teste do editor, o personagem é aventureiro.
// Marco 11A (16/10/2026, D-066): a aventura do editor tem várias fases. O teste joga uma fase (`indice`) ou a aventura
// inteira em sequência (`seguir`); no slot, a saída leva à fase seguinte da aventura.

import type { Comando } from './core/comandos';
import { criarFila, enfileirar, retirarAte } from './core/comandos';
import { conteudoOficial, type Conteudo } from './core/conteudo';
import type { ContextoSimulacao } from './core/contexto';
import { resolverHabilidade } from './combat/compilar-habilidade';
import { clonarEstado, type Entidade, type EstadoJogo } from './core/estado';
import type { EventoSimulacao } from './core/eventos-simulacao';
import { simular } from './core/simulacao';
import { faseJsonDaAventura } from './editor/aventura';
import { criarJogador } from './entities/fabrica';
import { t } from './i18n';
import type { Dificuldade } from './modos/dificuldade';
import { iniciarLaco } from './plataforma/laco-navegador';
import { ORCAMENTO_SIM_SOLO_MS } from './core/loop';
import { sincronizarSlot } from './plataforma/nuvem';
import { sairDaTelaCheia } from './plataforma/sessao-tela';
import { carregarAventura } from './plataforma/aventuras';
import { carregarTileset } from './plataforma/tilesets';
import { regrasDoAparelho } from './plataforma/estilo';
import { lerPreferencias } from './plataforma/preferencias';
import { carregarTexturasTileset, type TexturasTileset } from './render/tileset-textura';
import { carregarSlot, criarAutosave, gravarRegistro, listarSlots, type Autosave } from './plataforma/saves';
import { Interpolador } from './render/interpolacao';
import { chaveDaFase, jogadorDoSave, VERSAO_SCHEMA, type Estatisticas, type RefFase, type RegistroProgresso } from './save/esquema';
import { concluirEnxame, contextoDaFase, estadoInicialDaFase, FASE_INICIAL, faseOficialOuGerada, faseSeguinte } from './save/fases-campanha';
import { avancarFase, personagemNoInicio } from './save/transicao';
import { chegadaNaFase, comRetorno, faseAnterior, recuperarPosicaoNaCampanha, referenciaConhecida } from './save/retorno';
import { mostrarAviso } from './ui/aviso';
import { montarCena } from './ui/cena';
import { temasDosPortais } from './save/destinos';
import { povoarQuebraveis } from './world/populacao';
import { mostrarEscolhaDeClasse } from './ui/escolha-classe';
import { criarPesquisa } from './ui/pesquisa';
import { medalhaoNoArco } from './ui/interface-toque';
import { validarFase } from './world/validacao-fase';

const ID_JOGADOR = 'j1';
const CLASSE_PADRAO = 'aventureiro';
const AUTOSAVE_MS = 30_000;
/** Quanto a tela de transição fica antes de recarregar a sessão na fase nova. */
const TRANSICAO_MS = 900;



export interface OpcoesJogo {
  /** Slot de save (1–3); null joga sem salvar. */
  slot: number | null;
  /** Fase de um jogo novo (o padrão é a primeira fase oficial). */
  faseNova?: RefFase;
  /** "Testar agora" do editor: id da aventura do jogador; nunca grava. */
  teste?: string;
  /** Marco 49 (D-194): no jogo sem salvar, as skills postas na barra (para rever as entregas na tela). */
  skills?: string[];
  /** Marco 11A: a fase da aventura no teste e se a saída segue para a próxima (testar a aventura inteira). */
  testeIndice?: number;
  testeSeguir?: boolean;
  /** Teste com pessoas (marco 7A): personagem novo na fase 1, sem save, com medidas e questionário. */
  pesquisa?: boolean;
  /** Marco 14: a classe do personagem novo (sem ela, o jogo novo num slot mostra a escolha). */
  classe?: string;
  /** Marco 15: a dificuldade escolhida na tela de slots (o personagem é o mesmo em qualquer uma). */
  dificuldade?: Dificuldade;
}

function montarContexto(conteudo: Conteudo, faseJson: unknown): ContextoSimulacao {
  const r = contextoDaFase(conteudo, faseJson);
  if (!r.ok) throw new Error(`fase inválida: ${r.erro}`);
  return r.ctx;
}

/** Marco 15: oficiais e geradas vêm de save/fases-campanha.ts; as aventuras do editor, do aparelho. */
export async function faseDaReferencia(ref: RefFase, conteudo: Conteudo): Promise<unknown> {
  if (ref.tipo !== 'aventura') return faseOficialOuGerada(ref, conteudo);
  const aventura = await carregarAventura(ref.id).catch(() => null);
  return aventura ? (faseJsonDaAventura(aventura, ref.indice ?? 0) ?? undefined) : undefined;
}

/** Marco 11A: as texturas do atlas do jogador; sem o atlas (apagado, outro aparelho), o terreno usa as cores. */
async function carregarTexturasDoAtlas(id: string): Promise<TexturasTileset | null> {
  const registro = await carregarTileset(id);
  return registro ? carregarTexturasTileset(registro) : null;
}

/** Marco 11A: quantas fases tem a aventura (1 para o resto: a sequência da campanha não usa). */
async function fasesDaAventura(ref: RefFase): Promise<number> {
  if (ref.tipo !== 'aventura') return 1;
  const aventura = await carregarAventura(ref.id).catch(() => null);
  return aventura?.fases.length ?? 1;
}

function novoEstado(ctx: ContextoSimulacao, personagem: Entidade | null = null, classeId = CLASSE_PADRAO): EstadoJogo {
  const { fase, conteudo } = ctx;
  const estado = estadoInicialDaFase(ctx);
  const spawn = fase.spawns[0] ?? { x: 1, y: 1 };
  const classe = conteudo.classes.get(classeId) ?? conteudo.classes.get(CLASSE_PADRAO);
  if (!classe) throw new Error('classe inicial ausente');
  // O jogador entra antes dos inimigos (a ordem das entidades é a do save desde o 6B).
  estado.entidades.unshift(personagem ? personagemNoInicio(personagem, spawn, ID_JOGADOR) : criarJogador(classe, ID_JOGADOR, spawn.x, spawn.y, ctx.balance));
  return estado;
}

/** O personagem do save jogado por último, para o teste do editor (ou null: personagem novo). */
async function personagemAtual(): Promise<Entidade | null> {
  try {
    const slots = await listarSlots();
    const recente = slots
      .flatMap((s) => (s.tipo === 'ok' ? [s.resumo] : []))
      .sort((a, b) => b.atualizadoEm - a.atualizadoEm)[0];
    if (!recente) return null;
    const r = await carregarSlot(recente.slot);
    return r && r !== 'invalido' ? (jogadorDoSave(r.estado) ?? null) : null;
  } catch {
    return null;
  }
}

function mostrarErro(raiz: HTMLElement, texto: string, voltarPara = './?jogo=campanha'): void {
  raiz.textContent = '';
  const tela = document.createElement('section');
  tela.className = 'tela-menu';
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.textContent = texto;
  const voltar = document.createElement('a');
  voltar.className = 'botao-menu';
  voltar.href = voltarPara;
  voltar.textContent = t(voltarPara.includes('editor') ? 'editor.voltar' : 'slots.voltar');
  tela.append(p, voltar);
  raiz.append(tela);
}

export async function iniciarJogo(raiz: HTMLElement, opcoes: OpcoesJogo): Promise<void> {
  const conteudo = conteudoOficial();
  const { teste } = opcoes;
  // O teste do editor nunca grava (D-042).
  const slot = teste ? null : opcoes.slot;
  const leitura = slot === null ? null : await carregarSlot(slot).catch(() => null);
  if (leitura === 'invalido') {
    // Nunca sobrescreve um save que não conseguiu ler: o jogador decide na tela de slots.
    mostrarErro(raiz, t('slots.erroLeitura'));
    return;
  }
  // Marco 14: jogo novo num slot sem classe escolhida -> a tela de escolha (o endereço volta com `&classe=`).
  if (slot !== null && !leitura && !opcoes.classe) {
    const nova = opcoes.faseNova;
    const fase = nova?.tipo === 'aventura' ? `&fase=${encodeURIComponent(`aventura:${nova.id}`)}` : nova?.tipo === 'gerada' && nova.params.tema ? `&fase=tema:${nova.params.tema}` : '';
    const dificuldade = opcoes.dificuldade ? `&dificuldade=${opcoes.dificuldade}` : '';
    mostrarEscolhaDeClasse(raiz, conteudo, `./?jogo=campanha&slot=${slot}${fase}${dificuldade}${location.search.includes('diag=1') ? '&diag=1' : ''}`);
    return;
  }
  const indiceTeste = opcoes.testeIndice ?? 0;
  const faseRef: RefFase = teste
    ? { tipo: 'aventura', id: teste, ...(indiceTeste > 0 && { indice: indiceTeste }) }
    : (leitura?.faseRef ?? opcoes.faseNova ?? FASE_INICIAL);
  const voltarPara = teste ? `./?editor=${encodeURIComponent(teste)}&fase=${indiceTeste}` : './?jogo=campanha';
  const faseJson = await faseDaReferencia(faseRef, conteudo);
  if (faseJson === undefined) {
    mostrarErro(raiz, t('slots.faseAusente'), voltarPara);
    return;
  }
  const validacao = validarFase(faseJson, new Set(conteudo.presets.keys()), conteudo.itens);
  if (!validacao.ok) {
    mostrarErro(raiz, t('editor.faseInvalida', { erro: validacao.erros[0]?.mensagem ?? '?' }), voltarPara);
    return;
  }
  const contextoBase = montarContexto(conteudo, validacao.fase);
  const ctx = { ...contextoBase, fase: comRetorno(contextoBase.fase, faseRef) };
  const estado = leitura?.estado ?? novoEstado(ctx, teste ? await personagemAtual() : null, opcoes.classe);
  if (leitura) for (const e of estado.entidades) { delete e.miraChuva; delete e.miraPrecisao; }
  // Marco 26 (D-113): a fase gravada antes dos quebráveis ganha os seus uma vez (as de depois já os têm).
  if (ctx.modo.objetosDeFase) povoarQuebraveis(estado, ctx);
  const jogador = jogadorDoSave(estado);
  if (jogador && leitura && faseRef.tipo === 'gerada') recuperarPosicaoNaCampanha(ctx.fase, estado, jogador);
  const idJogador = jogador?.id ?? ID_JOGADOR;
  if (opcoes.skills && slot === null) porNaBarra(estado, ctx, opcoes.skills);
  // Marco 17 (D-063): todo personagem ganha uma identidade (o certificado da arena se prende a ela).
  const bolsaDoJogador = jogador?.bolsa;
  if (bolsaDoJogador && !bolsaDoJogador.personagemId) bolsaDoJogador.personagemId = crypto.randomUUID();
  if (!leitura && !teste && jogador && bolsaDoJogador && ctx.modo.id === 'campanha') {
    iniciarViagem(bolsaDoJogador);
    atualizarViagem(jogador,ctx);
  }
  const certificado = leitura?.certificado ?? null;
  const estatisticas: Estatisticas = { ...(leitura?.estatisticas ?? { inimigosDerrotados: 0, mortes: 0 }) };

  let autosave: Autosave | null = null;
  // Marco 26 (D-122): o tempo de cada salvamento vai ao medidor da cena (que só existe depois).
  let anotarSalvamento: ((ms: number) => void) | null = null;
  const acoesExtras: HTMLElement[] = [];
  const criadoEm = leitura?.criadoEm ?? Date.now();
  const fasesVisitadas = leitura?.fasesVisitadas ?? {};
  const referenciasFases = leitura?.referenciasFases ?? {};
  if (slot !== null) {
    let avisouFalha = false;
    autosave = criarAutosave({
      slot,
      faseRef,
      nomeFase: ctx.fase.nome,
      criadoEm,
      fasesVisitadas,
      referenciasFases,
      certificado: () => certificado,
      estado: () => estado,
      estatisticas: () => estatisticas,
      aoGravar: (ms) => anotarSalvamento?.(ms),
      aoFalhar: () => {
        if (avisouFalha) return;
        avisouFalha = true;
        mostrarAviso(raiz, t('slots.falhaGravar'), 5000);
      },
    });
    const sair = document.createElement('button');
    sair.type = 'button';
    sair.className = 'botao-cabecalho';
    sair.textContent = t('slots.menu');
    medalhaoNoArco(sair, 'porta', t('medalhao.sair'));
    sair.setAttribute('aria-label', t('slots.salvarESair'));
    sair.dataset.pausa = 'sim';
    const salvar = autosave;
    sair.addEventListener('click', () => {
      sair.disabled = true;
      sairDaTelaCheia();
      // Marco 17: salvar pelo menu também certifica e envia para a nuvem (quando dá; nunca segura a saída).
      void salvar
        .agora()
        .then(() => sincronizarSlot(slot))
        .finally(() => {
          location.href = './?jogo=campanha';
        });
    });
    acoesExtras.push(sair);
  }
  const pesquisa = opcoes.pesquisa ? criarPesquisa({ ctx, estado: () => estado, idJogador }) : null;
  if (pesquisa) acoesExtras.push(pesquisa.botao);
  if (teste) {
    const voltar = document.createElement('a');
    voltar.className = 'botao-cabecalho';
    voltar.href = voltarPara;
    voltar.textContent = t('editor.voltarCurto');
    voltar.setAttribute('aria-label', t('editor.voltarAoEditor'));
    acoesExtras.push(voltar);
  }

  const fila = criarFila();
  // Marco 15: a dificuldade escolhida entra por comando (o estado só muda pela simulação).
  const definirDificuldade = (nivel: Dificuldade) => {
    enfileirar(fila, { tick: estado.tick, entidadeId: idJogador, cmd: { t: 'definirDificuldade', nivel } });
  };
  if (opcoes.dificuldade && opcoes.dificuldade !== estado.dificuldade) definirDificuldade(opcoes.dificuldade);
  // Marco 11A (D-066): o tileset do jogador (só nas aventuras do editor; a herança já veio resolvida na fase).
  const tileset = ctx.fase.tilesetId ? await carregarTexturasDoAtlas(ctx.fase.tilesetId) : null;
  const cena = await montarCena({
    raiz,
    ctx,
    tileset,
    idLocal: idJogador,
    estado: () => estado,
    emitir: (cmd: Comando) => enfileirar(fila, { tick: estado.tick, entidadeId: idJogador, cmd }),
    acoesExtras,
    // Marco 26 (D-112): os portais mostram a fase para onde levam.
    portais: temasDosPortais(faseRef, referenciasFases),
    // Marco 12: a campanha pausa (§2.15); o menu de pausa também salva e sai.
    pausaOJogo: true,
    dificuldade: { atual: () => estado.dificuldade, definir: definirDificuldade },
    acoesDaPausa: acoesExtras
      .filter((b): b is HTMLButtonElement => b instanceof HTMLButtonElement && b.dataset.pausa === 'sim')
      .map((b) => ({ rotulo: t('pausa.salvarESair'), fazer: () => { b.click(); } })),
  });
  if (!cena) return;
  anotarSalvamento = cena.anotarSalvamento;
  if (teste) mostrarAviso(raiz, t('editor.testeSemSave'), 4000);
  if (pesquisa) {
    pesquisa.ligar(cena.bus);
    mostrarAviso(raiz, t('pesquisa.boasVindas'), 6000);
  }

  if (autosave) {
    const a = autosave;
    // Jogo novo: o slot passa a existir já.
    if (!leitura) a.pedir();
    setInterval(a.pedir, AUTOSAVE_MS);
    for (const ev of ['subiuNivel', 'equipou', 'reviveu'] as const) cena.bus.on(ev, a.pedir);
    cena.bus.on('coletou', (ev) => {
      if (ev.tipo === 'item') a.pedir();
    });
    // Marco 26 (29/10/2026, D-122): o abate não grava mais na hora (o salvamento por tempo leva a contagem); só a
    // morte do próprio jogador. Numa luta cheia, era um save inteiro por abate.
    cena.bus.on('morreu', (ev) => {
      if (ev.id === idJogador) {
        estatisticas.mortes++;
        a.pedir();
      } else if (ev.porId === idJogador) estatisticas.inimigosDerrotados++;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void a.agora();
    });
    addEventListener('pagehide', () => {
      void a.agora();
    });
  }

  // Marco 10A-1: saída aberta -> próxima fase (D-052). Uma vez só por sessão.
  const sairDaFase = async (retorno = false): Promise<void> => {
    const totalDeFases = await fasesDaAventura(faseRef);
    if (teste) {
      // Testando a aventura inteira: a saída leva à fase seguinte (sem save); na última, volta ao editor.
      const seguinte = retorno && indiceTeste > 0 ? indiceTeste - 1 : opcoes.testeSeguir && indiceTeste + 1 < totalDeFases ? indiceTeste + 1 : null;
      mostrarAviso(raiz, t(seguinte === null ? 'fase.concluidaTeste' : 'fase.proximaTeste'), 3000);
      setTimeout(() => {
        location.href =
          seguinte === null
            ? voltarPara
            : `./?jogo=teste&fase=${encodeURIComponent(teste)}&indice=${seguinte}&seguir=1${location.search.includes('diag=1') ? '&diag=1' : ''}`;
      }, 1500);
      return;
    }
    // Marco 11A (D-066): com "Fases geradas no meu estilo" ligado, as regras do aparelho vão nos parâmetros da gerada.
    const estilo = lerPreferencias().estiloNasGeradas ? await regrasDoAparelho() : [];
    const candidata = retorno ? faseAnterior(faseRef, referenciasFases) : faseSeguinte(faseRef, totalDeFases, estilo);
    const proxima = candidata ? referenciaConhecida(candidata, referenciasFases) : null;
    if (!proxima) {
      saindo = false;
      mostrarAviso(raiz, t('fase.fimDaCampanha'), 6000);
      return;
    }
    if (slot === null || !autosave) {
      saindo = false;
      mostrarAviso(raiz, t('fase.concluida'), 4000);
      return;
    }
    const validacaoNova = validarFase(await faseDaReferencia(proxima, conteudo), new Set(conteudo.presets.keys()), conteudo.itens);
    if (!validacaoNova.ok) {
      saindo = false;
      mostrarAviso(raiz, t('slots.faseAusente'), 5000);
      return;
    }
    const ctxNovo = montarContexto(conteudo, validacaoNova.fase);
    const atual: RegistroProgresso = {
      versaoSchema: VERSAO_SCHEMA,
      slot,
      criadoEm,
      atualizadoEm: Date.now(),
      faseRef,
      nomeFase: ctx.fase.nome,
      estado: clonarEstado(estado),
      estatisticas: { ...estatisticas },
      fasesVisitadas,
      referenciasFases,
      certificado,
    };
    if (!retorno) atual.faseRef = concluirEnxame(faseRef, atual.estado, conteudo);
    // As fases oficiais e as aventuras do editor têm uma chegada definida pelo autor.
    const spawn = retorno || proxima.tipo === 'gerada'
      ? chegadaNaFase(comRetorno(ctxNovo.fase, proxima), retorno, fasesVisitadas[chaveDaFase(proxima)])
      : ctxNovo.fase.spawns[0] ?? { x: 1, y: 1 };
    const novo = avancarFase(
      atual,
      { ref: proxima, nome: ctxNovo.fase.nome, spawn, novoEstado: () => estadoInicialDaFase(ctxNovo), preservarRecursos: retorno },
      Date.now(),
    );
    await autosave.suspender();
    await gravarRegistro(novo);
    mostrarAviso(raiz, t('fase.entrando', { nome: ctxNovo.fase.nome }), TRANSICAO_MS + 2000);
    // A mesma URL (preserva `diag` e afins): a sessão reabre o slot já na fase nova.
    setTimeout(() => {
      location.reload();
    }, TRANSICAO_MS);
  };
  let saindo = false;
  cena.bus.on('saidaAlcancada', (ev) => {
    if (ev.id !== idJogador || saindo) return;
    saindo = true;
    sairDaFase(ev.retorno).catch(() => {
      saindo = false;
      mostrarAviso(raiz, t('slots.falhaGravar'), 5000);
    });
  });

  const interp = new Interpolador();
  const eventos: EventoSimulacao[] = [];
  iniciarLaco({
    medidor: cena.desempenho?.medidor, // D-219: `?perf=1`
    simular: (dtMs) => {
      interp.registrarAntesDoTick(estado);
      eventos.length = 0;
      simular(estado, ctx, retirarAte(fila, estado.tick), eventos, dtMs);
      for (const ev of eventos) cena.bus.emitir(ev.t, ev);
    },
    renderizar: (alpha) => {
      cena.quadro({
        alpha,
        agoraMs: performance.now(),
        posicao: (e) => interp.posicao(e, alpha),
        aoRemover: (id) => {
          interp.esquecer(id);
        },
      });
    },
    pausado: cena.pausado,
    quadroPermitido: cena.quadroPermitido,
    orcamentoMs: ORCAMENTO_SIM_SOLO_MS,
  });
}

/** Marco 49 (21/11/2026, D-194): as skills pedidas (as que existem) ficam conhecidas e na barra do jogo sem salvar. */
function porNaBarra(estado: EstadoJogo, ctx: ContextoSimulacao, ids: readonly string[]): void {
  const j = jogadorDoSave(estado);
  const validas = ids.filter((id) => !!resolverHabilidade(ctx, id));
  if (!j?.bolsa || validas.length === 0) return;
  for (const id of validas) if (!j.bolsa.conhecidas.some((c) => c.id === id)) j.bolsa.conhecidas.push({ id, rank: 1, caminhos: [] });
  j.bolsa.barra = Array.from({ length: Math.max(j.bolsa.barra.length, validas.length) }, (_, i) => validas[i] ?? j.bolsa?.barra[i] ?? null);
  j.habilidades = [...new Set([...j.habilidades, ...validas])];
}
