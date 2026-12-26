import { get } from '@rc-component/util';
import defaultMessages from './defaultMessages';
import type { IntlType } from './intl';

/** Default context messages without importing the full locale registry. */
export const defaultIntl: IntlType = {
  locale: 'default',
  getMessage(id, defaultMessage) {
    const value = get(
      defaultMessages,
      id.replace(/\[(\d+)\]/g, '.$1').split('.'),
    );
    return typeof value === 'string' ? value : defaultMessage;
  },
};
