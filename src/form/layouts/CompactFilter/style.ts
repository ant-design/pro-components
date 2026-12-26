import type { GenerateStyle, ProAliasToken } from '../../../provider';
import { useStyle as useAntdStyle } from '../../../provider';
import { addUnit } from '../../../provider/useStyle/calc';

export interface CompactFilterToken extends ProAliasToken {
  componentCls: string;
}

/**
 * 框体使用 antd Input.Search（affix wrapper + 右侧 enterButton 搜索按钮 +
 * allowClear 清除），边框/高度/圆角/聚焦态/size/variant/status 全部由
 * antd Input 已有样式与 token 提供；这里只补标签 chips 与 prefix 适配样式。
 * 标签删除图标保持小 × 形态。
 */
const genCompactFilterStyle: GenerateStyle<CompactFilterToken> = (token) => {
  return {
    [token.componentCls]: {
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      gap: token.marginXS,
      width: '100%',
      '&-box-wrap': {
        position: 'relative',
        flex: 1,
        minWidth: 0,
      },
      // antd Input.Search 适配：chips 在 prefix 中可收缩滚动，
      // 尾部 input 保留最小宽度；wrap 时 affix wrapper 换行、搜索按钮拉满高度。
      '&-search': {
        width: '100%',
        [`${token.antCls}-input-affix-wrapper`]: {
          alignItems: 'center',
        },
        [`${token.antCls}-input-prefix`]: {
          flex: '0 1 auto',
          minWidth: 0,
          marginInlineEnd: token.paddingXXS,
        },
        [`> ${token.antCls}-input-affix-wrapper > input${token.antCls}-input`]:
          {
            flex: '1 0 150px',
            minWidth: 150,
          },
        [`${token.antCls}-input-search-btn`]: {
          height: 'auto',
          alignSelf: 'stretch',
        },
        // suffix 内清除图标（antd allowClear 原生 span）与「查看全部」按钮
        // 统一容器高度与垂直居中，避免基线错位。
        [`${token.antCls}-input-suffix`]: {
          alignItems: 'center',
        },
        [`${token.antCls}-input-clear-icon`]: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 24,
          lineHeight: 1,
          verticalAlign: 'middle',
          [token.iconCls]: {
            display: 'inline-flex',
            alignItems: 'center',
            lineHeight: 1,
            verticalAlign: 'middle',
            svg: {
              display: 'block',
            },
          },
        },
      },
      '&-search-wrap-mode': {
        [`${token.antCls}-input-affix-wrapper`]: {
          flexWrap: 'wrap',
          rowGap: token.marginXXS,
        },
        [`${token.antCls}-input-prefix`]: {
          flex: '1 1 auto',
        },
      },
      // 尾部为空时补的清除按钮与 antd allowClear 图标同形态（ant-input-clear-icon），
      // 容器高度/行高与「查看全部」图标按钮一致，垂直居中对齐。
      '&-clear': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: 24,
        lineHeight: 1,
        verticalAlign: 'middle',
        [token.iconCls]: {
          display: 'inline-flex',
          alignItems: 'center',
          lineHeight: 1,
          verticalAlign: 'middle',
          svg: {
            display: 'block',
          },
        },
        '&:disabled': {
          cursor: 'not-allowed',
        },
      },
      '&-anchor': {
        position: 'absolute',
        bottom: 0,
        width: 1,
        height: 1,
        pointerEvents: 'none',
      },
      '&-icon-btn': {
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 26,
        height: 24,
        padding: 0,
        lineHeight: 1,
        verticalAlign: 'middle',
        [token.iconCls]: {
          display: 'inline-flex',
          alignItems: 'center',
          lineHeight: 1,
          verticalAlign: 'middle',
          svg: {
            display: 'block',
          },
        },
        border: 'none',
        borderRadius: token.borderRadiusSM,
        background: 'transparent',
        color: token.colorTextQuaternary,
        fontSize: token.fontSize,
        cursor: 'pointer',
        transition: `color ${token.motionDurationMid}`,
        '&:hover': {
          color: token.colorIcon,
        },
        '&:disabled': {
          cursor: 'not-allowed',
        },
      },
      '&-tags': {
        flex: 1,
        minWidth: 0,
        display: 'flex',
        alignItems: 'center',
        gap: token.marginXXS,
      },
      '&-tags-wrap': {
        position: 'relative',
        flex: 1,
        minWidth: 0,
        display: 'flex',
        alignItems: 'center',
      },
      '&-tags-scroll': {
        flexWrap: 'nowrap',
        overflowX: 'auto',
        // 原生滚动条始终隐藏：非 overlay 滚动条的浏览器/系统上，
        // hover 时出现原生滚动条会占布局高度、撑高整个组件。
        // 改用下方绝对定位的自定义 overlay 滚动条，不占布局。
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': {
          display: 'none',
          width: 0,
          height: 0,
        },
      },
      // 自定义 overlay 横向滚动条：绝对定位贴在标签区底部内侧，
      // hover 框体且标签溢出时显示，可拖拉；不占布局、不改变组件尺寸。
      '&-scrollbar': {
        position: 'absolute',
        insetInlineStart: 0,
        insetInlineEnd: 0,
        bottom: -4,
        height: 4,
        borderRadius: 2,
        backgroundColor: 'transparent',
        opacity: 0,
        pointerEvents: 'none',
        transition: `opacity ${token.motionDurationMid}`,
        zIndex: 1,
      },
      '&-scrollbar-thumb': {
        position: 'absolute',
        top: 0,
        height: '100%',
        borderRadius: 2,
        // 第一阶段（hover 框体）：浅色 thumb。
        // 注意 antd token 深浅顺序 colorFill > colorFillSecondary，
        // hover thumb 时必须换更深的 token，否则第二阶段反而变淡看不见。
        backgroundColor: token.colorFillSecondary,
        cursor: 'grab',
        transition: `background-color ${token.motionDurationMid}`,
        // 第二阶段（鼠标移到滚动条本身，抓手）：颜色加深、保持可见。
        '&:hover': {
          backgroundColor: token.colorFill,
        },
        '&:active': {
          cursor: 'grabbing',
          backgroundColor: token.colorTextQuaternary,
        },
      },
      '&-box-wrap:hover': {
        [`${token.componentCls}-scrollbar`]: {
          opacity: 1,
          pointerEvents: 'auto',
        },
      },
      // 鼠标移到滚动条本身时不依赖框体 hover 判定，自身保持可见且 thumb 加深，
      // 避免抓手阶段滚动条消失；拖拉中同理保持深色可见。
      '&-scrollbar:hover': {
        opacity: 1,
        pointerEvents: 'auto',
        [`${token.componentCls}-scrollbar-thumb`]: {
          backgroundColor: token.colorFill,
        },
      },
      '&-scrollbar-dragging': {
        opacity: 1,
        pointerEvents: 'auto',
        [`${token.componentCls}-scrollbar-thumb`]: {
          backgroundColor: token.colorTextQuaternary,
        },
      },
      '&-tags-wrap-mode': {
        flexWrap: 'wrap',
        rowGap: token.marginXXS,
      },
      '&-tag': {
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        gap: token.marginXXS,
        height: 22,
        paddingInlineStart: token.paddingXS,
        paddingInlineEnd: 2,
        border: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} ${token.colorPrimaryBorder}`,
        borderRadius: token.borderRadiusSM,
        backgroundColor: token.colorPrimaryBg,
        color: token.colorText,
        fontSize: token.fontSizeSM,
        lineHeight: '20px',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        '&:hover': {
          borderColor: token.colorPrimaryBorderHover,
        },
      },
      '&-tag-text': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },
      '&-tag-close': {
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 16,
        height: 16,
        padding: 0,
        border: 'none',
        borderRadius: token.borderRadiusSM,
        background: 'transparent',
        color: token.colorTextTertiary,
        fontSize: 10,
        cursor: 'pointer',
        '&:hover': {
          color: token.colorText,
          backgroundColor: token.colorFillSecondary,
        },
      },
      '&-tag-editing': {
        cursor: 'text',
        paddingInlineEnd: token.paddingXS,
      },
      '&-tag-input': {
        width: 110,
        height: 20,
        padding: 0,
        border: 'none',
        outline: 'none',
        background: 'transparent',
        color: token.colorText,
        fontSize: token.fontSizeSM,
      },
      '&-submitter': {
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: token.marginXS,
        [`${token.antCls}-form-item`]: {
          marginBlock: 0,
        },
      },
      '&-menu': {
        minWidth: 180,
        maxWidth: 360,
        maxHeight: 320,
        overflowY: 'auto',
        marginInline: token.calc
          ? token.calc(token.paddingSM).mul(-1).equal()
          : -token.paddingSM,
        marginBlock: token.calc
          ? token.calc(token.paddingXS).mul(-1).equal()
          : -token.paddingXS,
        paddingBlock: token.paddingXXS,
      },
      '&-menu-item': {
        display: 'block',
        width: '100%',
        paddingBlock: 5,
        paddingInline: token.paddingSM,
        border: 'none',
        background: 'transparent',
        color: token.colorText,
        fontSize: token.fontSize,
        lineHeight: token.lineHeight,
        textAlign: 'start',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        '&:hover': {
          backgroundColor: token.colorFillTertiary,
        },
      },
      '&-menu-empty': {
        paddingBlock: 5,
        paddingInline: token.paddingSM,
        color: token.colorTextTertiary,
        fontSize: token.fontSize,
        lineHeight: token.lineHeight,
        whiteSpace: 'nowrap',
      },
      '&-menu-item:disabled': {
        color: token.colorTextDisabled,
        cursor: 'not-allowed',
        '&:hover': {
          backgroundColor: 'transparent',
        },
      },
      '&-menu-item-selected': {
        color: token.colorPrimary,
        backgroundColor: token.colorPrimaryBg,
        '&:hover': {
          backgroundColor: token.colorPrimaryBgHover,
        },
      },
      '&-panel': {
        minWidth: 240,
        maxWidth: 420,
      },
      '&-check-list': {
        display: 'flex',
        flexDirection: 'column',
        gap: token.marginXS,
        maxHeight: 280,
        overflowY: 'auto',
        paddingBlock: token.paddingXXS,
      },
      '&-panel-footer': {
        display: 'flex',
        justifyContent: 'flex-end',
        gap: token.marginXS,
        marginTop: token.marginSM,
        paddingTop: token.paddingXS,
        borderTop: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} ${token.colorSplit}`,
      },
      '&-editor': {
        minWidth: 240,
        [`${token.antCls}-form-item`]: {
          marginBlock: 0,
        },
      },
      '&-all': {
        display: 'flex',
        flexWrap: 'wrap',
        gap: token.marginXXS,
        maxWidth: 420,
        maxHeight: 320,
        overflowY: 'auto',
      },
    },
    [`${token.componentCls}-small`]: {
      [`${token.componentCls}-tag`]: {
        height: 18,
        lineHeight: '16px',
      },
    },
    [`${token.componentCls}-large`]: {
      [`${token.componentCls}-tag`]: {
        height: 26,
        lineHeight: '24px',
        fontSize: token.fontSize,
      },
    },
    // drag 期间由组件给 body 加此类：指针移出滚动条/框体后，
    // 全局仍保持 grabbing，避免光标变回默认；pointerup/cancel 后移除。
    [`body${token.componentCls}-scrollbar-dragging-body, body${token.componentCls}-scrollbar-dragging-body *`]:
      {
        cursor: 'grabbing !important',
      },
  };
};

export function useStyle(prefixCls: string) {
  return useAntdStyle('CompactFilter', (token) => {
    const layoutToken: CompactFilterToken = {
      ...token,
      componentCls: `.${prefixCls}`,
    };

    return [genCompactFilterStyle(layoutToken)];
  });
}
