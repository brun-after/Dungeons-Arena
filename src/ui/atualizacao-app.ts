import { t } from '../i18n';
import { abrirApkOficial, baixarAtualizacao, procurarAtualizacao, versaoDoApp, type VersaoPublicada } from '../plataforma/atualizacao';
import { ehAppNativo } from '../plataforma/nativo';

function alternativa(estado: HTMLElement): HTMLButtonElement {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'apk-oficial';
  botao.textContent = t('atualizacao.navegador');
  botao.hidden = true;
  botao.addEventListener('click', () => {
    estado.textContent = t('atualizacao.manual');
    void abrirApkOficial().catch(() => { estado.textContent = t('atualizacao.semNavegador'); });
  });
  return botao;
}

/** A mesma faixa no menu e em Tutoriais e updates. Uma consulta automática nunca interrompe uma instalação. */
export function criarAvisoDeAtualizacao(nova: VersaoPublicada) {
  const aviso = document.createElement('div');
  aviso.className = 'aviso-atualizacao';
  aviso.setAttribute('role', 'status');
  const texto = document.createElement('p');
  function exibir(alvo: VersaoPublicada) {
    nova = alvo;
    texto.textContent = t('atualizacao.disponivel', { versao: `1.0.${nova.versao}` })
      + (nova.bytes ? ` · ${Math.ceil(nova.bytes / 1_000_000)} MB` : '');
  }
  exibir(nova);
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-menu';
  botao.textContent = t('atualizacao.baixar');
  const dica = document.createElement('p');
  dica.className = 'dica-atualizacao';
  dica.textContent = t('atualizacao.dica');
  const navegador = alternativa(dica);
  function oferecer(alvo: VersaoPublicada) {
    if (botao.disabled || alvo.versao <= nova.versao) return;
    exibir(alvo);
    botao.textContent = t('atualizacao.baixar');
    dica.textContent = t('atualizacao.dica');
    navegador.hidden = true;
  }
  async function atualizar(): Promise<void> {
    if (botao.disabled) return;
    botao.disabled = true;
    navegador.hidden = true;
    try {
      // A publicação pode ter mudado desde o aviso. Uma falha na consulta não impede
      // reabrir um APK já validado, inclusive ao voltar do instalador sem internet.
      botao.textContent = t('atualizacao.consultando');
      const recente = await procurarAtualizacao();
      if (recente && recente.versao > nova.versao) exibir(recente);
      botao.textContent = t('atualizacao.preparando');
      dica.textContent = t('atualizacao.autorizacao');
      await baixarAtualizacao(nova.versao, (percentual) => {
        botao.textContent = t('atualizacao.progresso', { percentual });
        dica.textContent = t('atualizacao.aguarde');
      });
      botao.textContent = t('atualizacao.reabrir');
      dica.textContent = t('atualizacao.confirmacao');
      navegador.hidden = false;
    } catch (erro) {
      const codigo = (erro as { code?: string } | null)?.code;
      navegador.hidden = codigo === 'ASSINATURA' || codigo === 'ESPACO';
      botao.textContent = t('atualizacao.repetir');
      dica.textContent = t(codigo === 'PERMISSAO' ? 'atualizacao.permissao'
        : codigo === 'ASSINATURA' ? 'atualizacao.assinatura'
        : codigo === 'ESPACO' ? 'atualizacao.espaco'
        : codigo === 'INVALIDO' ? 'atualizacao.invalida'
        : codigo === 'INSTALADOR' ? 'atualizacao.instalador'
        : 'atualizacao.erro');
    } finally {
      botao.disabled = false;
    }
  }
  botao.addEventListener('click', () => { void atualizar(); });
  aviso.append(texto, botao, dica, navegador);
  return { elemento: aviso, oferecer, get ocupado() { return botao.disabled; } };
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
  const navegador = alternativa(estado);
  bloco.append(verificar, estado, navegador);
  verificar.onclick = () => {
    verificar.disabled = true;
    navegador.hidden = true;
    estado.textContent = t('atualizacao.consultando');
    void procurarAtualizacao().then(nova => {
      verificar.disabled = false;
      if (nova) bloco.replaceChildren(criarAvisoDeAtualizacao(nova).elemento);
      else {
        navegador.hidden = nova !== undefined;
        estado.textContent = t(nova === undefined ? 'atualizacao.semResposta' : 'atualizacao.emDia');
      }
    });
  };
  return bloco;
}
