import { FastColor } from '@ant-design/fast-color';

export const setAlpha = (baseColor: string, alpha: number) => {
  const { r, g, b } = new FastColor(baseColor).toRgb();
  // 保留原有的透明度精度和 CSS 字符串格式。
  return alpha >= 0 && alpha < 1
    ? `rgba(${r}, ${g}, ${b}, ${Math.round(alpha * 100) / 100})`
    : `rgb(${r}, ${g}, ${b})`;
};
