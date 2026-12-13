import { objectToMap } from '../../utils/proFieldParsingText';
import type {
  ProFieldValueEnumType,
  RequestOptionsType,
} from '../../utils/typing';

/** Convert a valueEnum to Select options without importing the Select component. */
export const proFieldParsingValueEnumToArray = (
  valueEnumParams: ProFieldValueEnumType,
): Partial<RequestOptionsType>[] => {
  const enumArray: RequestOptionsType[] = [];
  objectToMap(valueEnumParams).forEach((value, key) => {
    if (value == null) return;
    if (typeof value === 'object' && 'text' in value) {
      enumArray.push({
        text: value.text,
        value: key,
        label: value.text,
        disabled: value.disabled,
      });
      return;
    }
    enumArray.push({ text: value, value: key });
  });
  return enumArray;
};
