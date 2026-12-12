import { ProCard } from '@ant-design/pro-components';
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { genProCardStyle } from '../../src/card/components/Card/style';

afterEach(cleanup);

/**
 * ghost 取消 header 与内容区的 padding(对 ghost 的约定)。legacy 的 ghost 规则与
 * size-small 规则同权重,必须排在它之后,否则小尺寸会把 padding 加回来。
 */
describe('ProCard ghost 与 size="small"', () => {
  const measureBody = (ui: React.ReactElement) => {
    const { container } = render(ui);
    const body = container.querySelector('.ant-pro-card > .ant-pro-card-body')!;
    const style = getComputedStyle(body);
    return [parseFloat(style.paddingBlock), parseFloat(style.paddingInline)];
  };

  it('生成样式里 ghost 规则排在 size-small 规则之后', () => {
    // 两条规则权重相同，靠后者生效；header 的 padding 只能在这里守住
    const keys = Object.keys(
      (
        genProCardStyle({ componentCls: '.pro-card' } as any) as Record<
          string,
          any
        >
      )['.pro-card'],
    );

    expect(keys.indexOf('&&.pro-card-legacy.pro-card-ghost')).toBeGreaterThan(
      keys.indexOf('&&.pro-card-legacy.pro-card-size-small'),
    );
  });

  it('ghost + small:内容区没有 padding', () => {
    expect(measureBody(<ProCard ghost size="small" title="标题" />)).toEqual([
      0, 0,
    ]);
  });

  it('ghost + small + 可折叠:内容区没有 padding', () => {
    expect(
      measureBody(
        <ProCard ghost size="small" collapsible="header" title="标题" />,
      ),
    ).toEqual([0, 0]);
  });

  it.each([
    ['小尺寸', { size: 'small' as const }],
    ['默认尺寸', {}],
  ])('非 ghost 的%s卡片保留内容区 padding', (_name, size) => {
    const [block, inline] = measureBody(
      <ProCard boxShadow title="标题" {...size} />,
    );

    expect(block).toBeGreaterThan(0);
    expect(inline).toBeGreaterThan(0);
  });
});
