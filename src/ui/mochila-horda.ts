import { podePossuir } from '../combat/posse';
import { resolverHabilidade } from '../combat/compilar-habilidade';
import { noNivelDoNecromante } from '../combat/crescimento-necromante';
import { contarInvocacoes, limiteDeInvocacoes } from '../combat/efeitos-fluxo';
import { DISPARO_DA_HORDA, magiasDaHorda, nivelDaHorda } from '../combat/magias-horda';
import type { Comando } from '../core/comandos';
import type { ContextoSimulacao } from '../core/contexto';
import type { EstadoJogo } from '../core/estado';
import { msDe } from '../core/tempo';
import { vivo, type DadosInvocacao, type Entidade } from '../entities/entidade';
import { icone } from './icones';
import { teclaDaAcao } from './nome-tecla';
import { acao, elemento as el } from './menu-acessivel';
import { duracaoLegivel } from './tempo';
import './mochila-horda.css';

/** A dispensa também inclui as invocações comuns. Só os mortos da horda podem trocar de função. */
export function invocacoesDoDono(estado: EstadoJogo | undefined, j: Entidade) {
  return estado?.entidades.filter(e => vivo(e) && e.invocacao?.donoId === j.id && !e.invocacao.dominado) ?? [];
}

function reservas(inv: DadosInvocacao, tick: number) {
  const partes = [];
  if (inv.extra) partes.push('Extra por ' + duracaoLegivel(msDe(inv.expiraTick - tick)));
  if (inv.ataquesRestantes !== undefined) partes.push(inv.ataquesRestantes === 1 ? '1 ataque' : `${inv.ataquesRestantes} ataques`);
  if (inv.resistenciaRestante !== undefined) partes.push('Resistência ' + String(Math.ceil(inv.resistenciaRestante)));
  return partes.join(' · ');
}

export function desenharHorda(pai: HTMLElement, j: Entidade, ctx: ContextoSimulacao, estado: EstadoJogo | undefined,
  emitir: (cmd: Comando) => void, fechar: () => void) {
  const todas = invocacoesDoDono(estado, j).filter(e => e.invocacao?.comportamento !== 'escoltado');
  const mortos = todas.filter(e => e.invocacao?.necromancia && !e.invocacao.avatar);
  const casters = mortos.filter(e => e.invocacao?.modo === 'caster').length;
  const extras = mortos.filter(e => e.invocacao?.extra).length;
  const vagas = estado ? contarInvocacoes(estado, j.id) : 0;
  const topo = el('div', 'resumo-horda');
  const titulo = el('h3', '', 'Horda');
  titulo.prepend(icone('caveira'));
  const limite = el('span', 'limite-horda', `${vagas} / ${limiteDeInvocacoes(ctx, j)}${extras ? ' +' + String(extras) : ''}`);
  topo.append(titulo, limite, el('span', '', `${mortos.length - casters} Front · ${casters} Caster`));
  const disparo = resolverHabilidade(ctx, DISPARO_DA_HORDA)?.nome ?? 'Toque funesto';
  pai.append(topo, el('p', 'dica-horda', `Front usa ataques básicos. Caster lança magias com ${Math.round(noNivelDoNecromante(ctx.balance, ctx.balance.necromancia.caster.danoPct, j.nivel))}% do dano base e bônus de Inteligência. Entre recargas, usa ${disparo}. Quem chega entra na função que tem menos mortos.`));

  if (todas.length) {
    const tecla = teclaDaAcao('movimento1') || 'o primeiro botão';
    const voltar = teclaDaAcao('movimento2') || 'o segundo botão';
    pai.append(el('p', 'dica-horda', `Toque duas vezes em ${tecla} para possuir o alvo da Troca de Corpo. Durante a posse, ${tecla} alterna entre invocações e ${voltar} volta ao corpo. A invocação recolhe ouro e itens para você. Seu corpo a segue e só usa ataques básicos.`));
  }

  const lista = el('ol', 'lista-horda');
  const valores = new Map<string, HTMLElement>();
  todas.forEach((morto, i) => {
    const daHorda = morto.invocacao?.necromancia && !morto.invocacao.avatar;
    const possuida = j.posseId === morto.id;
    const ativo = morto.invocacao?.modo ?? 'front';
    const linha = el('li', 'membro-horda');
    const nome = el('strong', '', morto.nome);
    const reserva = el('span', 'reserva-horda');
    valores.set(morto.id, reserva);
    const info = el('div', 'info-horda');
    const magias = daHorda ? magiasDaHorda(ctx, morto, j).map(id => resolverHabilidade(ctx, id)?.nome).filter(Boolean) : [];
    if (possuida) {
      linha.classList.add('possuida');
      nome.prepend('Em posse · ');
    }
    info.append(nome, reserva);
    if (magias.length) info.append(el('span', 'magias-horda', `Magias · Base no nível ${nivelDaHorda(ctx, morto, j)} · ${magias.join(', ')}`));
    const funcoes = el('div', 'funcoes-horda');
    funcoes.setAttribute('role', 'group');
    funcoes.setAttribute('aria-label', `${i + 1} · ${morto.nome}`);
    if (daHorda) for (const [modo, texto] of [['front', 'Front'], ['caster', 'Caster']] as const) {
      funcoes.append(acao(texto, `horda-${morto.id}-${modo}`, () => {
        if (ativo !== modo) emitir({ t: 'modoInvocacao', alvo: morto.id, modo });
      }, ativo === modo));
    }
    if (possuida || (estado && podePossuir(estado, j, morto))) {
      funcoes.append(acao(possuida ? 'Voltar ao corpo' : 'Possuir', 'posse-' + morto.id, () => {
        emitir({ t: 'possuir', alvo: possuida ? null : morto.id });
        fechar();
      }));
    } else if (morto.invocacao?.posto) info.append(el('span', '', 'Guardando o Posto dos Mortos'));
    funcoes.append(acao('Dispensar', 'dispensar-' + morto.id, () => { emitir({ t: 'dispensar', alvo: morto.id }); }));
    linha.append(el('span', 'indice-horda', String(i + 1)), info, funcoes);
    lista.append(linha);
  });
  pai.append(todas.length ? lista : el('p', 'vazio-horda', 'Nenhum morto na horda. Derrote inimigos por perto para reanimá-los.'));
  if (todas.length) {
    const rodape = el('div', 'rodape-horda');
    rodape.append(acao('Dispensar todas as invocações', 'dispensar-invocacoes', () => { emitir({ t: 'dispensar' }); fechar(); }));
    pai.append(rodape);
  }

  // O relógio e as reservas mudam durante o combate sem substituir os botões sob o dedo ou o foco.
  const atualizar = (atual: EstadoJogo | undefined) => {
    if (!atual) return;
    for (const e of atual.entidades) {
      const campo = valores.get(e.id);
      if (!campo || !e.invocacao) continue;
      const texto = reservas(e.invocacao, atual.tick) || `Vida ${e.hp}/${e.hpMax}`;
      if (campo.textContent !== texto) campo.textContent = texto;
    }
  };
  atualizar(estado);
  return atualizar;
}
