import { t } from '../i18n';
import { criarPalco, type Palco } from '../render/stage';
import { prepararAmbiente } from '../render/cena3d/ambiente3d';
import { criarEntradaDaCena } from './entrada-da-cena';
import type { OpcoesCena } from './cena';

function div(classe: string): HTMLDivElement {
  return Object.assign(document.createElement('div'), { className: classe });
}

export async function prepararPalcoDaCena(o: OpcoesCena, com3d: boolean) {
  if (!o.entrada) o.raiz.textContent = '';
  // Marco 16: os modais vão para o <body> (modal.ts); ao desmontar, saem os que esta cena criou. Marco 41 (14/11/2026,
  // D-169): cada modal leva a marca da cena (na troca de região, a de antes sai depois de a nova montar e levava junto
  // a pausa e a mochila da nova). Só a cena ativa (com o laço rodando) marca os modais novos.
  const modaisDeAntes = new Set(document.querySelectorAll('dialog.modal'));
  const marcaCena = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const marcarModais = () => { for (const d of document.querySelectorAll<HTMLDialogElement>('dialog.modal:not([data-cena])')) if (!modaisDeAntes.has(d)) d.dataset.cena = marcaCena; };
  const host = div('palco');
  const ui = div('camada-ui');
  o.raiz.prepend(host, ui);
  const entrada = o.entrada === undefined && !o.partyVisaoForcada ? criarEntradaDaCena(o.raiz) : o.entrada;
  entrada?.preparar(o.estado().entidades.find(e => e.id === o.idLocal)?.classeId);
  const falha = (texto: string) => {
    entrada?.remover();
    const erro = div('erro');
    erro.setAttribute('role', 'alert');
    erro.textContent = texto; ui.append(erro);
  };
  let palco: Palco;
  try {
    [palco] = await Promise.all([criarPalco(host, com3d), com3d ? prepararAmbiente() : null]);
  } catch {
    falha(t('erro.graficos'));
    return null;
  }
  return { host, ui, palco, entrada, falha, marcaCena, marcarModais };
}
