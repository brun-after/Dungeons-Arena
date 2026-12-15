import { msDe } from '../core/tempo';
import { t } from '../i18n';

/** A borda mostra a fração do efeito em curso. A dica dá o mesmo prazo em segundos. */
export function duracaoNaBarra(desde: number, ate: number, tick: number, nome: string) {
  if (ate <= desde || ate <= tick) return {};
  const duracao = Math.min(1, (ate - tick) / (ate - desde));
  const s = Math.ceil(msDe(ate - tick) / 1000);
  return { duracao, dica: t('hud.duracaoSkill', { nome, s }) };
}
