import type { RadioGroupProps } from 'antd';
import {
  objectToMap,
  proFieldParsingText,
} from '../../../utils/proFieldParsingText';
import type { ProFieldFC } from '../../types';
import type { GroupProps } from './types';

export function FieldRadioRead(
  props: Parameters<
    ProFieldFC<GroupProps, RadioGroupProps & { layout?: string }>
  >[0] & {
    optionsValueEnum: Record<string, React.ReactNode> | undefined;
  },
) {
  const { mode, render, optionsValueEnum, ...rest } = props;
  const dom = (
    <>
      {proFieldParsingText(
        rest.text,
        objectToMap(rest.valueEnum || optionsValueEnum),
      )}
    </>
  );

  if (render) {
    return render(rest.text, { ...rest.fieldProps, mode }, dom) ?? null;
  }
  return dom;
}
