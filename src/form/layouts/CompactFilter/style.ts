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
 * 标签形态对齐 antd Select 多选标签（中性灰底、透明边框，filled 下反白描边），
 * 删除图标保持小 × 形态。
 */
const genCompactFilterStyle: GenerateStyle<CompactFilterToken> = (token) => {
  // antd Input 的内容区高度 = 字号 × 行高（竖向 padding 由它反推）。
  // 标签与尾部图标都不得超过它，否则框体会比同尺寸的 Input / Select 高。
  // CSS 变量模式下 token 值是 var(...) 字符串，运算必须走 token.calc。
  const contentHeight = token.calc
    ? token.calc(token.fontSize).mul(token.lineHeight).equal()
    : token.fontSize * token.lineHeight;
  const largeContentHeight = token.calc
    ? token.calc(token.fontSizeLG).mul(token.lineHeightLG).equal()
    : token.fontSizeLG * token.lineHeightLG;
  const smallTagHeight = token.calc
    ? `min(18px, ${contentHeight})`
    : Math.min(18, contentHeight as number);
  const tagLineHeight = token.calc
    ? token.calc(contentHeight).sub(token.calc(token.lineWidth).mul(2)).equal()
    : (contentHeight as number) - token.lineWidth * 2;
  const largeTagLineHeight = token.calc
    ? token
        .calc(largeContentHeight)
        .sub(token.calc(token.lineWidth).mul(2))
        .equal()
    : (largeContentHeight as number) - token.lineWidth * 2;
  const smallTagLineHeight = token.calc
    ? `calc(${smallTagHeight} - ${addUnit(token.lineWidth, token.calc)} * 2)`
    : (smallTagHeight as number) - token.lineWidth * 2;
  const wrapSuffixInsetEnd = token.calc
    ? token.calc(token.paddingSM).sub(token.lineWidth).equal()
    : token.paddingSM - token.lineWidth;
  const wrapSuffixInsetEndSM = token.calc
    ? token.calc(token.controlPaddingHorizontalSM).sub(token.lineWidth).equal()
    : token.controlPaddingHorizontalSM - token.lineWidth;
  const wrapSuffixInsetEndLG = token.calc
    ? token.calc(token.controlPaddingHorizontal).sub(token.lineWidth).equal()
    : token.controlPaddingHorizontal - token.lineWidth;
  const wrapSuffixPaddingEnd = token.calc
    ? token
        .calc(token.paddingSM)
        .sub(token.lineWidth)
        .add(token.fontSizeIcon)
        .add(token.paddingXS)
        .equal()
    : token.paddingSM - token.lineWidth + token.fontSizeIcon + token.paddingXS;
  const wrapSuffixPaddingEndSM = token.calc
    ? token
        .calc(token.controlPaddingHorizontalSM)
        .sub(token.lineWidth)
        .add(token.fontSizeIcon)
        .add(token.paddingXS)
        .equal()
    : token.controlPaddingHorizontalSM -
      token.lineWidth +
      token.fontSizeIcon +
      token.paddingXS;
  const wrapSuffixPaddingEndLG = token.calc
    ? token
        .calc(token.controlPaddingHorizontal)
        .sub(token.lineWidth)
        .add(token.fontSizeIcon)
        .add(token.paddingXS)
        .equal()
    : token.controlPaddingHorizontal -
      token.lineWidth +
      token.fontSizeIcon +
      token.paddingXS;
  const negate = (value: number) =>
    token.calc ? token.calc(value).mul(-1).equal() : -value;
  // 键盘焦点环遵循 antd 6 的 focusOutline 开关（关闭时 token.lineWidthFocus 为 0）。
  const focusOutlineWidth = (width: number) =>
    token.calc
      ? `min(${addUnit(width, token.calc)}, ${addUnit(token.lineWidthFocus, token.calc)})`
      : addUnit(Math.min(width, token.lineWidthFocus));
  const focusOutline = (
    width: number,
    offset: number | string,
    color: string = token.colorPrimaryBorder,
  ) => ({
    outline: `${focusOutlineWidth(width)} ${token.lineType} ${color}`,
    outlineOffset: offset,
  });
  // 带搜索按钮时组件渲染 antd Input.Search（外包 Space.Compact，-search 类挂在外层）；
  // 不带搜索按钮（submitter={false} / render={false} / submitButtonProps={false}）时
  // 组件切为渲染 antd Input，-search 直接落在 affix wrapper 自身上。
  // 作用于 affix wrapper 的规则须同时写出「后代」与「自身」两种形态。
  const tailInputStyle = {
    flex: '1 0 min(120px, 40%)',
    minWidth: 'min(120px, 40%)',
  } as const;
  const wrapWrapperStyle = {
    position: 'relative',
    flexWrap: 'wrap',
    rowGap: token.marginXXS,
    columnGap: token.marginXXS,
    // antd affix-wrapper 的 ::before 零宽占位伪元素在 flex-wrap: wrap 下
    // 遇到换行的 prefix 会独占第一行，造成顶部空白行。
    '&::before': {
      display: 'none',
    },
    // wrap 模式下把 prefix / tags 容器展开为透明参与层，使标签、待输入前缀
    // 与尾部 input 共享同一个 flex-wrap 流，避免多行标签后 input 另起空行，
    // 并配合 wrap-break 让待输入前缀与尾部 input 始终同处一行。
    [`> ${token.antCls}-input-prefix`]: {
      display: 'contents',
    },
    [`${token.componentCls}-tags-wrap`]: {
      display: 'contents',
    },
    [`${token.componentCls}-tags-wrap-mode`]: {
      display: 'contents',
    },
    // wrap 模式下清除按钮脱离 flex-wrap 流固定在行末垂直居中（对齐 antd Select 多选），
    // 避免标签与尾部输入框占满行宽时把清除按钮挤到左下角空行；
    // 隐藏态的原生 allowClear 按钮在流外无需占位，避免向内容区探出透明宽度遮挡标签点击。
    [`> ${token.antCls}-input-suffix`]: {
      position: 'absolute',
      top: '50%',
      insetInlineEnd: wrapSuffixInsetEnd,
      transform: 'translateY(-50%)',
      zIndex: 1,
      marginInlineStart: 0,
      [`> ${token.antCls}-input-clear-icon-hidden`]: {
        display: 'none',
      },
    },
    [`${token.componentCls}-tag`]: {
      minWidth: 0,
      flexShrink: 1,
    },
    [`${token.componentCls}-tag-custom`]: {
      maxWidth: '100%',
      minWidth: 0,
      overflow: 'hidden',
    },
    // antd Input 默认 transition: all 0.2s，wrap-break 切换 marginBlockStart 时
    // 会导致尾部 input 缓慢上下抖动，限制为视觉颜色类过渡属性以与前缀/后缀同步落位。
    [`> input${token.antCls}-input`]: {
      transitionProperty: 'color, background-color, border-color, box-shadow',
    },
  } as const;
  const affixAlignStyle = {
    alignItems: 'center',
    minWidth: 0,
  } as const;
  const hasTagsPaddingStyle = {
    paddingInlineStart: token.paddingXXS,
  } as const;
  const filledTagStyle = {
    [`${token.componentCls}-tag`]: {
      backgroundColor: token.colorBgContainer,
      borderColor: token.colorSplit,
      '&:hover': {
        backgroundColor: token.colorBgContainer,
        borderColor: token.colorBorder,
      },
    },
    [`${token.componentCls}-tag-active`]: {
      backgroundColor: token.colorBgContainer,
      borderColor: token.colorBorder,
      '&:hover': {
        backgroundColor: token.colorBgContainer,
        borderColor: token.colorBorder,
      },
    },
    [`${token.componentCls}-tag-disabled, ${token.componentCls}-tag-readonly`]:
      {
        borderColor: 'transparent',
        '&:hover': {
          backgroundColor: token.colorBgContainer,
          borderColor: 'transparent',
        },
      },
  };
  return {
    // BaseForm 渲染的 <form> 作为 CSS Grid/Flex 子项时默认 min-width: auto，
    // 须显式置 0 才能在未声明 minmax(0, 1fr) 的容器内随可用宽度收缩。
    [`${token.componentCls}-form`]: {
      minWidth: 0,
    },
    [token.componentCls]: {
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      gap: token.marginXS,
      width: '100%',
      minWidth: 0,
      '&-box-wrap': {
        position: 'relative',
        flex: 1,
        minWidth: 0,
        // 单列 minmax(0, 1fr) 网格：min-content 约束下轨道归零、
        // max-content 约束下仍取框体真实宽度；避免 scroll 标签、wrap 长标签或
        // 尾部待输入前缀把 min-content 宽度向上透传，撑破外层未设 min-width: 0 的
        // Grid/Flex 包装节点（如 ProTable 工具栏或业务 div 容器）。
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        // 指针悬停框体时显示底部 overlay 细滚动条（浅色），
        // 移入滚动条本身或拖拉时加深，与框体悬停形成两阶段反馈。
        [`&:hover ${token.componentCls}-scrollbar`]: {
          opacity: 1,
          pointerEvents: 'auto',
        },
      },
      // antd Input.Search 适配：chips 在 prefix 中横向滚动或换行展示，
      // 尾部 input 保留合理最小宽度；换行模式时 affix wrapper 换行、搜索按钮拉满高度。
      '&-search': {
        width: '100%',
        minWidth: 0,
        [`${token.antCls}-input-affix-wrapper`]: affixAlignStyle,
        [`&${token.antCls}-input-affix-wrapper`]: affixAlignStyle,
        // error / warning 态下框体右边框高于相邻描边按钮的默认 z-index(2)，
        // 避免四边红/黄框右侧出现一段灰边；仍低于按钮 hover(4) 与 focus-visible(5)。
        [`${token.antCls}-input-affix-wrapper${token.antCls}-input-status-error:not(${token.antCls}-input-disabled), ${token.antCls}-input-affix-wrapper${token.antCls}-input-status-warning:not(${token.antCls}-input-disabled)`]:
          {
            zIndex: 3,
          },
        // variant="filled" 时对齐 antd Select 多选标签：标签切为容器底色 + 分割线边框，
        // 避免灰底标签融入灰色填充输入框。
        [`${token.antCls}-input-filled`]: filledTagStyle,
        [`&${token.antCls}-input-filled`]: filledTagStyle,
        [`${token.antCls}-input-prefix`]: {
          display: 'flex',
          alignItems: 'center',
          gap: token.marginXXS,
          flex: '0 1 auto',
          minWidth: 0,
          marginInlineEnd: token.paddingXXS,
          // antd Input 默认给 prefix 非末子项加 margin-inline-end: paddingXS，
          // 与此处的 gap 叠加会产生双重间距，清零以保持紧致对齐。
          '> *:not(:last-child)': {
            marginInlineEnd: 0,
          },
        },
        [`> ${token.antCls}-input-affix-wrapper > input${token.antCls}-input`]:
          tailInputStyle,
        [`&${token.antCls}-input-affix-wrapper > input${token.antCls}-input`]:
          tailInputStyle,
        [`${token.antCls}-input-search-btn`]: {
          height: 'auto',
          alignSelf: 'stretch',
        },
        // suffix 内清除图标（antd allowClear 原生按钮）与「查看全部」按钮
        // 统一容器高度、紧致间距与垂直居中，避免基线错位。
        [`${token.antCls}-input-suffix`]: {
          alignItems: 'center',
          '> *:not(:last-child)': {
            marginInlineEnd: token.paddingXXS,
          },
        },
        [`${token.antCls}-input-clear-icon`]: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: contentHeight,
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
      // 有标签时收紧左侧内边距以对齐上下内边距（与 antd Select 多选一致），
      // 无标签时保持 antd Input 默认左内边距。
      '&-search-has-tags': {
        [`${token.antCls}-input-affix-wrapper`]: hasTagsPaddingStyle,
        [`&${token.antCls}-input-affix-wrapper`]: hasTagsPaddingStyle,
      },
      '&-search-wrap-mode': {
        [`${token.antCls}-input-affix-wrapper`]: wrapWrapperStyle,
        [`&${token.antCls}-input-affix-wrapper`]: wrapWrapperStyle,
      },
      '&-search-wrap-has-suffix': {
        [`${token.antCls}-input-affix-wrapper, &${token.antCls}-input-affix-wrapper`]:
          {
            paddingInlineEnd: wrapSuffixPaddingEnd,
          },
      },
      // 尾部为空时补的清除按钮复用 antd allowClear 类名（ant-input-clear-icon），
      // 其 :focus-visible 焦点环直接由 antd 提供（自动遵循 focusOutline 开关）；
      // 容器高度/行高与「查看全部」图标按钮一致，垂直居中对齐。
      '&-clear': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: contentHeight,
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
        [`&:disabled, &:disabled:hover`]: {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',
        },
      },
      // 「查看全部」图标按钮（overflow="scroll" 溢出时显示在清除按钮与搜索按钮之间）
      '&-icon-btn': {
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 20,
        height: contentHeight,
        padding: 0,
        border: 'none',
        borderRadius: token.borderRadiusXS,
        background: 'transparent',
        color: token.colorIcon,
        fontSize: token.fontSizeIcon,
        lineHeight: 1,
        verticalAlign: 'middle',
        cursor: 'pointer',
        transition: `color ${token.motionDurationFast}`,
        [token.iconCls]: {
          display: 'inline-flex',
          alignItems: 'center',
          lineHeight: 1,
          verticalAlign: 'middle',
          svg: {
            display: 'block',
          },
        },
        '&:not(:disabled):hover': {
          color: token.colorIconHover,
        },
        '&:disabled': {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',
        },
        '&:focus-visible': focusOutline(token.lineWidthFocus, 1),
      },
      '&-anchor': {
        position: 'absolute',
        bottom: 0,
        width: 1,
        height: 1,
        pointerEvents: 'none',
      },
      // 新增文本字段时的尾部前缀：
      // 纯文本中性次色紧贴主输入框左侧，不占标签位也不嵌小输入框；
      // 窄容器下允许在 prefix 内省略截断，避免越界覆盖尾部输入框文字。
      '&-pending-prop': {
        flex: '0 1 auto',
        minWidth: 0,
        maxWidth: '100%',
        display: 'block',
        height: contentHeight,
        lineHeight: contentHeight,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        color: token.colorTextSecondary,
        fontSize: token.fontSize,
        whiteSpace: 'nowrap',
        cursor: 'text',
        userSelect: 'none',
      },
      // wrap 模式下当前行剩余宽度不足以同时容纳「字段名:」与尾部输入框时，
      // 插入零高换行占位把前缀一并带到下一行，与输入框保持紧邻。
      '&-wrap-break': {
        flexBasis: '100%',
        width: 0,
        height: 0,
        pointerEvents: 'none',
      },
      // 零高换行占位独占一行会额外引入一条 rowGap，由紧随其后的尾部行统一上移抵消。
      '&-search-wrap-break-active': {
        [`${token.componentCls}-pending-prop`]: {
          marginBlockStart: negate(token.marginXXS),
        },
        [`> ${token.antCls}-input-affix-wrapper > input${token.antCls}-input, &${token.antCls}-input-affix-wrapper > input${token.antCls}-input`]:
          {
            marginBlockStart: negate(token.marginXXS),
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
        overflowY: 'hidden',
        // 与标签保持同心圆角，防止横向滚动裁切标签时在左右边缘出现 90° 硬直角
        borderRadius: token.borderRadiusSM,
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': {
          display: 'none',
        },
      },
      // 横向滚动溢出侧叠加柔和透明遮罩，既提示可滚动又避免文字被生硬劈半；
      // 纯 alpha 遮罩天然兼容亮色、暗色与 filled 变体背景。
      '&-tags-scroll-fade-left': {
        maskImage: 'linear-gradient(to right, transparent 0, #000 12px)',
        WebkitMaskImage: 'linear-gradient(to right, transparent 0, #000 12px)',
      },
      '&-tags-scroll-fade-right': {
        maskImage: 'linear-gradient(to left, transparent 0, #000 12px)',
        WebkitMaskImage: 'linear-gradient(to left, transparent 0, #000 12px)',
      },
      '&-tags-scroll-fade-both': {
        maskImage:
          'linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%)',
      },
      // 自定义 overlay 横向滚动条：贴在标签区下方 padding 留白槽内（与标签留 1px 呼吸间距），
      // 悬停框体时一阶段浅灰、移到滚动条上二阶段加深、拖拉时三阶段加深；不占布局。
      '&-scrollbar': {
        position: 'absolute',
        insetInline: 0,
        bottom: -4,
        height: 3,
        borderRadius: 2,
        backgroundColor: 'transparent',
        opacity: 0,
        pointerEvents: 'none',
        cursor: 'pointer',
        transition: `opacity ${token.motionDurationMid}`,
        zIndex: 1,
        '&:hover': {
          opacity: 1,
          pointerEvents: 'auto',
        },
        [`&:hover ${token.componentCls}-scrollbar-thumb`]: {
          backgroundColor: token.colorFill,
        },
      },
      '&-scrollbar-thumb': {
        position: 'absolute',
        top: 0,
        height: '100%',
        borderRadius: 2,
        backgroundColor: token.colorFillSecondary,
        cursor: 'grab',
        transition: `background-color ${token.motionDurationMid}`,
        '&:hover': {
          backgroundColor: token.colorFill,
        },
        '&:active': {
          cursor: 'grabbing',
          backgroundColor: token.colorTextQuaternary,
        },
      },
      '&-scrollbar-dragging': {
        opacity: 1,
        pointerEvents: 'auto',
        cursor: 'grabbing',
        [`${token.componentCls}-scrollbar-thumb`]: {
          backgroundColor: token.colorTextQuaternary,
          cursor: 'grabbing',
        },
      },
      '&-tags-wrap-mode': {
        flexWrap: 'wrap',
        rowGap: token.marginXXS,
      },
      '&-tag': {
        flexShrink: 0,
        // 高度含边框，才能与 antd Input 的内容区等高
        boxSizing: 'border-box',
        display: 'inline-flex',
        alignItems: 'center',
        gap: token.marginXXS,
        height: contentHeight,
        paddingInlineStart: token.paddingXS,
        paddingInlineEnd: 2,
        // 边框透明只为占位（filled 与行内编辑态下再显色）；
        // 已生效条件保持中性灰，主色留给页面真正的主操作。
        border: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} transparent`,
        borderRadius: token.borderRadiusSM,
        backgroundColor: token.colorFillSecondary,
        color: token.colorText,
        fontSize: token.fontSizeSM,
        lineHeight: tagLineHeight,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        transition: `background-color ${token.motionDurationFast}, border-color ${token.motionDurationFast}`,
        '&:hover': {
          backgroundColor: token.colorFill,
        },
        // 标签在单行 overflow: hidden 容器内，外扩的 outline 会被裁掉上下两边，改为内缩；
        // 内缩环直接压在灰底标签上，用 colorPrimary 保证浅色/暗色下均清晰可见。
        '&:focus-visible': focusOutline(
          token.controlOutlineWidth,
          negate(token.controlOutlineWidth),
          token.colorPrimary,
        ),
      },
      '&-tag-active': {
        backgroundColor: token.colorFill,
        borderColor: 'transparent',
        '&:hover': {
          backgroundColor: token.colorFill,
          borderColor: 'transparent',
        },
      },
      '&-tag-custom': {
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: token.borderRadiusSM,
        '&:focus-visible': focusOutline(
          token.controlOutlineWidth,
          negate(token.controlOutlineWidth),
          token.colorPrimary,
        ),
      },
      '&-tag-disabled': {
        color: token.colorTextDisabled,
        cursor: 'not-allowed',
        '&:hover': {
          backgroundColor: token.colorFillSecondary,
        },
        [`${token.componentCls}-tag-label`]: {
          color: token.colorTextDisabled,
        },
      },
      '&-tag-readonly': {
        cursor: 'default',
        '&:hover': {
          backgroundColor: token.colorFillSecondary,
        },
      },
      '&-tag-text': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },
      '&-tag-label': {
        color: token.colorTextSecondary,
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
        color: token.colorIcon,
        fontSize: 10,
        cursor: 'pointer',
        transition: `color ${token.motionDurationFast}`,
        [token.iconCls]: {
          display: 'inline-flex',
          alignItems: 'center',
          svg: {
            display: 'block',
          },
        },
        '&:not(:disabled):hover': {
          color: token.colorIconHover,
        },
        '&:disabled': {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',
        },
        // 同在 overflow: hidden 容器内，焦点环同样内缩
        '&:focus-visible': {
          color: token.colorIconHover,
          ...focusOutline(
            token.lineWidth,
            negate(token.lineWidth),
            token.colorPrimary,
          ),
        },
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
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        minWidth: 180,
        maxWidth: 360,
        maxHeight: 320,
        overflowY: 'auto',
        padding: token.paddingXXS,
      },
      '&-menu-item': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: token.marginXS,
        width: '100%',
        paddingBlock: 5,
        paddingInline: token.paddingSM,
        border: 'none',
        borderRadius: token.borderRadiusSM,
        background: 'transparent',
        color: token.colorText,
        fontSize: token.fontSize,
        lineHeight: token.lineHeight,
        textAlign: 'start',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        transition: `background-color ${token.motionDurationFast}`,
        '&:not(:disabled):hover': {
          backgroundColor: token.controlItemBgHover,
        },
        '&:focus-visible': focusOutline(
          token.lineWidth,
          negate(token.lineWidth),
          token.colorPrimary,
        ),
      },
      '&-menu-item-label': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },
      '&-menu-item-check': {
        flexShrink: 0,
        color: token.colorPrimary,
        fontSize: token.fontSizeSM,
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
      },
      '&-menu-item-selected': {
        color: token.colorText,
        fontWeight: token.fontWeightStrong,
        backgroundColor: token.controlItemBgActive,
        '&:not(:disabled):hover': {
          backgroundColor: token.controlItemBgActiveHover,
        },
      },
      '&-panel': {
        minWidth: 240,
        maxWidth: 420,
      },
      '&-panel-range-datetime': {
        minWidth: 256,
      },
      '&-panel-header': {
        marginBottom: token.marginXS,
        color: token.colorText,
        fontSize: token.fontSize,
        fontWeight: token.fontWeightStrong,
        lineHeight: token.lineHeight,
      },
      '&-range-fields': {
        display: 'flex',
        flexDirection: 'column',
        gap: token.marginXS,
      },
      '&-range-presets': {
        display: 'flex',
        flexWrap: 'wrap',
        gap: token.marginXXS,
        paddingBottom: token.paddingXXS,
        borderBottom: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} ${token.colorSplit}`,
      },
      '&-range-preset': {
        display: 'inline-flex',
        alignItems: 'center',
        paddingBlock: 2,
        paddingInline: token.paddingXS,
        border: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} transparent`,
        borderRadius: token.borderRadiusSM,
        backgroundColor: token.colorFillSecondary,
        color: token.colorText,
        fontSize: token.fontSizeSM,
        lineHeight: token.lineHeightSM,
        cursor: 'pointer',
        transition: `background-color ${token.motionDurationFast}, color ${token.motionDurationFast}`,
        '&:not(:disabled):hover': {
          backgroundColor: token.colorFill,
        },
        '&:disabled': {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',
        },
        '&:focus-visible': focusOutline(token.lineWidthFocus, 1),
      },
      '&-range-field': {
        display: 'flex',
        flexDirection: 'column',
        gap: token.marginXXS,
      },
      '&-range-label': {
        color: token.colorTextSecondary,
        fontSize: token.fontSizeSM,
        lineHeight: token.lineHeightSM,
      },
      '&-range-control': {
        width: '100%',
      },
      '&-range-error': {
        color: token.colorError,
        fontSize: token.fontSizeSM,
        lineHeight: token.lineHeightSM,
      },
      '&-text-edit-input': {
        width: '100%',
      },
      '&-check-list': {
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        maxHeight: 280,
        overflowY: 'auto',
        paddingBlock: token.paddingXXS,
        [`${token.antCls}-checkbox-wrapper`]: {
          marginInlineStart: 0,
          paddingBlock: token.paddingXXS,
          paddingInline: token.paddingXS,
          borderRadius: token.borderRadiusSM,
          transition: `background-color ${token.motionDurationFast}`,
          [`&:not(${token.antCls}-checkbox-wrapper-disabled):hover`]: {
            backgroundColor: token.controlItemBgHover,
          },
          [`&${token.componentCls}-check-all`]: {
            marginBottom: 2,
            paddingBottom: 6,
            borderBottom: `${addUnit(token.lineWidth, token.calc)} ${token.lineType} ${token.colorSplit}`,
            borderEndStartRadius: 0,
            borderEndEndRadius: 0,
          },
        },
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
        [`${token.componentCls}-tag`]: {
          minWidth: 0,
          flexShrink: 1,
        },
        [`${token.componentCls}-tag-custom`]: {
          maxWidth: '100%',
          minWidth: 0,
          overflow: 'hidden',
        },
      },
    },
    [`body${token.componentCls}-scrollbar-dragging-body, body${token.componentCls}-scrollbar-dragging-body *`]:
      {
        cursor: 'grabbing !important',
        userSelect: 'none',
      },
    [`${token.componentCls}-small`]: {
      [`${token.componentCls}-search-wrap-mode`]: {
        [`${token.antCls}-input-affix-wrapper > ${token.antCls}-input-suffix, &${token.antCls}-input-affix-wrapper > ${token.antCls}-input-suffix`]:
          {
            insetInlineEnd: wrapSuffixInsetEndSM,
          },
      },
      [`${token.componentCls}-search-wrap-has-suffix`]: {
        [`${token.antCls}-input-affix-wrapper, &${token.antCls}-input-affix-wrapper`]:
          {
            paddingInlineEnd: wrapSuffixPaddingEndSM,
          },
      },
      [`${token.componentCls}-tag`]: {
        height: smallTagHeight,
        lineHeight: smallTagLineHeight,
        borderRadius: token.borderRadiusXS,
      },
      [`${token.componentCls}-tags-scroll`]: {
        borderRadius: token.borderRadiusXS,
      },
      [`${token.componentCls}-pending-prop`]: {
        height: smallTagHeight,
        lineHeight: smallTagHeight,
      },
      [`${token.componentCls}-scrollbar`]: {
        bottom: -2,
        height: 2,
      },
    },
    [`${token.componentCls}-large`]: {
      [`${token.componentCls}-search-wrap-mode`]: {
        [`${token.antCls}-input-affix-wrapper > ${token.antCls}-input-suffix, &${token.antCls}-input-affix-wrapper > ${token.antCls}-input-suffix`]:
          {
            insetInlineEnd: wrapSuffixInsetEndLG,
          },
      },
      [`${token.componentCls}-search-wrap-has-suffix`]: {
        [`${token.antCls}-input-affix-wrapper, &${token.antCls}-input-affix-wrapper`]:
          {
            paddingInlineEnd: wrapSuffixPaddingEndLG,
          },
      },
      [`${token.componentCls}-search-has-tags`]: {
        [`${token.antCls}-input-affix-wrapper, &${token.antCls}-input-affix-wrapper`]:
          {
            paddingInlineStart: token.paddingXS,
          },
      },
      [`${token.componentCls}-search ${token.antCls}-input-clear-icon, ${token.componentCls}-clear, ${token.componentCls}-icon-btn`]:
        {
          height: largeContentHeight,
        },
      [`${token.componentCls}-pending-prop`]: {
        height: largeContentHeight,
        lineHeight: largeContentHeight,
        fontSize: token.fontSizeLG,
      },
      [`${token.componentCls}-scrollbar`]: {
        bottom: -5,
      },
      [`${token.componentCls}-tag`]: {
        // 大号 Input 的内容区是 fontSizeLG × lineHeightLG
        height: largeContentHeight,
        lineHeight: largeTagLineHeight,
        borderRadius: token.borderRadius,
        fontSize: token.fontSize,
      },
      [`${token.componentCls}-tags-scroll`]: {
        borderRadius: token.borderRadius,
      },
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
