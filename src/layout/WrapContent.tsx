import { Layout } from 'antd';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import React, { useContext } from 'react';
import { ProProvider } from '../provider';
import { ErrorBoundary } from '../utils/components/ErrorBoundary';

const WrapContent: React.FC<{
  hasPageContainer?: number;
  isChildrenLayout?: boolean;
  prefixCls?: string;
  style?: CSSProperties;
  location?: unknown;
  contentHeight?: number | string;
  ErrorBoundary?: boolean | React.ComponentType<React.PropsWithChildren>;
  children?: React.ReactNode;
  hasHeader: boolean;
}> = (props) => {
  const { hashId } = useContext(ProProvider);
  const { style, prefixCls, children, hasPageContainer = 0 } = props;

  const contentClassName = clsx(`${prefixCls}-content`, hashId, {
    [`${prefixCls}-has-header`]: props.hasHeader,
    [`${prefixCls}-content-has-page-container`]: hasPageContainer > 0,
  });

  const ErrorComponent =
    typeof props.ErrorBoundary === 'boolean' || props.ErrorBoundary == null
      ? ErrorBoundary
      : props.ErrorBoundary;
  return props.ErrorBoundary === false ? (
    <Layout.Content
      className={contentClassName}
      style={style}
      data-testid="pro-layout-content"
    >
      {children}
    </Layout.Content>
  ) : (
    <ErrorComponent>
      <Layout.Content
        className={contentClassName}
        style={style}
        data-testid="pro-layout-content"
      >
        {children}
      </Layout.Content>
    </ErrorComponent>
  );
};

export { WrapContent };
