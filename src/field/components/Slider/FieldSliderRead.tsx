import type { ProFieldFC } from '../../types';

export function FieldSliderRead(
  props: Parameters<
    ProFieldFC<
      { text: string },
      | import('antd/es/slider').SliderSingleProps
      | import('antd/es/slider').SliderRangeProps
    >
  >[0],
) {
  const { text, mode, render, fieldProps } = props;
  const dom = text;
  if (render) {
    return render(text, { ...fieldProps, mode }, <>{dom}</>);
  }
  return <>{dom}</>;
}
