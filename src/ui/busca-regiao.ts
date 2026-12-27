import { t } from '../i18n';
import { nomeDaRegiaoComVila } from '../mundo/destinos-portais';
import type { Reino } from '../mundo/reino';
import { botao, paragrafo } from './mundo-dialogos';

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

/** A lista do portal já existe. No mapa os resultados só aparecem durante a busca. */
export function buscaRegiao(linhas: { nome: string; el: HTMLElement }[], resultados?: HTMLElement, semResultados = t('mundo.portal.semResultados')) {
  const campo = document.createElement('input');
  campo.className = 'busca-regiao';
  campo.type = 'search';
  campo.placeholder = t('mundo.mapa.buscar');
  campo.setAttribute('aria-label', campo.placeholder);
  const vazio = paragrafo(semResultados);
  vazio.setAttribute('role', 'status');
  vazio.hidden = true;
  const indice = linhas.map(({ nome, el }) => ({ nome: normalizar(nome), el }));
  campo.addEventListener('input', () => {
    const termo = normalizar(campo.value);
    let encontrou = false;
    for (const { nome, el } of indice) {
      el.hidden = !nome.includes(termo);
      if (!el.hidden) encontrou = true;
    }
    vazio.hidden = !termo || encontrou;
    if (resultados) resultados.hidden = !termo || !encontrou;
  });
  return { campo, vazio };
}

/** A busca atravessa os reinos sem revelar regiões sob a névoa ou alterar a grade geográfica. */
export function buscaNoMapa(reino: Reino, descobertas: readonly string[], abrir: (territorio: Reino, id: string, nome: string) => void) {
  const resultados = document.createElement('div');
  resultados.className = 'resultados-regiao';
  resultados.hidden = true;
  const linhas = [];
  for (const territorio of reino.territorios ?? [reino]) {
    for (const r of territorio.regioes) {
      const id = 'regiao:' + r.id;
      if (!descobertas.includes(id)) continue;
      const nome = nomeDaRegiaoComVila(r) + ' · ' + territorio.nome;
      const el = botao(nome, () => {
        campo.value = '';
        resultados.hidden = true;
        abrir(territorio, id, r.nome);
      }, false, 'botao-cabecalho');
      resultados.append(el);
      linhas.push({ nome, el });
    }
  }
  const { campo, vazio } = buscaRegiao(linhas, resultados, t('mundo.mapa.semResultados'));
  return { campo, vazio, resultados };
}
