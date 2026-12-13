import { ANIMAIS, type Animal } from '../combat/druida/dados';
import { t } from '../i18n';
import { precisaDaAtualizacao } from '../progression/atualizacao-39';
import { criarModal } from './modal';
import { nomeDaQuimera } from './nome-da-forma';
import type { OpcoesTelaAtualizacao } from './tela-atualizacao';

export function criarEscolhaDruida(o: OpcoesTelaAtualizacao): () => void {
  if (!o.ctx.modo.comandosDeRede.includes('escolherFormas')) return () => undefined;
  const modal = criarModal({ titulo: t('druida.escolha.titulo'), rotuloFechar: t('atualizacao.fechar'), classe: 'modal-atualizacao modal-formas' });
  const texto = document.createElement('p');
  texto.textContent = t('druida.escolha.texto');
  const opcoes = document.createElement('div');
  opcoes.className = 'acoes-atualizacao';
  const resumo = document.createElement('p');
  resumo.setAttribute('aria-live', 'polite');
  const confirmar = document.createElement('button');
  confirmar.type = 'button';
  confirmar.className = 'botao botao-primario';
  confirmar.textContent = t('druida.escolha.confirmar');
  const nomes = (a?: Animal) => a ? t(`druida.animal.${a}`) : t('druida.escolha.vazia');
  const dupla: Animal[] = [];
  const botoes = new Map<Animal, HTMLButtonElement>();
  function desenhar() {
    const [primeira, segunda] = dupla;
    resumo.textContent = t('druida.escolha.dupla', { primeira: nomes(primeira), segunda: nomes(segunda) });
    if (primeira && segunda) resumo.append(' · ', nomeDaQuimera(primeira, segunda));
    confirmar.disabled = !segunda;
    for (const [animal, botao] of botoes) {
      const i = dupla.indexOf(animal);
      botao.setAttribute('aria-pressed', String(i >= 0));
      botao.classList.toggle('botao-primario', i >= 0);
      botao.textContent = i < 0 ? nomes(animal) : String(i + 1) + ' · ' + nomes(animal);
    }
  }
  for (const animal of ANIMAIS) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao';
    botao.onclick = () => {
      const i = dupla.indexOf(animal);
      if (i >= 0) dupla.splice(i, 1);
      else dupla.splice(Math.min(dupla.length, 1), 1, animal);
      desenhar();
    };
    botoes.set(animal, botao);
    opcoes.append(botao);
  }
  confirmar.onclick = () => {
    const [a, b] = dupla;
    const animais = o.ctx.conteudo.druida.animais;
    const primeira = a && animais.get(a)?.skill;
    const segunda = b && animais.get(b)?.skill;
    if (primeira && segunda) o.emitir({ t: 'escolherFormas', primeira, segunda });
  };
  modal.corpo.append(texto, opcoes, resumo, confirmar);
  let apresentada: string | undefined;
  return () => {
    const jogador = o.jogador();
    const bolsa = jogador?.bolsa;
    if (!bolsa?.formasProvisorias || precisaDaAtualizacao(bolsa)) {
      modal.fechar();
      dupla.length = 0;
      apresentada = undefined;
    } else if (jogador && apresentada !== jogador.id) {
      apresentada = jogador.id;
      dupla.length = 0;
      desenhar();
      modal.abrir();
    }
  };
}
