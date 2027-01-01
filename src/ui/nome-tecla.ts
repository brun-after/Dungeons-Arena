// 19/11/2026 (D-187): o nome da tecla de cada ação, como as Configurações a deixaram, para os rótulos do HUD.

import { t } from '../i18n';
import { nomeCurtoDaTecla, type AcaoTeclado } from '../input/atalhos';
import { lerPreferencias } from '../plataforma/preferencias';

// No ABNT2, Backquote é o apóstrofo e Quote é o til (geralmente "Dead").
// Guarda só a disposição observada neste aparelho. Os atalhos continuam usando o código físico.
const CHAVE_ABNT = 'dungeons-arena:teclado-abnt2';
let abnt = false;
try { abnt = localStorage.getItem(CHAVE_ABNT) === '1'; } catch { /* Armazenamento opcional. */ }

export function reconhecerTeclado(ev: KeyboardEvent) {
  if (ev.code !== 'Backquote' && ev.code !== 'Quote') return;
  if (ev.shiftKey || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (ev.code === 'Backquote' && ev.key === "'" || ev.code === 'Quote' && (ev.key === 'Dead' || ev.key === '~')) abnt = true;
  else if (ev.key === nomeCurtoDaTecla(ev.code)) abnt = false;
  else return;
  try { localStorage.setItem(CHAVE_ABNT, abnt ? '1' : '0'); } catch { /* Vale nesta sessão. */ }
}

/** O nome para mostrar de uma tecla (o Espaço e o Enter pelo dicionário); vazio sem tecla. */
export function nomeDaTecla(codigo: string | null): string {
  if (codigo === null) return '';
  if (abnt && codigo === 'Backquote') return "'";
  if (abnt && codigo === 'Quote') return '~';
  if (codigo === 'Space') return t('tecla.espaco');
  if (codigo === 'Enter') return t('tecla.enter');
  return nomeCurtoDaTecla(codigo);
}

/** O nome da tecla da ação agora (vazio quando ela ficou sem tecla). */
export function teclaDaAcao(acao: AcaoTeclado | null): string {
  return acao ? nomeDaTecla(lerPreferencias().atalhos[acao]) : '';
}
