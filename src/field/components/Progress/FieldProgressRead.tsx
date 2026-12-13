import { Progress } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';
import { getProgressStatus } from './utils';

type Props = Parameters<
  ProFieldFC<
    {
      text: number | string;
      placeholder?: string;
    },
    import('antd').ProgressProps | import('antd').InputNumberProps<number>
  >
>[0] & {
  realValue: number | string;
};

export function FieldProgressRead(props: Props, ref: React.Ref<unknown>) {
  const { mode, render, realValue } = props;
  const fieldProps = props.fieldProps as
    import('antd').ProgressProps | undefined;
  const dom = (
    <Progress
      ref={ref as React.Ref<React.ComponentRef<typeof import('antd').Progress>>}
      size="small"
      style={{ minWidth: 100, maxWidth: 320 }}
      percent={realValue as number}
      steps={fieldProps?.steps}
      status={getProgressStatus(realValue as number)}
      {...fieldProps}
    />
  );
  if (render) {
    return render(realValue, { ...fieldProps, mode }, dom);
  }
  return dom;
}
