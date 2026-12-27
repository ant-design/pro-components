import type { InputNumberProps } from 'antd';
import React, { useCallback, useMemo } from 'react';
import { getMoneyIntl } from '../../internal/fieldLocale';
import {
  isProFieldEditOrUpdateMode,
  isProFieldReadMode,
} from '../../internal/fieldMode';
import { useFieldIntl as useIntl } from '../../internal/useFieldIntl';
import type { ProFieldFC } from '../../types';
import { FieldMoneyEdit } from './FieldMoneyEdit';
import { FieldMoneyRead } from './FieldMoneyRead';
import { DefaultPrecisionCont, getLocaleMoneyMeta } from './moneyFormat';
import type { FieldMoneyProps } from './types';

export type { FieldMoneyProps };

/**
 * 金额组件
 */
const FieldMoney: ProFieldFC<
  FieldMoneyProps,
  Omit<InputNumberProps<string | number>, 'onBlur'> & {
    onBlur?: (value: string) => void;
  } & Partial<FieldMoneyProps> & { visible?: boolean; open?: boolean }
> = (
  {
    text,
    mode: type,
    render,
    formItemRender,
    fieldProps,
    proFieldKey,
    valueEnum,
    placeholder,
    locale,
    customSymbol = fieldProps?.customSymbol,
    numberFormatOptions = fieldProps?.numberFormatOptions,
    numberPopoverRender = fieldProps?.numberPopoverRender || false,
    ...rest
  },
  ref,
) => {
  const precision = fieldProps?.precision ?? DefaultPrecisionCont;
  const contextIntl = useIntl();
  const intl = getMoneyIntl(contextIntl, locale);
  const placeholderValue =
    placeholder ||
    (intl ?? contextIntl).getMessage('tableForm.inputPlaceholder', '请输入');

  const moneySymbol = useMemo((): string | undefined => {
    if (customSymbol) {
      return customSymbol;
    }

    if (rest.moneySymbol === false || fieldProps?.moneySymbol === false) {
      return undefined;
    }
    return intl?.getMessage('moneySymbol', '¥');
  }, [customSymbol, fieldProps?.moneySymbol, intl, rest.moneySymbol]);

  const localeMeta = useMemo(
    () => getLocaleMoneyMeta(locale, numberFormatOptions),
    [locale, numberFormatOptions],
  );

  const getFormateValue = useCallback(
    (value?: string | number) => {
      const reg = new RegExp(
        `\\B(?=(\\d{${
          3 + Math.max(precision - DefaultPrecisionCont, 0)
        }})+(?!\\d))`,
        'g',
      );
      const [intStr, floatStr] = String(value).split('.');

      const resultInt = intStr.replace(reg, ',');

      let resultFloat = '';

      if (floatStr && precision > 0) {
        resultFloat = `.${floatStr.slice(
          0,
          precision === undefined ? DefaultPrecisionCont : precision,
        )}`;
      }

      return `${resultInt}${resultFloat}`;
    },
    [precision],
  );

  if (isProFieldReadMode(type)) {
    return FieldMoneyRead(
      {
        text,
        mode: type,
        render,
        formItemRender,
        fieldProps,
        proFieldKey,
        valueEnum,
        placeholder,
        locale,
        customSymbol,
        numberFormatOptions,
        numberPopoverRender,
        ...rest,
        precision,
        moneySymbol,
      },
      ref,
    );
  }

  if (isProFieldEditOrUpdateMode(type)) {
    return FieldMoneyEdit(
      {
        text,
        mode: type,
        render,
        formItemRender,
        fieldProps,
        proFieldKey,
        valueEnum,
        placeholder,
        locale,
        customSymbol,
        numberFormatOptions,
        numberPopoverRender,
        ...rest,
        precision,
        placeholderValue,
        moneySymbol,
        getFormateValue,
        localeMeta,
      },
      ref,
    );
  }
  return null;
};

export default React.forwardRef(FieldMoney);
