import {
  objectToMap,
  proFieldParsingText,
} from '../../../utils/proFieldParsingText';
import type { ProFieldFC } from '../../types';
import type { FieldSelectProps } from '../Select';

export function FieldTreeSelectRead(
  props: Parameters<ProFieldFC<{} & FieldSelectProps>>[0] & {
    optionsValueEnum:
      import('../../../utils/typing').ProSchemaValueEnumMap | undefined;
    options: unknown[];
  },
) {
  const { mode, render, fieldProps, optionsValueEnum, options, ...rest } =
    props;
  const dom = (
    <>
      {proFieldParsingText(
        rest.text,
        objectToMap(rest.valueEnum || optionsValueEnum),
      )}
    </>
  );

  if (render) {
    return (
      render(rest.text, { ...fieldProps, mode, treeData: options }, dom) ?? null
    );
  }
  return dom;
}
