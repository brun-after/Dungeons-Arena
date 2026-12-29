import { t } from '../i18n';
import { limparTexto } from '../mundo/chat';
import { MAX_NOME_MUNDO } from '../mundo/ficha-mundo';
import { excluirPersonagemDoMundo, renomearPersonagemDoMundo, type PersonagemDoMundo } from '../plataforma/transporte-colyseus';
import { botao, dialogo, paragrafo } from './mundo-dialogos';

function abrirRenomeacao(atual: string, salvar: (novo: string) => Promise<void>): void {
  const d = dialogo(t('mundo.renomearTitulo', { nome: atual }));
  const form = document.createElement('form');
  const rotulo = document.createElement('label');
  rotulo.className = 'campo-mundo';
  rotulo.textContent = t('mundo.novoNome');
  const campo = document.createElement('input');
  campo.maxLength = MAX_NOME_MUNDO;
  campo.autocomplete = 'off';
  campo.value = atual;
  rotulo.append(campo);
  const erro = paragrafo('');
  erro.setAttribute('role', 'alert');
  const confirmar = document.createElement('button');
  confirmar.type = 'submit';
  confirmar.className = 'botao-menu';
  confirmar.textContent = t('mundo.salvarNome');
  confirmar.disabled = true;
  const nome = () => limparTexto(campo.value, MAX_NOME_MUNDO);
  campo.addEventListener('input', () => {
    erro.textContent = '';
    confirmar.disabled = !nome() || nome() === atual;
  });
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    if (confirmar.disabled) return;
    confirmar.disabled = campo.disabled = true;
    void salvar(nome()).then(d.fechar).catch((e: unknown) => {
      erro.textContent = t(e instanceof Error && e.message === 'ja_jogando' ? 'mundo.renomearOnline' : 'mundo.renomearFalha');
      confirmar.disabled = campo.disabled = false;
      campo.focus();
    });
  });
  form.append(rotulo, erro, confirmar);
  d.corpo.append(form);
  campo.focus();
  campo.select();
}

export function acoesDoPersonagem(
  p: PersonagemDoMundo, servidor: string, token: string, jogar: HTMLButtonElement,
  mostrarNome: (nome: string) => void, recarregar: () => Promise<void>,
): HTMLElement {
  const slot = p.slot;
  const personagemId = p.personagemId;
  const renomear = botao(t('mundo.renomear'), () => {
    if (!personagemId) return;
    abrirRenomeacao(p.nome, async novo => {
      await renomearPersonagemDoMundo(servidor, token, slot, personagemId, novo);
      p.nome = novo;
      atualizarNome();
    });
  }, false, 'botao-menu secundario');
  const excluir = botao(t('mundo.excluir'), () => {
    const d = dialogo(t('mundo.excluirTitulo', { nome: p.nome }));
    d.corpo.append(paragrafo(t('mundo.excluirAviso', { nome: p.nome })));
    const rotulo = document.createElement('label');
    rotulo.className = 'campo-mundo';
    rotulo.textContent = t('mundo.excluirNome');
    const nome = document.createElement('input');
    nome.maxLength = MAX_NOME_MUNDO;
    nome.autocomplete = 'off';
    rotulo.append(nome);
    const erro = paragrafo('');
    erro.setAttribute('role', 'alert');
    const confirmar = botao(t('mundo.excluirConfirmar'), () => {
      confirmar.disabled = true;
      nome.disabled = true;
      void excluirPersonagemDoMundo(servidor, token, slot, nome.value).then(() => {
        d.fechar();
        return recarregar();
      }).catch((e: unknown) => {
        const motivo = e instanceof Error ? e.message : '';
        const chave = motivo === 'ja_jogando' ? 'mundo.excluirOnline' : motivo === 'mercado_pendente' ? 'mundo.excluirMercado' : 'mundo.excluirFalha';
        erro.textContent = t(chave);
        nome.disabled = false;
        confirmar.disabled = nome.value !== p.nome;
      });
    }, true, 'botao-menu botao-perigo');
    nome.addEventListener('input', () => { confirmar.disabled = nome.value !== p.nome; });
    d.corpo.append(rotulo, erro, confirmar);
    nome.focus();
  }, false, 'botao-menu botao-perigo');
  const atualizarNome = () => {
    mostrarNome(p.nome);
    jogar.setAttribute('aria-label', t('mundo.jogarRotulo', { nome: p.nome }));
    renomear.setAttribute('aria-label', t('mundo.renomearTitulo', { nome: p.nome }));
    excluir.setAttribute('aria-label', t('mundo.excluirTitulo', { nome: p.nome }));
  };
  atualizarNome();
  const acoes = document.createElement('div');
  acoes.className = 'acoes-slot';
  acoes.append(jogar);
  if (personagemId) acoes.append(renomear);
  acoes.append(excluir);
  return acoes;
}
