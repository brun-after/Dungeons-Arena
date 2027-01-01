import type { Entidade } from '../entities/entidade';
import type { AcaoDoMundo } from '../mundo/acoes';
import type { AvisoDoMundo, MembroVisto } from '../mundo/avisos';
import { lerLugar } from '../mundo/lugares';
import { limitesDasCriaturas, type Reino } from '../mundo/reino';
import { botao, dialogo, linhaDeAcoes, paragrafo, type Dialogo } from './mundo-dialogos';
import { niveisDoPortal } from './niveis-portal';

export type AbrirAliado = (membro: MembroVisto, fechar?: () => void) => void;

export function destinoDaPedra(reino: Reino, lugar: string): string {
  const l = lerLugar(reino, lugar);
  if (l?.tipo === 'regiao') return l.regiao.nome + ' · ' + niveisDoPortal(limitesDasCriaturas(reino, l.regiao));
  if (l?.tipo === 'masmorra') return l.masmorra.nome + ' · Andar ' + String(l.andar ?? 1);
  return l?.tipo === 'covil' ? l.covil.nome : lugar;
}

const resultados = {
  enviado: 'Chamado enviado. Aguardando o aceite do aliado.',
  aceito: 'Chamado aceito.',
  recusado: 'Chamado recusado.',
  expirado: 'O prazo do chamado terminou.',
  cancelado: 'Chamado cancelado. Confira a party, a região e a pedra na mochila.',
};

export function criarPedrasParty(o: {
  reino: Reino;
  jogador: () => Entidade | undefined;
  enviar: (a: AcaoDoMundo) => void;
  viajar: (destino: string) => void;
  agora: () => number;
  avisar: (texto: string) => void;
  parar: () => void;
}) {
  let escolha: Dialogo | undefined;
  let convite: { numero: number; fechar: () => void } | undefined;
  const quantidade = (id: string) => o.jogador()?.bolsa?.mochila.reduce((n, i) => n + (i.itemId === id ? i.qtd : 0), 0) ?? 0;
  const chamar = (alvo: string) => { o.enviar({ a: 'chamadoParty', op: 'chamar', alvo }); };
  const abrir: AbrirAliado = (m, fechar) => {
    const alvo = m.personagemId;
    if (!alvo || m.eu || !m.lugar) return;
    escolha?.fechar();
    const d = escolha = dialogo(m.nome);
    const voltar = quantidade('pergaminho_retorno'), chamados = quantidade('pedra_chamado');
    const sair = () => { d.fechar(); fechar?.(); };
    d.corpo.append(paragrafo(destinoDaPedra(o.reino, m.lugar)),
      botao('Ir até ' + m.nome + ' · 1 Pedra de retorno', () => {
        sair(); o.parar(); o.viajar('aliado:' + alvo);
      }, !voltar),
      paragrafo('Fique no círculo por 5 segundos. Na mochila · ' + String(voltar)),
      botao('Convocar ' + m.nome + ' · 1 Pedra do Chamado', () => {
        sair(); chamar(alvo);
      }, !chamados),
      paragrafo('A pedra só é gasta se o aliado aceitar. Na mochila · ' + String(chamados)));
  };

  function receber(a: AvisoDoMundo): boolean {
    if (a.tipo === 'destinosChamado') {
      escolha?.fechar();
      const d = escolha = dialogo('Pedra do Chamado');
      d.corpo.append(paragrafo('Escolha quem vem até você. A pedra só é gasta se o aliado aceitar.'));
      for (const m of a.aliados) d.corpo.append(botao('Convocar ' + m.nome + ' · ' + destinoDaPedra(o.reino, m.lugar), () => {
        d.fechar(); chamar(m.id);
      }));
      if (!a.aliados.length) d.corpo.append(paragrafo('Nenhum aliado da party disponível agora.'));
      return true;
    }
    if (a.tipo === 'chamadoParty') {
      convite?.fechar();
      const prazo = a.ate - o.agora();
      if (prazo <= 0) return true;
      const responder = (aceitar: boolean) => {
        if (convite?.numero !== a.numero) return;
        convite.fechar();
        if (aceitar) o.parar();
        o.enviar({ a: 'chamadoParty', op: 'responder', numero: a.numero, aceitar });
      };
      const d = dialogo('Chamado da party', () => { responder(false); });
      const fechar = () => { clearTimeout(timer); d.fechar(); convite = undefined; };
      const timer = setTimeout(fechar, prazo);
      convite = { numero: a.numero, fechar };
      d.corpo.append(paragrafo(a.nome + ' quer levar você até ' + destinoDaPedra(o.reino, a.lugar) + '.'),
        paragrafo('O deslocamento é imediato. Quem chamou paga a pedra.'),
        linhaDeAcoes(botao('Recusar', () => { responder(false); }), botao('Aceitar e viajar', () => { responder(true); })));
      return true;
    }
    if (a.tipo === 'resultadoChamado') {
      if (convite?.numero === a.numero) convite.fechar();
      o.avisar(resultados[a.resultado]);
      return true;
    }
    return false;
  }
  return { abrir, receber, listar: () => { o.enviar({ a: 'chamadoParty', op: 'listar' }); },
    fechar: () => { escolha?.fechar(); convite?.fechar(); } };
}
