import type { GenerateStyle, ProAliasToken } from '../../../provider';
import { useStyle as useAntdStyle } from '../../../provider';

export interface ProToken extends ProAliasToken {
  componentCls: string;
}

const genProStyle: GenerateStyle<ProToken> = (token) => {
  const progressBgCls = `${token.antCls}-progress-bg`;
  return {
    [token.componentCls]: {
      boxSizing: 'border-box',
      '&-multiple': {
        paddingBlockStart: 6,
        paddingBlockEnd: 12,
        paddingInline: 8,
      },
      '&-progress': {
        '&-success': {
          [progressBgCls]: {
            backgroundColor: token.colorSuccess,
          },
        },
        '&-error': {
          [progressBgCls]: {
            backgroundColor: token.colorError,
          },
        },
        '&-warning': {
          [progressBgCls]: {
            backgroundColor: token.colorWarning,
          },
        },
      },
      '&-rule': {
        display: 'flex',
        alignItems: 'center',
        '&-icon': {
          '&-default': {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '14px',
            height: '22px',
            '&-circle': {
              width: '6px',
              height: '6px',
              backgroundColor: token.colorTextSecondary,
              borderRadius: '4px',
            },
          },
          '&-loading': {
            color: token.colorPrimary,
          },
          '&-error': { color: token.colorError },
          '&-success': {
            color: token.colorSuccess,
          },
        },
        '&-text': {
          color: token.colorText,
        },
      },
    },
    // 气泡校验分支给 Form.Item 传 help="" 让 explain 容器常驻，antd 因此把该项视为
    // 「有提示」：读出 form-item 自身的 margin-bottom 后追加等量反向的 margin-offset。
    // 错误走气泡、不占行内空间，单元格只需要 form-item 自己的负 margin；这层抵消会让
    // 带 rules 的单元格比不带的高 5px，同一行里 vertical-align: middle 的控件因此错位。
    [`${token.proComponentsCls}-form-item-error-popover`]: {
      [`${token.antCls}-form-item-margin-offset`]: {
        display: 'none',
      },
    },
  };
};

export function useStyle(prefixCls: string) {
  return useAntdStyle('InlineErrorFormItem', (token) => {
    const proToken: ProToken = {
      ...token,
      componentCls: `.${prefixCls}`,
    };

    return [genProStyle(proToken)];
  });
}
