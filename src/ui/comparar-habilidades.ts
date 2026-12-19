import { habilidadeDoAtor, perfilPara } from '../combat/perfil';
import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { teclaRecusa } from '../progression/habilidades-classe';
import { descreverHabilidade, linhasDeEscala } from './descrever';
import { icone } from './icones';
import { conteudoDaLeitura } from './leitura-habilidade';
import { acao, elemento, LEITURAS } from './menu-acessivel';
import { criarModal } from './modal';
import type { janelaDeTreino } from './treino/janela';

type Treino = ReturnType<typeof janelaDeTreino>;

/** Ponto único de confirmação para a barra, o grimório, o arraste e o caderno da bancada. */
export function compararHabilidades(ctx: ContextoSimulacao, jogador: () => Entidade | undefined, treino: Treino, enviar: (cmd: Comando) => void) {
  let encerrar: (() => void) | undefined;
  const modal = criarModal({
    titulo: 'Comparar habilidades', rotuloFechar: 'Cancelar troca', classe: 'previa-golpe comparar-habilidades',
    aoFechar: () => { encerrar?.(); encerrar = undefined; modal.corpo.replaceChildren(); },
  });

  function emitir(cmd: Comando) {
    if (cmd.t !== 'equiparHabilidade' || !cmd.id) { enviar(cmd); return; }
    const j = jogador();
    const { id, slot } = cmd;
    if (!j?.bolsa || teclaRecusa(ctx,j.bolsa,slot,id)) return;
    const b = j.bolsa;
    const antes = b.barra[slot];
    if (antes === id) return;
    if (!antes) { enviar(cmd); return; }
    const atual = habilidadeDoAtor(ctx,j,antes);
    const nova = habilidadeDoAtor(ctx,j,id);
    if (!atual || !nova || modal.aberto()) return;
    const origem = b.barra.indexOf(id);
    const destino = String(slot + 1);
    const resumo = elemento('p','previa-troca', nova.nome + ' passa para ' + destino + '. ' + atual.nome +
      (origem >= 0 ? ' passa para ' + String(origem + 1) + '.' : ' volta para a reserva.'));
    resumo.setAttribute('role','status');
    const confirmar = acao('Confirmar troca','efetivar-troca', () => {
      const bolsa = jogador()?.bolsa;
      if (!bolsa || bolsa.barra[slot] !== antes || bolsa.barra.indexOf(id) !== origem || !bolsa.conhecidas.some(c=>c.id === id)) {
        resumo.textContent = 'Sua barra mudou. Cancele e escolha novamente para conferir as habilidades atuais.';
        confirmar.disabled = true;
        return;
      }
      enviar(cmd);
      modal.fechar();
    });
    const acoes = elemento('div','acoes-comparar');
    acoes.append(resumo, acao('Cancelar','cancelar-troca',modal.fechar), confirmar);
    const grade = elemento('div','cartoes-comparar');
    grade.tabIndex = 0;
    grade.setAttribute('aria-label','Cartas e simulações das habilidades');
    const niveis = elemento('div','niveis-leitura');
    niveis.setAttribute('role','group');
    niveis.setAttribute('aria-label','Informação nas duas cartas');
    const cartoes = [atual, nova].map((h,i) => {
      const carta = elemento('article','carta-comparar');
      const chave = i ? id : antes;
      const conhecida = b.conhecidas.find(c=>c.id === chave);
      const titulo = elemento('h3','',h.nome);
      titulo.prepend(icone(h.icone));
      const nivel = 'Rank ' + String(conhecida?.rank ?? 1) + ' · Grau ' + h.grau;
      const palco = elemento('div','ensaio-duplo');
      const conteudo = elemento('div','leitura-comparar');
      carta.append(elemento('strong','origem-comparar',i ? 'Selecionada' : 'Na tecla ' + destino),titulo,elemento('span','',nivel),palco,conteudo);
      grade.append(carta);
      return { palco, chave, mostrar(n: number) {
        conteudo.replaceChildren();
        conteudoDaLeitura(conteudo,h,j,ctx,n);
        if (n === 2) {
          const linhas = descreverHabilidade(h, { rankMax:ctx.balance.habilidades.rankMax, perfilDanoPct:perfilPara(ctx,j,h).danoPct });
          if (h.formulaDano || h.formulaCura) linhas.push(...linhasDeEscala(ctx,j,h));
          if (conhecida?.caminhos.length) linhas.unshift(conhecida.caminhos.map(c=>ctx.conteudo.caminhos.get(c)?.nome ?? c).join(', '));
          for (const linha of linhas) conteudo.append(elemento('p','',linha));
        }
      } };
    });
    const mostrar = (n:number) => {
      cartoes.forEach(c=>{ c.mostrar(n); });
      grade.scrollTop = 0;
      [...niveis.children].forEach((e,i)=>{ e.setAttribute('aria-pressed',String(n===i)); });
    };
    LEITURAS.forEach((nome,i)=>{ niveis.append(acao(nome,'comparar-' + String(i),()=>{ mostrar(i); })); });
    mostrar(0);
    let dupla: ReturnType<Treino['ladoALado']> | undefined;
    let fechada = false;
    const simular = acao('Simular as duas','simular-dupla',()=>{ void iniciar(); });
    const pausa = acao('Pausar','pausar-dupla',()=> {
      if (!dupla) return;
      const pausar = dupla.some(v=>v.rodando());
      for (const v of dupla) {
        if (pausar) v.parar();
        else v.jogar();
      }
      atualizar();
    });
    pausa.hidden = true;
    function atualizar() {
      pausa.hidden = !dupla || simular.disabled || dupla.every(v=>v.terminou());
      pausa.textContent = dupla?.some(v=>v.rodando()) ? 'Pausar' : 'Continuar';
    }
    async function iniciar() {
      if (!j) return;
      grade.scrollTop = 0;
      simular.disabled = true;
      pausa.hidden = true;
      simular.textContent = 'Preparando…';
      const visores = dupla ??= treino.ladoALado();
      const prontas = await Promise.all(cartoes.map((c,i) => {
        const v = visores[i];
        if (!v) return Promise.resolve(false);
        v.montar(c.palco,true,atualizar);
        return v.carregar({ jogador:j, id:c.chave },true);
      }));
      if (fechada) return;
      simular.disabled = false;
      simular.textContent = prontas.every(Boolean) ? 'Repetir as duas' : 'Tentar novamente';
      for (const v of visores) v.jogar();
      atualizar();
    }
    encerrar = () => { fechada = true; dupla?.forEach(v=>{ v.encerrar(); }); };
    const controles = elemento('div','opcoes-comparar');
    controles.append(niveis,simular,pausa);
    modal.dialogo.dataset.texto = document.querySelector<HTMLElement>('dialog.mochila[open]')?.dataset.texto ?? '0';
    modal.corpo.replaceChildren(controles,grade,acoes);
    modal.abrir();
    modal.dialogo.scrollTop = 0;
  }
  return { emitir, destruir() { modal.fechar(); modal.dialogo.remove(); } };
}
