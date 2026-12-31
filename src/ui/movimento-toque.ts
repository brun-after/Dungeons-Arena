import { chavePostura } from '../combat/guerreiro/estado';
import { temFuria } from '../combat/furia';
import { balancoDaCorda } from '../combat/balanco';
import { comandoDeMovimento, cargasDaRetorta, nucleosAtivos } from '../combat/alquimista/controles';
import { alquimista } from '../combat/alquimista/tipos';
import { desenhoDaRetorta } from './vidraria';
import { descricaoCuraAoBeber, receita } from './formulas-alquimicas';
// Marco 40 (14/11/2026, D-168): o movimento da classe pela interface.
// D-172 (14/11/2026): um botão por movimento, em vez de um só que o G trocava.
// - Teclado: o Shift usa o movimento principal da classe (o mais usado); o V e o X (D-186; antes, o T e o G), os outros dois, da recarga menor
//   para a maior. Os que miram (o Acelerar, o Posto dos Mortos) vão para o ponteiro; os outros, no rumo
//   das teclas (ou no de agora).
// - Celular: os botões junto da roda de habilidades, o principal primeiro. Tocar usa o movimento no rumo do joystick;
//   nos que miram, o toque arma a mira e o próximo toque no mapa escolhe o ponto (tocar de novo no botão cancela).
// - Marco 61 (D-223): o Druida tem os três de sempre (Disparada, Salto e Esquiva) em qualquer forma.
// Cada botão mostra o ícone e a cor do seu movimento e escurece enquanto ele recarrega.
// D-173 (14/11/2026): no computador, os mesmos botões ficam no HUD, ao lado da ultimate, com a tecla de cada um (Shift,
// T, G; D-186: V, X) e os segundos que faltam da recarga; clicar também usa.

import type { Celula, Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { DT_MS } from '../core/loop';
import { podePossuir } from '../combat/posse';
import { alcanceNoNivel, distanciasDoAcelerar, movimentosDosBotoes, parametros, servoPerto, type MovimentoDaClasse } from '../combat/movimento-classe';
import { acaoDoPosto } from '../combat/posto-dos-mortos';
import type { Entidade } from '../entities/entidade';
import { t } from '../i18n';
import { comandoDoMovimento, PARADO, rumoMudou, type Rumo } from '../input/direcao';
import { botaoDaEscolha, botaoDaPosturaAcesa } from './botao-postura';
import { gravura } from './gravuras/icone';
import { teclaDaAcao } from './nome-tecla';
import { nomeDoMovimento, textoDoMovimento } from './movimentos-grimorio';
import { saltoDaMaquina } from './tecnomagia';

export interface OpcoesMovimentoToque {
  ctx: ContextoSimulacao;
  estado: () => EstadoJogo;
  jogador: () => Entidade | undefined;
  emitir: (c: Comando) => void;
  /** A célula sob o cursor (o mouse), para os que miram no teclado. */
  cursor: (sobreMapa?: boolean) => Celula | null;
  rumoDoMouse: (capturado?: PointerEvent) => Rumo;
  /** Um aviso curto na tela (o "toque no mapa"). */
  avisar: (texto: string) => void;
  /** D-173: no computador, mostra a tecla de cada botão. */
  teclas?: boolean;
}

export interface MovimentoToque {
  /** Botões de movimento da classe em ordem de prioridade. */
  botoes: HTMLElement;
  alcanceDoBotao: (botao: HTMLButtonElement) => number;
  /** Os botões 0, 1 e 2 (Shift, V e X por padrão; D-187: as teclas das Configurações). */
  doTeclado: (rumo: Rumo, botao: number) => undefined | (() => void);
  soltarCorda: () => void;
  /** O rumo do joystick (o toque nos botões usa o último). */
  rumo: (r: Rumo) => void;
  /** Toque no mapa: com uma mira armada, escolhe o ponto e devolve true (o toque não anda). */
  tocar: (c: Celula) => boolean;
  atualizar: () => void;
  desligar: () => void;
}


const MAX_BOTOES = 3;

/** D-187: as ações de cada botão; a tecla vem das Configurações. */
const ACOES = ['movimento1', 'movimento2', 'movimento3'] as const;

export function criarMovimentoToque(o: OpcoesMovimentoToque): MovimentoToque {
  let rumo: Rumo = PARADO;
  /** O botão com a mira armada (null: nenhum). */
  let mirando: number | null = null;
  const caixa = document.createElement('div');
  caixa.className = 'movimentos-classe';

  const doBotao = (i: number): MovimentoDaClasse | null => {
    const eu = o.jogador();
    return eu ? (movimentosDosBotoes(o.ctx, eu)[i] ?? null) : null;
  };
  let seletorAte = 0;
  function escolher(i:number) {
    const e=o.jogador();
    if (!e || !temFuria(e)) return false;
    const tick=o.estado().tick;
    if (tick>=seletorAte) {
      if (i!==0) return false;
      seletorAte=tick+Math.ceil(3000/DT_MS);
      armar(null);
    } else {
      if ((e.movimentoClasse?.cargas[chavePostura(i)]?.[0]??0)>tick) return true;
      o.emitir({t:'movimentoClasse',botao:0,postura:i});
      seletorAte=0;
    }
    ultimoTick=-1;
    atualizar();
    return true;
  }
  // A janela de toque duplo é local, independente do ping.
  let trocaPendente: number | undefined;
  function cancelarTroca() {
    window.clearTimeout(trocaPendente);
    trocaPendente = undefined;
  }
  window.addEventListener('blur', cancelarTroca);
  let nevoa: { timer: number; ponteiro: number | null; inicio: number; id: string; disparou: boolean } | undefined;
  let toque: { instante: number; id: string } | undefined;
  function cancelarNevoa() {
    window.clearTimeout(nevoa?.timer);
    nevoa = undefined;
    toque = undefined;
  }
  function segurarX(ponteiro: number | null) {
    const eu = o.jogador();
    if (!eu || nevoa) return;
    armar(null);
    const disparar = () => {
      const atual = o.jogador();
      if (!nevoa || nevoa.disparou || atual?.id !== eu.id || atual.morto || doBotao(2)?.tipo !== 'nevoa') return;
      nevoa.disparou = true;
      toque = undefined;
      if (!atual.posseId) o.emitir({ t: 'movimentoClasse', botao: 2 });
    };
    nevoa = { timer: window.setTimeout(disparar, 1000), ponteiro, inicio: performance.now(), id: eu.id, disparou: false };
    return (cancelado = false) => {
      if (!nevoa || nevoa.ponteiro !== ponteiro) return;
      const agora = performance.now();
      if (cancelado || o.jogador()?.id !== nevoa.id || o.jogador()?.morto) { cancelarNevoa(); return; }
      if (agora - nevoa.inicio >= 1000) disparar();
      window.clearTimeout(nevoa.timer);
      if (!nevoa.disparou && agora - nevoa.inicio <= 300) {
        if (toque?.id === nevoa.id && agora - toque.instante <= 300) {
          toque = undefined;
          o.emitir({ t: 'formacaoHorda', modo: 'alternar' });
        } else toque = { instante: agora, id: nevoa.id };
      } else toque = undefined;
      nevoa = undefined;
    };
  }
  window.addEventListener('blur', cancelarNevoa);
  document.addEventListener('visibilitychange', cancelarNevoa);
  const usar = (i: number, alvo?: Celula, direcao = rumo) => {
    const eu = o.jogador();
    const m = i === 0 && eu && !eu.posseId ? doBotao(i) : null;
    if (eu && m?.tipo === 'troca') {
      if (trocaPendente === undefined) {
        trocaPendente = window.setTimeout(() => {
          trocaPendente = undefined;
          const atual = o.jogador();
          if (atual?.id === eu.id && !atual.posseId && !atual.morto) o.emitir({ t: 'movimentoClasse', botao: i });
        }, 250);
      } else {
        cancelarTroca();
        const estado = o.estado();
        const servo = servoPerto(estado, eu, alcanceNoNivel(parametros(m, eu.nivel), eu.nivel));
        if (servo && podePossuir(estado, eu, servo)) o.emitir({ t: 'possuir', alvo: servo.id });
        else o.avisar('Nenhuma invocação disponível para possuir nesse alcance.');
      }
      return;
    }
    const base = comandoDoMovimento(direcao);
    if (base.t === 'movimentoClasse') o.emitir({ ...base, botao: i, ...(alvo && { alvo }) });
  };
  /**
   * O Deslizamento e a Linha do Espelho vão para onde o mouse aponta (em combate, a linha fica entre ele e o alvo: quem
   * decide é a simulação). D-253: sem mouse no mapa, a linha prefere o alvo escolhido ao direcional.
   */
  const peloMouse = (m: MovimentoDaClasse, direcao = rumo): Rumo => {
    const mouse = m.tipo === 'prata' || m.tipo === 'espelho' ? o.rumoDoMouse() : PARADO;
    return mouse.dir !== 'parado' ? mouse : m.tipo === 'espelho' && o.jogador()?.alvoSelecionado ? PARADO : direcao;
  };
  /** Marco 63 (23/12/2026, D-239): numa máquina, os três botões são os saltos dela: saem na hora, sem mira. */
  const saltou = (i: number, direcao = rumo): boolean => {
    if (!o.jogador()?.tecno?.maquina) return false;
    armar(null);
    usar(i, undefined, direcao.dir === 'parado' ? o.rumoDoMouse() : direcao);
    return true;
  };
  const posto = (m: MovimentoDaClasse, eu: Entidade) => m.tipo === 'posto'
    ? acaoDoPosto(o.estado(), eu, parametros(m, eu.nivel).postos) : undefined;
  // A troca já tem destino. Sem servo, o toque explica o bloqueio sem armar uma mira no mapa.
  const resolverPosto = (m: MovimentoDaClasse, i: number) => {
    if (m.tipo !== 'posto' || o.jogador()?.posseId) return false;
    const eu = o.jogador();
    if (!eu) return true;
    const acao = posto(m, eu);
    if (acao === 'deixar') return false;
    armar(null);
    if (acao === 'trocar') usar(i);
    else o.avisar(t('movimento.recusa.sem_servo_posto'));
    return true;
  };
  /** O modo em curso desliga no mesmo botão (sem mira). */
  const emCurso = (m: MovimentoDaClasse | null) => {
    const eu = o.jogador();
    return !!m && eu?.movimentoClasse?.modo?.id === m.id;
  };
  const mirarAncora = (m: MovimentoDaClasse) => {
    const mc = o.jogador()?.movimentoClasse;
    return m.tipo === 'ancora' && mc?.modo?.tipo === 'voo' && (mc.ancora?.ateTick ?? 0) <= o.estado().tick;
  };
  const miraNoMapa = (m: MovimentoDaClasse) => m.mira || mirarAncora(m) || (m.tipo === 'prata' && o.teclas);

  // O mouse tem prioridade sobre as teclas. No celular o direcional continua livre para guiar.
  let deslize: { desde: number; enviado: number; mira: Rumo } | null = null;
  const acompanharDeslize = (desde: number, tick: number) => {
    const mouse = o.rumoDoMouse();
    const mira = !o.teclas && mouse.dir === 'parado' ? rumo : mouse;
    if (mira.dir === 'parado') return;
    if (deslize?.desde === desde && (tick - deslize.enviado < 3 || !rumoMudou(deslize.mira, mira))) return;
    o.emitir({ t: 'guiarDeslize', dx: mira.dx, dy: mira.dy });
    deslize = { desde, enviado: tick, mira };
  };

  // A Chegada sai ao pressionar. A confirmação de que continua pressionada nunca lança outro movimento.
  let corda: { ponteiro: number | null; mouse?: PointerEvent; enviado?: number; mira: Rumo } | null = null;
  const soltarCorda = () => {
    if (corda?.enviado !== undefined) o.emitir({ t: 'controlarCorda', manter: false });
    corda = null;
  };
  const segurarCorda = (i: number, ponteiro: number | null) => {
    armar(null);
    const mira = ponteiro === null && rumo.dir === 'parado' ? o.rumoDoMouse() : rumo;
    usar(i, undefined, mira);
    corda = { ponteiro, mira };
  };
  const guiarCorda = (tick: number) => {
    if (!corda) return;
    const mira = rumo.dir === 'parado' && (corda.ponteiro === null || corda.mouse) ? o.rumoDoMouse(corda.mouse) : PARADO;
    // Renova a cada 200 ms. Se a mira mudou, responde em até 50 ms, sem enviar um pacote por quadro.
    if (corda.enviado !== undefined && tick - corda.enviado < (rumoMudou(corda.mira, mira) ? 3 : 12)) return;
    o.emitir({ t: 'controlarCorda', manter: true, ...(mira.dir !== 'parado' && { dx: mira.dx, dy: mira.dy }) });
    corda.enviado = tick;
    corda.mira = mira;
  };
  window.addEventListener('blur', soltarCorda);
  document.addEventListener('visibilitychange', soltarCorda);

  const botoes = Array.from({ length: MAX_BOTOES }, (_, i) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao-acao movimento-classe';
    botao.dataset.testid = `movimento-classe-${i}`;
    botao.hidden = true;
    let imediato = false;
    let soltarX: ((cancelado?: boolean) => void) | undefined;
    botao.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      botao.classList.add('pressionado');
      const eu = o.jogador();
      if (escolher(i)) { imediato=true; return; }
      if (saltou(i)) { imediato = true; return; }
      if (doBotao(i)?.tipo === 'nevoa') {
        if (!nevoa) {
          if (ev.isTrusted) botao.setPointerCapture(ev.pointerId);
          soltarX = segurarX(ev.pointerId);
        }
        return;
      }
      if (doBotao(i)?.id === 'chegada') {
        if (corda) return;
        botao.setPointerCapture(ev.pointerId);
        segurarCorda(i, ev.pointerId);
        return;
      }
      imediato = !!eu && (!!eu.posseId || !!comandoDeMovimento(o.estado(),eu,i));
      if (imediato) {
        armar(null);
        usar(i);
      }
    });
    botao.addEventListener('pointermove', ev => {
      if (corda?.ponteiro !== ev.pointerId || ev.pointerType !== 'mouse') return;
      const area = botao.getBoundingClientRect();
      if (ev.clientX < area.left || ev.clientX > area.right || ev.clientY < area.top || ev.clientY > area.bottom) corda.mouse = ev;
      else delete corda.mouse;
    });
    botao.addEventListener('pointerup', (ev) => {
      if (corda?.ponteiro === ev.pointerId) soltarCorda();
      botao.classList.remove('pressionado');
      if (doBotao(i)?.tipo === 'nevoa') {
        if (nevoa?.ponteiro === ev.pointerId) { soltarX?.(); soltarX = undefined; }
        return;
      }
      if (imediato) { imediato = false; return; }
      const m = doBotao(i);
      if (!m || m.id === 'chegada' || resolverPosto(m, i)) return;
      if (mirando === i) {
        armar(null);
        o.avisar(t('movimento.mirarCancelado'));
      } else if (miraNoMapa(m) && !emCurso(m)) {
        armar(i);
        o.avisar(t('movimento.mirar'));
      } else {
        armar(null);
        usar(i, undefined, m.tipo === 'espelho' ? peloMouse(m) : rumo);
      }
    });
    botao.addEventListener('click', ev => {
      if (ev.detail || escolher(i)) return;
      const m = doBotao(i);
      if (m && m.tipo !== 'nevoa' && !saltou(i) && !resolverPosto(m, i)) usar(i, undefined, m.tipo === 'espelho' ? peloMouse(m) : rumo);
    });
    const soltar = (ev: PointerEvent) => {
      if (nevoa?.ponteiro === ev.pointerId && ev.type !== 'pointerleave') { soltarX?.(true); soltarX = undefined; }
      if (corda?.ponteiro === ev.pointerId) soltarCorda();
      botao.classList.remove('pressionado');
    };
    botao.addEventListener('lostpointercapture', soltar);
    botao.addEventListener('pointercancel', soltar);
    botao.addEventListener('pointerleave', soltar);
    caixa.append(botao);
    return { botao, id: '', resta: null as HTMLSpanElement | null, tecla: null as HTMLSpanElement | null };
  });
  function armar(i: number | null): void {
    mirando = i;
    botoes.forEach((b, k) => { b.botao.dataset.mirando = String(k === i); });
  }

  // O ícone, o nome e a recarga de cada botão (mudam com o nível e, no Aventureiro, com o companheiro).
  let ultimoTick = -1;
  const atualizar = () => {
    if (ultimoTick === o.estado().tick) return;
    ultimoTick = o.estado().tick;
    const eu = o.jogador();
    if (eu?.posseId && trocaPendente !== undefined) cancelarTroca();
    const lista = eu ? movimentosDosBotoes(o.ctx, eu) : [];
    const tick = o.estado().tick;
    const modo = eu?.movimentoClasse?.modo;
    if (modo?.id === 'chegada') guiarCorda(tick);
    if (modo?.id === 'caminho_de_prata') acompanharDeslize(modo.desdeTick, tick);
    else deslize = null;
    if (mirando !== null) {
      const m = lista[mirando];
      if (eu?.posseId || !m || !miraNoMapa(m) || (eu && comandoDeMovimento(o.estado(), eu, mirando))) armar(null);
    }
    botoes.forEach((b, i) => {
      if (eu && temFuria(eu) && seletorAte>tick) {
        botaoDaEscolha(o.ctx, eu, b, i, tick, o.teclas ? teclaDaAcao(ACOES[i] ?? null) : null);
        return;
      }
      if (eu && i === 0 && temFuria(eu) && botaoDaPosturaAcesa(o.ctx, eu, b, tick, o.teclas ? teclaDaAcao(ACOES[0]) : null)) return;
      const s = saltoDaMaquina(eu, i, tick);
      if (s) {
        if (b.id !== s.fonte.id + '/maquina') {
          b.id = s.fonte.id + '/maquina';
          b.botao.hidden = false;
          b.botao.removeAttribute('aria-disabled');
          for (const k of ['posto', 'legenda', 'retorta']) b.botao.removeAttribute(`data-${k}`);
          b.resta = Object.assign(document.createElement('span'), { className: 'resta' });
          b.tecla = o.teclas ? Object.assign(document.createElement('span'), { className: 'tecla', textContent: teclaDaAcao(ACOES[i] ?? null) }) : null;
          b.botao.replaceChildren(gravura(s.fonte), b.resta, ...(b.tecla ? [b.tecla] : []));
          b.botao.style.setProperty('--cor-movimento', '#e8c47a');
          b.botao.title = s.nome;
          b.botao.setAttribute('aria-label', s.nome);
          b.botao.setAttribute('aria-description', s.nome);
          b.botao.setAttribute('aria-pressed', 'false');
        }
        b.botao.dataset.recarga = String(s.falta > 0);
        const falta = s.falta > 0 ? String(s.falta) : '';
        if (b.resta && b.resta.textContent !== falta) b.resta.textContent = falta;
        return;
      }
      const m = lista[i];
      b.botao.hidden = !m;
      if (!m || !eu) return;
      const acao = eu.posseId ? undefined : posto(m, eu);
      const semServo = acao === null;
      const trocar = acao === 'trocar';
      if (mirando === i && (semServo || trocar)) armar(null);
      const alternativo = eu.posseId ? (i === 0 ? 'Próxima invocação' : i === 1 ? 'Voltar ao corpo' : 'Formação') : comandoDeMovimento(o.estado(),eu,i) ?? '';
      const bombas = alternativo === 'Detonar' ? cargasDaRetorta(o.estado(),eu).total : alternativo === 'Implodir' ? nucleosAtivos(o.estado(),eu).length : 0;
      const preparo = alternativo === 'Beber' ? eu.retorta?.preparo : undefined;
      const dose = preparo && receita(preparo);
      const chave = dose?.nome || alternativo || (m.tipo === 'posto' ? `${m.id}-${acao ?? 'sem-servo'}` : m.id);
      if (b.id !== chave) {
        b.id = chave;
        delete b.botao.dataset.postura;
        delete b.botao.dataset.acesa;
        b.botao.style.removeProperty('--acesa');
        b.botao.removeAttribute('aria-pressed');
        b.botao.style.removeProperty('--cor-movimento');
        if (semServo) b.botao.setAttribute('aria-disabled', 'true');
        else b.botao.removeAttribute('aria-disabled');
        if (trocar) b.botao.dataset.posto = 'trocar';
        else delete b.botao.dataset.posto;
        b.resta = document.createElement('span');
        b.resta.className = 'resta';
        const icone = preparo || bombas ? desenhoDaRetorta(preparo ?? { a:alternativo === 'Implodir' ? 'eter' : 'fulminato' },alternativo) : gravura(m);
        b.botao.replaceChildren(icone,b.resta);
        if (eu.posseId) {
          b.botao.dataset.legenda = i === 0 ? 'Alternar' : i === 1 ? 'Voltar' : 'Formação';
          b.botao.style.setProperty('--reagente', '#ecd9ff');
        } else if (alquimista(eu)) b.botao.dataset.legenda = alternativo || ['Propulsão','Deslizar','Saltar'][i] || '';
        else {
          delete b.botao.dataset.legenda;
          b.botao.style.removeProperty('--reagente');
        }
        b.botao.dataset.retorta = alternativo;
        if (o.teclas) {
          b.tecla = document.createElement('span');
          b.tecla.className = 'tecla';
          b.botao.append(b.tecla);
        }
        b.botao.style.setProperty('--cor-movimento', m.cor);
        // 06/12/2026: o que o movimento faz, como as skills (o mouse em cima e o leitor de tela).
        b.botao.title = semServo ? t('movimento.recusa.sem_servo_posto')
          : trocar ? `${nomeDoMovimento(m)} · ${t('movimento.posto.trocarAgora')}`
          : dose ? 'Beber ' + dose.nome + ' · ' + descricaoCuraAoBeber(o.ctx, eu, preparo.a) + ' ' + dose.beber
          : alternativo === 'Cancelar' ? 'Descarta o preparo e usa Propulsão se estiver disponível.' : alternativo === 'Implodir' ? 'Antecipa a implosão dos seus campos de Éter.' : alternativo || `${nomeDoMovimento(m)}: ${textoDoMovimento(m)}`;
        if (!alternativo && m.tipo === 'troca') b.botao.title += ' Toque duas vezes para possuir a invocação.';
        b.botao.setAttribute('aria-description', b.botao.title);
        b.botao.setAttribute('aria-label', alternativo || nomeDoMovimento(m));
      }
      // D-187: a tecla pode mudar nas Configurações com o jogo aberto.
      if (b.tecla) {
        const nome = teclaDaAcao(ACOES[i] ?? null);
        if (b.tecla.textContent !== nome) b.tecla.textContent = nome;
        const rotulo = t('movimento.botao', { nome: alternativo || nomeDoMovimento(m) });
        if (b.botao.getAttribute('aria-label') !== rotulo) b.botao.setAttribute('aria-label',rotulo);
      }
      const cargas = (eu.movimentoClasse?.cargas[m.id] ?? []).filter((x) => x > tick);
      const salto = eu.movimentoClasse?.modo;
      const ativo = m.forma === 'salto' && salto?.saltosV !== undefined
        ? salto.saltosV < 2 && !salto.prolongar : emCurso(m);
      if (b.botao.getAttribute('aria-pressed') !== String(ativo)) b.botao.setAttribute('aria-pressed', String(ativo));
      const carregando = String(!alternativo && cargas.length > 0 && !ativo && !trocar && !semServo);
      if (b.botao.dataset.recarga !== carregando) b.botao.dataset.recarga = carregando;
      // Os segundos até a próxima carga voltar.
      const proxima = cargas.length > 0 ? Math.min(...cargas) : 0;
      const soltar = m.id === 'chegada' && salto?.id === m.id && (!corda || salto.cordaEstendida === true) && balancoDaCorda(salto).impulso;
      if (b.botao.dataset.impulso !== String(soltar)) b.botao.dataset.impulso = String(soltar);
      const voo = m.tipo === 'voo' && salto?.tipo === 'voo' ? salto : undefined;
      const estendido = String(!!voo?.vooEstendido);
      if (b.botao.dataset.vooEstendido !== estendido) b.botao.dataset.vooEstendido = estendido;
      const segundos = (fim: number) => Math.max(0, Math.ceil(((fim - tick) * DT_MS) / 1000));
      const texto = semServo ? t('movimento.posto.semServo') : trocar ? t('movimento.posto.trocar')
        : voo?.ateTick ? `${segundos(voo.ateTick)}s` : soltar ? 'Soltar' : bombas ? String(bombas) : carregando === 'true' ? String(segundos(proxima)) : '';
      if (b.resta && b.resta.textContent !== texto) b.resta.textContent = texto;
    });
  };

  return {
    botoes: caixa, atualizar, soltarCorda,
    alcanceDoBotao: botao => {
      const i = botoes.findIndex(b => b.botao === botao);
      const eu = o.jogador();
      const m = i >= 0 && doBotao(i);
      if (!eu || !m || eu.posseId || seletorAte > o.estado().tick || saltoDaMaquina(eu, i, o.estado().tick)
        || comandoDeMovimento(o.estado(), eu, i) || posto(m, eu) === 'trocar') return 0;
      if (m.tipo === 'acelerar') return distanciasDoAcelerar(o.ctx, eu.nivel).longe;
      return alcanceNoNivel(parametros(m, eu.nivel), eu.nivel);
    },
    doTeclado: (r, i) => {
      rumo = r;
      if (escolher(i) || saltou(i, r)) return;
      const m = doBotao(i);
      if (!m || resolverPosto(m, i)) return;
      armar(null);
      if (m.tipo === 'nevoa') return segurarX(null);
      if (m.id === 'chegada') {
        if (corda) return;
        segurarCorda(i, null);
        return soltarCorda;
      }
      if (m.tipo === 'prata' || m.tipo === 'espelho') {
        usar(i, undefined, peloMouse(m, r));
        return;
      }
      const c = mirarAncora(m) ? o.cursor(true) : m.mira ? o.cursor() : null;
      usar(i, c ?? undefined);
      return undefined;
    },
    rumo: (r) => { rumo = r; },
    tocar: (c) => {
      if (seletorAte>o.estado().tick) { seletorAte=0; ultimoTick=-1; atualizar(); return true; }
      if (mirando === null) return false;
      const i = mirando;
      armar(null);
      const m = doBotao(i);
      if (!m || !miraNoMapa(m)) return false;
      // O servo pode ter morrido ou voltado entre a mira e o toque.
      if (m.tipo === 'posto' && resolverPosto(m, i)) return true;
      const mira = m.tipo === 'prata' ? o.rumoDoMouse() : PARADO;
      if (mira.dir !== 'parado') usar(i, undefined, mira);
      else usar(i, c);
      return true;
    },
    desligar: () => {
      cancelarTroca();
      cancelarNevoa();
      window.removeEventListener('blur', cancelarNevoa);
      document.removeEventListener('visibilitychange', cancelarNevoa);
      window.removeEventListener('blur', cancelarTroca);
      window.removeEventListener('blur', soltarCorda);
      document.removeEventListener('visibilitychange', soltarCorda);
      soltarCorda();
      caixa.remove();
    },
  };
}
