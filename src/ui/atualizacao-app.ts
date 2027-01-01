import { t, type ChaveTexto } from '../i18n';
import { abrirApkOficial, baixarAtualizacao, estimarDownload, procurarAtualizacao, versaoDoApp, type VersaoPublicada } from '../plataforma/atualizacao';
import { ehAppNativo } from '../plataforma/nativo';

const falhas = new Map<string, ChaveTexto>([
  ['PERMISSAO', 'atualizacao.permissao'], ['ASSINATURA', 'atualizacao.assinatura'],
  ['ESPACO', 'atualizacao.espaco'], ['INVALIDO', 'atualizacao.invalida'],
  ['INSTALADOR', 'atualizacao.instalador'], ['CONFLITO', 'atualizacao.conflito'],
  ['INCOMPATIVEL', 'atualizacao.incompativel'], ['BLOQUEADO', 'atualizacao.bloqueada'],
  ['CANCELADO', 'atualizacao.cancelada'], ['COMPLETO', 'atualizacao.semDiferencial'],
]);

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

function tamanhoDownload(bytes: number): string {
  const [unidade, divisor] = bytes >= 1_000_000 ? ['MB', 1_000_000] : bytes >= 1000 ? ['KB', 1000] : ['B', 1];
  const valor = (bytes / divisor).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return t('atualizacao.download', { tamanho: `${valor} ${unidade}` });
}

/** A mesma faixa no menu e em Tutoriais e updates. Uma consulta automática nunca interrompe uma instalação. */
export function criarAvisoDeAtualizacao(nova: VersaoPublicada) {
  const aviso = document.createElement('div');
  aviso.className = 'aviso-atualizacao';
  aviso.setAttribute('role', 'status');
  const texto = document.createElement('p');
  let solicitarCompleto = false;
  let consulta = 0;
  function exibir(bytes?: number) {
    texto.textContent = t('atualizacao.disponivel', { versao: `1.0.${nova.versao}` })
      + (bytes === undefined || bytes < 0 ? '' : ` · ${bytes === 0 ? t('atualizacao.semDownload') : tamanhoDownload(bytes)}`);
  }
  function consultarTamanho() {
    const id = ++consulta;
    exibir();
    void estimarDownload(nova.versao).then(bytes => {
      if (consulta === id) exibir(bytes);
    });
  }
  consultarTamanho();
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
    solicitarCompleto = false;
    nova = alvo;
    consultarTamanho();
    botao.hidden = false;
    botao.textContent = t('atualizacao.baixar');
    dica.textContent = t('atualizacao.dica');
    navegador.hidden = true;
  }
  async function atualizar(): Promise<void> {
    if (botao.disabled) return;
    consulta++; // Uma prévia tardia não pode substituir o tamanho real da transferência.
    botao.disabled = true;
    navegador.hidden = true;
    try {
      // A publicação pode ter mudado desde o aviso. Uma falha na consulta não impede
      // reabrir um APK já validado, inclusive ao voltar do instalador sem internet.
      botao.textContent = t('atualizacao.consultando');
      const recente = await procurarAtualizacao();
      if (recente && recente.versao > nova.versao) {
        solicitarCompleto = false;
        nova = recente;
        exibir();
      }
      botao.textContent = t('atualizacao.preparando');
      dica.textContent = t('atualizacao.autorizacao');
      await baixarAtualizacao(nova.versao, (percentual) => {
        botao.textContent = percentual === 100 ? t('atualizacao.instalando') : t('atualizacao.progresso', { percentual });
        if (percentual === 100) dica.textContent = t('atualizacao.confirmacao');
      }, bytes => {
        exibir(bytes);
        dica.textContent = t(bytes === 0 ? 'atualizacao.local'
          : solicitarCompleto || bytes < 0 ? 'atualizacao.completa' : 'atualizacao.diferencial');
      }, solicitarCompleto);
      botao.hidden = true;
      texto.textContent = t('atualizacao.emDia');
      dica.textContent = t('atualizacao.concluida');
    } catch (erro) {
      const codigo = (erro as { code?: string } | null)?.code ?? '';
      solicitarCompleto = codigo === 'COMPLETO' || (solicitarCompleto && codigo === 'DOWNLOAD');
      if (codigo === 'DOWNLOAD' && !solicitarCompleto) consultarTamanho();
      else exibir(codigo === 'CANCELADO' ? 0 : undefined);
      navegador.hidden = ['ASSINATURA', 'ESPACO', 'BLOQUEADO', 'INCOMPATIVEL', 'CONFLITO'].includes(codigo);
      botao.textContent = t(solicitarCompleto ? 'atualizacao.baixarCompleto'
        : codigo === 'CANCELADO' ? 'atualizacao.reabrir' : 'atualizacao.repetir');
      dica.textContent = t(falhas.get(codigo) ?? 'atualizacao.erro');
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
