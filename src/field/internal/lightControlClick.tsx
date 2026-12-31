import React from 'react';

const embeddedLightControlClickEvents = new WeakSet<Event>();

const markEmbeddedLightControlClick = (e: React.MouseEvent) => {
  embeddedLightControlClickEvents.add(e.nativeEvent);
};

export function isEmbeddedLightControlClick(e?: React.MouseEvent): boolean {
  return !!e && embeddedLightControlClickEvents.has(e.nativeEvent);
}

/**
 * 包裹内嵌在 FieldLabel 中的 antd 交互控件（DatePicker / TimePicker / RangePicker /
 * Cascader / TreeSelect）：React 合成事件会沿组件树跨 Portal 冒泡回外层 FieldLabel，
 * 通过标记原生事件，避免点击弹层内「确定」/选项或控件内清除按钮后再次把弹层打开。
 */
export function wrapEmbeddedLightControl(
  node: React.ReactNode,
): React.ReactElement {
  return (
    <span
      style={{ display: 'inline-flex', alignItems: 'center' }}
      onClick={markEmbeddedLightControlClick}
    >
      {node}
    </span>
  );
}
