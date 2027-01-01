import { t } from '../i18n';

export function niveisDoPortal([min, max]: readonly [number, number]): string {
  return min === max ? t('mundo.portal.nivel', { nivel: min }) : t('mundo.portal.niveis', { min, max });
}
