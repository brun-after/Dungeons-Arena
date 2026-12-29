import type { Entidade } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { Comando } from '../core/comandos';
import { DT_MS } from '../core/loop';
import { ativasEquipadas } from '../progression/ativas-equipamento';
import { iconeDePoder } from './selo-item';
import './pagina-itens.css';

/** Preserva os botões e seus listeners originais. A troca cancela gestos em andamento. */
export function paginaDeItens(barra: HTMLElement, ctx: ContextoSimulacao, emitir: (c: Comando) => void, soltar: () => void) {
  const trocar = document.createElement('button');
  trocar.className = 'alternar-ativas';
  trocar.type = 'button';
  const pagina = document.createElement('div');
  pagina.className = 'ativas-equipamento';
  pagina.setAttribute('role', 'group');
  pagina.setAttribute('aria-label', 'Poderes dos itens');
  let itens = false;
  const exibir = (valor: boolean) => {
    if (itens !== valor) soltar();
    itens = valor;
    barra.classList.toggle('exibe-itens', valor);
    trocar.textContent = valor ? 'Skills' : 'Itens';
    trocar.setAttribute('aria-pressed', String(valor));
    trocar.setAttribute('aria-label', valor ? 'Mostrar habilidades do personagem' : 'Mostrar poderes dos itens');
    pagina.hidden = !valor;
  };
  trocar.addEventListener('click', () => { exibir(!itens); });
  let ultimo = '';
  let proximo = 0;
  let botoes: { b: HTMLButtonElement; texto: HTMLElement; id: string; nome: string }[] = [];
  return (j: Entidade, tick: number) => {
    if (tick < proximo && proximo - tick < 10) return;
    proximo = tick + Math.max(1, Math.floor(100 / DT_MS));
    if (!ultimo && !j.bolsa?.equipamento.arma_principal?.itemId.includes('sig_') && !j.bolsa?.equipamento.arma_secundaria?.itemId.includes('sig_')) return;
    const poderes = ativasEquipadas(j, ctx);
    const chave = poderes.map(p => p.id + ':' + p.item.id).join(',');
    if (chave !== ultimo || (poderes.length && trocar.parentElement !== barra)) {
      ultimo = chave;
      const manter = itens && poderes.length > 0;
      if (!poderes.length) {
        exibir(false);
        trocar.remove();
        pagina.remove();
        botoes = [];
        return;
      }
      pagina.replaceChildren();
      botoes = poderes.map(({ id, nome, item, familia }, indice) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'botao-habilidade poder-item';
        const texto = document.createElement('span');
        b.dataset.posicao = String(indice);
        b.style.setProperty('--angulo', String(180 + indice * 40) + 'deg');
        b.title = nome + ' · ' + item.nome;
        b.setAttribute('aria-label', nome);
        b.append(iconeDePoder(familia, item, b), texto);
        b.addEventListener('click', () => { emitir({ t: 'ativarItem', poder: id }); });
        pagina.append(b);
        return { b, texto, id, nome };
      });
      barra.append(pagina, trocar);
      exibir(manter);
    }
    if (!itens) return;
    for (const { b, texto, id, nome } of botoes) {
      const restante = Math.ceil(((j.recargasItens?.[id] ?? 0) - tick) * DT_MS / 1000);
      const rotulo = restante > 0 ? String(restante) + 's' : nome;
      if (texto.textContent !== rotulo) texto.textContent = rotulo;
      if (b.disabled !== (restante > 0)) b.disabled = restante > 0;
    }
  };
}
