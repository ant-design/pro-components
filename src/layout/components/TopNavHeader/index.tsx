import { ConfigProvider } from 'antd';
import { clsx } from 'clsx';
import React, { useContext, useMemo, useRef } from 'react';
import { ProProvider } from '../../../provider';

import { AppsLogoComponents } from '../AppsLogoComponents';
import type { GlobalHeaderProps } from '../GlobalHeader';
import { ActionsContent } from '../GlobalHeader/ActionsContent';
import { BaseMenu } from '../SiderMenu/BaseMenu';
import type {
  HeaderRenderKey,
  PrivateSiderMenuProps,
  SiderMenuProps,
} from '../SiderMenu/SiderMenu';
import { renderLogoAndTitle } from '../SiderMenu/SiderMenu';
import { useStyle } from './style';

export type TopNavHeaderProps = SiderMenuProps &
  GlobalHeaderProps &
  PrivateSiderMenuProps;

export const getTopNavMenuPopupBg = (token: {
  colorBgElevated?: string;
  layout?: {
    header?: {
      colorBgMenuElevated?: string;
    };
  };
}) => token.layout?.header?.colorBgMenuElevated || token.colorBgElevated;

const TopNavHeader: React.FC<TopNavHeaderProps> = (
  props: TopNavHeaderProps,
) => {
  const ref = useRef(null);
  const {
    onMenuHeaderClick,
    contentWidth,
    className: propsClassName,
    style,
    headerContentRender,
    layout,
    actionsRender,
  } = props;
  const { getPrefixCls, theme, menu } = useContext(
    ConfigProvider.ConfigContext,
  );
  const { dark, token } = useContext(ProProvider);

  const prefixCls = `${props.prefixCls || getPrefixCls('pro')}-top-nav-header`;
  const layoutPrefixCls = props.prefixCls || getPrefixCls('pro');

  const { wrapSSR, hashId } = useStyle(prefixCls);
  let renderKey: HeaderRenderKey | undefined = undefined;
  if (props.menuHeaderRender !== undefined) {
    renderKey = 'menuHeaderRender';
  } else if (layout === 'mix' || layout === 'top') {
    renderKey = 'headerTitleRender';
  }
  const headerDom = renderLogoAndTitle(
    { ...props, collapsed: false },
    renderKey,
  );
  const menuPopupBg = getTopNavMenuPopupBg(token);

  const contentDom = useMemo(() => {
    const defaultDom = (
      <ConfigProvider
        menu={{
          ...menu,
          styles: (info) => {
            const styles =
              typeof menu?.styles === 'function'
                ? menu.styles(info)
                : menu?.styles;
            return {
              ...styles,
              subMenu: {
                ...styles?.subMenu,
                list: {
                  backgroundColor: menuPopupBg,
                  ...styles?.subMenu?.list,
                },
              },
            };
          },
        }}
        theme={{
          components: {
            Layout: {
              headerBg: 'transparent',
              bodyBg: 'transparent',
            },
            Menu: {
              itemBg: token.layout?.header?.colorBgHeader || 'transparent',
              subMenuItemBg:
                token.layout?.header?.colorBgHeader || 'transparent',
              itemBorderRadius: token.borderRadius,
              itemSelectedBg:
                token.layout?.header?.colorBgMenuItemSelected ||
                token?.colorBgTextHover,
              horizontalItemSelectedBg:
                token.layout?.header?.colorBgMenuItemSelected ||
                token?.colorBgTextHover,
              activeBarWidth: 0,
              activeBarHeight: 0,
              activeBarBorderWidth: 0,
              itemColor:
                token.layout?.header?.colorTextMenu ||
                token?.colorTextSecondary,
              horizontalItemHoverColor:
                token.layout?.header?.colorTextMenuActive || token?.colorText,
              horizontalItemSelectedColor:
                token.layout?.header?.colorTextMenuSelected ||
                token?.colorTextBase,
              horizontalItemBorderRadius: 4,
              itemHoverColor:
                token.layout?.header?.colorTextMenuActive ||
                'rgba(0, 0, 0, 0.85)',
              horizontalItemHoverBg:
                token.layout?.header?.colorBgMenuItemHover ||
                'rgba(0, 0, 0, 0.04)',
              itemSelectedColor:
                token.layout?.header?.colorTextMenuSelected ||
                'rgba(0, 0, 0, 1)',
              popupBg: menuPopupBg,
              darkSubMenuItemBg: 'transparent',
              darkPopupBg: menuPopupBg,
            },
          },
          token: {
            colorBgElevated: menuPopupBg,
          },
        }}
      >
        <BaseMenu
          theme={dark ? 'dark' : 'light'}
          {...props}
          prefixCls={layoutPrefixCls}
          className={clsx(`${prefixCls}-base-menu`, hashId)}
          {...props.menuProps}
          style={{
            width: '100%',
            ...props.menuProps?.style,
          }}
          collapsed={false}
          menuRenderType="header"
          mode="horizontal"
        />
      </ConfigProvider>
    );

    if (headerContentRender) {
      return headerContentRender(props, defaultDom);
    }
    return defaultDom;
  }, [
    token.layout?.header?.colorBgHeader,
    token.layout?.header?.colorBgMenuItemSelected,
    token.layout?.header?.colorBgMenuItemHover,
    token.layout?.header?.colorTextMenu,
    token.layout?.header?.colorTextMenuActive,
    token.layout?.header?.colorTextMenuSelected,
    token.borderRadius,
    token?.colorBgTextHover,
    token?.colorTextSecondary,
    token?.colorText,
    token?.colorTextBase,
    menuPopupBg,
    menu,
    dark,
    props,
    prefixCls,
    layoutPrefixCls,
    hashId,
    headerContentRender,
  ]);

  return wrapSSR(
    <div
      className={clsx(prefixCls, hashId, propsClassName, {
        [`${prefixCls}-light`]: true,
      })}
      style={style}
      data-testid="pro-layout-top-nav-header"
    >
      <div
        ref={ref}
        className={clsx(`${prefixCls}-main`, hashId, {
          [`${prefixCls}-wide`]: contentWidth === 'Fixed' && layout === 'top',
        })}
      >
        {headerDom && (
          <div
            className={clsx(`${prefixCls}-main-left ${hashId}`)}
            onClick={onMenuHeaderClick}
          >
            <AppsLogoComponents {...props} prefixCls={layoutPrefixCls} />
            <div
              className={clsx(`${prefixCls}-logo`, hashId)}
              key="logo"
              id="logo"
            >
              {headerDom}
            </div>
          </div>
        )}
        <div
          style={{
            flex: 1,
            lineHeight: theme?.zeroRuntime
              ? `${Math.max((token.layout?.header?.heightLayoutHeader || 56) - 12, 40)}px`
              : undefined,
          }}
          className={clsx(`${prefixCls}-menu`, hashId)}
        >
          {contentDom}
        </div>
        {(actionsRender || props.avatarProps) && (
          <ActionsContent {...props} prefixCls={prefixCls} />
        )}
      </div>
    </div>,
  );
};

export { TopNavHeader };
