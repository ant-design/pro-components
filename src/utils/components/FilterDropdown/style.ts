import type { GenerateStyle, ProAliasToken } from '../../../provider/useStyle';
import { useStyle as useAntdStyle } from '../../../provider/useStyle';
import { addUnit } from '../../../provider/useStyle/calc';

export interface ProToken extends ProAliasToken {
  componentCls: string;
}

const genProStyle: GenerateStyle<ProToken> = (token) => {
  return {
    [`${token.componentCls}-label`]: { cursor: 'pointer' },
    [`${token.componentCls}-label-bordered`]: {
      display: 'inline-flex',
      alignItems: 'center',
      height: token.controlHeight,
      paddingBlock: 0,
      paddingInline: token.paddingSM,
      border: `${addUnit(token.lineWidth, token.calc)} solid ${token.colorBorder}`,
      borderRadius: token.borderRadius,
      boxSizing: 'border-box',
    },
    [`${token.componentCls}-overlay`]: {
      minWidth: '200px',
      marginBlockStart: '4px',
    },
    [`${token.componentCls}-content`]: { paddingBlock: 16, paddingInline: 16 },
  };
};

export function useStyle(prefixCls: string) {
  return useAntdStyle('FilterDropdown', (token) => {
    const proToken: ProToken = {
      ...token,
      componentCls: `.${prefixCls}`,
    };

    return [genProStyle(proToken)];
  });
}
