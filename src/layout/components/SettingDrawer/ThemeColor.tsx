import { CheckOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import { clsx } from 'clsx';
import React from 'react';

export type TagProps = {
  color: string;
  check: boolean;
  className?: string;
  onClick?: () => void;
};

const Tag: React.FC<TagProps> = React.forwardRef<HTMLDivElement, TagProps>(
  ({ color, check, ...rest }, ref) => (
    <div {...rest} style={{ backgroundColor: color }} ref={ref}>
      {check ? <CheckOutlined /> : ''}
    </div>
  ),
);

export type ThemeColorProps = {
  colorList?: {
    key: string;
    color: string;
    title?: string;
  }[];
  prefixCls: string;
  value: string;
  onChange: (color: string) => void;
  formatMessage: (data: { id: string; defaultMessage?: string }) => string;
  hashId: string;
};

const ThemeColor: React.ForwardRefRenderFunction<
  HTMLDivElement,
  ThemeColorProps
> = ({ value, colorList, onChange, prefixCls, formatMessage, hashId }) => {
  if (!colorList || colorList?.length < 1) {
    return null;
  }
  const baseClassName = `${prefixCls}-theme-color`;
  return (
    <div className={clsx(baseClassName, hashId)}>
      {colorList?.map(({ key, color, title }) => {
        if (!key) return null;
        return (
          <Tooltip
            key={color}
            title={
              title ??
              formatMessage({
                id: `app.setting.themecolor.${key}`,
                defaultMessage: key,
              })
            }
          >
            <Tag
              className={clsx(`${baseClassName}-block`, hashId)}
              color={color}
              check={value === color}
              onClick={() => onChange && onChange(color)}
            />
          </Tooltip>
        );
      })}
    </div>
  );
};

export { ThemeColor };
