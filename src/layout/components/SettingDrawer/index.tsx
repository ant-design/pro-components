import {
  CloseOutlined,
  CopyOutlined,
  NotificationOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { omit, useControlledState } from '@rc-component/util';
import {
  Alert,
  Button,
  Divider,
  Drawer,
  DrawerProps,
  List,
  Switch,
  message,
} from 'antd';
import { clsx } from 'clsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRefFunction } from '../../../utils/hooks/useRefFunction';
import { useUrlSearchParams } from '../../../utils/hooks/useUrlSearchParams';
import { isBrowser } from '../../../utils/isBrowser';
import { merge } from '../../../utils/merge';
import type { ProSettings } from '../../defaultSettings';
import { defaultSettings } from '../../defaultSettings';
import { getLanguage } from '../../locales';
import { genStringToTheme } from '../../utils/utils';
import { BlockCheckbox } from './BlockCheckbox';
import { getFormatMessage } from './getFormatMessage';
import { GroupIcon } from './icon/group';
import { SubIcon } from './icon/sub';
import { LayoutSetting, renderLayoutSettingItem } from './LayoutChange';
import { RegionalSetting } from './RegionalChange';
import { useStyle } from './style/index';
import { ThemeColor } from './ThemeColor';

type BodyProps = {
  title: string;
  prefixCls: string;
  children?: React.ReactNode;
  hashId: string;
};

type MergerSettingsType<T> = Partial<T> & {
  colorPrimary?: string;
  colorWeak?: boolean;
};

const Body: React.FC<BodyProps> = ({ children, hashId, prefixCls, title }) => (
  <div style={{ marginBlockEnd: 12 }}>
    <h3 className={clsx(`${prefixCls}-body-title`, hashId)}>{title}</h3>
    {children}
  </div>
);

export type SettingItemProps = {
  title: React.ReactNode;
  action: React.ReactElement;
  disabled?: boolean;
  disabledReason?: React.ReactNode;
};

export type SettingDrawerProps = {
  defaultSettings?: MergerSettingsType<ProSettings>;
  settings?: MergerSettingsType<ProSettings>;
  collapse?: boolean;
  onCollapseChange?: (collapse: boolean) => void;
  getContainer?: DrawerProps['getContainer'];
  hideHintAlert?: boolean;
  hideCopyButton?: boolean;
  /** 使用实验性质的黑色主题 */
  enableDarkTheme?: boolean;
  prefixCls?: string;
  colorList?: false | { key: string; color: string; title?: string }[];
  onSettingChange?: (settings: MergerSettingsType<ProSettings>) => void;
  pathname?: string;
  disableUrlParams?: boolean;
  themeOnly?: boolean;
  drawerProps?: DrawerProps;
};

export type SettingDrawerState = {
  collapse?: boolean;
  language?: string;
} & MergerSettingsType<ProSettings>;

const getDifferentSetting = (
  state: Partial<ProSettings> & { collapse?: boolean },
): Record<string, unknown> => {
  const stateObj: Record<string, unknown> = {};
  for (const key of Object.keys(state) as (keyof typeof state)[]) {
    const value = state[key];
    stateObj[key] =
      key !== 'collapse' && value !== defaultSettings[key] ? value : undefined;
    if (key.includes('Render'))
      stateObj[key] = value === false ? false : undefined;
  }
  stateObj.menu = undefined;
  return stateObj;
};

export { getFormatMessage };

/**
 * 初始化的时候需要做的工作
 *
 * @param param0
 */
const initState = (
  urlParams: Record<string, unknown>,
  settings: Partial<ProSettings>,
  onSettingChange: SettingDrawerProps['onSettingChange'],
) => {
  if (!isBrowser()) return;

  const replaceSetting = {} as Record<string, unknown>;
  Object.keys(urlParams).forEach((key) => {
    if (
      defaultSettings[key as 'navTheme'] ||
      defaultSettings[key as 'navTheme'] === undefined
    ) {
      if (key === 'colorPrimary') {
        replaceSetting[key] = genStringToTheme(
          urlParams[key] as string | undefined,
        );
        return;
      }
      replaceSetting[key] = urlParams[key];
    }
  });
  const newSettings: MergerSettingsType<ProSettings> = merge(
    {},
    settings,
    replaceSetting,
  );
  delete newSettings.menu;
  delete newSettings.title;
  delete newSettings.iconfontUrl;

  // 同步数据到外部
  onSettingChange?.(newSettings);
};

const getParamsFromUrl = (
  urlParams: Record<string, unknown>,
  settings?: MergerSettingsType<ProSettings>,
) => {
  if (!isBrowser()) return defaultSettings;

  return {
    ...defaultSettings,
    ...(settings || {}),
    ...urlParams,
  };
};

const genCopySettingJson = (settingState: MergerSettingsType<ProSettings>) =>
  JSON.stringify(
    omit(
      {
        ...settingState,
        colorPrimary: settingState.colorPrimary,
      },
      ['colorWeak'],
    ),
    null,
    2,
  );

/**
 * 可视化配置组件
 *
 * @param props
 */
export const SettingDrawer: React.FC<SettingDrawerProps> = (props) => {
  const {
    defaultSettings: propsDefaultSettings = undefined,
    settings: propsSettings = undefined,
    hideHintAlert,
    hideCopyButton,
    colorList = [
      { key: 'techBlue', color: '#1677FF' },
      { key: 'daybreak', color: '#1890ff' },
      { key: 'dust', color: '#F5222D' },
      { key: 'volcano', color: '#FA541C' },
      { key: 'sunset', color: '#FAAD14' },
      { key: 'cyan', color: '#13C2C2' },
      { key: 'green', color: '#52C41A' },
      { key: 'geekblue', color: '#2F54EB' },
      { key: 'purple', color: '#722ED1' },
    ],
    getContainer,
    onSettingChange,
    enableDarkTheme,
    prefixCls = 'ant-pro',
    pathname = isBrowser() ? window.location.pathname : '',
    disableUrlParams = true,
    themeOnly,
    drawerProps,
  } = props;
  const firstRender = useRef<boolean>(true);

  const [open, setOpenInner] = useControlledState(false, props.collapse);

  /**
   * 使用 useRefFunction 包装回调，确保引用稳定
   */
  const onCollapseChangeCallback = useRefFunction((o: boolean) => {
    props.onCollapseChange?.(o);
  });

  /**
   * 使用 queueMicrotask 延迟回调调用，避免在渲染阶段调用外部回调导致的 React 警告
   * "Cannot update a component while rendering a different component"
   */
  const setOpen = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      setOpenInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: boolean) => boolean)(prev)
            : updater;
        queueMicrotask(() => {
          onCollapseChangeCallback(next);
        });
        return next;
      });
    },
    [onCollapseChangeCallback],
  );

  const [language, setLanguage] = useState<string>(getLanguage());
  const [urlParams, setUrlParams] = useUrlSearchParams(
    {},
    {
      disabled: disableUrlParams,
    },
  );

  const [settingState, setSettingStateInner] = useControlledState<
    Partial<ProSettings>
  >(
    () => getParamsFromUrl(urlParams, propsSettings || propsDefaultSettings),
    propsSettings,
  );

  /**
   * 使用 useRefFunction 包装回调，确保引用稳定
   */
  const onSettingChangeCallback = useRefFunction(
    (settings: Partial<ProSettings>) => {
      onSettingChange?.(settings);
    },
  );

  /**
   * 使用 queueMicrotask 延迟回调调用，避免在渲染阶段调用外部回调导致的 React 警告
   * "Cannot update a component while rendering a different component"
   */
  const setSettingState = useCallback(
    (
      updater:
        | Partial<ProSettings>
        | ((prev: Partial<ProSettings>) => Partial<ProSettings>),
    ) => {
      setSettingStateInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: Partial<ProSettings>) => Partial<ProSettings>)(
                prev,
              )
            : updater;
        queueMicrotask(() => {
          onSettingChangeCallback(next);
        });
        return next;
      });
    },
    [onSettingChangeCallback],
  );

  const { navTheme, colorPrimary, siderMenuType, layout, colorWeak } =
    settingState || {};

  useEffect(() => {
    // 语言修改，这个是和 locale 是配置起来的
    const onLanguageChange = (): void => {
      if (language !== getLanguage()) {
        setLanguage(getLanguage());
      }
    };

    /** 如果不是浏览器 都没有必要做了 */
    if (!isBrowser()) return () => null;
    initState(
      getParamsFromUrl(urlParams, propsSettings),
      settingState,
      setSettingState,
    );
    window.document.addEventListener('languagechange', onLanguageChange, {
      passive: true,
    });

    return () =>
      window.document.removeEventListener('languagechange', onLanguageChange);
  }, []);

  /**
   * 修改设置
   *
   * @param key
   * @param value
   */
  const changeSetting = (key: string, value: string | boolean | undefined) => {
    const nextState = {} as Record<string, unknown>;
    nextState[key] = value;

    if (key === 'layout') {
      nextState.contentWidth = value === 'top' ? 'Fixed' : 'Fluid';
    }
    if (key === 'layout' && value !== 'mix') {
      nextState.splitMenus = false;
    }
    if (key === 'layout' && value === 'mix') {
      nextState.navTheme = 'light';
    }
    if (key === 'colorWeak' && value === true) {
      const dom = document.querySelector('body');
      if (dom) {
        dom.dataset.prosettingdrawer = dom.style.filter;
        dom.style.filter = 'invert(80%)';
      }
    }
    if (key === 'colorWeak' && value === false) {
      const dom = document.querySelector('body');
      if (dom) {
        dom.style.filter = dom.dataset.prosettingdrawer || 'none';
        delete dom.dataset.prosettingdrawer;
      }
    }
    delete nextState.menu;
    delete nextState.title;
    delete nextState.iconfontUrl;
    delete nextState.logo;
    delete nextState.pwa;

    setSettingState({ ...settingState, ...nextState });
  };

  const formatMessage = getFormatMessage();

  useEffect(() => {
    /** 如果不是浏览器 都没有必要做了 */
    if (!isBrowser()) return;
    if (disableUrlParams) return;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    /** 每次从url拿最新的防止记忆 */
    const urlSearchParams = new URLSearchParams(window.location.search);
    const params = Object.fromEntries(urlSearchParams.entries());
    const diffParams = getDifferentSetting({ ...params, ...settingState });

    delete diffParams.logo;
    delete diffParams.menu;
    delete diffParams.title;
    delete diffParams.iconfontUrl;
    delete diffParams.pwa;

    setUrlParams(diffParams);
  }, [setUrlParams, settingState, urlParams, pathname, disableUrlParams]);
  const baseClassName = `${prefixCls}-setting-drawer`;
  const { wrapSSR, hashId } = useStyle(baseClassName);

  return wrapSSR(
    <>
      <div
        className={clsx(`${baseClassName}-handle`, hashId)}
        onClick={() => setOpen(!open)}
        style={{
          width: 48,
          height: 48,
        }}
      >
        {open ? (
          <CloseOutlined
            style={{
              color: '#fff',
              fontSize: 20,
            }}
          />
        ) : (
          <SettingOutlined
            style={{
              color: '#fff',
              fontSize: 20,
            }}
          />
        )}
      </div>
      <Drawer
        open={open}
        size={300}
        onClose={() => setOpen(false)}
        closable={false}
        placement="right"
        getContainer={getContainer}
        style={{
          zIndex: 999,
        }}
        {...drawerProps}
      >
        <div className={clsx(`${baseClassName}-drawer-content`, hashId)}>
          <Body
            title={formatMessage({
              id: 'app.setting.pagestyle',
              defaultMessage: 'Page style setting',
            })}
            hashId={hashId}
            prefixCls={baseClassName}
          >
            <BlockCheckbox
              hashId={hashId}
              prefixCls={baseClassName}
              list={[
                {
                  key: 'light',
                  title: formatMessage({
                    id: 'app.setting.pagestyle.light',
                    defaultMessage: 'Light Menu',
                  }),
                },
                {
                  key: 'realDark',
                  title: formatMessage({
                    id: 'app.setting.pagestyle.realdark',
                    defaultMessage: 'Dark Menu',
                  }),
                },
              ].filter((item) => {
                if (item.key === 'dark' && settingState.layout === 'mix')
                  return false;
                if (item.key === 'realDark' && !enableDarkTheme) return false;
                return true;
              })}
              value={navTheme!}
              configType="theme"
              key="navTheme"
              onChange={(value) => changeSetting('navTheme', value)}
            />
          </Body>
          {colorList !== false && (
            <Body
              hashId={hashId}
              title={formatMessage({
                id: 'app.setting.themecolor',
                defaultMessage: 'Theme color',
              })}
              prefixCls={baseClassName}
            >
              <ThemeColor
                hashId={hashId}
                prefixCls={baseClassName}
                colorList={colorList}
                value={genStringToTheme(colorPrimary)!}
                formatMessage={formatMessage}
                onChange={(color) => changeSetting('colorPrimary', color)}
              />
            </Body>
          )}
          {!themeOnly && (
            <>
              <Divider />
              <Body
                hashId={hashId}
                prefixCls={baseClassName}
                title={formatMessage({
                  id: 'app.setting.navigationmode',
                  defaultMessage: 'Navigation Mode',
                })}
              >
                <BlockCheckbox
                  prefixCls={baseClassName}
                  value={layout!}
                  key="layout"
                  hashId={hashId}
                  configType="layout"
                  list={[
                    {
                      key: 'side',
                      title: formatMessage({
                        id: 'app.setting.sidemenu',
                        defaultMessage: 'Side Menu Layout',
                      }),
                    },
                    {
                      key: 'top',
                      title: formatMessage({
                        id: 'app.setting.topmenu',
                        defaultMessage: 'Top Menu Layout',
                      }),
                    },
                    {
                      key: 'mix',
                      title: formatMessage({
                        id: 'app.setting.mixmenu',
                        defaultMessage: 'Mixed Layout',
                      }),
                    },
                  ]}
                  onChange={(value) => changeSetting('layout', value)}
                />
              </Body>
              {settingState.layout == 'side' || settingState.layout == 'mix' ? (
                <Body
                  hashId={hashId}
                  prefixCls={baseClassName}
                  title={formatMessage({
                    id: 'app.setting.sidermenutype',
                    defaultMessage: 'Side Menu Type',
                  })}
                >
                  <BlockCheckbox
                    prefixCls={baseClassName}
                    value={siderMenuType!}
                    key="siderMenuType"
                    hashId={hashId}
                    configType="siderMenuType"
                    list={[
                      {
                        key: 'sub',
                        icon: <SubIcon />,
                        title: formatMessage({
                          id: 'app.setting.sidermenutype-sub',
                          defaultMessage: 'Classic',
                        }),
                      },
                      {
                        key: 'group',
                        icon: <GroupIcon />,
                        title: formatMessage({
                          id: 'app.setting.sidermenutype-group',
                          defaultMessage: 'Grouped',
                        }),
                      },
                    ]}
                    onChange={(value) => changeSetting('siderMenuType', value)}
                  />
                </Body>
              ) : null}
              <LayoutSetting
                prefixCls={baseClassName}
                hashId={hashId}
                settings={settingState}
                changeSetting={changeSetting}
              />
              <Divider />

              <Body
                hashId={hashId}
                prefixCls={baseClassName}
                title={formatMessage({
                  id: 'app.setting.regionalsettings',
                  defaultMessage: 'Regional Settings',
                })}
              >
                <RegionalSetting
                  hashId={hashId}
                  prefixCls={baseClassName}
                  settings={settingState}
                  changeSetting={changeSetting}
                />
              </Body>

              <Divider />

              <Body
                hashId={hashId}
                prefixCls={baseClassName}
                title={formatMessage({
                  id: 'app.setting.othersettings',
                  defaultMessage: 'Other Settings',
                })}
              >
                <List
                  className={clsx(`${baseClassName}-list`, hashId)}
                  split={false}
                  size="small"
                  renderItem={renderLayoutSettingItem}
                  dataSource={[
                    {
                      title: formatMessage({
                        id: 'app.setting.weakmode',
                        defaultMessage: 'Color Weakness Mode',
                      }),
                      action: (
                        <Switch
                          size="small"
                          className="color-weak"
                          checked={!!colorWeak}
                          onChange={(checked) => {
                            changeSetting('colorWeak', checked);
                          }}
                        />
                      ),
                    },
                  ]}
                />
              </Body>
              {hideHintAlert && hideCopyButton ? null : <Divider />}

              {hideHintAlert ? null : (
                <Alert
                  type="warning"
                  title={formatMessage({
                    id: 'app.setting.production.hint',
                    defaultMessage:
                      'This panel is for development only. Copy your settings to the configuration file before deploying.',
                  })}
                  icon={<NotificationOutlined />}
                  showIcon
                  style={{ marginBlockEnd: 16 }}
                />
              )}

              {hideCopyButton ? null : (
                <Button
                  block
                  icon={<CopyOutlined />}
                  style={{ marginBlockEnd: 24 }}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        genCopySettingJson(settingState),
                      );
                      message.success(
                        formatMessage({
                          id: 'app.setting.copyinfo',
                          defaultMessage:
                            'Settings copied. Paste them into your configuration file.',
                        }),
                      );
                    } catch {
                      // Clipboard access may be disabled by the browser.
                    }
                  }}
                >
                  {formatMessage({
                    id: 'app.setting.copy',
                    defaultMessage: 'Copy Settings',
                  })}
                </Button>
              )}
            </>
          )}
        </div>
      </Drawer>
    </>,
  );
};
