import type {
  GenerateStyle,
  ProAliasToken,
} from '../../../../provider/useStyle';
import { useStyle as useAntdStyle } from '../../../../provider/useStyle';

export interface ProToken extends ProAliasToken {
  componentCls: string;
}

const genProStyle: GenerateStyle<ProToken> = (token) => {
  return {
    [`${token.componentCls}-collapse-label`]: {
      boxSizing: 'border-box',
      paddingInline: 1,
      paddingBlock: 1,
    },
    [`${token.componentCls}-container`]: {
      boxSizing: 'border-box',
      [`${token.antCls}-form-item`]: {
        marginBlockEnd: 0,
      },
    },
  };
};

export function useStyle(prefixCls: string) {
  return useAntdStyle('LightWrapper', (token) => {
    const proToken: ProToken = {
      ...token,
      componentCls: `.${prefixCls}`,
    };

    return [genProStyle(proToken)];
  });
}
