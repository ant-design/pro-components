import type { SegmentedProps } from 'antd';
import React from 'react';
import {
  objectToMap,
  proFieldParsingText,
} from '../../../utils/proFieldParsingText';
import type { ProFieldFC } from '../../types';
import type { FieldSelectProps } from '../Select';

type Props = Parameters<
  ProFieldFC<
    {
      text: string;
      emptyText?: React.ReactNode;
    } & FieldSelectProps,
    Partial<SegmentedProps>
  >
>[0] & {
  optionsValueEnum: Record<string, React.ReactNode> | undefined;
  emptyText: React.ReactNode;
};

export function FieldSegmentedRead(props: Props) {
  const {
    text,
    mode,
    render,
    fieldProps,
    emptyText,
    optionsValueEnum,
    valueEnum,
  } = props;
  const dom = (
    <>{proFieldParsingText(text, objectToMap(valueEnum || optionsValueEnum))}</>
  );

  if (render) {
    return render(text, { ...fieldProps, mode }, <>{dom}</>) ?? emptyText;
  }
  return dom;
}
