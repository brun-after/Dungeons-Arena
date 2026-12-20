// A party no totem do acampamento (06/12/2026, D-217). Para o dono: cada membro da party por perto com o acesso
// (sem acesso, baú e selos, baú e gestão), o convite para mesclar acampamentos (quando o membro tem o seu), e os botões de
// mudar o acampamento para onde ele está e de levantá-lo (com confirmação: o que não couber na mochila fica no chão).
// Para o membro com a gestão: de quem é o acampamento. A sala decide (mundo/acampamento-party-sala.ts).

import { t } from '../i18n';
import type { NivelDeAcesso } from '../mundo/acampamento-party';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { PartyNoTotem } from '../mundo/avisos';
import { botao, comChave, paragrafo, subtitulo } from './mundo-dialogos';
import './gestao-mundo.css';

export interface EstadoDaPartyNoTotem {
  /** O que espera confirmação: 'levantar' ou 'mudar'. */
  confirmando: 'levantar' | 'mudar' | null;
}

const NIVEIS: readonly NivelDeAcesso[] = ['nenhum', 'bau', 'gestao'];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function desenharPartyNoTotem(party: PartyNoTotem | undefined, ui: EstadoDaPartyNoTotem, enviar: (acao: AcaoDoMundo) => void, redesenhar: () => void): HTMLElement {
  const secao = el('section', 'party-totem');
  if (party && !party.meu) {
    secao.append(paragrafo(t('partyTotem.deOutro', { dono: party.dono }), 'aviso-party-totem'));
    return secao;
  }
  if (party) {
    secao.append(subtitulo(party.nomeParty ?? t('partyTotem.titulo')), paragrafo(t('partyTotem.resumo', { barracas: party.barracas, raio: party.raio })));
    const lista = el('ul', 'membros-party-totem');
    if (party.membros.length === 0) lista.append(el('li', 'membro-vazio', t('partyTotem.ninguem')));
    for (const m of party.membros) {
      const li = el('li', 'membro-party-totem');
      const nome = el('div', 'nome-membro');
      nome.append(el('strong', undefined, m.nome));
      if (m.mesclado) nome.append(el('span', 'etiqueta-membro', t('partyTotem.mesclado')));
      const niveis = el('div', 'niveis-acesso');
      niveis.setAttribute('role', 'group');
      niveis.setAttribute('aria-label', t('partyTotem.acessoDe', { nome: m.nome }));
      if (m.ausente) nome.append(' · Fora da party ativa');
      for (const n of NIVEIS) {
        if (m.ausente && n !== 'nenhum') continue;
        const b = comChave(botao(t(`partyTotem.nivel.${n}`), () => { enviar({ a: 'acampamento', op: 'acesso', nome: m.nome, ...(m.chave && { chave: m.chave }), nivel: n }); }, false, 'botao-selo nivel-acesso'), `acesso-${m.nome}-${n}`);
        b.setAttribute('aria-pressed', String(m.acesso === n));
        niveis.append(b);
      }
      li.append(nome, niveis);
      if (m.temAcampamento && !m.mesclado) {
        li.append(m.convidado
          ? el('span', 'detalhe-selo', t('partyTotem.convidado'))
          : comChave(botao(t('partyTotem.mesclar'), () => { enviar({ a: 'acampamento', op: 'mesclar', nome: m.nome }); }, false, 'botao-selo'), `mesclar-${m.nome}`));
      }
      lista.append(li);
    }
    secao.append(lista, paragrafo('O acesso ao baú permite inscrever selos de ataque e de aura. Baú e gestão exigem a party ativa. A barraca continua disponível à conta ao trocar de party. Escolha “Sem acesso” para revogar. A mescla termina ao desfazer a party.'));
  }
  // Mudar de lugar e levantar (só o dono vê esta parte).
  const acoes = el('div', 'acoes-acampamento');
  if (ui.confirmando) {
    const qual = ui.confirmando;
    acoes.append(
      el('span', 'aviso-apagar', t(qual === 'levantar' ? 'partyTotem.confirmarLevantar' : 'partyTotem.confirmarMudar')),
      comChave(botao(t(qual === 'levantar' ? 'partyTotem.levantar' : 'partyTotem.mudar'), () => { ui.confirmando = null; enviar({ a: 'acampamento', op: qual }); }, false, `botao-selo${qual === 'levantar' ? ' perigo' : ''}`), `confirmar-${qual}`),
      comChave(botao(t('totem.cancelar'), () => { ui.confirmando = null; redesenhar(); }, false, 'botao-selo'), 'cancelar-acampamento'),
    );
  } else {
    acoes.append(
      comChave(botao(t('partyTotem.mudar'), () => { ui.confirmando = 'mudar'; redesenhar(); }, false, 'botao-selo'), 'mudar-acampamento'),
      comChave(botao(t('partyTotem.levantar'), () => { ui.confirmando = 'levantar'; redesenhar(); }, false, 'botao-selo apagar'), 'levantar-acampamento'),
    );
  }
  secao.append(acoes);
  return secao;
}
