import { List, Switch } from 'antd';
import { clsx } from 'clsx';
import React from 'react';
import type { ProSettings } from '../../defaultSettings';
import { getFormatMessage } from './getFormatMessage';
import { renderLayoutSettingItem } from './LayoutChange';

const RegionalSetting: React.FC<{
  settings: Partial<ProSettings>;
  changeSetting: (
    key: string,
    value: string | boolean | undefined,
    hideLoading?: boolean,
  ) => void;
  hashId: string;
  prefixCls: string;
}> = ({ settings, prefixCls, changeSetting, hashId }) => {
  const formatMessage = getFormatMessage();
  const regionalSetting = {
    header: 'Header',
    footer: 'Footer',
    menu: 'Menu',
    menuHeader: 'Menu Header',
  };
  return (
    <List
      className={clsx(`${prefixCls}-list`, hashId)}
      split={false}
      renderItem={renderLayoutSettingItem}
      dataSource={Object.entries(regionalSetting).map(
        ([key, defaultMessage]) => {
          return {
            title: formatMessage({
              id: `app.setting.regionalsettings.${key}`,
              defaultMessage,
            }),
            action: (
              <Switch
                size="small"
                className={clsx(`regional-${key}`, hashId)}
                checked={
                  settings[`${key}Render` as 'headerRender'] ||
                  settings[`${key}Render` as 'headerRender'] === undefined
                }
                onChange={(checked) =>
                  changeSetting(
                    `${key}Render`,
                    checked === true ? undefined : false,
                  )
                }
              />
            ),
          };
        },
      )}
    />
  );
};

export { RegionalSetting };
