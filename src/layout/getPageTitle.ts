import type { ProSettings } from './defaultSettings';
import type { MenuDataItem } from './typing';
import { compareSpecificity, matchesRoute, RouteMap } from './utils/routeUtils';

type BreadcrumbItem = Omit<MenuDataItem<{}>, 'children' | 'routes'> &
  Record<string, unknown> & {
    routes?: BreadcrumbItem | BreadcrumbItem[];
  };

const findMostSpecificMatch = (
  keys: Iterable<string>,
  pathname: string,
): string | undefined => {
  let bestKey: string | undefined;
  for (const key of keys) {
    try {
      if (!key || key.startsWith('http')) {
        continue;
      }
      if (!matchesRoute(key, pathname)) {
        continue;
      }
      if (bestKey === undefined || compareSpecificity(key, bestKey) > 0) {
        bestKey = key;
      }
    } catch (error) {
      console.log('key', key, error);
    }
  }
  return bestKey;
};

export const matchParamsPath = (
  pathname: string,
  breadcrumb?: Record<string, BreadcrumbItem>,
  breadcrumbMap?: Map<string, BreadcrumbItem>,
): BreadcrumbItem => {
  // Internal logic uses breadcrumbMap, preferring the most specific match
  // and falling back to route definition order on ties.
  if (breadcrumbMap) {
    if (pathname && !pathname.startsWith('http')) {
      const direct = breadcrumbMap.get(pathname);
      if (direct) {
        return direct;
      }
    }
    if (!(breadcrumbMap instanceof RouteMap)) {
      const pathKey = findMostSpecificMatch(breadcrumbMap.keys(), pathname);
      if (pathKey) {
        return breadcrumbMap.get(pathKey) as BreadcrumbItem;
      }
    }
  }

  // External users use breadcrumb
  // 外部用户使用 breadcrumb 参数
  if (breadcrumb) {
    const pathKey = findMostSpecificMatch(Object.keys(breadcrumb), pathname);

    if (pathKey) {
      return breadcrumb[pathKey];
    }
  }

  return {
    path: '',
  };
};

export type GetPageTitleProps = {
  pathname?: string;
  breadcrumb?: Record<string, BreadcrumbItem>;
  breadcrumbMap?: Map<string, BreadcrumbItem>;
  menu?: ProSettings['menu'];
  title?: ProSettings['title'];
  pageName?: string;
  formatMessage?: (data: { id: string; defaultMessage?: string }) => string;
};

/**
 * 获取关于 pageTitle 的所有信息方便包装
 *
 * @param props
 * @param ignoreTitle
 */
export const getPageTitleInfo = (
  props: GetPageTitleProps,
  ignoreTitle?: boolean,
): {
  // 页面标题
  title: string;
  // locale 的 title
  id: string;
  // 页面标题不带默认的 title
  pageName: string;
} => {
  const {
    pathname = '/',
    breadcrumb,
    breadcrumbMap,
    formatMessage,
    title,
    menu = {
      locale: false,
    },
  } = props;
  const pageTitle = ignoreTitle ? '' : title || '';
  const currRouterData = matchParamsPath(pathname, breadcrumb, breadcrumbMap);
  if (!currRouterData) {
    return {
      title: pageTitle,
      id: '',
      pageName: pageTitle,
    };
  }
  let pageName = currRouterData.name;

  if (menu.locale !== false && currRouterData.locale && formatMessage) {
    pageName = formatMessage({
      id: currRouterData.locale || '',
      defaultMessage: currRouterData.name,
    });
  }

  if (!pageName) {
    return {
      title: pageTitle,
      id: currRouterData.locale || '',
      pageName: pageTitle,
    };
  }
  if (ignoreTitle || !title) {
    return {
      title: pageName,
      id: currRouterData.locale || '',
      pageName,
    };
  }
  return {
    title: `${pageName} - ${title}`,
    id: currRouterData.locale || '',
    pageName,
  };
};

export const getPageTitle = (
  props: GetPageTitleProps,
  ignoreTitle?: boolean,
) => {
  return getPageTitleInfo(props, ignoreTitle).title;
};
