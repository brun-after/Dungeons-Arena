import type { ContextoSimulacao } from '../core/contexto';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { ConteudoResgate } from '../mundo/avisos';
import { botao, linhaDeItem, lista, paragrafo, seletorDeQuantidade } from './mundo-dialogos';
import { nomeDaEntrada } from './nome-do-item';

export function bauDeResgate(ctx: ContextoSimulacao, r: ConteudoResgate, enviar: (a: AcaoDoMundo) => void, visita?: string) {
  const painel = document.createElement('details');
  const titulo = document.createElement('summary');
  titulo.textContent = 'Baú de resgate · ' + String(r.itens.length) + ' pilhas · ' + String(r.ouro) + ' de ouro';
  const ul = lista();
  painel.append(titulo, paragrafo('Itens dos antigos acampamentos. Escolha a quantidade e o destino para retirar. Este baú não recebe depósitos.'), ul);
  const linha = (id: string, nome: string, max: number) => {
    const q = seletorDeQuantidade(Math.min(max, id === 'ouro' ? 100000000 : 9999), 'resgate-' + id, nome);
    const botoes = (['mochila', 'acampamento', 'banco'] as const).map(destino =>
      botao(destino === 'mochila' ? 'Inventário' : destino === 'banco' ? 'Banco' : 'Acampamento', () => {
        enviar({ a: 'resgatarBau', destino, invId: id, qtd: q.valor(), ...(visita && { visita }) });
      }, false, 'botao-cabecalho'));
    ul.append(linhaDeItem(nome + ' ×' + String(max), q.el, ...botoes));
  };
  if (r.ouro) linha('ouro', 'Ouro', r.ouro);
  for (const i of r.itens) linha(i.invId, nomeDaEntrada(ctx, i), i.qtd);
  if (!ul.children.length) painel.append(paragrafo('Você já resgatou tudo.'));
  painel.className = 'bau-resgate';
  return painel;
}
