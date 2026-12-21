import type { ContextoSimulacao } from '../../core/contexto';
import { DT_MS } from '../../core/loop';
import { nomeDoEfeito, segundos } from '../descrever';
import { elemento } from '../menu-acessivel';
import { criarModal } from '../modal';
import type { Demonstracao } from './simulacao';
import type { criarSala, OpcoesSala } from './sala';

type Sala = Awaited<ReturnType<typeof criarSala>>;
type Execucao = Awaited<ReturnType<Sala['selecionar']>>;
export type VerGolpe = (pedido: Demonstracao) => void;

function atualizar(el: HTMLElement, texto: string) {
  if (el.textContent !== texto) el.textContent = texto;
}

/** A comparação e a ficha compartilham o mesmo palco. O segundo só é criado sob demanda. */
export function janelaDeTreino(ctx: ContextoSimulacao, op: OpcoesSala, selo = false) {
  const principal = visor(ctx,op);
  let segundo: ReturnType<typeof visor> | undefined;
  const modal = criarModal({
    titulo: selo ? 'Selo em ação' : 'Habilidade em ação', rotuloFechar: selo ? 'Voltar ao totem' : 'Voltar à ficha', classe: selo ? 'previa-golpe previa-selo' : 'previa-golpe',
    aoFechar: principal.encerrar,
  });
  return {
    dialogo: modal.dialogo,
    abrir: (p: Demonstracao) => {
      modal.dialogo.dataset.texto = document.querySelector<HTMLElement>('dialog.mochila[open]')?.dataset.texto ?? '0';
      principal.montar(modal.corpo);
      modal.abrir();
      void principal.carregar(p, op.reduzido());
    },
    ladoALado: () => [principal, segundo ??= visor(ctx,op)] as const,
    destruir: () => {
      modal.fechar();
      principal.destruir();
      segundo?.destruir();
      modal.dialogo.remove();
    },
  };
}

function visor(ctx: ContextoSimulacao, op: OpcoesSala) {
  let sala: Promise<Sala> | undefined;
  let atual: Execucao;
  let pedido: Demonstracao;
  let quadro = 0, geracao = 0, tempo = 0, anterior = 0;
  let espera: ReturnType<typeof setTimeout> | undefined;
  let avisar: (() => void) | undefined;
  function encerrar() {
    avisar = undefined;
    const versao = ++geracao;
    parar();
    atual = undefined;
    document.removeEventListener('visibilitychange', visibilidade);
    void sala?.then(s => { if (versao === geracao) s.recolher(); }, () => {});
    clearTimeout(espera);
    espera = setTimeout(liberar, 30000);
  }
  const nome = elemento('h3', 'titulo-golpe');
  const janela = elemento('div', 'janela-3d');
  const host = elemento('div', 'palco-treino');
  const mensagem = elemento('div', 'aviso-treino');
  mensagem.setAttribute('role', 'status');
  host.setAttribute('aria-hidden', 'true');
  janela.append(host, mensagem);
  const observador = new ResizeObserver(() => {
    if (janela.clientWidth) host.style.transform = `scale(${janela.clientWidth / 640})`;
  });
  observador.observe(janela);
  const controles = elemento('div', 'controles-treino');
  const pausa = elemento('button', 'botao-cabecalho');
  const repetir = elemento('button', 'botao-cabecalho', 'Repetir');
  const etapa = elemento('span', 'fase-treino');
  etapa.setAttribute('aria-live', 'polite');
  controles.append(pausa, repetir, etapa);
  const notas = elemento('div', 'notas-treino');
  const terreno = elemento('p', 'estado-terreno');
  const alvo = elemento('p', 'estado-alvo');
  notas.append(terreno, alvo);
  function montar(pai: HTMLElement, dupla = false, mudou?: () => void) {
    avisar = mudou;
    if (dupla) pai.replaceChildren(janela, etapa, notas);
    else {
      controles.append(etapa);
      pai.replaceChildren(nome, janela, controles, notas);
    }
  }
  function parar() {
    cancelAnimationFrame(quadro);
    quadro = 0;
    pausa.textContent = tempo ? 'Continuar' : 'Ver em ação';
  }
  function visibilidade() { if (document.hidden) { parar(); avisar?.(); } }
  function liberar() {
    void sala?.then(s => { s.destruir(); }, () => {});
    sala = undefined;
  }
  function desenhar(dt: number) {
    if (!atual) return;
    tempo += dt;
    const { estado, h, autor, alvo: boneco } = atual.golpe;
    const info = atual.desenhar(tempo, dt);
    const alvoAtual = info.emSi ? autor : boneco;
    const efeitos = [...new Set(info.efeitos.map(e => {
      const pct = e.pct && ['exposto','atolado','resfriado','modificar_dano'].includes(e.tipo) ? ' ' + String(Math.abs(e.pct)) + '%' : '';
      return nomeDoEfeito(e.tipo) + pct;
    }))];
    const campo = info.campos[0];
    const circulo = estado.residuos?.[0] ?? info.circulos[0];
    const chao = campo ? (h.id === 'campo_fogo' ? 'Brasas' : campo.tipo === 'cura' ? 'Cura' : campo.tipo === 'veneno' ? 'Poça tóxica' : 'Área ativa') + ' · ' + segundos((campo.ateTick - estado.tick) * DT_MS) + ' s'
       : circulo ? h.nome + ' · ' + segundos((circulo.ateTick - estado.tick) * DT_MS) + ' s'
      : estado.bombas?.length ? h.nome + ' · ' + (estado.bombas.some(b=>b.presa) ? 'Aderida' : 'Em campo')
      : estado.ultimatesAlquimicas?.length ? h.nome + ' · Em curso'
      : info.solos.length ? h.nome + ' · Área ativa' : estado.armadilhas.length ? 'Armadilha' : 'Sem área persistente';
    atualizar(terreno, 'No terreno · ' + chao);
    const dano = alvoAtual.hpMax - alvoAtual.hp;
    atualizar(alvo, (info.emSi ? 'Em quem lança' : 'No espantalho') + ' · ' + (efeitos.join(' · ') || (info.impacto ? dano > 0 && !info.emSi ? 'Atingido' : 'Sem efeito contínuo' : info.emArea || info.acabou ? 'Sem efeito contínuo' : 'Aguardando o golpe')));
    const fase = info.recusada ? 'Este golpe exige uma condição especial de combate.' : info.acabou ? 'Fim da demonstração' : info.impacto ? 'Depois do impacto' : info.emArea ? 'Área ativa' : tempo < 400 ? 'Preparação' : 'Lançamento';
    if (pedido.selo && 'protecao' in atual.golpe) {
      atualizar(terreno, 'Resistência do selo · ' + String(atual.golpe.protecao.vida) + ' · Círculo esgotado');
      atualizar(alvo, [info.emSi ? 'Aliado' : 'Espantalho', 'Vida ' + String(alvoAtual.hp), ...efeitos].join(' · '));
    }
    const golpe = atual.golpe;
    if (pedido.sequencia && 'legenda' in golpe && golpe.legenda && !info.acabou) {
      atualizar(etapa, golpe.legenda);
      if (autor.retorta?.curas?.length) atualizar(alvo, 'Regenerando · Vida ' + String(Math.ceil(autor.hp)));
      if (estado.encantos?.length) atualizar(terreno, 'Encantamento ativo · ' + h.nome);
    } else atualizar(etapa, fase);
    if (info.acabou) {
      parar();
      pausa.hidden = true;
      avisar?.();
      const versao = geracao;
      void sala?.then(s => { if (versao === geracao) s.recolher(); });
    }
  }
  function animar(agora: number) {
    try {
      desenhar(Math.max(0, Math.min(90, agora - anterior)));
      anterior = agora;
      if (quadro) quadro = requestAnimationFrame(animar);
    } catch { falha(); }
  }
  function jogar() {
    if (!atual || quadro || document.hidden || pausa.hidden) return;
    anterior = performance.now();
    pausa.textContent = 'Pausar';
    quadro = requestAnimationFrame(animar);
  }
  function falha() {
    parar();
    liberar();
    atual = undefined;
    mensagem.hidden = false;
    mensagem.textContent = 'Cena 3D indisponível. Consulte os efeitos na ficha ou tente novamente.';
    pausa.hidden = true;
    repetir.disabled = false;
    repetir.textContent = 'Tentar novamente';
    avisar?.();
  }
  async function carregar(p: Demonstracao, manual: boolean) {
    clearTimeout(espera);
    tempo = 0;
    parar();
    const versao = ++geracao;
    pedido = p;
    atual = undefined;
    mensagem.hidden = false;
    mensagem.textContent = 'Preparando a demonstração…';
    pausa.hidden = false;
    pausa.disabled = repetir.disabled = true;
    repetir.textContent = 'Repetir';
    nome.textContent = etapa.textContent = alvo.textContent = terreno.textContent = '';
    document.addEventListener('visibilitychange', visibilidade);
    try {
      const cena = await (sala ??= import('./sala').then(m => m.criarSala(host, ctx, op)));
      if (versao !== geracao) return false;
      const execucao = await cena.selecionar(p);
      if (!execucao || versao !== geracao) return false;
      atual = execucao;
      nome.textContent = atual.golpe.h.nome + ' · ' + (p.criatura?.preset.nome ?? p.jogador.nome);
      mensagem.hidden = true;
      pausa.disabled = repetir.disabled = false;
      desenhar(0);
      if (!manual) jogar();
      return true;
    } catch { if (versao === geracao) falha(); return false; }
  }
  pausa.onclick = () => { if (quadro) parar(); else jogar(); };
  repetir.onclick = () => { void carregar(pedido, false); };
  return {
    montar, carregar, jogar, parar, encerrar,
    terminou: () => pausa.hidden, rodando: () => !!quadro,
    destruir: () => {
      encerrar();
      clearTimeout(espera);
      observador.disconnect();
      liberar();
    },
  };
}
