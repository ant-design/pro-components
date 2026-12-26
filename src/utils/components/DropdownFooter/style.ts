import type { GenerateStyle, ProAliasToken } from '../../../provider/useStyle';
import { useStyle as useAntdStyle } from '../../../provider/useStyle';

export interface ProToken extends ProAliasToken {
  componentCls: string;
}

const genProStyle: GenerateStyle<ProToken> = (token) => {
  return {
    [token.componentCls]: {
      boxSizing: 'border-box',
      display: 'flex',
      justifyContent: 'space-between',
      paddingBlock: 8,
      paddingInlineStart: 8,
      paddingInlineEnd: 8,
      borderBlockStart: `1px solid ${token.colorSplit}`,
    },
  };
};

export function useStyle(prefixCls: string) {
  return useAntdStyle('DropdownFooter', (token) => {
    const proToken: ProToken = {
      ...token,
      componentCls: `.${prefixCls}`,
    };

    return [genProStyle(proToken)];
  });
}
