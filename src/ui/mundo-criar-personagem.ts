import type { Conteudo } from '../core/conteudo';
import { t } from '../i18n';
import { MAX_NOME_MUNDO } from '../mundo/ficha-mundo';
import { painelPersonagem } from './retrato-personagem';

export function formularioDeCriacao(slot: number, classes: Conteudo['classes'], criar: (classeId: string, nome: string) => void): HTMLElement {
  const form = document.createElement('form');
  form.className = 'form-mundo';
  const rotuloNome = document.createElement('label');
  rotuloNome.textContent = t('mundo.nome');
  const nome = document.createElement('input');
  nome.maxLength = MAX_NOME_MUNDO;
  nome.id = `mundo-nome-${String(slot)}`;
  rotuloNome.htmlFor = nome.id;
  const rotuloClasse = document.createElement('label');
  rotuloClasse.textContent = t('mundo.classe');
  const classe = document.createElement('select');
  classe.id = `mundo-classe-${String(slot)}`;
  rotuloClasse.htmlFor = classe.id;
  for (const c of classes.values()) {
    const op = document.createElement('option');
    op.value = c.id;
    op.textContent = c.nome;
    classe.append(op);
  }
  const enviar = document.createElement('button');
  enviar.type = 'submit';
  enviar.className = 'botao-menu';
  enviar.textContent = t('mundo.comecar');
  const previa = document.createElement('div');
  previa.className = 'previa-criacao';
  const atualizarPrevia = () => { previa.replaceChildren(painelPersonagem(classe.value, undefined, { escolherSkin: true })); };
  classe.addEventListener('change', atualizarPrevia);
  atualizarPrevia();
  form.append(rotuloNome, nome, rotuloClasse, classe, previa, enviar);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    enviar.disabled = true;
    criar(classe.value, nome.value);
  });
  return form;
}
