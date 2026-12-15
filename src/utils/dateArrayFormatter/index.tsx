import dayjs from 'dayjs';

type FormatType = ((dayjs: dayjs.Dayjs) => string) | string;

/**
 * 通过 format 来格式化日期，因为支持了function 所以需要单独的方法来处理
 * @param  {unknown} endText
 * @param  {FormatType} format
 * @return string
 */
const toDayjsInstance = (endText: unknown) => {
  if (dayjs.isDayjs(endText)) {
    return endText as dayjs.Dayjs;
  }
  if (
    endText != null &&
    typeof endText === 'object' &&
    'format' in endText &&
    'isValid' in endText &&
    typeof endText.format === 'function' &&
    typeof endText.isValid === 'function'
  ) {
    return endText as dayjs.Dayjs;
  }
  return dayjs(endText as dayjs.ConfigType);
};

const formatString = (endText: unknown, format: FormatType): string => {
  const d = toDayjsInstance(endText);
  if (typeof format === 'function') {
    return format(d);
  }
  return d.format(format);
};
/**
 * 格式化区域日期,如果是一个数组，会返回 start ~ end
 * @param  {unknown} value
 * @param  {FormatType | FormatType[]} format
 * returns string
 */
export const dateArrayFormatter = (
  value: unknown[],
  format:
    | FormatType
    | FormatType[]
    | {
        format: string;
        type?: 'mask';
      },
): string => {
  const [startText, endText] = Array.isArray(value) ? value : [];

  let formatFirst: FormatType;
  let formatEnd: FormatType;

  if (Array.isArray(format)) {
    formatFirst = format[0];
    formatEnd = format[1];
  } else if (typeof format === 'object' && format.type === 'mask') {
    formatFirst = format.format;
    formatEnd = format.format;
  } else {
    formatFirst = format as FormatType;
    formatEnd = format as FormatType;
  }

  // activePickerIndex for https://github.com/ant-design/ant-design/issues/22158
  const parsedStartText: string = startText
    ? formatString(startText, formatFirst)
    : '';
  const parsedEndText: string = endText ? formatString(endText, formatEnd) : '';
  const valueStr: string =
    parsedStartText && parsedEndText
      ? `${parsedStartText} ~ ${parsedEndText}`
      : '';

  return valueStr;
};
