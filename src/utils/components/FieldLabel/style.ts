import type { GenerateStyle, ProAliasToken } from '../../../provider/useStyle';
import { useStyle as useAntdStyle } from '../../../provider/useStyle';
import { addUnit } from '../../../provider/useStyle/calc';

export interface ProToken extends ProAliasToken {
  componentCls: string;
}

const genProStyle: GenerateStyle<ProToken> = (token) => {
  return {
    [token.componentCls]: {
      boxSizing: 'border-box',
      display: 'inline-flex',
      gap: token.marginXXS,
      alignItems: 'center',
      height: '30px',
      paddingBlock: 0,
      paddingInline: 8,
      fontSize: token.fontSize,
      lineHeight: '30px',
      borderRadius: token.borderRadius,
      cursor: 'pointer',
      '&:hover': {
        backgroundColor: token.colorBgTextHover,
      },
      // 内嵌 picker 去掉了自身聚焦框以免双线，在外层 FieldLabel 保留可见的键盘聚焦环
      [`&:not(${token.componentCls}-disabled)`]: {
        '&:focus-visible, &:has(:focus-visible)': {
          outline: `${addUnit(token.lineWidthFocus, token.calc)} solid ${token.colorPrimaryBorder}`,
          outlineOffset: 1,
        },
      },
      '&-active': {
        paddingBlock: 0,
        paddingInline: 8,
        [`&${token.componentCls}-allow-clear:hover:not(${token.componentCls}-disabled)`]:
          {
            [`${token.componentCls}-arrow`]: {
              display: 'none',
            },
            [`${token.componentCls}-close`]: {
              display: 'inline-flex',
            },
          },
      },
      [`${token.antCls}-select`]: {
        [`${token.antCls}-select-clear`]: {
          borderRadius: '50%',
        },
      },
      // 内嵌在 FieldLabel 胶囊内的日期/时间选择器：由外层 FieldLabel 承载边框、底色与间距，
      // 抑制 antd 6 borderless picker 的 :has(input:focus-visible) 蓝框与 RangePicker 底部激活条。
      [`${token.antCls}-picker${token.antCls}-picker`]: {
        paddingBlock: 0,
        paddingInlineStart: token.paddingXXS,
        paddingInlineEnd: token.paddingXS,
        background: 'transparent',
        border: 'none',
        boxShadow: 'none',
        outline: 'none',
        '&:hover, &:focus, &:focus-within, &:focus-visible, &:has(input:focus-visible)':
          {
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
            outline: 'none',
          },
        [`&${token.antCls}-picker-range`]: {
          [`${token.antCls}-picker-active-bar`]: {
            display: 'none',
          },
          [`${token.antCls}-picker-clear`]: {
            insetInlineEnd: token.paddingXS,
          },
        },
        [`${token.antCls}-picker-clear`]: {
          borderRadius: '50%',
        },
      },
      '&-icon': {
        color: token.colorIcon,
        transition: 'color 0.3s',
        fontSize: 12,
        verticalAlign: 'middle',
        [`&${token.componentCls}-close`]: {
          display: 'none',
          fontSize: 12,
          alignItems: 'center',
          justifyContent: 'center',
          color: token.colorTextPlaceholder,
          borderRadius: '50%',
        },
        '&:hover': {
          color: token.colorIconHover,
        },
      },
      '&-disabled': {
        color: token.colorTextPlaceholder,
        cursor: 'not-allowed',
        [`${token.componentCls}-icon`]: {
          color: token.colorTextPlaceholder,
        },
      },
      '&-small': {
        height: '24px',
        paddingBlock: 0,
        paddingInline: 4,
        fontSize: token.fontSizeSM,
        lineHeight: '24px',
        [`&${token.componentCls}-active`]: {
          paddingBlock: 0,
          paddingInline: 8,
        },
        [`${token.componentCls}-icon`]: {
          paddingBlock: 0,
          paddingInline: 0,
        },
        [`${token.componentCls}-close`]: {
          marginBlockStart: '-2px',
          paddingBlock: 4,
          paddingInline: 4,
          fontSize: '6px',
        },
      },
      '&-outlined': {
        height: '32px',
        paddingBlock: 0,
        paddingInline: 8,
        border: `${addUnit(token.lineWidth, token.calc)} solid ${token.colorBorder}`,
        borderRadius: token.borderRadius,
        '&-active': {
          backgroundColor: 'none',
        },
      },
      '&-borderless': {
        height: '32px',
        '&-active': {
          backgroundColor: token.colorBgTextHover,
        },
      },
      '&-filled': {
        height: '32px',
        backgroundColor: token.colorBgTextHover,
        border: `${addUnit(token.lineWidth, token.calc)} solid transparent`,
        '&:hover': {
          border: `${addUnit(token.lineWidth, token.calc)} solid ${token.colorPrimary}`,
          backgroundColor: token.colorBgTextHover,
        },
      },
      '&-underlined': {
        height: '32px',
        borderRadius: 0,
        borderBottom: `${addUnit(token.lineWidth, token.calc)} solid ${token.colorSplit}`,
        '&:hover': {
          borderBottom: `${addUnit(token.lineWidth, token.calc)} solid ${token.colorPrimary}`,
          backgroundColor: token.colorBgTextHover,
        },
      },
      '&-bordered&-small': {
        height: '24px',
        paddingBlock: 0,
        paddingInline: 8,
      },
      '&-bordered&-active': {
        backgroundColor: token.colorBgContainer,
      },
    },
  };
};

export function useStyle(prefixCls: string) {
  return useAntdStyle('FieldLabel', (token) => {
    const proToken: ProToken = {
      ...token,
      componentCls: `.${prefixCls}`,
    };

    return [genProStyle(proToken)];
  });
}
