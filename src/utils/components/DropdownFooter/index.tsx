import { Button, ConfigProvider } from 'antd';
import { clsx } from 'clsx';
import React, { useContext } from 'react';
import { useFieldIntl } from '../../../field/internal/useFieldIntl';
import { useStyle } from './style';

import type { LightFilterFooterRender } from '../../../form/typing';

type OnClick = (e?: React.MouseEvent) => void;

export type DropdownFooterProps = {
  onClear?: OnClick;
  onConfirm?: OnClick;
  clearText?: React.ReactNode;
  disabled?: boolean;
  footerRender?: LightFilterFooterRender;
  children?: React.ReactNode;
};

const DropdownFooter: React.FC<DropdownFooterProps> = (props) => {
  const intl = useFieldIntl();
  const { onClear, onConfirm, clearText, disabled, footerRender } = props;
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const prefixCls = getPrefixCls('pro-core-dropdown-footer');
  const { wrapSSR, hashId } = useStyle(prefixCls);
  if (footerRender === false) return null;
  const customFooter = footerRender?.(onConfirm, onClear);
  if (customFooter === false) return null;

  const renderDom = customFooter || [
    <Button
      key="clear"
      style={{
        visibility: onClear ? 'visible' : 'hidden',
      }}
      type="link"
      size="small"
      disabled={disabled}
      onClick={(e) => {
        if (onClear) {
          onClear(e);
        }
        e.stopPropagation();
      }}
    >
      {clearText ?? intl.getMessage('form.lightFilter.clear', '清除')}
    </Button>,
    <Button
      key="confirm"
      data-type="confirm"
      type="primary"
      size="small"
      onClick={onConfirm}
      disabled={disabled}
    >
      {intl.getMessage('form.lightFilter.confirm', '确认')}
    </Button>,
  ];

  return wrapSSR(
    <div
      className={clsx(prefixCls, hashId)}
      onClick={(e) =>
        (e.target as Element).getAttribute('data-type') !== 'confirm' &&
        e.stopPropagation()
      }
    >
      {renderDom}
    </div>,
  );
};

export { DropdownFooter };
