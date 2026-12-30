import type { Comando } from '../../core/comandos';
import type { ContextoSimulacao } from '../../core/contexto';
import type { Bolsa } from '../../entities/entidade';
import { impedimento, plano } from '../../progression/bigorna';
import { nomeDaBase } from '../../progression/estacoes';
import { banhos, calores, formas, investigar, lembrada } from '../../progression/ligas';
import { obras } from '../../progression/obras-forja';
import { chanceProfissional } from '../../progression/profissoes';
import { acao, elemento as el } from '../menu-acessivel';

const escolhas = new WeakMap<object, string[]>();

export function experimentar(pai: HTMLElement, b: Bolsa, ctx: ContextoSimulacao, emitir: (c: Comando) => void, selecao: object, estacao: number | null, base: string | null) {
  const mesa = el('details','apoio-menu');
  mesa.append(el('summary','','Experimentar uma liga'));
  const selecoes = escolhas.get(selecao) ?? [];
  escolhas.set(selecao, selecoes);
  mesa.open = selecoes[5] === 'aberta';
  mesa.ontoggle = () => { if (mesa.isConnected) selecoes[5] = mesa.open ? 'aberta' : ''; };
  const linha = el('div','filtros-obras');
  const resposta = el('div','oficio-filo');
  resposta.setAttribute('aria-live','polite');
  const entradas = new Map<string,string>();
  for (const i of b.mochila) {
    const p = ctx.conteudo.itens.get(i.itemId);
    if (p?.tipo === 'material' && i.ref === null) entradas.set(p.id, p.nome);
  }
  const preencher = (titulo: string, dados: Map<string,string>, pos: number) => {
    const campo = el('select','objetivo-obra');
    campo.setAttribute('aria-label',titulo);
    const inicial = el('option','',titulo);
    inicial.value = '';
    campo.append(inicial);
    for (const [id,nome] of dados) {
      const opt = el('option','',nome);
      opt.value = id;
      opt.selected = id === selecoes[pos];
      campo.append(opt);
    }
    campo.onchange = () => { selecoes[pos] = campo.value; mostrar(); };
    linha.append(campo);
    return campo;
  };
  const opcoes = (a: string[]) => new Map(a.map((nome,i) => [String(i),nome]));
  const liga = preencher('Liga',entradas,0);
  const material = preencher('Componente',entradas,1);
  const calor = preencher('Aquecimento',opcoes(calores),2);
  const forma = preencher('Modelagem',opcoes(formas),3);
  const banho = preencher('Têmpera',opcoes(banhos),4);
  function mostrar() {
    resposta.replaceChildren();
    const passos = calor.value + forma.value + banho.value;
    if (!liga.value || !material.value || passos.length < 3) {
      resposta.textContent = 'Combine materiais da mochila sem gastar. Um osso antigo em ferro pode virar uma haste. O cobre prefere uma espiral.';
      return;
    }
    const r = investigar(liga.value, material.value, passos);
    if (!r.id) { resposta.textContent = r.dica; return; }
    const p = obras.get(r.id);
    if (!p) return;
    resposta.append(el('h4','',(lembrada(b,r.id) ? 'Receita conhecida · ' : 'Descoberta possível · ') + p.nome), el('p','',p.efeito));
    if (estacao !== null && p.estacao && p.estacao !== estacao) { resposta.append('Procure a estação ' + String(p.estacao) + ' no catálogo.'); return; }
    const pedido = { obra: r.id, base, manual: true as const, tecnica: [liga.value, material.value, passos].join('.') };
    const planoAtual = plano(b,ctx,pedido);
    if (!planoAtual) {
      resposta.append(p.grau > 2 ? 'Selecione uma base ' + nomeDaBase(p.grau) + ' sem engastes ou inscrições.' : 'Selecione Fabricar peça exclusiva, sem usar uma base.');
      return;
    }
    resposta.append(el('p','',[...planoAtual.materiais].map(([id,q]) => String(q) + '× ' + (ctx.conteudo.itens.get(id)?.nome ?? id)).join(' + ') + ' · ' + String(planoAtual.ouro) + ' de ouro'));
    const trava = impedimento(b,planoAtual);
    if (trava) { resposta.append(trava === 'sem_ouro' ? 'Falta ouro.' : trava === 'sem_material' ? 'Faltam materiais.' : 'Grau de ferraria insuficiente.'); return; }
    const corrigir = b.ajusteMetal === planoAtual.item + ':' + (base ?? '');
    const chance = chanceProfissional(b,'ferraria',p.grau);
    const botao = acao(corrigir ? 'Corrigir · 100%' : 'Temperar · ' + String(chance) + '%','liga-manual',() => { emitir({ t: 'trabalharMetal', ...pedido }); });
    if (base) {
      const i = b.mochila.find(i => i.invId === base);
      const confirmar = el('label');
      const check = el('input');
      check.type = 'checkbox';
      botao.disabled = true;
      check.onchange = () => { botao.disabled = !check.checked; };
      confirmar.append(check,' Consumir ' + ((i && ctx.conteudo.itens.get(i.itemId)?.nome) ?? 'base') + ' na transformação.');
      resposta.append(confirmar);
    }
    resposta.append(botao,el('small','','O sucesso registra a técnica. Uma falha permite corrigir sem perder materiais ou ouro.'));
  }
  mesa.append(linha,resposta);
  mostrar();
  pai.append(mesa);
}
