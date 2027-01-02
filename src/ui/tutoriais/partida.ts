import { movimentosDosBotoes } from '../../combat/movimento-classe';
import { sobrecargaDe } from '../../combat/sobrecarga';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Barramento } from '../../core/events';
import type { EventosDaSimulacao } from '../../core/eventos-simulacao';
import { buscarEntidade, type EstadoJogo } from '../../core/estado';
import { criarLegenda } from './legenda';
import { roteiroMenu, type Pedido } from './roteiro';
import { criarPratica, type Orientacao } from './pratica';
import { praticaDe } from './iniciais';
import type { Entidade } from '../../entities/entidade';
import type { OpcoesSala } from '../treino/sala';
import { elemento as el } from '../menu-acessivel';
import { botao, convite, criarCentral } from './central';
import { cursos, ehClasse, licoes, type Classe, type Licao, type Tema } from './licoes';
import { concluir, oferecer, ocultar, pendentes, registrar } from './novidades';

// Trocar de região recria a apresentação, mas não é outra entrada do jogador.
const convidados = new Set<Classe>();

export interface PartidaGuiada {
  idLocal: string;
  estado: () => EstadoJogo;
  bus: Barramento<EventosDaSimulacao>;
}

export function tutoriaisNaPartida(ctx: ContextoSimulacao, ui: HTMLElement, op: OpcoesSala, aoFechar: () => void, partida: PartidaGuiada) {
  let ativa: Classe | undefined;
  let atual: Licao | undefined;
  let abrirDepois = false;
  const legenda = criarLegenda();
  let roteiro: ReturnType<typeof roteiroMenu>;
  let pendente: Pedido | null = null;
  let marcado: HTMLElement | null = null;
  const aviso = el('strong','guia-aviso');
  aviso.setAttribute('role','status');
  let timer: number | undefined;
  const painel = el('aside','guia-partida');
  painel.setAttribute('aria-label','Ajuda na partida');
  const dica = el('small','guia-pista');
  const progresso = el('strong','guia-progresso');
  const instrucao = el('p','');
  const soltar: (() => void)[] = [];
  let pratica: ReturnType<typeof criarPratica> | undefined;
  const central = criarCentral(ctx,op,aoFechar,iniciar);
  const nome = (tema: Tema) => tema === 'jogo' ? 'Jogo' : ctx.conteudo.classes.get(tema)?.nome ?? tema;

  function limpar() {
    for (const desligar of soltar.splice(0)) desligar();
    pratica = undefined;
    delete painel.dataset.passo;
    roteiro?.destruir();
    roteiro = undefined;
    pendente = null;
    aviso.textContent = '';
    legenda.remover();
    marcado = null;
    window.clearInterval(timer);
    timer = undefined;
    painel.remove();
    painel.classList.remove('recolhido');
    atual = undefined;
  }

  function dispensar() { ocultar(true); limpar(); }

  function topo(rotulo: string) {
    const cabeca = el('div','guia-topo');
    const recolher = botao('−', () => {
      const fechado = painel.classList.toggle('recolhido');
      indicar();
      recolher.textContent = fechado ? 'Retomar' : '−';
      recolher.setAttribute('aria-label', fechado ? 'Retomar' : 'Recolher painel');
      recolher.setAttribute('aria-expanded', String(!fechado));
    });
    recolher.setAttribute('aria-label','Recolher painel');
    recolher.setAttribute('aria-expanded','true');
    cabeca.append(el('strong','',rotulo), recolher, botao('Pular',limpar));
    return cabeca;
  }

  function entrada(classe: Classe) {
    const novas = pendentes(classe);
    const jogo = oferecer('jogo');
    const personagem = oferecer(classe);
    if (!novas.length && !jogo && !personagem) return;
    const corpo = el('div','guia-resumo');
    const acoes = el('div','guia-acoes');
    if (jogo) acoes.append(botao('Tutorial do jogo',() => { iniciar('jogo'); },true));
    if (personagem) acoes.append(botao('Tutorial de ' + nome(classe),() => { iniciar(classe); },!jogo));
    if (personagem || jogo) acoes.append(botao('Não exibir mais tutoriais',dispensar));
    painel.replaceChildren(topo(novas.length ? 'Novidades da partida' : 'Quer algumas dicas?'),corpo,acoes);
    for (const n of novas) {
      const linha = botao('', () => { iniciar(n.tema,n.licao); });
      linha.classList.add('guia-nota');
      linha.append(el('strong','',n.tema === 'jogo' ? 'Global' : nome(n.tema)), ' · ' + n.texto, el('span','',' Ver tutorial ›'));
      corpo.append(linha);
    }
    ui.append(painel);
    // Pular também dispensa as notas desta entrada. As de outras classes continuam inéditas.
    for (const n of novas) registrar(n);
  }

  function iniciar(tema: Tema, id?: string) {
    limpar();
    const aulas = licoes(ctx.conteudo,tema).filter(a => !a.somenteMundo || ctx.modo.id === 'mundo');
    const indice = id ? aulas.findIndex(a => a.id === id) : 0;
    const aula = aulas[indice];
    if (!aula) return;
    atual = aula;
    // A última etapa do guia de criação ainda pede que o jogador feche a mochila.
    painel.toggleAttribute('data-aula-criacao', aula.alvo === 'alquimia' || aula.alvo === 'pausa');
    const acoes = el('div','guia-acoes');
    const anterior = aulas[indice-1];
    const proxima = aulas[indice+1];
    const fim = () => { concluir(tema); limpar(); };
    if (anterior) acoes.append(botao('Voltar',() => { iniciar(tema,anterior.id); }));
    if (aula.treino) acoes.append(botao('Simular',() => { central.simular(tema,aula); }));
    roteiro = roteiroMenu(ctx,tema,aula,indicar);
    if (roteiro) {
      const clicar = (evento: MouseEvent) => {
        if (!marcado || !pendente || !evento.composedPath().includes(marcado)) return;
        roteiro?.ativar(pendente);
        aviso.textContent = '';
        // Os controles da mochila podem ser substituídos no próprio clique.
        window.setTimeout(indicar,0);
      };
      document.addEventListener('click',clicar,true);
      soltar.push(() => { document.removeEventListener('click',clicar,true); });
    }
    acoes.append(botao(proxima ? 'Próximo' : 'Concluir',() => {
      indicar();
      if (pendente) {
        aviso.textContent = 'Clique no botão destacado “' + pendente.nome + '” para avançar.';
        legenda.mostrar(marcado,pendente.mensagem,painel,true);
        return;
      }
      if (proxima) iniciar(tema,proxima.id);
      else fim();
    },true));
    const texto = el('div','guia-resumo');
    texto.setAttribute('aria-live','polite');
    if (aula.exemplo) texto.append(el('small','guia-amostra','Treino · Sem gastar ingredientes'));
    texto.append(el('h3','',aula.titulo));
    const inicial = praticaDe(aula);
    if (inicial) {
      pratica = criarPratica(inicial,partida.idLocal);
      const { observar } = pratica;
      for (const evento of ['acaoIniciada','acaoCancelada','acaoRecusada','impacto','efeitoAplicado'] as const) {
        soltar.push(partida.bus.on(evento,observar));
      }
      texto.append(progresso,instrucao);
      const repetir = botao('Repetir',() => { iniciar(tema,aula.id); });
      repetir.classList.add('guia-repetir');
      texto.append(repetir);
    } else {
      instrucao.textContent = aula.texto;
      texto.append(instrucao);
    }
    if (tema !== 'jogo' && indice >= cursos[tema].mecanicas.length) {
      const plano = indice - cursos[tema].mecanicas.length;
      texto.append(el('small','guia-convite', (plano >= 0 && plano < 3 ? 'Estilo ' + String(plano+1) + ' de 3 · ' : '') + convite));
    }
    texto.append(dica);
    const nunca = botao('Não exibir mais tutoriais',dispensar);
    nunca.classList.add('guia-ocultar');
    painel.replaceChildren(topo(nome(tema) + ' · ' + String(indice+1) + '/' + String(aulas.length)),texto,aviso,acoes,nunca);
    ui.append(painel);
    indicar();
    // A mochila redesenha os botões e pode abrir pelo teclado. Só observar durante a aula.
    timer = window.setInterval(indicar, 180);
  }

  function mostrarPasso(guia: Orientacao, total: number) {
    const chave = guia.concluida ? 'fim' : String(guia.indice + 1);
    if (painel.dataset.passo !== chave) {
      painel.dataset.passo = chave;
      progresso.textContent = guia.concluida ? 'Prática concluída' : 'Passo ' + chave + ' de ' + String(total);
      instrucao.textContent = guia.texto;
      const resumo = instrucao.parentElement;
      if (resumo) resumo.scrollTop = 0;
    }
  }

  function indicar() {
    if (!atual) return;
    const mochila = document.querySelector<HTMLDialogElement>('dialog.mochila[data-pagina][open]');
    const pai = mochila ?? ui;
    if (painel.parentElement !== pai) pai.append(painel);
    const alvo = atual.alvo;
    const habilidade = atual.treino?.[0];
    const anterior = pendente;
    pendente = roteiro?.pedido(mochila) ?? null;
    if (pendente?.seletor !== anterior?.seletor) aviso.textContent = '';
    let guia: Orientacao | undefined;
    if (pratica) {
      const estado = partida.estado();
      const jogador = buscarEntidade(estado,partida.idLocal);
      if (jogador && !jogador.morto) {
        guia = pratica.orientar(estado,jogador);
        mostrarPasso(guia,pratica.aula.passos.length);
      }
    }
    let seletor: string;
    let pista = '';
    let perto = '';
    if (roteiro) {
      seletor = pendente?.seletor ?? '';
      perto = pendente?.mensagem ?? '';
      if (!pendente) {
        if (atual.resultado) {
          if (instrucao.textContent !== atual.resultado) {
            instrucao.textContent = atual.resultado;
            if (instrucao.parentElement) instrucao.parentElement.scrollTop = 0;
          }
        } else pista = atual.exemplo ? 'Confira a prévia ou use Simular.' : 'Etapa concluída.';
      }
    } else if (mochila) {
      seletor = '.modal-fechar';
      perto = 'Feche para voltar à partida';
    } else if (guia) {
      const controle = guia.controle;
      pista = guia.aviso ?? '';
      seletor = controle === 'basico' ? '[data-testid="auto-ataque"],[data-testid="parar-ataque"]'
        : controle === 'detonar' ? '[data-retorta="Detonar"],[data-retorta="Implodir"]'
        : controle === 'cancelar' ? '[data-retorta="Cancelar"]'
        : controle ? '[data-testid="habilidade-' + controle + '"]' : '';
    } else if (alvo === 'movimento') {
      const jogador = buscarEntidade(partida.estado(),partida.idLocal);
      const movimento = atual.id === 'ancora-voo' && jogador && sobrecargaDe(jogador) === 100
        ? 'voo_arcano' : atual.movimento;
      const indice = movimento && jogador
        ? movimentosDosBotoes(ctx,jogador).findIndex(m => m.id === movimento) : 0;
      seletor = '[data-testid="movimento-classe-' + String(indice) + '"]';
    } else if (alvo === 'horda') seletor = '.chip-invocacoes';
    else if (alvo === 'beber' && ui.querySelector('[data-retorta="Beber"]')) seletor = '[data-retorta="Beber"]';
    else {
      const passos = atual.treino;
      let id = habilidade;
      if (passos && passos.length > 1 && habilidade && alvo !== 'beber') {
        const primeiro = ui.querySelector<HTMLElement>('[data-testid="habilidade-' + habilidade + '"]');
        const segundo = passos[1] && ui.querySelector<HTMLElement>('[data-testid="habilidade-' + passos[1] + '"]');
        if (segundo && segundo.dataset.legenda === 'Misturar') {
          id = passos[1];
          pista = 'Agora toque em Éter Abissal para misturar.';
        }
        else if (primeiro?.dataset.legenda === 'Lançar' || primeiro?.dataset.legenda === 'Imbuir') pista = 'Confirme com a fórmula destacada.';
        else if (primeiro?.matches('.ligada,.em-recarga') && passos[1] !== 'aliado' && !primeiro.dataset.legenda) {
          id = passos[1];
          pista = 'Use a segunda habilidade destacada para completar a sequência.';
        }
      }
      seletor = id ? '[data-testid="habilidade-' + id + '"]' : '.botao-habilidade:not(.vazio)';
    }
    let botaoAlvo = seletor ? pai.querySelector<HTMLElement>(seletor) : null;
    if (seletor && !mochila && !botaoAlvo && habilidade && !roteiro) {
      botaoAlvo = ui.querySelector('.botao-mochila');
      pista = 'Fora da barra? Veja Habilidades na mochila ou use Simular.';
    }
    if (seletor && (!botaoAlvo || !botaoAlvo.getClientRects().length)) {
      botaoAlvo = null;
      pista = pendente ? 'Volte ao menu indicado ou use Pular para sair.' : 'Este controle está indisponível agora. Você pode avançar.';
    }
    if (botaoAlvo && !perto) {
      const nomeControle = botaoAlvo.getAttribute('aria-label') ?? botaoAlvo.title;
      perto = pista && !guia ? pista : nomeControle.split(' (')[0] ?? '';
      if (perto === pista) pista = '';
    }
    if (dica.textContent !== pista) dica.textContent = pista;
    marcado = botaoAlvo;
    const oculto = document.querySelector('dialog[open]:not(.mochila[data-pagina])') || getComputedStyle(painel).visibility === 'hidden';
    legenda.mostrar(oculto ? null : marcado,perto,painel);
  }

  return {
    central,
    abrir() { limpar(); central.abrir(ativa); },
    atualizar(j?: Entidade) {
      const classe = j?.bolsa?.classeId ?? j?.classeId;
      if (!abrirDepois && ativa === classe) return;
      if (!ehClasse(classe)) return;
      if (classe !== ativa) {
        limpar();
        ativa = classe;
        abrirDepois = !convidados.has(classe);
      }
      if (!abrirDepois || j?.morto || document.hidden || !ui.isConnected || document.querySelector('.preparando-cena,dialog[open]')) return;
      abrirDepois = false;
      convidados.add(classe);
      entrada(classe);
    },
    destruir() { limpar(); central.destruir(); },
  };
}
