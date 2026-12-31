import { comSobrevida, seloDeSobrevida } from '../../progression/sobrevida';
import { nomeDaEntrada } from '../nome-do-item';
import { recuperar } from '../../progression/caderno-oficios';
import { experimentar } from './ligas';
import { lembrada, pistas } from '../../progression/ligas';
import { nomeDaBase } from '../../progression/estacoes';
import { linhaDaPeca } from '../../progression/obras-forja';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Comando } from '../../core/comandos';
import type { Bolsa } from '../../entities/entidade';
import { impedimento, obrasAtivas, plano, familiasDaPeca } from '../../progression/bigorna';
import { chanceProfissional, maestria } from '../../progression/profissoes';
import dados from '../../data/obras-forja.json';
import { acao, elemento as el } from '../menu-acessivel';
import { iconeDoItem } from '../icones';

export function bigorna(pai: HTMLElement, b: Bolsa, ctx: ContextoSimulacao, emitir: (cmd: Comando) => void, selecao: { aberta: boolean; base: string; busca?: string; disponiveis?: boolean; troca?: string }, estacao: number | null = 0) {
  const mesa = el('details', 'apoio-menu');
  const m = maestria(b, 'ferraria');
  mesa.append(el('summary', '', 'Bigorna · Ferraria nível ' + String(m.nivel)));
  const escolha = el('select', 'objetivo-obra');
  escolha.setAttribute('aria-label', 'Trabalho de ferraria');
  escolha.append(el('option', '', 'Fabricar peça exclusiva'));
  const itens = ctx.conteudo.itens;
  for (const i of b.mochila) {
    const p = itens.get(i.itemId);
    if (!p || p.tipo !== 'equipamento') continue;
    const opt = el('option', '', (estacao ? 'Usar · ' : 'Encantar · ') + nomeDaEntrada(ctx, i));
    opt.value = i.invId;
    escolha.append(opt);
  }
  mesa.open = selecao.aberta;
  if (selecao.base && b.mochila.some(i => i.invId === selecao.base)) escolha.value = selecao.base;
  const grade = el('div', 'oficios-filo');
  const laboratorio = el('div');
  const gravuras = el('div','filtros-obras');
  const busca = el('input');
  busca.type = 'search';
  busca.placeholder = 'Peça, efeito ou material';
  busca.setAttribute('aria-label', 'Buscar na bigorna');
  busca.value = selecao.busca ?? '';
  const possiveis = el('input');
  possiveis.type = 'checkbox';
  possiveis.checked = !!selecao.disponiveis;
  const rotulo = el('label');
  rotulo.append(possiveis, 'Só disponíveis');
  const vazio = el('p', '', 'Nenhuma receita corresponde aos filtros.');
  const chave = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const opcoes: { card: HTMLElement; termos: string; disponivel: boolean }[] = [];
  const filtrar = () => {
    selecao.busca = busca.value;
    selecao.disponiveis = possiveis.checked;
    const termo = chave(busca.value.trim());
    let total = 0;
    for (const o of opcoes) {
      o.card.hidden = (possiveis.checked && !o.disponivel) || !o.termos.includes(termo);
      if (!o.card.hidden) total++;
    }
    vazio.hidden = total > 0 || !opcoes.length;
  };
  busca.oninput = filtrar;
  possiveis.onchange = filtrar;
  let trocar = selecao.troca ?? '';
  const mostrar = () => {
    grade.replaceChildren();
    opcoes.length = 0;
    const base = escolha.selectedIndex ? escolha.value : null;
    laboratorio.replaceChildren();
    experimentar(laboratorio, b, ctx, emitir, selecao, estacao, base);
    const entrada = b.mochila.find(i => i.invId === base);
    const peca = entrada && itens.get(entrada.itemId);
    const linha = peca ? linhaDaPeca(peca) : -1;
    gravuras.replaceChildren();
    if (entrada && peca) {
      const obra = seloDeSobrevida(peca.raridade);
      const pedido = { obra, base: entrada.invId };
      const projeto = plano(b, ctx, pedido);
      const selo = itens.get(obra);
      if (comSobrevida(peca, entrada.ref)) {
        gravuras.append(el('p', '', 'Sobrevida ativa · Na próxima morte com perda de itens, a peça fica com você e o selo se desfaz.'));
      } else if (projeto && selo) {
        const card = el('article', 'oficio-filo');
        const titulo = el('h4', '', 'Sobrevida');
        titulo.prepend(iconeDoItem(selo));
        const disponivel = !impedimento(b, projeto);
        const aplicar = acao(disponivel ? 'Aplicar sobrevida' : 'Falta o selo', 'bigorna-' + obra, () => {
          aplicar.disabled = true;
          emitir({ t: 'trabalharMetal', ...pedido });
        });
        aplicar.disabled = !disponivel;
        card.append(titulo, el('p', '', 'Mantém a peça equipada ou na mochila por uma morte. A proteção acaba ao mudar de raridade.'),
          el('small', '', '1× ' + selo.nome + ' · Sem custo em ouro'), aplicar);
        grade.append(card);
        opcoes.push({ card, termos: chave(selo.nome + ' ' + peca.nome), disponivel });
      }
    }
    const retorno=entrada && !estacao && recuperar(ctx,entrada);
    if (retorno && peca) {
      const antes=entrada.itemId;
      const descricao=String(retorno.qtd)+' × '+(itens.get(retorno.item)?.nome??retorno.item);
      const desmontar=acao('Desmontar · recuperar '+descricao,'desmontar-obra',()=>{
        if (desmontar.dataset.confirmar!=='sim') {
          desmontar.textContent='Destruir '+peca.nome+' e receber '+descricao;
          desmontar.dataset.confirmar='sim';
          return;
        }
        desmontar.disabled=true;
        emitir({t:'caderno',op:'desmontar',id:entrada.invId,antes});
      });
      gravuras.append(desmontar);
    }
    if (peca?.inscricoes?.length) {
      const selos = el('select','objetivo-obra');
      selos.setAttribute('aria-label', 'Inscrição a substituir');
      const manter = el('option','','Aprimorar ou adicionar inscrição');
      manter.value = '';
      selos.append(manter);
      for (const [i, gravura] of peca.inscricoes.entries()) {
        const nome = dados.familias[gravura.familia]?.nome ?? '';
        const vaga = i ? 'secundária ' + String(i) : 'principal';
        const opcao = el('option','', 'Substituir ' + vaga + ' · ' + nome + ' ' + String(gravura.grau));
        opcao.value = String(gravura.familia);
        opcao.selected = trocar === opcao.value;
        selos.append(opcao);
      }
      selos.onchange = () => { selecao.troca = trocar = selos.value; mostrar(); };
      gravuras.append(selos);
    }
    const troca = trocar && peca ? { sai: Number(trocar), antes: peca.id } : undefined;
    const projetos = base ? familiasDaPeca(linha).map(n => 'selo_' + String(n)) : obrasAtivas.filter(id => !dados.pecas.find(p => p.id === id)?.estacao);
    if (estacao !== 0 && base) {
      for (const p of dados.pecas) if ((estacao === null ? !!p.estacao : p.estacao === estacao) && obrasAtivas.includes(p.id)) projetos.unshift(p.id);
    }
    for (const obra of projetos) {
      const pedido = { obra, base, ...(troca && { troca }) };
      const p = plano(b, ctx, pedido);
      if (!p) continue;
      const produto = itens.get(p.item);
      if (!produto) continue;
      const card = el('article', 'oficio-filo');
      const titulo = el('h4', '', produto.nome);
      titulo.prepend(iconeDoItem(produto));
      const trava = impedimento(b, p);
      const custo = [...p.materiais].map(([id, q]) => String(q) + '× ' + (itens.get(id)?.nome ?? id)).join(' + ');
      const transformar = !!base && obra.startsWith('F');
      const ac = acao(troca ? 'Substituir' : transformar ? 'Reforjar' : base ? 'Gravar' : 'Forjar', 'bigorna-' + obra, () => {
        emitir({ t: 'trabalharMetal', ...pedido });
      });
      const f = base && !transformar ? dados.familias[Number(obra.slice(5))] : null;
      const descricao = f?.encantos[linha]?.efeitos[p.grau - 1] ?? produto.descricao;
      ac.disabled = !!trava;
      if (trava) ac.textContent = trava === 'sem_ouro' ? 'Falta ouro' : trava === 'sem_material' ? 'Faltam materiais' : 'Requer grau ' + (['I', 'II', 'III', 'IV', 'V'][p.grau - 1] ?? '');
      card.append(titulo, el('p', '', descricao), el('small', '', custo + ' · ' + String(p.ouro) + ' de ouro'), ac);
      if (transformar && peca) {
        const alerta = el('label', '');
        const confirmar = el('input');
        confirmar.type = 'checkbox';
        ac.disabled = true;
        confirmar.onchange = () => { ac.disabled = !!trava || !confirmar.checked; };
        alerta.append(confirmar, ' Consumir ' + peca.nome + ' como base ' + nomeDaBase(p.grau) + '. A peça original será substituída.');
        card.insertBefore(alerta, ac);
      }
      if (troca && peca) {
        const confirmar = el('input');
        confirmar.type = 'checkbox';
        const alerta = el('label');
        alerta.append(confirmar, ' Substituir a inscrição de ' + (dados.familias[troca.sai]?.nome ?? '') + '. O novo encanto começa no grau I. O anterior será perdido.');
        ac.disabled = true;
        confirmar.onchange = () => { ac.disabled = !!trava || !confirmar.checked; };
        card.insertBefore(el('p', '', 'Antes · ' + peca.nome), ac);
        card.insertBefore(alerta, ac);
      }
      if (!trava && !transformar && !troca) {
        const ajuste = b.ajusteMetal === p.item + ':' + (base ?? '');
        const chance = chanceProfissional(b, 'ferraria', p.grau);
        const texto = ajuste ? 'Corrigir a têmpera · 100%' : 'Têmpera manual · ' + String(chance) + '%';
        const manual = acao(texto, 'temperar-' + obra, () => { emitir({ t: 'trabalharMetal', ...pedido, manual: true }); });
        card.append(manual, el('small', '', 'O modo automático corrige sozinho. Se a têmpera manual falhar, você conserva o ouro e os materiais.'));
      }
      if (lembrada(b, obra)) card.append(el('small', '', 'Técnica aprendida · ' + pistas(obra)));
      const termos = chave([obra, produto.nome, descricao, custo, f?.nome].join(' '));
      opcoes.push({ card, termos, disponivel: !trava });
      grade.append(card);
    }
    filtrar();
    if (!grade.childElementCount) grade.append(el('p', '', 'Esta peça atingiu o limite de gravações disponíveis.'));
  };
  escolha.addEventListener('change', () => { selecao.troca = trocar = ''; selecao.base = escolha.selectedIndex ? escolha.value : ''; mostrar(); });
  const filtros = el('div', 'filtros-obras');
  filtros.append(escolha, busca, rotulo);
  mesa.append(filtros, gravuras, laboratorio, grade, vazio);
  mesa.addEventListener('toggle', () => { if (mesa.isConnected) selecao.aberta = mesa.open; if (mesa.open && !grade.childElementCount) mostrar(); });
  if (mesa.open) mostrar();
  pai.append(mesa);
}
