import { createFromIconfontCN } from '@ant-design/icons';
import { useControlledState } from '@rc-component/util';
import type { MenuProps } from 'antd';
import {
  ConfigProvider as AntdConfigProvider,
  Menu,
  Skeleton,
  Tooltip,
} from 'antd';
import { clsx } from 'clsx';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ProTokenType } from '../../../provider';
import { ProProvider } from '../../../provider';
import type { ItemType } from '../../../utils/antdTypes';
import { isImg } from '../../../utils/isImg';
import { isUrl } from '../../../utils/isUrl';
import type { PureSettings } from '../../defaultSettings';
import { defaultSettings } from '../../defaultSettings';
import type {
  MenuDataItem,
  MessageDescriptor,
  RouterTypes,
  WithFalse,
} from '../../typing';
import { getOpenKeysFromMenuData } from '../../utils/utils';
import type { PrivateSiderMenuProps } from './SiderMenu';
import { useStyle } from './style/menu';

export type MenuMode =
  'vertical' | 'vertical-left' | 'vertical-right' | 'horizontal' | 'inline';

const MenuItemTooltip = (props: {
  collapsed?: boolean;
  children: React.ReactNode;
  title?: React.ReactNode;
  disable?: boolean;
}) => {
  const [collapsed, setCollapsed] = useState(props.collapsed);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    setTimeout(() => {
      setCollapsed(props.collapsed);
    }, 400);
  }, [props.collapsed]);

  if (props.disable) {
    return props.children as React.JSX.Element;
  }

  return (
    <Tooltip
      title={props.title}
      open={collapsed && props.collapsed ? open : false}
      placement="right"
      onOpenChange={setOpen}
    >
      {props.children}
    </Tooltip>
  );
};

export type BaseMenuProps = {
  onSelect?: ((keys: string[]) => void) | MenuProps['onSelect'];
  className?: string;
  /** 默认的是否展开，会受到 breakpoint 的影响 */
  defaultCollapsed?: boolean;
  collapsed?: boolean;
  splitMenus?: boolean;
  isMobile?: boolean;
  menuData?: MenuDataItem[];
  mode?: MenuMode;
  onCollapse?: (collapsed: boolean) => void;
  openKeys?: WithFalse<string[]> | undefined;
  onOpenChange?: (openKeys: string[]) => void;
  iconPrefixes?: string;
  /** 要给菜单的props, 参考antd-menu的属性。https://ant.design/components/menu-cn/ */
  menuProps?: MenuProps;
  style?: React.CSSProperties;
  formatMessage?: (message: MessageDescriptor) => string;

  /**
   * @name 处理父级菜单的 props，可以覆写菜单的点击功能，一般用于埋点
   * @see 子级的菜单要使用 menuItemRender 来处理
   *
   * @example 使用 a 标签跳转到特殊的地址 subMenuItemRender={(item, defaultDom) => { return <a onClick={()=> history.push(item.path) }>{defaultDom}</a> }}
   * @example 增加埋点 subMenuItemRender={(item, defaultDom) => { return <a onClick={()=> log.click(item.name) }>{defaultDom}</a> }}
   */
  subMenuItemRender?: WithFalse<
    (
      item: MenuDataItem & {
        isUrl: boolean;
      },
      defaultDom: React.ReactNode,
      menuProps: BaseMenuProps,
    ) => React.ReactNode
  >;

  /**
   * @name 处理菜单的 props，可以覆写菜单的点击功能，一般结合 Router 框架使用
   * @see 非子级的菜单要使用 subMenuItemRender 来处理
   *
   * @example 使用 a 标签 menuItemRender={(item, defaultDom) => { return <a onClick={()=> history.push(item.path) }>{defaultDom}</a> }}
   * @example 使用 Link 标签 menuItemRender={(item, defaultDom) => { return <Link to={item.path}>{defaultDom}</Link> }}
   */
  menuItemRender?: WithFalse<
    (
      item: MenuDataItem & {
        isUrl: boolean;
        onClick: () => void;
      },
      defaultDom: React.ReactNode,
      menuProps: BaseMenuProps & Partial<PrivateSiderMenuProps>,
    ) => React.ReactNode
  >;

  /**
   * 修改 name，如果想做个简单的国际化，可以使用这个方法
   */
  menuTextRender?: WithFalse<
    (
      item: MenuDataItem,
      defaultText: React.ReactNode,
      menuProps: BaseMenuProps,
    ) => React.ReactNode
  >;

  /**
   * @name 处理 menuData 的方法，与 menuDataRender 不同，postMenuData处理完成后会直接渲染，不再进行国际化和拼接处理
   *
   * @example 增加菜单图标 postMenuData={(menuData) => { return menuData.map(item => { return { ...item, icon: <Icon type={item.icon} /> } }) }}
   */
  postMenuData?: (menusData?: MenuDataItem[]) => MenuDataItem[];
} & Partial<RouterTypes> &
  Omit<MenuProps, 'onSelect' | 'openKeys' | 'onOpenChange' | 'title'> &
  Partial<PureSettings>;

let IconFont = createFromIconfontCN({
  scriptUrl: defaultSettings.iconfontUrl,
});

// Allow menu.js config icon as string or ReactNode
//   icon: 'setting',
//   icon: 'icon-geren' #For Iconfont ,
//   icon: 'http://demo.com/icon.png',
//   icon: '/favicon.png',
//   icon: <Icon type="setting" />,
const getIcon = (
  icon: string | React.ReactNode,
  iconPrefixes: string = 'icon-',
  className: string,
): React.ReactNode => {
  if (typeof icon === 'string' && icon !== '') {
    if (isUrl(icon) || isImg(icon)) {
      return (
        <img
          width={16}
          key={icon}
          src={icon}
          alt="icon"
          className={className}
        />
      );
    }
    if (icon.startsWith(iconPrefixes)) {
      return <IconFont type={icon} />;
    }
  }
  return icon;
};

const getMenuTitleSymbol = (title: React.ReactNode) => {
  if (title && typeof title === 'string') {
    const symbol = title.substring(0, 1).toUpperCase();
    return symbol;
  }
  return null;
};

class MenuUtil {
  props: BaseMenuProps & {
    token?: ProTokenType;
    menuRenderType?: 'header' | 'sider';
    baseClassName: string;
    hashId: string;
    iconPrefixCls: string;
  };

  constructor(
    props: BaseMenuProps & {
      token?: ProTokenType;
      menuRenderType?: 'header' | 'sider';
      baseClassName: string;
      hashId: string;
      iconPrefixCls: string;
    },
  ) {
    this.props = props;
  }

  getNavMenuItems = (
    menusData: MenuDataItem[] = [],
    level: number,
    noGroupLevel: number,
  ): ItemType[] =>
    menusData
      .map((item) => this.getSubMenuOrItem(item, level, noGroupLevel))
      .filter((item) => item)
      .flat(1);

  /** Get SubMenu or Item */
  getSubMenuOrItem = (
    item: MenuDataItem,
    level: number,
    noGroupLevel: number,
  ): ItemType | ItemType[] => {
    const {
      subMenuItemRender,
      baseClassName,
      prefixCls,
      collapsed,
      menu,
      iconPrefixes,
      layout,
    } = this.props;
    const isGroup = menu?.type === 'group' && layout !== 'top';
    const designToken = this.props.token;

    const children = item?.children;

    const menuType = isGroup && level === 0 ? ('group' as const) : undefined;

    if (Array.isArray(children) && children.length > 0) {
      /** Menu 第一级可以有icon，或者 isGroup 时第二级别也要有 */
      const name = this.getIntlName(item);
      const shouldHasIcon = level === 0 || (isGroup && level === 1);

      //  get defaultTitle by menuItemRender
      const iconDom = getIcon(
        item.icon,
        iconPrefixes,
        `${baseClassName}-icon ${this.props?.hashId}`,
      );
      /**
       * 如果没有icon在收起的时候用首字母代替
       */
      const defaultIcon =
        collapsed && shouldHasIcon ? getMenuTitleSymbol(name) : null;

      const defaultTitle = (
        <div
          className={clsx(`${baseClassName}-item-title`, this.props?.hashId, {
            [`${baseClassName}-item-title-collapsed`]: collapsed,
            [`${baseClassName}-item-title-collapsed-level-${noGroupLevel}`]:
              collapsed,
            [`${baseClassName}-group-item-title`]: menuType === 'group',
            [`${baseClassName}-item-collapsed-show-title`]:
              menu?.collapsedShowTitle && collapsed,
          })}
        >
          {/* 收起的时候group模式就不要展示icon了，放不下 */}
          {menuType === 'group' && collapsed ? null : shouldHasIcon &&
            iconDom ? (
            <span
              className={clsx(`${baseClassName}-item-icon`, this.props?.hashId)}
            >
              {iconDom}
            </span>
          ) : (
            defaultIcon
          )}
          <span
            className={clsx(`${baseClassName}-item-text`, this.props?.hashId, {
              [`${baseClassName}-item-text-has-icon`]:
                menuType !== 'group' &&
                shouldHasIcon &&
                (iconDom || defaultIcon),
            })}
          >
            {name}
          </span>
        </div>
      );

      // subMenu only title render
      const title = subMenuItemRender
        ? subMenuItemRender({ ...item, isUrl: false }, defaultTitle, this.props)
        : defaultTitle;

      // 如果收起来，没有子菜单了，就不需要展示 group，所以 level 不增加
      if (
        isGroup &&
        level === 0 &&
        this.props.collapsed &&
        !menu.collapsedShowGroupTitle
      ) {
        return this.getNavMenuItems(children, level + 1, level);
      }

      const childrenList = this.getNavMenuItems(
        children,
        level + 1,
        isGroup && level === 0 && this.props.collapsed ? level : level + 1,
      );

      return [
        {
          type: menuType,
          key: item.key! || item.path!,
          label: title,
          onClick: isGroup ? undefined : item.onTitleClick,
          children: childrenList,
          className: clsx({
            [`${baseClassName}-group`]: menuType === 'group',
            [`${baseClassName}-submenu`]: menuType !== 'group',
            [`${baseClassName}-submenu-has-icon`]:
              menuType !== 'group' && shouldHasIcon && iconDom,
          }),
        } as ItemType,
        isGroup && level === 0
          ? ({
              type: 'divider',
              prefixCls,
              className: `${baseClassName}-divider`,
              key: (item.key! || item.path!) + '-group-divider',
              style: {
                padding: 0,
                borderBlockEnd: 0,
                margin: this.props.collapsed ? '4px' : '6px 16px',
                marginBlockStart: this.props.collapsed ? 4 : 8,
                borderColor: designToken?.layout?.sider?.colorMenuItemDivider,
              },
            } as ItemType)
          : undefined,
      ].filter(Boolean) as ItemType[];
    }

    return {
      className: `${baseClassName}-menu-item`,
      disabled: item.disabled,
      key: item.key! || item.path!,
      onClick: item.onTitleClick,
      label: this.getMenuItemPath(item, level, noGroupLevel),
    };
  };

  getIntlName = (item: MenuDataItem) => {
    const { name, locale } = item;
    const { menu, formatMessage } = this.props;
    let finalName = name;
    if (locale && menu?.locale !== false) {
      finalName = formatMessage?.({
        id: locale,
        defaultMessage: name,
      });
    }
    if (this.props.menuTextRender) {
      return this.props.menuTextRender(item, finalName, this.props);
    }
    return finalName;
  };

  /**
   * 判断是否是http链接.返回 Link 或 a Judge whether it is http link.return a or Link
   *
   * @memberof SiderMenu
   */
  getMenuItemPath = (
    item: MenuDataItem,
    level: number,
    noGroupLevel: number,
  ) => {
    const itemPath = this.conversionPath(item.path || '/');
    const {
      location = { pathname: '/' },
      isMobile,
      onCollapse,
      menuItemRender,
      iconPrefixes,
    } = this.props;

    // if local is true formatMessage all name。
    const menuItemTitle = this.getIntlName(item);
    const { baseClassName, menu, collapsed } = this.props;
    const isGroup = menu?.type === 'group';
    /** Menu 第一级可以有icon，或者 isGroup 时第二级别也要有 */
    const hasIcon = level === 0 || (isGroup && level === 1);
    const icon = !hasIcon
      ? null
      : getIcon(
          item.icon,
          iconPrefixes,
          `${baseClassName}-icon ${this.props?.hashId}`,
        );

    // 如果没有 icon 在收起的时候用首字母代替
    const defaultIcon =
      collapsed && hasIcon ? getMenuTitleSymbol(menuItemTitle) : null;

    let defaultItem = (
      <div
        key={itemPath}
        className={clsx(`${baseClassName}-item-title`, this.props?.hashId, {
          [`${baseClassName}-item-title-collapsed`]: collapsed,
          [`${baseClassName}-item-title-collapsed-level-${noGroupLevel}`]:
            collapsed,
          [`${baseClassName}-item-collapsed-show-title`]:
            menu?.collapsedShowTitle && collapsed,
        })}
      >
        <span
          className={clsx(`${baseClassName}-item-icon`, this.props?.hashId)}
          style={{
            display: defaultIcon === null && !icon ? 'none' : '',
          }}
        >
          {icon || (
            <span className={this.props.iconPrefixCls}>{defaultIcon}</span>
          )}
        </span>
        <span
          className={clsx(`${baseClassName}-item-text`, this.props?.hashId, {
            [`${baseClassName}-item-text-has-icon`]:
              hasIcon && (icon || defaultIcon),
          })}
        >
          {menuItemTitle}
        </span>
      </div>
    );
    const isHttpUrl = isUrl(itemPath);

    // Is it a http link
    if (isHttpUrl) {
      defaultItem = (
        <span
          key={itemPath}
          onClick={() => {
            window?.open?.(itemPath, '_blank');
          }}
          className={clsx(`${baseClassName}-item-title`, this.props?.hashId, {
            [`${baseClassName}-item-title-collapsed`]: collapsed,
            [`${baseClassName}-item-title-collapsed-level-${noGroupLevel}`]:
              collapsed,
            [`${baseClassName}-item-link`]: true,
            [`${baseClassName}-item-collapsed-show-title`]:
              menu?.collapsedShowTitle && collapsed,
          })}
        >
          <span
            className={clsx(`${baseClassName}-item-icon`, this.props?.hashId)}
            style={{
              display: defaultIcon === null && !icon ? 'none' : '',
            }}
          >
            {icon || (
              <span className={this.props.iconPrefixCls}>{defaultIcon}</span>
            )}
          </span>
          <span
            className={clsx(`${baseClassName}-item-text`, this.props?.hashId, {
              [`${baseClassName}-item-text-has-icon`]:
                hasIcon && (icon || defaultIcon),
            })}
          >
            {menuItemTitle}
          </span>
        </span>
      );
    }
    if (menuItemRender) {
      const renderItemProps = {
        ...item,
        isUrl: isHttpUrl,
        itemPath,
        isMobile,
        replace: itemPath === location.pathname,
        onClick: () => onCollapse && onCollapse(true),
        children: undefined,
      };
      return level === 0 ? (
        <MenuItemTooltip
          collapsed={collapsed}
          title={menuItemTitle}
          disable={item.disabledTooltip}
        >
          {menuItemRender(renderItemProps, defaultItem, this.props)}
        </MenuItemTooltip>
      ) : (
        menuItemRender(renderItemProps, defaultItem, this.props)
      );
    }
    return level === 0 ? (
      <MenuItemTooltip
        collapsed={collapsed}
        title={menuItemTitle}
        disable={item.disabledTooltip}
      >
        {defaultItem}
      </MenuItemTooltip>
    ) : (
      defaultItem
    );
  };

  conversionPath = (path: string) => {
    if (path && path.indexOf('http') === 0) {
      return path;
    }
    return `/${path || ''}`.replace(/\/+/g, '/');
  };
}

/**
 * 生成openKeys 的对象，因为设置了openKeys 就会变成受控，所以需要一个空对象
 *
 * @param BaseMenuProps
 */
const getOpenKeysProps = (
  openKeys: (string | number)[] | false,
  { layout, collapsed }: BaseMenuProps,
): {
  openKeys?: undefined | string[];
} => {
  let openKeysProps = {} as Record<string, unknown>;

  if (openKeys && !collapsed && ['side', 'mix'].includes(layout || 'mix')) {
    openKeysProps = {
      openKeys,
    };
  }
  return openKeysProps;
};

const BaseMenu: React.FC<BaseMenuProps & PrivateSiderMenuProps> = (props) => {
  const {
    mode,
    className,
    onOpenChange,
    style,
    menuData,
    prefixCls,
    menu,
    matchMenuKeys,
    iconfontUrl,
    selectedKeys: propsSelectedKeys,
    onSelect,
    menuRenderType,
    openKeys: propsOpenKeys,
  } = props;

  const { dark, token: designToken } = useContext(ProProvider);
  const { iconPrefixCls } = useContext(AntdConfigProvider.ConfigContext);

  const baseClassName = `${prefixCls}-base-menu-${mode}`;
  // 用于减少 defaultOpenKeys 计算的组件
  const defaultOpenKeysRef = useRef<string[]>([]);

  const [defaultOpenAll, setDefaultOpenAll] = useState(menu?.defaultOpenAll);
  const wasCollapsedRef = useRef(props.collapsed);
  const allMenuOpenKeys = useMemo(
    () => getOpenKeysFromMenuData(menuData),
    [menuData],
  );

  const openKeysValue = propsOpenKeys === false ? undefined : propsOpenKeys;
  const [openKeys, setOpenKeysInner] = useControlledState<
    (string | number)[] | false
  >(() => {
    if (menu?.defaultOpenAll) {
      return allMenuOpenKeys || [];
    }
    if (propsOpenKeys === false) {
      return false;
    }
    return [];
  }, openKeysValue);
  const setOpenKeys = useCallback(
    (
      updater:
        | ((string | number)[] | false)
        | ((prev: (string | number)[] | false) => (string | number)[] | false),
    ) => {
      const next = typeof updater === 'function' ? updater(openKeys) : updater;
      setOpenKeysInner(next);
      (onOpenChange as (keys?: (string | number)[] | false) => void)?.(next);
    },
    [onOpenChange, openKeys],
  );

  const [selectedKeys, setSelectedKeysInner] = useControlledState<
    string[] | undefined
  >([], propsSelectedKeys);
  const setSelectedKeys = useCallback(
    (
      updater:
        | string[]
        | undefined
        | ((prev: string[] | undefined) => string[] | undefined),
    ) => {
      setSelectedKeysInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: string[] | undefined) => string[] | undefined)(
                prev,
              )
            : updater;
        if (onSelect && next) {
          (onSelect as (keys: string[]) => void)(next);
        }
        return next;
      });
    },
    [onSelect],
  );
  useEffect(() => {
    if (menu?.defaultOpenAll || propsOpenKeys === false) {
      return;
    }
    if (matchMenuKeys) {
      setOpenKeys(matchMenuKeys);
      setSelectedKeys(matchMenuKeys);
    }
  }, [matchMenuKeys.join('-')]);

  useEffect(() => {
    // reset IconFont
    if (iconfontUrl) {
      IconFont = createFromIconfontCN({
        scriptUrl: iconfontUrl,
      });
    }
  }, [iconfontUrl]);

  useEffect(
    () => {
      const justExpanded = wasCollapsedRef.current && !props.collapsed;
      wasCollapsedRef.current = props.collapsed;
      if (justExpanded && menu?.defaultOpenAll && menu?.ignoreFlatMenu) {
        setDefaultOpenAll(true);
        setOpenKeys(allMenuOpenKeys);
        return;
      }
      // if pathname can't match, use the nearest parent's key
      if (matchMenuKeys.join('-') !== (selectedKeys || []).join('-')) {
        setSelectedKeys(matchMenuKeys);
      }
      if (
        !defaultOpenAll &&
        propsOpenKeys !== false &&
        matchMenuKeys.join('-') !== (openKeys || []).join('-')
      ) {
        let newKeys: (string | number)[] | false = matchMenuKeys;
        // 如果不自动关闭，我需要把 openKeys 放进去
        if (menu?.autoClose === false) {
          newKeys = Array.from(
            new Set([...matchMenuKeys, ...(openKeys || [])]),
          );
        }
        setOpenKeys(newKeys);
      } else if (menu?.ignoreFlatMenu && defaultOpenAll && !props.collapsed) {
        // 忽略用户手动折叠过的菜单状态，折叠按钮切换之后也可实现默认展开所有菜单
        // 但是如果用户手动点击关闭菜单，则应该遵循用户的选择
        setOpenKeys(allMenuOpenKeys);
      } else {
        setDefaultOpenAll(false);
      }
    },
    // 依赖项加上 props.collapsed，保证折叠时能正确响应
    [matchMenuKeys.join('-'), props.collapsed, allMenuOpenKeys.join('-')],
  );

  const openKeysProps = useMemo(
    () => getOpenKeysProps(openKeys, props),
    [openKeys && openKeys.join(','), props.layout, props.collapsed],
  );
  const { wrapSSR, hashId } = useStyle(baseClassName, mode);

  // Custom renderers receive all props. Default items depend only on their
  // presentation, so selection/open state can reuse the entire item tree.
  const renderProps =
    props.menuItemRender || props.subMenuItemRender || props.menuTextRender
      ? props
      : undefined;
  const nav = useMemo(() => {
    if (menu?.loading) return;
    const data = props.postMenuData ? props.postMenuData(menuData) : menuData;
    if (data && !data.length) return;
    return new MenuUtil({
      ...props,
      token: designToken,
      menuRenderType,
      baseClassName,
      hashId,
      iconPrefixCls,
    }).getNavMenuItems(data, 0, 0);
  }, [
    renderProps,
    menuData,
    props.postMenuData,
    props.collapsed,
    props.layout,
    props.formatMessage,
    props.iconPrefixes,
    menu?.loading,
    menu?.locale,
    menu?.type,
    menu?.collapsedShowTitle,
    menu?.collapsedShowGroupTitle,
    prefixCls,
    designToken?.layout?.sider?.colorMenuItemDivider,
    menuRenderType,
    baseClassName,
    hashId,
    iconPrefixCls,
  ]);

  if (menu?.loading) {
    return (
      <div
        style={
          mode?.includes('inline')
            ? { padding: 24 }
            : {
                marginBlockStart: 16,
              }
        }
      >
        <Skeleton
          active
          title={false}
          paragraph={{
            rows: mode?.includes('inline') ? 6 : 1,
          }}
        />
      </div>
    );
  }

  // 这次 openKeys === false 的时候的情况，这种情况下帮用户选中一次
  // 第二此不会使用，所以用了 defaultOpenKeys
  // 这里返回 null，是为了让 defaultOpenKeys 生效
  if (props.openKeys === false && !props.onOpenChange) {
    defaultOpenKeysRef.current = matchMenuKeys;
  }

  if (!nav) return null;
  return wrapSSR(
    <Menu
      {...openKeysProps}
      {...{ tooltip: false }}
      key="Menu"
      mode={mode}
      inlineIndent={16}
      defaultOpenKeys={defaultOpenKeysRef.current}
      theme={dark ? 'dark' : 'light'}
      selectedKeys={selectedKeys}
      style={{
        backgroundColor: 'transparent',
        border: 'none',
        ...style,
      }}
      className={clsx(className, hashId, baseClassName, {
        [`${baseClassName}-horizontal`]: mode === 'horizontal',
        [`${baseClassName}-collapsed`]: props.collapsed,
      })}
      items={nav}
      onOpenChange={(_openKeys) => {
        if (!props.collapsed) {
          // 用户手动更改过展开状态后，不再用 defaultOpenAll 覆盖其选择
          setDefaultOpenAll(false);
          setOpenKeys(_openKeys);
        }
      }}
      {...props.menuProps}
      classNames={(info) => {
        const names = props.menuProps?.classNames;
        const classes = typeof names === 'function' ? names(info) : names;
        const popup = classes?.popup;
        return {
          ...classes,
          popup: {
            root: clsx(
              `${baseClassName}-popup`,
              typeof popup === 'string' ? popup : popup?.root,
            ),
          },
        };
      }}
    />,
  );
};

export { BaseMenu };
