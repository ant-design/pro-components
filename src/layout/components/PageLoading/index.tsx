import type { SpinProps } from 'antd';
import { Spin } from 'antd';
import React from 'react';

const PageLoading: React.FC<
  SpinProps & {
    isLoading?: boolean;
    pastDelay?: boolean;
    timedOut?: boolean;
    error?: unknown;
    retry?: () => void;
  }
> = ({
  isLoading: _isLoading,
  pastDelay: _pastDelay,
  timedOut: _timedOut,
  error: _error,
  retry: _retry,
  ...reset
}) => (
  <div style={{ paddingBlockStart: 100, textAlign: 'center' }}>
    <Spin size="large" {...reset} />
  </div>
);

export { PageLoading };
