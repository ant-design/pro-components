import { StyleContext } from '@ant-design/cssinjs';
import { ConfigProvider, Layout } from 'antd';
import { clsx } from 'clsx';
import React, { useCallback, useContext, useEffect, useState } from 'react';
import { ProProvider } from '../../../provider';
import type { WithFalse } from '../../typing';
import { clearMenuItem } from '../../utils/utils';
import type { GlobalHeaderProps } from '../GlobalHeader';
import { GlobalHeader } from '../GlobalHeader';
import { getLayoutStyle } from '../layoutStyle';
import type { PrivateSiderMenuProps } from '../SiderMenu/SiderMenu';
import { TopNavHeader } from '../TopNavHeader';
import { useStyle } from './style/header';
import { useStylish } from './style/stylish';

const { Header } = Layout;

export type HeaderViewProps = GlobalHeaderProps & {
  isMobile?: boolean;
  logo?: React.ReactNode;
  headerRender?: WithFalse<
    (props: HeaderViewProps, defaultDom: React.ReactNode) => React.ReactNode
  >;
  headerTitleRender?: WithFalse<
    (
      logo: React.ReactNode,
      title: React.ReactNode,
      props: HeaderViewProps,
    ) => React.ReactNode
  >;
  headerContentRender?: WithFalse<
    (props: HeaderViewProps, defaultDom: React.ReactNode) => React.ReactNode
  >;
  siderWidth?: number;
  hasSiderMenu?: boolean;
};

const DefaultHeader: React.FC<HeaderViewProps & PrivateSiderMenuProps> = (
  props,
) => {
  const {
    isMobile,
    fixedHeader,
    className: propsClassName,
    style,
    collapsed,
    prefixCls,
    onCollapse,
    layout,
    headerRender,
    headerContentRender,
  } = props;
  const { token, styleToken } = useContext(ProProvider);
  const context = useContext(ConfigProvider.ConfigContext);
  const { layer } = useContext(StyleContext);
  const header = token.layout?.header;
  const height = header?.heightLayoutHeader || 56;
  const [isFixedHeaderScroll, setIsFixedHeaderScroll] = useState(false);
  const needFixedHeader = fixedHeader || layout === 'mix';

  const renderContent = useCallback(() => {
    const isTop = layout === 'top';
    const clearMenuData = clearMenuItem(props.menuData || []);

    let defaultDom = (
      <GlobalHeader onCollapse={onCollapse} {...props} menuData={clearMenuData}>
        {headerContentRender && headerContentRender(props, null)}
      </GlobalHeader>
    );
    if (isTop && !isMobile) {
      defaultDom = (
        <TopNavHeader
          mode="horizontal"
          onCollapse={onCollapse}
          {...props}
          menuData={clearMenuData}
        />
      );
    }
    if (headerRender && typeof headerRender === 'function') {
      return headerRender(props, defaultDom);
    }
    return defaultDom;
  }, [headerContentRender, headerRender, isMobile, layout, onCollapse, props]);
  useEffect(() => {
    const dom = context?.getTargetContainer?.() || document.body;

    const isFixedHeaderFn = () => {
      const scrollTop = (dom as HTMLElement).scrollTop;

      setIsFixedHeaderScroll(scrollTop > height);
    };

    if (!needFixedHeader) return;
    if (typeof window === 'undefined') return;
    dom.addEventListener('scroll', isFixedHeaderFn, {
      passive: true,
    });
    return () => {
      dom.removeEventListener('scroll', isFixedHeaderFn);
    };
  }, [context?.getTargetContainer, height, needFixedHeader]);

  const isTop = layout === 'top';
  const baseClassName = `${prefixCls}-layout-header`;
  const { wrapSSR, hashId } = useStyle(baseClassName);

  const stylish = useStylish(`${baseClassName}.${baseClassName}-stylish`, {
    proLayoutCollapsedWidth: 64,
    stylish: props.stylish,
  });

  const className = clsx(propsClassName, hashId, baseClassName, {
    [`${baseClassName}-fixed-header`]: needFixedHeader,
    [`${baseClassName}-fixed-header-scroll`]: isFixedHeaderScroll,
    [`${baseClassName}-mix`]: layout === 'mix',
    [`${baseClassName}-fixed-header-action`]: !collapsed,
    [`${baseClassName}-top-menu`]: isTop,
    [`${baseClassName}-header`]: true,
    [`${baseClassName}-stylish`]: !!props.stylish,
  });

  if (layout === 'side' && !isMobile) return null;
  return stylish.wrapSSR(
    wrapSSR(
      <>
        <ConfigProvider
          theme={{
            components: {
              Layout: {
                headerBg: 'transparent',
                bodyBg: 'transparent',
              },
            },
          }}
        >
          {needFixedHeader && (
            <Header
              style={{
                height,
                lineHeight: `${height}px`,
                backgroundColor: 'transparent',
                zIndex: 19,
                ...style,
              }}
            />
          )}
          <Header
            className={className}
            // Static CSS cannot know instance tokens. A separate antd style
            // cache can also leave its base rules outside the Pro layer.
            style={
              layer || context.theme?.zeroRuntime
                ? {
                    ...getLayoutStyle(
                      {
                        height,
                        lineHeight: `${height}px`,
                        padding: 0,
                        backgroundColor: isFixedHeaderScroll
                          ? header?.colorBgScrollHeader
                          : header?.colorBgHeader,
                      },
                      props.stylish,
                      styleToken ?? token,
                      baseClassName,
                      64,
                    ),
                    ...style,
                  }
                : style
            }
            data-testid="pro-layout-header"
          >
            {renderContent()}
          </Header>
        </ConfigProvider>
      </>,
    ),
  );
};

export { DefaultHeader };
