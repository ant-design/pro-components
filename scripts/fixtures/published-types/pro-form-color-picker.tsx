import { ProForm, ProFormColorPicker } from '../../../es';
import type { AggregationColor } from '../../../es/utils/antdTypes';

/**
 * #8740:ProFormColorPicker fieldProps.onChange 应兼容 antd ColorPicker 的
 * (value: AggregationColor, css: string) => void 签名。
 * 需要 CSS 字符串时使用第二个参数。
 */
export function ColorPickerOnChangeTyped() {
  return (
    <ProForm>
      <ProFormColorPicker
        name={['background', 'color']}
        label="颜色"
        fieldProps={{
          disabledAlpha: true,
          onChange: (color: AggregationColor) => {
            const hex: string = color.toHexString();
            console.log(hex);
          },
        }}
      />
      <ProFormColorPicker
        name="simple"
        label="简单用法"
        fieldProps={{
          onChange: (_color, css) => {
            const value: string = css;
            console.log(value);
          },
        }}
      />
    </ProForm>
  );
}
