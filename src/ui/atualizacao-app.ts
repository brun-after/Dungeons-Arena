import { t } from '../i18n';
import { baixarAtualizacao, procurarAtualizacao, versaoDoApp, type VersaoPublicada } from '../plataforma/atualizacao';
import { ehAppNativo } from '../plataforma/nativo';

/** Faixa no topo do menu: versão nova disponível, com o botão que baixa o APK. */
export function criarAvisoDeAtualizacao(nova: VersaoPublicada): HTMLElement {
  const aviso = document.createElement('div');
  aviso.className = 'aviso-atualizacao';
  aviso.setAttribute('role', 'status');
  const texto = document.createElement('p');
  texto.textContent = t('atualizacao.disponivel', { versao: `1.0.${nova.versao}` });
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-menu';
  botao.textContent = t('atualizacao.baixar');
  const dica = document.createElement('p');
  dica.className = 'dica-atualizacao';
  dica.textContent = t('atualizacao.dica');
  async function atualizar(): Promise<void> {
    botao.disabled = true;
    botao.textContent = t('atualizacao.preparando');
    dica.textContent = t('atualizacao.autorizacao');
    try {
      await baixarAtualizacao(nova.versao, (percentual) => {
        botao.textContent = t('atualizacao.progresso', { percentual });
        dica.textContent = t('atualizacao.aguarde');
      });
      botao.textContent = t('atualizacao.reabrir');
      dica.textContent = t('atualizacao.confirmacao');
    } catch (erro) {
      const codigo = (erro as { code?: string } | null)?.code;
      botao.textContent = t('atualizacao.repetir');
      dica.textContent = t(codigo === 'PERMISSAO' ? 'atualizacao.permissao'
        : codigo === 'INVALIDO' ? 'atualizacao.invalida'
        : codigo === 'INSTALADOR' ? 'atualizacao.instalador'
        : 'atualizacao.erro');
    } finally {
      botao.disabled = false;
    }
  }
  botao.addEventListener('click', () => { void atualizar(); });
  aviso.append(texto, botao, dica);
  return aviso;
}

export function buscaDeAtualizacao(): HTMLElement | null {
  if (!ehAppNativo() || !versaoDoApp()) return null;
  const bloco = document.createElement('div');
  bloco.className = 'guia-acoes';
  const verificar = document.createElement('button');
  verificar.type = 'button';
  verificar.className = 'guia-acao';
  verificar.textContent = t('atualizacao.verificar');
  const estado = document.createElement('span');
  estado.setAttribute('role', 'status');
  estado.textContent = t('app.versao', { versao: `1.0.${versaoDoApp()}` });
  bloco.append(verificar, estado);
  verificar.onclick = () => {
    verificar.disabled = true;
    estado.textContent = t('atualizacao.consultando');
    void procurarAtualizacao().then(nova => {
      verificar.disabled = false;
      if (nova) bloco.replaceChildren(criarAvisoDeAtualizacao(nova));
      else estado.textContent = t(nova === undefined ? 'atualizacao.semResposta' : 'atualizacao.emDia');
    });
  };
  return bloco;
}
