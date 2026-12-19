import type { Bolsa } from '../entities/entidade';
import type { ContextoSimulacao } from '../core/contexto';
import type { Comando } from '../core/comandos';
import { SLOTS_BARRA } from '../entities/entidade';
import { teclaRecusa } from '../progression/habilidades-classe';
import { t } from '../i18n';

export function botoesDeTecla(ctx: ContextoSimulacao, bolsa: Bolsa, id: string, nome: string, emitir: (cmd: Comando) => void): HTMLElement {
  const grupo = document.createElement('div');
  grupo.className = 'teclas-da-carta';
  grupo.setAttribute('role', 'group');
  grupo.setAttribute('aria-label', t('habilidades.porNaTeclaDe', { nome }));
  const rotulo = document.createElement('span');
  rotulo.className = 'detalhe-item';
  rotulo.textContent = t('habilidades.porNaTecla');
  grupo.append(rotulo);
  for (let slot = 0; slot < SLOTS_BARRA; slot++) {
    if (teclaRecusa(ctx, bolsa, slot, id)) continue;
    const ja = bolsa.barra[slot] === id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'botao-cabecalho botao-tecla';
    b.textContent = String(slot + 1);
    b.dataset.chave = `tecla-${id}-${slot}`;
    b.addEventListener('click', () => {
      emitir({ t: 'equiparHabilidade', id: ja ? null : id, slot });
    });
    if (!ja && bolsa.barra[slot]) {
      b.classList.add('tecla-ocupada');
      b.title = 'Comparar antes de trocar';
    }
    b.setAttribute('aria-pressed', String(ja));
    b.setAttribute('aria-label', ja ? t('habilidades.tirarDaTecla', { n: slot + 1 }) : t('habilidades.porEmTecla', { n: slot + 1, nome }));
    grupo.append(b);
  }
  return grupo;
}
