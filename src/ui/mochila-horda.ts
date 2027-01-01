import { favoritas, PERFIS_HORDA } from '../combat/composicao-horda';
import { aliadoProximo, FORMACOES, mestre, nomeFormacao } from '../combat/dominio-mortos';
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
import { ORDENS_DA_HORDA } from '../input/atalhos';
import { gravarPreferencias, lerPreferencias } from '../plataforma/preferencias';
import { linhasDasTeclas } from './config-teclas';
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
  if (inv.mudandoPara) partes.push(inv.mudandoPara === 'front' ? 'Assumindo Front' : 'Assumindo Caster');
  else if ((inv.trocarApos ?? 0) > tick) partes.push('Troca em ' + duracaoLegivel(msDe((inv.trocarApos ?? 0)-tick)));
  if (inv.funcaoFixa) partes.push('Função fixa');
  if (inv.extra) partes.push('Extra por ' + duracaoLegivel(msDe(inv.expiraTick - tick)));
  if (inv.ataquesRestantes !== undefined) partes.push(inv.ataquesRestantes === 1 ? '1 ataque' : `${inv.ataquesRestantes} ataques`);
  if (inv.resistenciaRestante !== undefined) partes.push('Resistência ' + String(Math.ceil(inv.resistenciaRestante)));
  return partes.join(' · ');
}

export function desenharHorda(pai: HTMLElement, j: Entidade, ctx: ContextoSimulacao, estado: EstadoJogo | undefined,
  emitir: (cmd: Comando) => void, fechar: () => void) {
  const todas = invocacoesDoDono(estado, j).filter(e => !e.invocacao?.copiaPostoDe && e.invocacao?.comportamento !== 'escoltado');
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
  const { front, caster } = ctx.balance.necromancia;
  pai.append(topo, el('p', 'dica-horda',
    `O círculo mostra só a vida. Front tem ${front.vidaPct - 100}% mais vida e ataca com ${front.danoPct}% da força. Caster tem ${100 - caster.vidaPct}% menos vida e lança magias com ${Math.round(noNivelDoNecromante(ctx.balance, caster.danoPct, j.nivel))}% do dano base e bônus de Inteligência. Entre recargas, usa ${disparo}. Sem uma composição ativa, quem chega assume a função menos numerosa.`));

  const principal = teclaDaAcao('movimento1') || 'o primeiro botão';
  const posto = teclaDaAcao('movimento2') || 'o segundo botão';
  const nevoa = teclaDaAcao('movimento3') || 'o terceiro botão';
  const situacao = el('p', 'dica-horda');
  if (mestre(j)) {
    const atalhos = el('section', 'atalhos-horda');
    atalhos.append(el('h4', '', 'Atalhos diretos da horda'), ...linhasDasTeclas({
      acoes: ORDENS_DA_HORDA,
      dica: `Para usar uma ordem sem apertar ${principal} antes, clique no botão e pressione uma tecla livre. Esc cancela e Backspace remove o atalho.`,
      atual: () => lerPreferencias().atalhos,
      mudar: atalhos => { gravarPreferencias({ ...lerPreferencias(), atalhos }); },
    }));
    pai.append(atalhos);
    const tecla = teclaDaAcao('comandarHorda');
    const perfis = el('div', 'perfis-horda');
    PERFIS_HORDA.forEach((nome,indice) => {
      const linha = el('div','perfil-horda');
      const fronts = favoritas(j)[indice] ?? 3;
      const aplicar = acao(nome, 'perfil-horda-' + String(indice), () => { emitir({t:'composicaoHorda',indice}); }, j.composicaoHorda === indice);
      const numero = document.createElement('select');
      numero.setAttribute('aria-label','Composição ' + nome);
      numero.dataset.chave = 'ajustar-horda-' + String(indice);
      for (let f=0; f<=6; f++) numero.add(new Option(String(f)+' Front · '+String(6-f)+' Caster',String(f),false,f===fronts));
      numero.onchange = () => { emitir({t:'favoritaHorda',indice,fronts:Number(numero.value)}); }
      linha.append(aplicar,numero);
      perfis.append(linha);
    });
    pai.append(el('h4','','Composição da horda'), perfis, el('p','dica-horda',
      (tecla ? 'Toque em '+tecla+' para alternar as três favoritas ou segure para abrir a roda. ' : '') +
      'Na caveira, toque duas vezes para alternar ou segure e arraste para escolher. Solte no centro para cancelar. A proporção acompanha o tamanho da horda. A troca leva 0,6 s e cada morto pode mudar a cada 3 s. A troca individual sai da composição. Fixar impede trocas automáticas.'));
    const tituloFormacao = el('h4', '', 'Formação da horda');
    const opcoes = el('div', 'funcoes-horda formacoes-horda');
    opcoes.setAttribute('role', 'group');
    opcoes.setAttribute('aria-label', 'Formação da horda');
    for (const modo of FORMACOES) {
      const selecionada = (j.formacaoHorda ?? 'livre') === modo;
      const botao = acao(nomeFormacao[modo], 'formacao-' + modo, () => {
        if (!selecionada) emitir({ t: 'formacaoHorda', modo });
      }, selecionada);
      botao.setAttribute('aria-pressed', String(selecionada));
      opcoes.append(botao);
    }
    pai.append(el('p','dica-horda','Fronts adjacentes interceptam golpes individuais ao proteger. Em lados opostos, reduzem a Defesa do alvo em 15% e os Casters causam mais 15% de dano nele. Após 2 s sem dano, o Caster ganha 20% de dano. Um acerto durante o preparo remove esse bônus e atrasa a magia em 0,3 s.'));
    const proximo = teclaDaAcao('trocarAlvo') || 'Próximo alvo';
    pai.append(tituloFormacao, opcoes, situacao,
      el('p', 'dica-horda', `Os mortos acompanham seu alvo, revidam ataques e defendem você de ameaças em até ${ctx.balance.invocacoes.raioEngajamento} células. Fora de combate, passam despercebidos pelos monstros. Só você e seus aliados veem o contorno de trevas.`),
      el('p', 'dica-horda', `Após alternar a formação pelo atalho, use ${proximo} ou o botão de próximo alvo em até 3 s. A horda concentra os ataques no novo alvo e você ganha +20 de Domínio uma vez por ordem. Trocas automáticas não contam.`),
      el('p', 'dica-horda',
        `Aperte ${principal} e depois ${nevoa} para alternar a formação. Use ${nevoa} sozinho para entrar ou sair da Névoa imediatamente. A ordem de proteção escolhe o aliado mais próximo em até 8 células. Sem aliado, a horda ataca livremente e o atalho pula essa opção. Só o meu alvo aguarda sua seleção.`),
      el('p', 'dica-horda', 'Uma nova ordem pode ativar um bônus a cada 6 s. Livre acelera a horda em 40% por 2 s. Proteger faz os Fronts avançarem e, no modo aliado, provocarem por 1,5 s os agressores do aliado enquanto estiverem em combate. Só o meu alvo acelera a próxima magia em 40%. Ganhe Domínio interceptando, salvando Casters, cercando, eliminando apoios sob foco, desviando de áreas e combinando golpes com os mortos até 70%, usando rituais, possuindo, esquivando com o Posto ou a Névoa e mudando a formação em combate. A nova ordem precisa ser cumprida. Abandono, distância e baixas seguidas enfraquecem o dano e a cura do vínculo.'));
  }
  if (todas.length) {
    pai.append(el('p', 'dica-horda', `Aperte ${principal} para abrir os comandos da horda. Em até 3 s, aperte ${principal} de novo para possuir ou ${posto} para trocar de lugar com uma invocação. Use ${posto} sozinho para o Posto dos Mortos. Durante a posse, ${principal} alterna entre invocações, ${posto} volta ao corpo e ${nevoa} muda a formação. A invocação recolhe ouro e itens para você. Seu corpo a segue, só usa ataques básicos e recebe 20% menos dano. Inimigos que enfrentam suas invocações podem perceber quem as controla e mirar você. Quanto maior o nível do inimigo, mais rápida e provável é a descoberta.`));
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
      const mudar = acao(texto, `horda-${morto.id}-${modo}`, () => {
        if (ativo !== modo) emitir({ t: 'modoInvocacao', alvo: morto.id, modo });
      }, ativo === modo);
      mudar.disabled = !!morto.invocacao?.mudandoPara || (morto.invocacao?.trocarApos ?? 0) > (estado?.tick ?? 0);
      funcoes.append(mudar);
    }
    if (daHorda) {
      const fixa = !!morto.invocacao?.funcaoFixa;
      const fixar = acao(fixa ? 'Liberar função' : 'Fixar função', 'fixar-' + morto.id,
        () => { emitir({t:'fixarMorto',alvo:morto.id,fixa:!fixa}); });
      fixar.setAttribute('role','switch');
      fixar.setAttribute('aria-checked',String(fixa));
      funcoes.append(fixar);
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
    const dono = atual.entidades.find(e => e.id === j.id);
    if (dono && mestre(dono)) {
      const alvo = dono.formacaoHorda === 'aliado' ? aliadoProximo(atual, ctx, dono) : undefined;
      const texto = 'Domínio ' + String(dono.dominioMortos?.pontos ?? 50) + '% · ' +
        (dono.formacaoHorda === 'aliado' ? (alvo ? 'Protegendo ' + alvo.nome : 'Ataque livre até um aliado se aproximar') : nomeFormacao[dono.formacaoHorda ?? 'livre']) +
        ((dono.dominioMortos?.especialEm ?? 0) > atual.tick ? ' · Bônus em ' + duracaoLegivel(msDe((dono.dominioMortos?.especialEm ?? 0)-atual.tick)) : ' · Bônus disponível');
      if (situacao.textContent !== texto) situacao.textContent = texto;
    }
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
