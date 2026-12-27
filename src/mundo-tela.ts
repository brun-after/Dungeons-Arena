import { lerSetas, type ReferenciasMapa } from './ui/referencias-mapa';
import { telaMundo } from './ui/tela-mundo';
import { msDe } from './core/tempo';
import { aplicarCalendario } from './mundo/calendario-vilas';
import { painelPersonagem, retratoPersonagem } from './ui/retrato-personagem';
import { formularioDeCriacao } from './ui/mundo-criar-personagem';
import capaSelecao from './assets/dungeons-portal.webp';
import { painelSino } from './ui/campanha-reino';
import { normalizarCodigo } from './input/atalhos';
import { lerPreferencias } from './plataforma/preferencias';
import { ConsultaParty } from './plataforma/consulta-party';
import { viagemCidade } from './ui/viagem-cidade';
// O modo Mundo usa o mesmo calendário e guia em cada troca de sala.
import { conteudoOficial, modoPorId } from './core/conteudo';
import { buscarEntidade, criarEstado } from './core/estado';
import { t, type ChaveTexto } from './i18n';
import type { AcaoDoMundo } from './mundo/acoes';
import type { AvisoDoMundo } from './mundo/avisos';
import { ID_LUGAR_MUNDO, lerLugar, montarLugar } from './mundo/lugares';
import { MODO_MUNDO, PERGAMINHO_RETORNO } from './mundo/sala-mundo';
import { ClienteArena } from './net/cliente';
import { MonitorDeConexao } from './net/qualidade';
import { iniciarLaco, relogioDoNavegador } from './plataforma/laco-navegador';
import { nuvemDoBuild } from './plataforma/nuvem';
import { enderecoDoServidor } from './plataforma/servidor';
import { sairDaTelaCheia } from './plataforma/sessao-tela';
import { conectarMundo, personagensDoMundo, excluirPersonagemDoMundo, type PedidoDoMundo, type PersonagemDoMundo } from './plataforma/transporte-colyseus';
import { dialogo, paragrafo } from './ui/mundo-dialogos';
import { acampamentosCurto, blocoDeAcampamentos, escolhaDeNascimento } from './ui/acampamentos-selecao';
import { criarEntradaDaCena } from './ui/entrada-da-cena';
import { faixaDeJogo, mostrarAviso } from './ui/aviso';
import { criarAcampamentosELoot } from './ui/mundo-acampamentos-loot';
import { montarCena, type Cena } from './ui/cena';
import { painelCargueiro } from './ui/cargueiro';
import { criarPaineisDaEconomia } from './ui/mundo-economia';
import { abrirMapa, abrirPortal, abrirRetorno, criarFaixaDoLugar, textoDoAviso } from './ui/mundo-paineis';
import { criarAnuncioDeChefe } from './ui/anuncio-chefe';
import { criarRelogioDoMundo } from './ui/relogio-mundo';
import { criarPainelSocial } from './ui/mundo-social';
import { reinoDoConteudo } from './mundo/reino';
import { criarCondutor } from './ui/condutor';
import { criarEscolhaDeRenascer } from './ui/escolha-renascer';
import { criarGuiaMundo, criarOrientacaoMundo, esquecerLapide, marcarLapide, type OrientacaoMundo } from './ui/orientacao-mundo';
import { abrirPortalTemporario } from './ui/portal-mapa';
import { PORTAL_TEMPORARIO } from './mundo/objetos-mundo';
import type { ContextoSimulacao } from './core/contexto';
import { proximaEtapa, type DestinoNoMapa } from './mundo/orientacao';
import { etapaNoAtlas } from './mundo/orientacao-atlas';
import { carregarTerrenoDoMapa, mundoContinuoNaTela, type MundoContinuoNaTela } from './ui/mundo-continuo-tela';
import { descidaDaTroca, mostrarDescida } from './ui/escada-tela';
import type { CenaDoMundo } from './ui/cena-mundo';
import { ENDERECO_DO_MENU } from './ui/menu';
import { ligarDesempenhoNoMundo, medirTransporte, type MedidorDeDesempenho } from './ui/desempenho-mundo';
// 09/11/2026 (D-144): 20 s (a sala nova pode estar nascendo: gerar a região leva tempo no servidor).
const ESPERA_ENTRADA_MS = 20_000;
/** Marco 41 (D-169): a cena nova aparece no máximo neste tempo, mesmo sem o personagem ou o chão prontos. */
const REVELAR_EM_MS = 4000;
const agoraMs = () => relogioDoNavegador.agoraMs();
const conteudo = conteudoOficial();
const modo = modoPorId(conteudo, MODO_MUNDO);
const reino = reinoDoConteudo(conteudo);
/**
 * Marco 55 (26/11/2026, D-208): no Mundo contínuo, o exterior é um lugar só (`mundo`): entra-se nele pelo slot (o
 * servidor põe o personagem ao lado da pedra da vila salva) e só se troca de sala para entrar num interior e voltar.
 */
const continuo = modo.continuo === true;
const lugarDaVila = (vila: string) => (continuo ? ID_LUGAR_MUNDO : `regiao:${vila}`);
/** Quanto a entrada espera a região de onde o personagem está chegar do trabalhador. */
const ESPERA_REGIAO_MS = 30_000;
/** 09/11/2026 (D-143): o terreno das outras regiões para o mapa do Portal temporário (gerado pela mesma semente). */
const terrenos = new Map<string, ContextoSimulacao>();
function terrenoDe(id: string): ContextoSimulacao | null {
  const guardado = terrenos.get(id);
  if (guardado) return guardado;
  const l = lerLugar(reino, id);
  if (l?.tipo !== 'regiao') return null;
  const ctx = montarLugar(conteudo, reino, l, modo).ctx;
  if (terrenos.size > 6) terrenos.clear();
  terrenos.set(id, ctx);
  return ctx;
}
function botao(texto: string, fazer: () => void, classe = 'botao-menu'): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = classe;
  b.textContent = texto;
  b.addEventListener('click', fazer);
  return b;
}
function voltarAoMenu(): HTMLAnchorElement {
  const a = document.createElement('a');
  a.className = 'link-menu';
  a.href = ENDERECO_DO_MENU;
  a.textContent = t('mundo.voltar');
  return a;
}
function mostrarErro(raiz: HTMLElement, texto: string): void {
  const el = telaMundo(raiz, voltarAoMenu);
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.textContent = texto;
  el.append(p);
}
/** A conta local do servidor sem nuvem (desenvolvimento): um id por aparelho. */
function contaLocal(): string {
  try {
    const guardado = localStorage.getItem('dungeons-arena:mundo-local');
    if (guardado) return guardado;
    const novo = Math.random().toString(36).slice(2, 12);
    localStorage.setItem('dungeons-arena:mundo-local', novo);
    return novo;
  } catch {
    return 'aparelho';
  }
}
/** O token da conta: o da nuvem do build; sem nuvem, a conta local do servidor de desenvolvimento (null: sem login). */
async function tokenDaConta(): Promise<string | null> {
  const nuvem = nuvemDoBuild();
  return nuvem ? await nuvem.token() : `local:${contaLocal()}`;
}

function nomeDaVila(id: string): string {
  const r = reino.regioes.find((x) => x.id === id);
  return r?.vila?.nome ?? r?.nome ?? id;
}

export async function iniciarMundo(raiz: HTMLElement): Promise<void> {
  const servidor = enderecoDoServidor();
  if (!servidor) {
    mostrarErro(raiz, t('mundo.semServidor'));
    return;
  }
  const token = await tokenDaConta();
  if (token === null) {
    const el = telaMundo(raiz, voltarAoMenu);
    const p = document.createElement('p');
    p.textContent = t('mundo.precisaConta');
    el.append(p, botao(t('mundo.entrarConta'), () => void nuvemDoBuild()?.entrar()));
    return;
  }
  const el = telaMundo(raiz, voltarAoMenu);
  const carregando = document.createElement('p');
  carregando.textContent = t('mundo.carregando');
  el.append(carregando);
  let lista: PersonagemDoMundo[];
  let limiteSlots: number;
  try {
    ({ personagens: lista, limiteSlots } = await personagensDoMundo(servidor, token));
  } catch {
    mostrarErro(raiz, t('mundo.falhaLista'));
    return;
  }
  carregando.remove();
  // D-205 (25/11/2026): a sala de seleção (entrega visual da VPS): o palco com o retrato do escolhido e o cartão dele
  // (jogar, excluir, a ficha e a aparência num recolhível), e os espaços da conta embaixo para escolher ou criar.
  el.classList.add('sala-selecao-mundo');
  el.style.setProperty('--capa-selecao', `url("${capaSelecao}")`);
  const grade = document.createElement('div');
  grade.className = 'mundo-grade-personagens';
  const palco = document.createElement('div');
  palco.className = 'mundo-palco';
  const selecao = document.createElement('nav');
  selecao.className = 'mundo-selecao-slots';
  selecao.setAttribute('aria-label', t('mundo.selecao.rotulo'));
  grade.append(palco, selecao);
  el.append(grade);
  const inicial = lista[0]?.slot ?? 1;
  for (let slot = 1; slot <= limiteSlots; slot++) {
    const p = lista.find((x) => x.slot === slot);
    const cartao = document.createElement('div');
    cartao.className = 'cartao-slot';
    const h = document.createElement('h2');
    h.textContent = p?.nome ?? t('mundo.selecao.criar');
    cartao.append(h);
    const classeEnivel = p ? t('mundo.selecao.classe', { classe: conteudo.classes.get(p.classeId)?.nome ?? p.classeId, nivel: p.nivel }) : '';
    let montar: () => void;
    if (p) {
      cartao.append(paragrafo(classeEnivel, 'mundo-classe-selecionada'));
      const resumo = document.createElement('p');
      resumo.className = 'resumo-slot';
      resumo.textContent = t('mundo.localDoPersonagem', { slot, vila: nomeDaVila(p.vilaSalva) });
      const jogar = botao(t('mundo.jogar'), () => {
        escolhaDeNascimento(p, reino, nomeDaVila, nascer => {
          void jogarNoMundo(raiz, servidor, token, { lugar: lugarDaVila(p.vilaSalva), slot, nascer });
        });
      });
      jogar.setAttribute('aria-label', t('mundo.jogarRotulo', { nome: p.nome }));
      const excluir = botao(t('mundo.excluir'), () => {
        const d = dialogo(t('mundo.excluirTitulo', { nome: p.nome }));
        d.corpo.append(paragrafo(t('mundo.excluirAviso', { nome: p.nome })));
        const rotulo = document.createElement('label');
        rotulo.className = 'campo-mundo';
        rotulo.textContent = t('mundo.excluirNome');
        const nome = document.createElement('input');
        nome.maxLength = 24;
        nome.autocomplete = 'off';
        rotulo.append(nome);
        const erro = paragrafo('');
        erro.setAttribute('role', 'alert');
        const confirmar = botao(t('mundo.excluirConfirmar'), () => {
          confirmar.disabled = true;
          nome.disabled = true;
          void excluirPersonagemDoMundo(servidor, token, slot, nome.value).then(() => {
            d.fechar();
            return iniciarMundo(raiz);
          }).catch((e: unknown) => {
            const motivo = e instanceof Error ? e.message : '';
            const chave = motivo === 'ja_jogando' ? 'mundo.excluirOnline' : motivo === 'mercado_pendente' ? 'mundo.excluirMercado' : 'mundo.excluirFalha';
            erro.textContent = t(chave);
            nome.disabled = false;
            confirmar.disabled = nome.value !== p.nome;
          });
        }, 'botao-menu botao-perigo');
        confirmar.disabled = true;
        nome.addEventListener('input', () => { confirmar.disabled = nome.value !== p.nome; });
        d.corpo.append(rotulo, erro, confirmar);
        nome.focus();
      }, 'botao-menu botao-perigo');
      excluir.setAttribute('aria-label', t('mundo.excluirTitulo', { nome: p.nome }));
      const acoes = document.createElement('div');
      acoes.className = 'acoes-slot';
      acoes.append(jogar, excluir);
      const ficha = document.createElement('details');
      ficha.className = 'mundo-ficha-selecionada';
      const abrirFicha = document.createElement('summary');
      abrirFicha.textContent = t('mundo.selecao.ficha');
      ficha.append(abrirFicha);
      // A troca de skin refaz o retrato do palco sem fechar a ficha.
      ficha.addEventListener('toggle', () => {
        if (ficha.open && ficha.childElementCount === 1) ficha.append(painelPersonagem(p.classeId, p.previa ? { ...p.previa, nivel: p.nivel } : undefined, { escolherSkin: true, atualizarRetratoExterno: () => { montar(); } }));
      });
      cartao.append(resumo, blocoDeAcampamentos(p.acampamentos, (id) => reino.regioes.find((r) => r.id === id)?.nome ?? id), acoes, ficha);
      if (!p.previa?.atributos) cartao.append(paragrafo(t('mundo.selecao.semFicha')));
      montar = () => {
        const retrato = retratoPersonagem(p.classeId, p.previa);
        retrato.classList.add('mundo-retrato-palco');
        const anterior = palco.querySelector('.mundo-retrato-palco');
        if (anterior && cartao.parentElement === palco) anterior.replaceWith(retrato);
        else palco.replaceChildren(retrato, cartao);
      };
    } else {
      // Só renderiza a prévia dos espaços visitados e preserva o nome ao trocar de espaço.
      montar = () => {
        if (!cartao.querySelector('form')) {
          cartao.append(formularioDeCriacao(slot, conteudo.classes, (classeId, nome) => {
            void jogarNoMundo(raiz, servidor, token, { lugar: lugarDaVila(reino.inicio), slot, criar: { classeId, nome } });
          }));
        }
        palco.replaceChildren(cartao);
      };
    }
    const seletor = botao(p?.nome ?? t('mundo.selecao.vazio'), () => {
      for (const outro of selecao.querySelectorAll('button')) outro.setAttribute('aria-pressed', String(outro === seletor));
      montar();
    }, 'mundo-slot-seletor');
    seletor.setAttribute('aria-label', p ? t('mundo.selecao.escolher', { nome: p.nome }) : t('mundo.selecao.criarNo', { n: slot }));
    seletor.setAttribute('aria-pressed', 'false');
    const detalhe = document.createElement('small');
    detalhe.textContent = p ? classeEnivel + acampamentosCurto(p.acampamentos) : t('mundo.slot', { n: slot });
    seletor.append(detalhe);
    selecao.append(seletor);
    if (slot === inicial) seletor.click();
  }
}

/**
 * Marco 41 (D-169): a cena de antes na troca de sala (sai quando a nova está pronta). Ela segue ligada até sair: a
 * vista dela (onde o jogador estava) é lida na hora em que a nova aparece, e as teclas mantidas passam para a nova.
 */
interface TrocaDeCena {
  tirar: () => void;
  cena: CenaDoMundo | null;
  /** Marco 56 (D-209): veio por uma escada (a cena nova sai do escuro). */
  escada?: boolean;
  /** Marco 57 (D-211): entrando numa dungeon, a runa sorteada; a cena nova só aparece depois que ela pousa. */
  sorteio?: Promise<void>;
  desempenho?: MedidorDeDesempenho | null; // D-219: o relatório `?perf=1` segue de um lugar para o outro
}

/** Espera o bemVindo (ou a recusa) da sala. */
async function esperarEntrada(eu: ClienteArena): Promise<boolean> {
  const inicio = Date.now();
  while (!eu.conectado && eu.erro === null && Date.now() - inicio < ESPERA_ENTRADA_MS) {
    await new Promise((r) => setTimeout(r, 30));
  }
  return eu.conectado;
}

/** Marco 55 (D-208): espera o personagem aparecer no estado e a região de onde ele está chegar do trabalhador. */
async function esperarRegiaoDoJogador(eu: ClienteArena, noAtlas: MundoContinuoNaTela): Promise<boolean> {
  const inicio = Date.now();
  const achar = () => (eu.previsto && eu.entidadeId ? buscarEntidade(eu.previsto, eu.entidadeId) : undefined);
  let e = achar();
  while (!e && Date.now() - inicio < ESPERA_ENTRADA_MS) {
    await new Promise((r) => setTimeout(r, 30));
    e = achar();
  }
  return e ? await noAtlas.esperarRegiao(e.x, e.y, ESPERA_REGIAO_MS) : false;
}

function motivoDoErro(e: unknown): string {
  const texto = e instanceof Error ? e.message : '';
  const conhecido = ['sem_conta', 'ja_jogando', 'sem_personagem', 'fora_da_vila_salva', 'bilhete_invalido'].find((m) => texto.includes(m));
  return conhecido ? t(`mundo.erro.${conhecido}` as ChaveTexto) : t('mundo.falha');
}

/** 09/11/2026 (D-144): as recusas que não melhoram tentando de novo (o resto é rede, sala nascendo ou saindo). */
const RECUSAS_DEFINITIVAS = ['sem_conta', 'sem_personagem', 'fora_da_vila_salva', 'bilhete_invalido'];
const TENTATIVAS_DE_ENTRADA = 3;
const ESPERA_AQUECER_MS = 60_000;

/**
 * 09/11/2026 (D-144): conecta com novas tentativas. A troca de sala caía na tela de erro por uma falha passageira
 * (a sala antiga ainda soltando o personagem, a nova nascendo, a rede do celular piscando).
 */
async function conectarComTentativas(servidor: string, token: string, pedido: PedidoDoMundo): Promise<Awaited<ReturnType<typeof conectarMundo>>> {
  let ultimoErro: unknown = null;
  const inicio = Date.now();
  // Marco 55 (D-208): o servidor que acabou de subir monta o atlas (~20 s) e responde `mundo_aquecendo` até lá.
  const aquecendo = () => ultimoErro instanceof Error && ultimoErro.message.includes('mundo_aquecendo') && Date.now() - inicio < ESPERA_AQUECER_MS;
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_ENTRADA || aquecendo(); tentativa++) {
    if (tentativa > 0) await new Promise((r) => setTimeout(r, aquecendo() ? 1500 : 600 * tentativa));
    try {
      return await conectarMundo(servidor, token, pedido);
    } catch (e) {
      ultimoErro = e;
      const texto = e instanceof Error ? e.message : '';
      if (RECUSAS_DEFINITIVAS.some((m) => texto.includes(m))) break;
    }
  }
  throw ultimoErro instanceof Error ? ultimoErro : new Error('falha');
}
/**
 * Entra num lugar e joga; a troca de sala chama de novo, com o bilhete. 09/11/2026 (D-144): o token é renovado a
 * cada entrada (o da nuvem vence em 1 h) e, se a viagem pelo bilhete falhar de vez, o personagem volta pela vila
 * salva (`vilaSalva`) em vez de cair na tela de erro.
 * Marco 41 (14/11/2026, D-169): na troca, a cena de antes fica na tela (parada no último quadro) enquanto a nova
 * conecta e monta escondida por cima; quando o personagem já está na sala nova, a nova aparece e a velha sai
 * (`troca`). Sem tela preta: na passagem entre as regiões, os dois mapas mostram o mesmo trecho, e a câmera começa
 * com o personagem no mesmo ponto da vista em que estava.
 */
async function jogarNoMundo(raiz: HTMLElement, servidor: string, tokenAntigo: string, pedido: PedidoDoMundo, orientacao: OrientacaoMundo = criarOrientacaoMundo(), vilaSalva: string | null = null, troca: TrocaDeCena | null = null): Promise<void> {
  const anterior = troca?.tirar ?? null;
  /** Tira a cena de antes (se ainda está na tela) e mostra o erro. */
  const falhar = (texto: string) => {
    anterior?.();
    mostrarErro(raiz, texto);
  };
  const lugar = lerLugar(reino, pedido.lugar);
  if (!lugar) {
    falhar(t('mundo.falha'));
    return;
  }
  if (!anterior) raiz.textContent = '';
  const nomeDoLugar = lugar.tipo === 'regiao' ? lugar.regiao.nome : lugar.tipo === 'masmorra' ? lugar.masmorra.nome : lugar.tipo === 'covil' ? lugar.covil.nome : reino.nome;
  // A camada desta cena: escondida até o personagem chegar, por cima da de antes.
  const camada = document.createElement('div');
  camada.className = 'camada-mundo';
  if (anterior) camada.style.visibility = 'hidden';
  raiz.append(camada);
  const entrada = anterior ? null : criarEntradaDaCena(camada, pedido.bilhete ? t('mundo.trocando', { lugar: nomeDoLugar }) : t('mundo.conectando'));
  const token = (await tokenDaConta().catch(() => null)) ?? tokenAntigo;
  // Sem a viagem, a volta pela vila salva (a ficha já foi gravada pela sala anterior).
  const voltarPelaVila = (): boolean => {
    if (!pedido.bilhete || pedido.slot === undefined || !vilaSalva) return false;
    camada.remove();
    void jogarNoMundo(raiz, servidor, token, { lugar: lugarDaVila(vilaSalva), slot: pedido.slot }, orientacao, null, troca && { tirar: troca.tirar, cena: null });
    return true;
  };
  let conexao: Awaited<ReturnType<typeof conectarMundo>>;
  try {
    conexao = await conectarComTentativas(servidor, token, pedido);
  } catch (e) {
    if (voltarPelaVila()) return;
    falhar(motivoDoErro(e));
    return;
  }
  // D-169: o mapa da região pode já estar pronto (preparado enquanto se andava pela passagem).
  const noAtlas: MundoContinuoNaTela | null = continuo && lugar.tipo === 'mundo' ? mundoContinuoNaTela(conteudo, reino, modo) : null;
  const base = noAtlas?.atlas.ctx ?? (lugar.tipo === 'regiao' ? terrenoDe(pedido.lugar) : null) ?? montarLugar(conteudo, reino, lugar, modo).ctx;
  const ctx = { ...base, modo: { ...base.modo } };
  const rede = medirTransporte(conexao.transporte); // D-219: a leitura das mensagens no `?perf=1`
  const eu = new ClienteArena({ ctx, transporte: rede.transporte, nome: '', pedidoFicha: null, agoraMs });
  let visoesExternas: Extract<AvisoDoMundo, { tipo: 'visoesParty' }>['visoes'] = [];
  const consultaParty = new ConsultaParty();
  const pollingParty: { timer?: ReturnType<typeof setInterval> } = {};
  let membrosParty: Extract<AvisoDoMundo, { tipo: 'grupo' }>['membros'] = [];
  let diferencaRelogioMs = 0;
  const horaDaSala = () => Date.now() + diferencaRelogioMs;
  let pontosAcampados: import('./ui/mundo-continuo-tela').PontoDeAcampamento[] = [];
  let ultimoLugar: Extract<AvisoDoMundo, { tipo: 'lugar' }> | null = null;
  const avisosAntes: AvisoDoMundo[] = [];
  eu.aoMundo = (a) => avisosAntes.push(a);
  eu.entrar();
  if (!(await esperarEntrada(eu))) {
    await conexao.encerrar();
    if (voltarPelaVila()) return;
    falhar(t('mundo.falha'));
    return;
  }
  // Marco 55 (D-208): a região de onde o personagem está chega antes da cena (as outras vêm andando).
  if (noAtlas && !(await esperarRegiaoDoJogador(eu, noAtlas))) {
    await conexao.encerrar();
    falhar(t('mundo.falha'));
    return;
  }
  const vazio = criarEstado({ semente: 0, faseId: ctx.fase.id });
  const monitor = new MonitorDeConexao();
  const faixa = criarFaixaDoLugar();
  const anuncioChefe = criarAnuncioDeChefe(ctx, eu.entidadeId ?? 'p1');
  let pararLaco: (() => void) | null = null;
  let cena: Cena | null = null;
  let saindo = false;
  const avisar = (texto: string, ms?: number) => {
    mostrarAviso(camada.querySelector<HTMLElement>('.camada-ui') ?? camada, texto, ms);
  };
  const idDoJogador = () => eu.entidadeId ?? 'p1';
  const vilaSalvaAgora = (): string | null => ultimoLugar?.vilaSalva ?? vilaSalva;
  const estadoAtual = () => eu.previsto;
  const enviarAcao = (acao: AcaoDoMundo) => {
    eu.acaoDoMundo(acao);
  };
  // Marco 53 (22/11/2026, D-203): o condutor anda sozinho até o ponto do mapa ou atrás do companheiro seguido.
  const condutor = criarCondutor(() => ctx.fase, (cmd) => { eu.enviarComando(cmd); }, (c) => {
    if (c) avisar(c.tipo === 'seguir' ? t('mundo.condutor.seguindo', { nome: c.nome }) : t('mundo.condutor.indo'), 3500);
  });
  const social = criarPainelSocial({
    ctx, reino, estado: estadoAtual, idLocal: idDoJogador, enviar: enviarAcao, avisar: (texto) => { avisar(texto, 4000); },
    seguir: (nome) => { condutor.conduzir(nome ? { tipo: 'seguir', nome } : null); },
    seguindo: () => { const c = condutor.atual(); return c?.tipo === 'seguir' ? c.nome : null; },
  });
  const cargueiro = painelCargueiro(ctx, enviarAcao);
  const economia = criarPaineisDaEconomia({
    abrirCampanha: () => { sino.abrirNaTaverna(); },
    ctx,
    reino,
    eu: () => (eu.previsto ? (buscarEntidade(eu.previsto, idDoJogador()) ?? null) : null),
    enviar: enviarAcao,
    marcarMissao: (lugar, nome) => {
      orientacao.definir({ nome, lugar });
      verMapa();
    },
    fogoLocal: () => {
      const estado = eu.previsto;
      if (!estado) return undefined;
      const ator = buscarEntidade(estado, idDoJogador());
      if (!ator) return undefined;
      const ref = 'acampamento:' + (ator.bolsa?.personagemId || ator.id);
      const fogo = estado.objetos.find(o => o.tipo === 'fogueira' && o.ref === ref && Math.hypot(o.x - ator.x, o.y - ator.y) < 8);
      return fogo && { restante: msDe(Math.max(0, fogo.valor - estado.tick)), usado: fogo.valor !== 0 };
    },
    agoraMs: () => Date.now(),
  });
  const viagem = viagemCidade({ ctx, reino, agora:horaDaSala, lugar:()=>lugarAgora(), jogador:()=>euAgora(), enviar:enviarAcao,
    emitir:cmd=>{ eu.enviarComando(cmd); }, marcar:d=>{
      const a = noAtlas?.areaDe(d.lugar);
      if (a && d.ponto) d.ponto = { x:d.ponto.x+a.dx, y:d.ponto.y+a.dy };
      orientacao.definir(d); verMapa();
    } });
  const relogio = criarRelogioDoMundo(ctx.balance.mundo.ciclo, (texto) => { avisar(texto, 4000); }, horaDaSala, { reino, calendario: ctx.balance.mundo.calendarioVilas, ir:()=>{ viagem.abrir(); } });
  // 06/12/2026 (D-218): os botões Acampamentos e Loot (engrenagem) e, com a cena, a lista de loots próximos.
  const sino=painelSino(camada,enviarAcao,m=>{
    const lugar='regiao:'+m.regiao, area=noAtlas?.areaDe(lugar);
    orientacao.definir({lugar,nome:m.titulo,ponto:{x:m.x+(area?.dx??0),y:m.y+(area?.dy??0)}});
  },id=>id==='vespera'?'Véspera':reino.regioes.find(r=>r.id===id)?.nome??id,ctx.balance.mundo.sino,avisar);
  const extras = criarAcampamentosELoot({ ctx, reino,abrirCampanha:sino.abrir,
    marcar: r => {
      const lugar = 'regiao:' + r.regiao;
      const area = noAtlas?.areaDe(lugar);
      orientacao.definir({ lugar, nome: r.barraca ? r.criador ?? 'Party' : 'Meu acampamento',
        ponto: { x: r.x+(area?.dx ?? 0), y: r.y+(area?.dy ?? 0) } });
    }, enviar: enviarAcao, emitir: (c) => { eu.enviarComando(c); }, euAgora: () => euAgora(), lugarAgora: () => lugarAgora(), camada, abrirAmigos: social.abrirAmigos, abrirMissoes: () => { economia.abrirDiario(); } });
  const desmontar = () => {
    clearInterval(pollingParty.timer);
    cargueiro.fechar(); viagem.fechar(); relogio.destruir();
    pararLaco?.();
    cena?.desmontar(); extras.destruir();
    cena = null;
    removeEventListener('keydown', teclaMapa);
    const mapa = document.querySelector<HTMLDialogElement>('dialog.mapa-expandido');
    mapa?.close();
    mapa?.remove();
  };
  const euAgora = () => (eu.previsto ? buscarEntidade(eu.previsto, idDoJogador()) : undefined);
  /** O lugar de onde se está: a zona da posição, no Mundo contínuo; o da sala, fora dele. */
  const lugarAgora = (): string => {
    const e = euAgora();
    return (noAtlas && e ? noAtlas.zonaDe(e.x, e.y) : null) ?? ultimoLugar?.lugar ?? pedido.lugar;
  };
  const etapaDe = (d: DestinoNoMapa) => (noAtlas ? etapaNoAtlas(reino, noAtlas.atlas.atlas, lugarAgora(), d) : proximaEtapa(reino, pedido.lugar, d, ctx.fase));
  const referenciasMapa: ReferenciasMapa = {
    atlas: noAtlas?.atlas ?? null, observarMapa: noAtlas?.observarMapa, lugar: lugarAgora, membros: () => membrosParty,
    acampamentos: () => pontosAcampados, setas: lerSetas(),
  };
  const verMapa = () => {
    if (!ultimoLugar || document.querySelector('.mapa-expandido')) return;
    enviarAcao({ a: 'acampamentos', op: 'ver' });
    const lugarDoMapa = lugarAgora();
    const atlasDoMapa = continuo ? noAtlas ?? mundoContinuoNaTela(conteudo, reino, modo) : null;
    abrirMapa(reino, lugarDoMapa, ultimoLugar.descobertas, ultimoLugar.vilaSalva, {
      ctx, ctxDe: async id => atlasDoMapa ? carregarTerrenoDoMapa(atlasDoMapa, id, ESPERA_REGIAO_MS) : terrenoDe(id),
      referenciasMapa,
      estado: estadoAtual, idLocal: idDoJogador(), membros: membrosParty, orientacao,
      andar: p => { condutor.conduzir({ tipo: 'ponto', ...p }); },
    });
  };
  const teclaMapa = (ev: KeyboardEvent) => {
    // 19/11/2026 (D-187): a tecla do mapa vem das Configurações (o M, por padrão).
    if (ev.repeat || ev.defaultPrevented) return;
    if (ev.target instanceof HTMLElement && ev.target.closest('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('dialog[open]')) return;
    const codigo = normalizarCodigo(ev.code), atalhos = lerPreferencias().atalhos;
    if (codigo === atalhos.mapa) verMapa();
    else if (codigo === atalhos.portal) usarPortal(); // 07/12/2026: o Portal temporário e a Pedra de retorno.
    else if (codigo === atalhos.retorno) usarRetorno();
    else return;
    ev.preventDefault();
  };
  const tratarAviso = (a: AvisoDoMundo) => {
    viagem.receber(a);
    if (a.tipo === 'desafio' || a.tipo === 'erroDesafio') {
      if (a.tipo === 'desafio' && a.placar.fase === 'jogando' && !extras.party.jogando()) condutor.conduzir(null);
      extras.party.receber(a);
      return;
    }
    if(a.tipo==='sino'){sino.receber(a);return;}
    if (a.tipo === 'calendario') { diferencaRelogioMs = a.agora - Date.now(); return; }
    if (a.tipo === 'acampamentos') { pontosAcampados = a.resumo?.map(r => ({
      ...r, abrir: () => { if (r.destino) extras.detalhe(r.destino); },
    })) ?? a.pontos ?? [];
      extras.receber(a);
      return; }
    if (a.tipo === 'salvo' && ultimoLugar) ultimoLugar.vilaSalva = a.vila;
    if (a.tipo === 'lugar') {
      ultimoLugar = a;
      enviarAcao({ a: 'grupo', op: 'consultar' });
      enviarAcao({ a: 'vinculos', op: 'consultar' });
      faixa.mostrar(a);
      anuncioChefe.chegou();
      if (a.pvp && !document.body.classList.contains('toque')) avisar(t('mundo.perigo.perigoso'), 6000);
    } else if (a.tipo === 'destinosRetorno') {
      abrirRetorno(a, reino, destino => { eu.viajar(destino, 'pergaminho'); });
    } else if (a.tipo === 'portais') {
      abrirPortal(a, horaDaSala, (destino, pagamento) => {
        eu.viajar(destino, pagamento);
      });
    } else if (a.tipo === 'visoesParty') {
      consultaParty.concluir();
      visoesExternas = a.visoes;
    } else if (a.tipo === 'quadro' || a.tipo === 'missoes' || a.tipo === 'mesclaAcampamento') {
      if (a.tipo === 'quadro') economia.quadro(a); else if (a.tipo === 'missoes') economia.missoes(a); else economia.mescla(a); // D-217
    } else if (a.tipo === 'remessaConcluida') {
      economia.fecharCaixa();
    } else if (a.tipo === 'cargueiro') {
      cargueiro.mostrar(a);
    } else if (a.tipo === 'cargueiroSaiu') {
      cargueiro.fechar();
      if (a.taxa) avisar(`O Cargueiro foi atingido e fugiu! Taxa de ${a.taxa} de ouro. Saldo de ${a.saldo}.`, 6500);
    } else if (a.tipo === 'banco') {
      economia.banco(a);
    } else if (a.tipo === 'mercado') {
      economia.mercado(a);
    } else if (a.tipo === 'missao') {
      avisar(economia.missao(a), 4000);
    } else if (a.tipo === 'vinculos' || a.tipo === 'conviteEnviado') social.receber(a);
    else if (a.tipo === 'chat') {
      social.chat(a);
    } else if (a.tipo === 'grupo') {
      membrosParty = a.membros;
      extras.party.receber(a);
      social.grupo(a);
    } else if (a.tipo === 'convite') {
      social.convite(a);
    } else if (a.tipo === 'troca') {
      social.troca(a);
    } else if (a.tipo === 'evento') {
      // Marco 30 (D-129): o evento da região vai para o chat (canal do Mundo) e para a faixa de avisos.
      const min = Math.max(1, Math.ceil((a.fim - horaDaSala()) / 60_000));
      const texto = a.mercador ? t('mundo.evento.mercadorLocal', { min, ...a.mercador })
        : a.evento ? t(`mundo.evento.${a.evento}` as ChaveTexto, { min, pct: ctx.balance.mundo.eventos.luaLootPct }) : t('mundo.evento.fim');
      social.chat({ tipo: 'chat', canal: 'sistema', de: '', texto });
      avisar(texto, 6000);
    } else if (a.tipo === 'portalAberto') {
      const nome = reino.regioes.find((r) => a.destino === `regiao:${r.id}`)?.nome ?? a.destino;
      avisar(t('mundo.portalT.aberto', { nome, s: Math.max(1, Math.round((a.fim - horaDaSala()) / 1000)) }), 5000);
    } else if (a.tipo === 'trocarSala') {
      if (saindo) return;
      saindo = true;
      // D-169: o laço para (o último quadro fica na tela); a cena só sai quando a nova estiver pronta.
      pararLaco?.();
      pararLaco = null;
      const tirar = () => {
        desmontar();
        camada.remove();
      };
      // Marco 56 (27/11/2026, D-209): entrar, trocar de andar ou sair de uma masmorra: os degraus na tela.
      const escada = descidaDaTroca(reino, pedido.lugar, a.lugar, ctx.conteudo.dimensoes);
      const mostrada = escada ? mostrarDescida(camada, escada, [...ctx.conteudo.dimensoes.values()], matchMedia('(prefers-reduced-motion: reduce)').matches) : null;
      // A sala de antes já soltou o personagem: a nova conecta sem esperar o fechamento desta.
      void conexao.encerrar();
      void jogarNoMundo(raiz, servidor, token, { lugar: a.lugar, bilhete: a.bilhete, instancia: a.instancia, ...(pedido.slot !== undefined && { slot: pedido.slot }) }, orientacao, ultimoLugar?.vilaSalva ?? vilaSalva, { tirar, cena: cena?.mundo ?? null, desempenho: cena?.desempenho?.medidor ?? null, escada: escada !== null, ...(mostrada && { sorteio: mostrada.pronto }) });
    } else {
      const texto = textoDoAviso(a);
      if (texto && a.tipo === 'recusa') extras.party.recusa(texto);
      if (texto) avisar(texto, 4000);
    }
  };
  const sair = document.createElement('button');
  sair.type = 'button';
  sair.className = 'botao-cabecalho';
  sair.textContent = t('mundo.sair');
  sair.setAttribute('aria-label', t('mundo.sairRotulo'));
  sair.addEventListener('click', () => {
    if (saindo) return;
    saindo = true;
    sair.disabled = true;
    sairDaTelaCheia();
    // Não encerre o transporte entre a confirmação na ficha e o processamento pela sala.
    const limite = agoraMs() + 3000;
    const finalizar = () => {
      if (eu.retornoDosPontos === 'aguardando' && eu.conectado && agoraMs() < limite) {
        setTimeout(finalizar, 30);
        return;
      }
      desmontar();
      void conexao.encerrar().finally(() => {
        location.href = './?jogo=mundo';
      });
    };
    finalizar();
  });
  function usarPortal(): void {
    const j = euAgora();
    const quantos = j?.bolsa?.mochila.filter((m) => m.itemId === PORTAL_TEMPORARIO).reduce((s, m) => s + m.qtd, 0) ?? 0;
    abrirPortalTemporario({
      reino, ...(ctx.modo.vilasFechadas && { vilasFechadas: ctx.modo.vilasFechadas }), lugar: lugarAgora(), descobertas: ultimoLugar?.descobertas ?? [], orientacao, idLocal: idDoJogador(), quantos,
      estado: noAtlas ? () => noAtlas.estadoNaRegiao(estadoAtual(), lugarAgora()) : estadoAtual,
      ctxDe: async id => noAtlas ? carregarTerrenoDoMapa(noAtlas, id, ESPERA_REGIAO_MS) : id === pedido.lugar ? ctx : terrenoDe(id),
      abrir: (lugar, x, y) => {
        const a = noAtlas?.areaDe(lugar);
        enviarAcao({ a: 'portal', lugar, x: Math.max(0, x - (a?.dx ?? 0)), y: Math.max(0, y - (a?.dy ?? 0)) });
      },
    });
  }
  function usarRetorno(): void { enviarAcao({ a: 'destinosRetorno' }); }
  const idLocal = eu.entidadeId ?? 'p1';
  cena = await montarCena({
    raiz: camada, entrada, ctx, idLocal,
    estado: () => eu.previsto ?? vazio,
    retornoDosPontos: () => eu.retornoDosPontos,
    emitir: (cmd) => {
      condutor.comandoDoJogador(cmd);
      eu.enviarComando(cmd);
    },
    acoesExtras: [...extras.botoes, sair],
    usosDoItem: { [PORTAL_TEMPORARIO]: usarPortal, [PERGAMINHO_RETORNO]: usarRetorno },
    jornada: extras.jornada,
    pausaOJogo: false, partyMundo: true,
    referenciasMapa,
    destinoMapa: () => (orientacao.destino ? (etapaDe(orientacao.destino)?.ponto ?? null) : null),
    atlas: noAtlas?.desenho ?? null,
    visoesExternas: () => visoesExternas,
    acoesDaPausa: [{ rotulo: t('mundo.sairRotulo'), fazer: () => { sair.click(); } }],
    // Marco 38 (D-142): o mercado é uma loja só; o botão fecha a loja e pede os anúncios do reino.
    troca: troca?.cena ? { desvio: troca.cena.desvio(), teclas: troca.cena.teclas } : null,
    chamarCargueiro: () => { enviarAcao({ a: 'cargueiro', op: 'chamar' }); },
    abrirAnuncios: () => {
      eu.enviarComando({ t: 'fecharLoja' });
      enviarAcao({ a: 'mercado', op: 'listar', pagina: 0, busca: '' });
    },
  });
  if (!cena) {
    anterior?.();
    camada.style.visibility = '';
    return;
  }
  const c = cena;
  ligarDesempenhoNoMundo({ painel: c.desempenho, herdado: troca?.desempenho, rede, regioes: noAtlas, lugar: lugarAgora, nomeDoLugar });
  extras.ligar(c, () => eu.previsto ?? vazio, idLocal);
  const guia = criarGuiaMundo(orientacao, etapaDe, idLocal, () => ultimoLugar?.descobertas ?? []);
  const ui = camada.querySelector<HTMLElement>('.camada-ui') ?? camada;
  faixaDeJogo(ui).append(faixa.elemento, anuncioChefe.elemento, guia.elemento);
  const atalhos = ui.querySelector('.atalhos-topo');
  if (atalhos) {
    atalhos.querySelector('.acoes-cabecalho')?.after(relogio.elemento);
    ui.querySelector('.titulo-cabecalho')?.append(social.elemento);
  } else {
    (ui.querySelector('.cabecalho') ?? ui).append(relogio.elemento);
    ui.append(social.elemento);
  }
  // Marco 53 (22/11/2026, D-203): morto fora de dungeon, a escolha de onde renascer.
  const nomeDaRegiao = (id: string | undefined) => reino.regioes.find((r) => r.id === id)?.nome ?? id ?? '';
  const renascer = criarEscolhaDeRenascer(camada.querySelector<HTMLElement>('.camada-ui') ?? camada, enviarAcao, () => ({
    save: nomeDaRegiao(vilaSalvaAgora() ?? undefined), acampamentos: pontosAcampados.map(a => ({ id: a.destino ?? 'acampamento:' + a.regiao, nome: [a.nomeParty, a.criador, nomeDaRegiao(a.regiao)].filter(Boolean).join(' · ') })),
    ...(ultimoLugar?.perigo === 'dungeon' && { dungeon: ultimoLugar.nome }),
  }));
  camada.querySelector('.cabecalho h1')?.remove();
  const mini = camada.querySelector<HTMLElement>('.minimapa');
  if (mini) {
    mini.style.pointerEvents = 'auto';
    mini.style.cursor = 'pointer';
    mini.tabIndex = 0;
    mini.setAttribute('role', 'button');
    mini.setAttribute('aria-label', t('mundo.mapa.rotulo'));
    mini.addEventListener('click', verMapa);
    mini.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); verMapa(); } });
  }
  pollingParty.timer = setInterval(() => {
    if (!lerPreferencias().visaoParty || membrosParty.length < 2 || document.hidden) {
      visoesExternas = [];
      return;
    }
    if (consultaParty.podeConsultar(agoraMs())) enviarAcao({ a: 'grupo', op: 'visoes' });
  }, 250);
  addEventListener('keydown', teclaMapa);
  eu.aoEventos = (eventos) => {
    for (const ev of eventos) {
      viagem.evento(ev); c.bus.emitir(ev.t, ev);
      const meu = 'id' in ev && ev.id === eu.entidadeId;
      if (ev.t === 'morreu' && meu) renascer.abrir();
      if (ev.t === 'tumuloCriado' && meu) {
        // Marco 53 (22/11/2026, D-203): a escolha de onde renascer.
        // Marco 44 (15/11/2026, D-178): na noite fechada não fica túmulo (objetoId vazio).
        if (!ev.objetoId) avisar(t('mundo.semTumulo'), 6000);
        else {
          // 09/11/2026 (D-143): a lápide fica marcada no mapa e vira o destino da rota.
          // Marco 55 (D-208): no Mundo contínuo, na zona onde morreu, em coordenadas da área dela.
          const l = noAtlas?.naRegiao(ev.x, ev.y) ?? { lugar: pedido.lugar, x: ev.x, y: ev.y };
          marcarLapide(orientacao, l.lugar, { x: l.x, y: l.y }, ctx.balance.mundo.portalTemporario.lapideMin, Date.now());
          avisar(t('mundo.tumulo'), 6000);
        }
      } else if (ev.t === 'tumuloAberto' && meu) {
        // Marco 53 (D-203): recolheu o túmulo: a marca e a seta saem.
        esquecerLapide(orientacao);
      }
    }
  };
  eu.aoMundo = tratarAviso;
  for (const a of avisosAntes.splice(0)) tratarAviso(a);
  conexao.aoMudar((estado) => {
    if (saindo) return;
    avisar(t(`conexao.${estado}`));
    // Marco 53 (22/11/2026, D-203): a sala caiu de vez (o notebook dormiu, a aba ficou suspensa além da reserva):
    // o personagem volta sozinho pela vila salva, em vez de ficar parado numa tela sem conexão.
    const vila = ultimoLugar?.vilaSalva ?? vilaSalva;
    const slot = pedido.slot;
    if (estado !== 'encerrada' || slot === undefined || !vila) return;
    saindo = true;
    avisar(t('conexao.voltando'), 4000);
    setTimeout(() => {
      desmontar();
      camada.remove();
      void jogarNoMundo(raiz, servidor, token, { lugar: lugarDaVila(vila), slot }, orientacao);
    }, 1500);
  });
  // D-169: a cena de antes sai quando o personagem aparece aqui com o chão à vista pronto (ou em poucos segundos).
  // Na hora, o jogador volta ao ponto da vista em que estava na de antes (a câmera desliza dali até o centro).
  let antes = anterior;
  let sorteado = !troca?.sorteio;
  void troca?.sorteio?.then(() => { sorteado = true; });
  const revelar = () => {
    if (!antes && camada.style.visibility !== 'hidden') return;
    if (!sorteado) return;
    const desvio = troca?.cena?.desvio();
    if (desvio) c.mundo.recentrar(desvio);
    if (troca?.escada) camada.classList.add('chegada-escada');
    camada.style.visibility = '';
    antes?.();
    antes = null;
  };
  if (antes) setTimeout(() => { sorteado = true; revelar(); }, REVELAR_EM_MS);
  pararLaco = iniciarLaco({
    medidor: c.desempenho?.medidor, // D-219: `?perf=1`
    simular: () => {
      eu.passo();
    },
    renderizar: (alpha) => {
      guia.atualizar(eu.previsto, agoraMs());
      if (eu.previsto) anuncioChefe.atualizar(eu.previsto, agoraMs());
      const id = eu.entidadeId ?? idLocal;
      const euNoQuadro = eu.previsto ? buscarEntidade(eu.previsto, id) : undefined;
      if (euNoQuadro) economia.atualizarNivel(euNoQuadro.nivel, avisar);
      condutor.atualizar(eu.previsto, euNoQuadro, agoraMs());
      aplicarCalendario(ctx.modo, horaDaSala(), reino, ctx.balance);
      renascer.atualizar(!extras.party.privado() && !!euNoQuadro?.morto);
      if (noAtlas && euNoQuadro) noAtlas.seguir(euNoQuadro.x, euNoQuadro.y);
      const conectado = eu.conectado && !!(eu.previsto && buscarEntidade(eu.previsto, id));
      if (monitor.atualizar(agoraMs(), eu.rttMs, conectado)) avisar(t('rede.instavel'));
      c.quadro({
        alpha,
        agoraMs: agoraMs(),
        posicao: (e) => (e.id === id ? eu.posicaoVisualPropria() : eu.posicaoRemota(e.id)) ?? { x: e.x, y: e.y },
        rede: { rttMs: eu.rttMs, latenciaSimuladaMs: 0, erroP95: 0, conectado,
          baseTick: eu.baseTick, tempoSemEstadoMs: eu.tempoSemEstadoMs, ressincronizacoes: eu.ressincronizacoes },
      });
      if (conectado && antes && c.mundo.chaoPronto()) revelar();
    },
    quadroPermitido: c.quadroPermitido,
  });
}
