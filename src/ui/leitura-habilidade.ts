import { usoDaFlecha, MISTURAR } from './flechas';
import { CIRCULO_RUNICO, ecoRunico, USO_DO_CIRCULO } from '../combat/circulo-runico';
import { TATICAS } from '../combat/taticas-comuns';
import { formulaDe, PAVIO_ALIADO_MS, type Formula } from '../combat/alquimista/tipos';
import { descricaoCuraAoBeber, receita } from './formulas-alquimicas';
import { teclaDaAcao } from './nome-tecla';
import { tempoDePreparo } from '../combat/preparo';
import { perfilPara } from '../combat/perfil';
import { custoDaHabilidade } from '../combat/acao';
import type { Habilidade } from '../combat/habilidades';
import type { ContextoSimulacao } from '../core/contexto';
import type { Entidade } from '../entities/entidade';
import { acao, elemento, LEITURAS } from './menu-acessivel';
import { descreverEfeito, descreverHabilidade, linhaDaForma, linhasDeEscala, nomeDoElemento, segundos } from './descrever';
import type { EstadoAbaHabilidades } from './mochila-habilidades';
import { blocoDeBonus } from './bonus-habilidade';
import { resumoHabilidade, type ResumoHabilidade } from './resumo-habilidade';

/** A carta e a comparação mostram os mesmos custos e tempos para o personagem atual. */
export function linhasAvancadas(ctx: ContextoSimulacao, j: Entidade, h: Habilidade) {
  const linhas = descreverHabilidade(h, {
    flecha: usoDaFlecha(j, h),
    mana: custoDaHabilidade(ctx, j, h).custoMana,
    preparoMs: tempoDePreparo(ctx, j, h),
    rankMax: ctx.balance.habilidades.rankMax,
    perfilDanoPct: perfilPara(ctx, j, h).danoPct,
  });
  const f = formulaDe(h.id);
  if (j.bolsa?.barra.includes(h.id) && h.custoRecurso > 0) {
    linhas.push('Variedade · Cada outra habilidade diferente usada em 12 s enquanto esta estiver pronta reduz o custo restante em 10%. Com duas outras e 8 s de espera, o desconto mínimo é de 10 de mana, respeitando o piso do custo. Recarga do desconto de 30 s.');
  }
  if (f) linhas.push(...usosDoFrasco(ctx, f, j));
  if (!h.passiva && (h.formulaDano !== null || h.formulaCura !== null)) linhas.push(...linhasDeEscala(ctx, j, h));
  return linhas;
}

function usosDoFrasco(ctx: ContextoSimulacao, a: Formula, j: Entidade): string[] {
  const barra = (j.bolsa?.barra ?? j.habilidades).slice(0, 2).map(id => id && formulaDe(id));
  const posicao = barra.indexOf(a);
  const b = posicao >= 0 ? barra[1 - posicao] : undefined;
  const r = receita({ a });
  const tecla = (nome: string, atalho: Parameters<typeof teclaDaAcao>[0]) => {
    const t = teclaDaAcao(atalho);
    return t ? nome + ' (' + t + ')' : nome;
  };
  const linhas = [
    'Repita a fórmula para arremessar. ' + r.jogar,
    tecla('Beber', 'movimento2') + ' · ' + descricaoCuraAoBeber(ctx, j, a) + ' ' + r.beber,
    'A cura base cresce em etapas até 24% em 6 s no nível 70. Seus estilos aumentam a cura. Beber uma mistura conta como uma dose.',
    'Arremessar em aliado · Ele carrega a bomba por até ' + String(PAVIO_ALIADO_MS / 1000) + ' s e recebe o crédito de XP da explosão. Depois ela cai e aguarda Detonar. ' + r.aliado,
  ];
  if (b && a !== b) {
    const mistura = receita({ a, b });
    const outra = receita({ a: b });
    linhas.push('Misture com ' + outra.nome + ' e confirme com qualquer uma das duas.',
      mistura.nome + ' · ' + mistura.jogar, 'Beber a mistura · ' + mistura.beber, 'Mistura em aliado · ' + mistura.aliado);
  }
  linhas.push('Misturas aumentam em 20% o dano, a cura, o escudo e a aceleração da fórmula. Cada deslocamento com Atrair ou Repelir aumenta o dano e a área da explosão em 10%, até 3 vezes por frasco.');
  linhas.push(tecla('Propulsão', 'movimento1') + ' cancela o preparo. Com bombas ativas, Salto explosivo vira ' + tecla('Detonar', 'movimento3') + '. Os frascos só explodem ao seu comando.');
  if (posicao >= 0) linhas.push('Durante a recarga ou no limite de bombas, ' + (posicao === 0
    ? tecla('a primeira fórmula', 'habilidade1') + ' atrai as bombas e todos os inimigos grudados nelas.'
    : tecla('a segunda fórmula', 'habilidade2') + ' repele as bombas e todos os inimigos grudados nelas.'));
  return linhas;
}

export function leituraHabilidade(pai: HTMLElement, h: Habilidade, j: Entidade, ctx: ContextoSimulacao, ui: EstadoAbaHabilidades, aberta: boolean, redesenhar: () => void, dados: ResumoHabilidade) {
  const nivel = aberta ? ui.niveis?.get(h.id) ?? ui.padrao ?? 0 : 0;
  pai.dataset.nivel = String(nivel);
  const controles = elemento('div','niveis-leitura');
  if (aberta) {
    controles.setAttribute('role','group');
    controles.setAttribute('aria-label','Nível de informação');
    LEITURAS.forEach((nome,i) => { controles.append(acao(nome, 'nivel-' + h.id + '-' + String(i), () => {
      (ui.niveis ??= new Map()).set(h.id,i);
      redesenhar();
    },nivel === i)); });
    pai.append(controles);
  }
  if (aberta) {
    const bonus = blocoDeBonus(ctx,h,j.bolsa);
    if (bonus) pai.append(bonus);
  }
  conteudoDaLeitura(pai,h,j,ctx,nivel,dados);
  if (!h.passiva && aberta && ui.ver) {
    const ver = acao('Ver em ação', 'simular-' + h.id, () => ui.ver?.({ id:h.id, jogador:j }));
    ver.classList.add('ver-golpe');
    ver.setAttribute('aria-label','Ver em ação · ' + h.nome);
    pai.append(ver);
  }
}

export function conteudoDaLeitura(pai: HTMLElement, h: Habilidade, j: Entidade, ctx: ContextoSimulacao, nivel:number, dados = resumoHabilidade(ctx, j, h, 0)) {
  if (h.passiva) {
    pai.append(elemento('p','frase-skill','Passiva · funciona sem ocupar uma tecla.'));
    return;
  }
  const custo = custoDaHabilidade(ctx,j,h);
  const recursos = [custo.custoMana ? String(custo.custoMana) + ' de mana' : '', custo.custoVida ? String(custo.custoVida) + ' de vida' : ''].filter(Boolean);
  const rotulo = h.formulaCura ? 'Recupera vida' : h.elemento ? nomeDoElemento(h.elemento) : '';
  const flecha = usoDaFlecha(j, h);
  const forma = flecha ?? linhaDaForma(dados.previa, j.nivel);
  const f = formulaDe(h.id);
  if (nivel <= 1) {
    const resumo = elemento('div', 'resumo-habilidade');
    const dano = elemento('strong', '', dados.dano);
    dano.title = 'Estimativa sem crítico, defesa ou resistência do alvo.';
    resumo.append(dano, elemento('span', '', dados.alvo), elemento('span', '', dados.distancia));
    pai.append(resumo);
  }
  if (nivel === 0) {
    const efeito = dados.previa.efeitos.find(e => e.tipo !== 'efeito_atrasado');
    const resumo = f ? receita({ a: f }).jogar : TATICAS.get(h.id)?.uso ?? ([rotulo, efeito ? descreverEfeito(efeito) : ''].filter(Boolean).join(' · '));
    const frase = h.id === CIRCULO_RUNICO ? USO_DO_CIRCULO : flecha ?? resumo;
    if (frase) pai.append(elemento('p','frase-skill',frase));
  }
  if (nivel <= 1) pai.append(elemento('p','custo-skill', (recursos.join(' + ') || 'Sem custo') + ' · ' + (h.recargaMs ? segundos(h.recargaMs) + ' s de recarga' : 'Sem recarga')));
  if (nivel === 1) {
    const area = elemento('section','forma-skill');
    const linhas = elemento('div','');
    const preparo = tempoDePreparo(ctx, j, h);
    linhas.append(elemento('strong','',forma), elemento('p','',flecha ? MISTURAR : preparo ? 'Lançamento em ' + segundos(preparo) + ' s' : 'Lançamento imediato'));
    if (f) for (const uso of usosDoFrasco(ctx, f, j)) linhas.append(elemento('p', '', uso));
    if (h.id === CIRCULO_RUNICO) linhas.append(elemento('p','',USO_DO_CIRCULO));
    for (const e of dados.previa.efeitos) {
      if (flecha && e.tipo === 'critico_garantido') continue;
      if (h.id === CIRCULO_RUNICO && ecoRunico(e) > 0) continue;
      linhas.append(elemento('p','',descreverEfeito(e)));
    }
    area.append(linhas);
    pai.append(area);
  }
}
