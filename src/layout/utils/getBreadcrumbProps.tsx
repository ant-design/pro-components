import type { BreadcrumbProps } from 'antd';
import type {
  BreadcrumbItemType,
  ItemType,
} from 'antd/lib/breadcrumb/Breadcrumb';
import type { ReactNode } from 'react';
import type { ProSettings } from '../defaultSettings';
import type { ProLayoutProps } from '../ProLayout';
import type { MenuDataItem, MessageDescriptor, WithFalse } from '../typing';
import { urlToList } from './pathTools';
import { compareSpecificity, isUrl, matchesRoute } from './routeUtils';

export type BreadcrumbProLayoutProps = {
  breadcrumbList?: { title: string; href: string }[];
  home?: string;
  location?:
    | Location
    | {
        pathname?: string;
      };
  menu?: ProSettings['menu'];
  breadcrumbMap?: Map<string, MenuDataItem>;
  formatMessage?: (message: MessageDescriptor) => string;
  breadcrumbRender?: WithFalse<
    (routers: BreadcrumbProps['items']) => BreadcrumbProps['items']
  >;
  itemRender?: BreadcrumbProps['itemRender'];
};

type BreadcrumbRoute = ItemType & {
  linkPath?: string;
  path?: string;
  breadcrumbName?: string;
  title?: ReactNode;
};

// 渲染 Breadcrumb 子节点
// Render the Breadcrumb child node
const defaultItemRender: BreadcrumbProps['itemRender'] = (route, _, routes) => {
  const { breadcrumbName, title, path } = route as BreadcrumbItemType & {
    breadcrumbName: string;
  };

  const last =
    routes.findIndex((i) => (i as BreadcrumbRoute).linkPath === route.path) ===
    routes.length - 1;

  return last ? (
    <span>{title || breadcrumbName}</span>
  ) : (
    <span onClick={path ? () => (location.href = path) : undefined}>
      {title || breadcrumbName}
    </span>
  );
};

const renderItemLocal = (
  item: MenuDataItem,
  props: BreadcrumbProLayoutProps,
): string => {
  const { formatMessage, menu } = props;
  if (item.locale && formatMessage && menu?.locale !== false) {
    return formatMessage({ id: item.locale, defaultMessage: item.name });
  }
  return item.name as string;
};

export const getBreadcrumb = (
  breadcrumbMap: Map<string, MenuDataItem>,
  url: string,
): MenuDataItem => {
  if (!url || isUrl(url)) return { path: '' };
  let breadcrumbItem = breadcrumbMap.get(url);
  if (!breadcrumbItem) {
    // Prefer the most specific matching path, falling back to route config order on ties
    let targetPath: string | undefined;
    let targetNormalized = '';
    for (const path of breadcrumbMap.keys()) {
      try {
        if (!path || isUrl(path)) continue;
        // remove ? ,不然会重复
        const normalized = path.replace('?', '');
        if (!matchesRoute(normalized, url)) continue;
        if (
          targetPath === undefined ||
          compareSpecificity(normalized, targetNormalized) > 0
        ) {
          targetPath = path;
          targetNormalized = normalized;
        }
      } catch (_error) {
        // ignore invalid route patterns
      }
    }
    if (targetPath) breadcrumbItem = breadcrumbMap.get(targetPath);
  }
  return breadcrumbItem || { path: '' };
};

export const getBreadcrumbFromProps = (
  props: BreadcrumbProLayoutProps,
): {
  location: BreadcrumbProLayoutProps['location'];
  breadcrumbMap: BreadcrumbProLayoutProps['breadcrumbMap'];
} => {
  const { location, breadcrumbMap } = props;
  return {
    location,
    breadcrumbMap,
  };
};

const conversionFromLocation = (
  routerLocation: BreadcrumbProLayoutProps['location'],
  breadcrumbMap: Map<string, MenuDataItem>,
  props: BreadcrumbProLayoutProps,
): BreadcrumbProps['items'] => {
  // Convertor the url to an array
  const pathSnippets = urlToList(routerLocation?.pathname);
  // Loop data mosaic routing
  const extraBreadcrumbItems: BreadcrumbProps['items'] = pathSnippets
    .map((url) => {
      const currentBreadcrumb = getBreadcrumb(breadcrumbMap, url);
      const name = renderItemLocal(currentBreadcrumb, props);
      const { hideInBreadcrumb } = currentBreadcrumb;
      return name && !hideInBreadcrumb
        ? {
            linkPath: url,
            breadcrumbName: name,
            title: name,
            component: currentBreadcrumb.component,
          }
        : { linkPath: '', breadcrumbName: '', title: '' };
    })
    .filter((item) => item && item.linkPath);

  return extraBreadcrumbItems;
};

export type BreadcrumbListReturn = Pick<
  BreadcrumbProps,
  Extract<keyof BreadcrumbProps, 'items' | 'itemRender'>
>;

/** 将参数转化为面包屑 Convert parameters into breadcrumbs */
export const genBreadcrumbProps = (
  props: BreadcrumbProLayoutProps,
): BreadcrumbProps['items'] => {
  const { location, breadcrumbMap } = getBreadcrumbFromProps(props);

  // 根据 location 生成 面包屑
  // Generate breadcrumbs based on location
  if (location && location.pathname && breadcrumbMap) {
    return conversionFromLocation(location, breadcrumbMap, props);
  }
  return [];
};

// 声明一个导出函数，接收两个参数：BreadcrumbProps和ProLayoutProps，返回一个BreadcrumbListReturn类型的对象
export const getBreadcrumbProps = (
  props: Omit<BreadcrumbProLayoutProps, 'breadcrumbRender'> & {
    breadcrumbRender?: WithFalse<
      (routers: BreadcrumbProps['items']) => BreadcrumbProps['items']
    >;
  }, // BreadcrumbProps类型的props
  layoutPros: ProLayoutProps, // ProLayoutProps类型的layoutPros
): BreadcrumbListReturn => {
  // 解构赋值获取props中的breadcrumbRender和props中的itemRender，如果props中没有itemRender则使用默认的defaultItemRender函数
  const { breadcrumbRender, itemRender: propsItemRender } = props;
  // 解构赋值获取layoutPros.breadcrumbProps.minLenght的值，如果没有设置，则默认为2
  const { minLength = 2 } = layoutPros.breadcrumbProps || {};
  // 生成面包屑的路由数组，该数组中包含菜单项和面包屑项
  const routesArray = genBreadcrumbProps(props);
  // 如果props中有itemRender，则使用props中的itemRender，否则使用默认函数defaultItemRender
  const itemRender: BreadcrumbProps['itemRender'] = (item, ...rest) => {
    const renderFunction = propsItemRender || defaultItemRender;
    return renderFunction?.(
      {
        ...item,
        // 如果item.linkPath存在，则使用item.linkPath，否则使用item.path
        path:
          (item as BreadcrumbRoute).linkPath || (item as BreadcrumbRoute).path,
      },
      ...rest,
    );
  };
  let items = routesArray as ItemType[] | undefined;
  // 如果面包屑渲染函数breadcrumbRender存在，则使用其渲染数组items
  if (breadcrumbRender) {
    items = breadcrumbRender(items || []) || undefined;
  }
  // 如果items（渲染后的数组）的长度小于minLength或者breadcrumbRender为false，则items为undefined
  if ((items && items.length < minLength) || breadcrumbRender === false) {
    items = undefined;
  }
  // 如果当前 ant design 包的版本大于等于5.3.0，则返回一个对象{items,itemRender},否则返回一个对象{routes:item,itemRender}
  return {
    items,
    itemRender,
  } as BreadcrumbListReturn;
};
