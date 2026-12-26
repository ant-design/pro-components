import type { GenerateStyle, ProAliasToken } from '../../../provider/useStyle';
import { useStyle as useAntdStyle } from '../../../provider/useStyle';
import { addUnit } from '../../../provider/useStyle/calc';

interface ProCardActionsToken extends ProAliasToken {
  antCls: string;
  componentCls: string;
  cardActionIconSize: number;
}

const genActionsStyle: GenerateStyle<ProCardActionsToken> = (token) => {
  const { componentCls, antCls } = token;

  return {
    [`${componentCls}-actions`]: {
      boxSizing: 'border-box',
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: 0,
      paddingInline: 0,
      listStyle: 'none',
      display: 'flex',
      gap: token.marginXS,
      background: token.colorBgContainer,
      borderBlockStart: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} ${token.colorSplit}`,
      minHeight: 42,
      [`& > *`]: {
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        display: 'flex',
        cursor: 'pointer',
        color: token.colorTextSecondary,
        transition: 'color 0.3s',
        '&:hover': {
          color: token.colorPrimaryHover,
        },
      },
      [`& > li > div`]: {
        flex: 1,
        width: '100%',
        marginBlock: token.marginSM,
        marginInline: 0,
        color: token.colorTextSecondary,
        textAlign: 'center',
        a: {
          color: token.colorTextSecondary,
          transition: 'color 0.3s',
          '&:hover': {
            color: token.colorPrimaryHover,
          },
        },

        div: {
          position: 'relative',
          display: 'block',
          minWidth: 32,
          fontSize: token.fontSize,
          lineHeight: token.lineHeight,
          cursor: 'pointer',

          '&:hover': {
            color: token.colorPrimaryHover,
            transition: 'color 0.3s',
          },

          [`a:not(${antCls}-btn),
            > ${token.iconCls}`]: {
            display: 'inline-block',
            width: '100%',
            color: token.colorTextSecondary,
            lineHeight: '22px',
            transition: 'color 0.3s',

            '&:hover': {
              color: token.colorPrimaryHover,
            },
          },

          [token.iconCls]: {
            fontSize: token.cardActionIconSize,
            lineHeight: '22px',
          },
        },

        '&:not(:last-child)': {
          borderInlineEnd: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} ${token.colorSplit}`,
        },
      },
    },
  };
};

export default function useStyle(prefixCls?: string) {
  return useAntdStyle('ProCardActions', (token) => {
    const proCardActionsToken: ProCardActionsToken = {
      ...token,
      componentCls: `.${prefixCls}`,
      cardActionIconSize: 16,
    };

    return [genActionsStyle(proCardActionsToken)];
  });
}
