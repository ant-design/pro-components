import { gLocaleObject } from '../../locales';

export const getFormatMessage = (): ((data: {
  id: string;
  defaultMessage?: string;
}) => string) => {
  const formatMessage = ({
    id,
    defaultMessage,
  }: {
    id: string;
    defaultMessage?: string;
  }): string => {
    const locales = gLocaleObject();
    return locales[id] ?? defaultMessage ?? id;
  };
  return formatMessage;
};
