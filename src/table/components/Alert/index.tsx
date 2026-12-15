import { ConfigProvider, Space } from 'antd';
import { clsx } from 'clsx';
import React, { Key, useContext } from 'react';
import type { IntlType } from '../../../provider';
import { useIntl } from '../../../provider';
import { useStyle } from './style';

export type AlertRenderType<T> =
  | ((props: {
      intl: IntlType;
      selectedRowKeys: (number | string | Key)[];
      selectedRows: T[];
      onCleanSelected: () => void;
    }) => React.ReactNode)
  | false;

export type TableAlertProps<T> = {
  selectedRowKeys: (number | string | Key)[];
  selectedRows: T[];
  alwaysShowAlert?: boolean;
  alertInfoRender?: AlertRenderType<T>;
  onCleanSelected: () => void;
  alertOptionRender?: AlertRenderType<T>;
};

const defaultAlertOptionRender = (props: {
  intl: IntlType;
  onCleanSelected: () => void;
}) => {
  const { intl, onCleanSelected } = props;
  return [
    <a onClick={onCleanSelected} key="0">
      {intl.getMessage('alert.clear', '清空')}
    </a>,
  ];
};

/** 提到模块顶层，避免每次渲染重建函数导致 memo 失效 */
const defaultAlertInfoRender: AlertRenderType<unknown> = ({
  intl,
  selectedRowKeys,
}) => (
  <Space>
    {intl.getMessage('alert.selected', '已选择')}
    {selectedRowKeys.length}
    {intl.getMessage('alert.item', '项')}&nbsp;&nbsp;
  </Space>
);

function TableAlert<T>({
  selectedRowKeys = [],
  onCleanSelected,
  alwaysShowAlert,
  selectedRows,
  alertInfoRender = defaultAlertInfoRender,
  alertOptionRender = defaultAlertOptionRender,
}: TableAlertProps<T>): React.JSX.Element | null {
  const intl = useIntl();

  const option =
    alertOptionRender &&
    alertOptionRender({
      onCleanSelected,
      selectedRowKeys,
      selectedRows,
      intl,
    });

  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const className = getPrefixCls('pro-table-alert');
  const { wrapSSR, hashId } = useStyle(className);
  if (alertInfoRender === false) {
    return null;
  }
  const dom = alertInfoRender({
    intl,
    selectedRowKeys,
    selectedRows,
    onCleanSelected,
  });

  if (dom === false || (selectedRowKeys.length < 1 && !alwaysShowAlert)) {
    return null;
  }
  return wrapSSR(
    <div className={clsx(className, hashId)}>
      <div className={clsx(`${className}-container`, hashId)}>
        <div className={clsx(`${className}-info`, hashId)}>
          <div className={clsx(`${className}-info-content`, hashId)}>{dom}</div>
          {option ? (
            <div className={clsx(`${className}-info-option`, hashId)}>
              {option}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
  );
}

export default TableAlert;
