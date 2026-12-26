import type { ContextoSimulacao } from '../../core/contexto';
import { criarJogador } from '../../entities/fabrica';
import { elemento as el } from '../menu-acessivel';
import { buscaDeAtualizacao } from '../atualizacao-app';
import { criarModal } from '../modal';
import { janelaDeTreino } from '../treino/janela';
import type { OpcoesSala } from '../treino/sala';
import { ehClasse, licoes, cursos, type Classe, type Tema, type Licao } from './licoes';
import { notas, ocultar, ocultos, registrar, vista, type Nota } from './novidades';
import './tutorial.css';
import { praticas, praticaDe } from './iniciais';

export function botao(texto: string, fazer: () => void, principal = false) {
  const b = el('button', principal ? 'guia-acao primaria' : 'guia-acao', texto);
  b.type = 'button';
  b.onclick = fazer;
  return b;
}

export const convite = 'São sugestões. Misture estilos e teste outras combinações para encontrar seu jeito de jogar.';

export function criarCentral(ctx: ContextoSimulacao, op: OpcoesSala, aoFechar: () => void,
  acompanhar?: (tema: Tema, id: string) => void) {
  const nome = (tema: Tema) => tema === 'jogo' ? 'Jogo' : ctx.conteudo.classes.get(tema)?.nome ?? tema;
  const modal = criarModal({ titulo:'Tutoriais e updates', rotuloFechar:'Fechar tutoriais e updates', classe:'central-guias',
    aoFechar: () => { observador.disconnect(); aoFechar(); } });
  const lista = el('div', 'guia-lista');
  const navegacao = el('nav', 'guia-acoes');
  const opcoes = el('div', 'guia-opcoes');
  const corpo = modal.corpo;
  corpo.append(navegacao, opcoes, lista);
  let atual: Classe | undefined;
  let classe: Classe = 'mago';
  let filtro: Tema | 'todos' = 'todos';
  let treino: ReturnType<typeof janelaDeTreino> | undefined;
  const observador = new IntersectionObserver(entradas => {
    for (const entrada of entradas) {
      if (!modal.aberto() || !entrada.isIntersecting || !entrada.target.isConnected) continue;
      const nota = notas.find(n => n.id === entrada.target.getAttribute('data-nota'));
      if (nota) registrar(nota);
      observador.unobserve(entrada.target);
    }
  }, { root:lista, threshold:0.6 });

  function simular(tema: Tema, aula: Licao) {
    if (!aula.treino) return;
    const modelo = ctx.conteudo.classes.get(tema === 'jogo' ? 'mago' : tema);
    if (!modelo) return;
    const jogador = criarJogador(modelo, 'treinando', 3, 6, ctx.balance);
    const [id, ...sequencia] = aula.treino;
    treino ??= janelaDeTreino(ctx, op);
    treino.abrir({ jogador, id, ...(sequencia.length && { sequencia }) });
  }

  function seletor(arquivo: boolean) {
    const select = el('select', 'guia-acao');
    select.setAttribute('aria-label', arquivo ? 'Filtrar updates' : 'Escolher personagem');
    if (arquivo) select.add(new Option('Todos os updates', 'todos'));
    if (arquivo) select.add(new Option('Globais', 'jogo'));
    for (const id of Object.keys(cursos)) if (ehClasse(id)) select.add(new Option(nome(id), id));
    select.value = arquivo ? filtro : classe;
    select.onchange = () => {
      const id = select.value;
      if (arquivo && (id === 'todos' || id === 'jogo' || ehClasse(id))) { filtro = id; mostrar('updates'); }
      else if (ehClasse(id)) mostrar(id);
    };
    return select;
  }

  function cartaoNota(n: Nota) {
    const linha = el('article', 'guia-item');
    linha.dataset.nota = n.id;
    linha.append(el('small','', (n.tema === 'jogo' ? 'Global' : nome(n.tema)) + ' · ' + n.data + (vista(n) ? '' : ' · Novo')),
      el('p','',n.texto), botao('Ver no tutorial de ' + nome(n.tema), () => { registrar(n); mostrar(n.tema, n.licao); }));
    observador.observe(linha);
    return linha;
  }

  function mostrar(tema: Tema | 'updates', destino?: string) {
    observador.disconnect();
    if (ehClasse(tema)) classe = tema;
    const abas = [['updates','Updates'],['jogo','Jogo'],[classe,'Personagem']] as const;
    navegacao.replaceChildren(...abas.map(([id, texto]) => {
      const b = botao(texto, () => { mostrar(id); });
      b.setAttribute('aria-pressed', String(id === tema));
      return b;
    }));
    opcoes.replaceChildren();
    lista.replaceChildren();
    lista.scrollTop = 0;
    if (tema === 'updates') {
      opcoes.append(seletor(true));
      const busca = buscaDeAtualizacao();
      if (busca) lista.append(busca);
      for (const n of notas) if (filtro === 'todos' || n.tema === filtro) lista.append(cartaoNota(n));
      if (lista.childElementCount === (busca ? 1 : 0)) lista.append(el('p','','Nenhum update publicado para este personagem.'));
      return;
    }
    if (tema !== 'jogo') opcoes.append(seletor(false));
    const auto = el('input','');
    auto.type = 'checkbox';
    auto.checked = !ocultos();
    auto.onchange = () => { ocultar(!auto.checked); };
    const label = el('label','');
    label.append(auto,' Oferecer tutoriais ao entrar');
    opcoes.append(label);
    if (tema !== 'jogo') lista.append(el('p','guia-convite',convite));
    const aulas = licoes(ctx.conteudo,tema);
    const inicioPlanos = tema === 'jogo' ? -1 : cursos[tema].mecanicas.length;
    for (const [i, aula] of aulas.entries()) {
      if (tema !== 'jogo' && (i === inicioPlanos || i === inicioPlanos + 3)) {
        lista.append(el('h3','',i === inicioPlanos ? 'Três jeitos de jogar' : 'Duas sugestões de build'));
      }
      const linha = el('article','guia-item');
      linha.dataset.licao = aula.id;
      linha.append(el('h3','',aula.titulo), el('p','',aula.texto));
      if (aula.id === 'feridas') linha.append(el('p','','O sucesso consome as habilidades, as runas e o material. Depois do estudo, equipe a nova magia. Se falhar, o material fica, as runas se perdem e as habilidades ficam feridas.'));
      if (aula.resultado) linha.append(el('p','',aula.resultado));
      const skill = praticaDe(aula);
      if (skill) {
        const passos = el('ol','guia-passos');
        for (const passo of praticas[skill].passos) passos.append(el('li','',passo));
        linha.append(passos);
      }
      const acoes = el('div','guia-acoes');
      if (acompanhar && (tema === 'jogo' || tema === atual) && (!aula.somenteMundo || ctx.modo.id === 'mundo')) {
        acoes.append(botao('Mostrar no jogo', () => { modal.fechar(); acompanhar(tema,aula.id); }, true));
      }
      if (aula.treino) acoes.append(botao('Simular', () => { simular(tema,aula); }));
      if (destino === aula.id) {
        linha.classList.add('em-foco');
        acoes.append(botao('Voltar aos updates', () => { mostrar('updates'); }));
      }
      if (acoes.childElementCount) linha.append(acoes);
      lista.append(linha);
    }
    if (!acompanhar || tema !== 'jogo' && tema !== atual) {
      lista.prepend(el('small','guia-convite','Entre com ' + (tema === 'jogo' ? 'um personagem' : nome(tema)) + ' para seguir os passos na partida pelo menu de pausa.'));
    }
    const foco = lista.querySelector<HTMLElement>('.em-foco');
    if (foco) {
      foco.tabIndex = -1;
      foco.focus({ preventScroll:true });
      foco.scrollIntoView({block:'start'});
    }
  }

  return {
    ...modal, simular,
    abrir(ativa?: Classe) {
      atual = ativa;
      classe = ativa ?? classe;
      filtro = 'todos';
      mostrar('updates');
      modal.abrir();
    },
    destruir() {
      observador.disconnect();
      treino?.destruir();
      modal.dialogo.remove();
    },
  };
}
