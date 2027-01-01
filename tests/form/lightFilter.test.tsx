import {
  LightFilter,
  ProField,
  ProFormDependency,
  ProFormList,
  ProFormText,
} from '@ant-design/pro-components';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { ConfigProvider, Form } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import zhCn from 'dayjs/locale/zh-cn';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ProFormInstance } from '../../src/form';
import { dateArrayFormatter } from '../../src/utils/dateArrayFormatter';

dayjs.extend(advancedFormat);
dayjs.extend(weekOfYear);

describe('LightFilter', () => {
  it('🐛 #9166 should ignore validation rules when ignoreRules is true', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <LightFilter formRef={formRef} ignoreRules>
        <LightFilter.input
          name="requiredField"
          label="Required"
          rules={[{ required: true }]}
        />
      </LightFilter>,
    );

    await waitFor(() => expect(formRef.current).toBeTruthy());
    await expect(formRef.current?.validateFields()).resolves.toEqual({});
  });

  it(' 🪕 should not use light field label until using LightFilter field helpers', async () => {
    const { container } = render(
      <LightFilter>
        <ProFormText name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });
    expect(container.querySelector('.ant-pro-core-field-label')).toBeFalsy();
  });

  it(' 🪕 should render basic structure', async () => {
    const { container } = render(
      <LightFilter>
        <LightFilter.input name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('名称');
  });

  it(' 🪕 should support initialValues', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter
        initialValues={{
          name1: 'initial value',
        }}
        onValuesChange={onValuesChange}
      >
        <LightFilter.input name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the initial value is displayed in the field label
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('initial value');
  });

  it(' 🪕 should read label value by valuePropName from formItemProps', async () => {
    const { container } = render(
      <LightFilter initialValues={{ name1: '配置值' }}>
        <LightFilter.input
          name="name1"
          label="名称"
          formItemProps={{ valuePropName: 'textValue' }}
        />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('配置值');
  });

  it(' 🪕 should support variant', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange} variant="outlined">
        <LightFilter.input name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check if the variant class is applied
    const lightFilterContainer = container.querySelector(
      '.ant-pro-form-light-filter',
    );
    expect(lightFilterContainer).toBeTruthy();
  });

  it(' 🪕 should support placement', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange} placement="topLeft">
        <LightFilter.input name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    const lightFilterContainer = container.querySelector(
      '.ant-pro-form-light-filter',
    );
    expect(lightFilterContainer).toBeTruthy();
  });

  it(' 🪕 should support select with valueEnum', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.select
          name="name1"
          label="名称"
          valueEnum={{
            open: '未解决',
            closed: '已解决',
          }}
        />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('名称');
    expect(container.querySelectorAll('.ant-form-item-label')).toHaveLength(0);
    expect(container.textContent?.match(/名称/g)).toHaveLength(1);
  });

  it(' 🪕 should support date picker', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.date name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('名称');
  });

  it(' 🪕 should support date range picker', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.dateRange name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('名称');
  });

  it(' 🪕 should support date time picker', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.dateTime name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('名称');
  });

  it(' 🪕 should support time picker', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.time name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('名称');
  });

  it(' 🪕 should support slider', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.slider name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
    expect(fieldLabel?.textContent).toContain('名称');
  });

  it(' 🪕 should support collapse mode', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange} collapse>
        <LightFilter.input name="name1" label="名称" />
        <LightFilter.input name="name2" label="名称2" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // In collapse mode, there should be a filter icon instead of field labels
    const filterIcon = container.querySelector('.anticon-filter');
    expect(filterIcon).toBeTruthy();

    // Check that there's a dropdown label
    const dropdownLabel = container.querySelector(
      '.ant-pro-core-field-dropdown-label',
    );
    expect(dropdownLabel).toBeTruthy();
  });

  it('🐛 #9499 resets collapse fields to their initial values', async () => {
    const onValuesChange = vi.fn();
    const { container, baseElement } = render(
      <LightFilter
        collapse
        initialValues={{ name1: 'initial value' }}
        onValuesChange={onValuesChange}
      >
        <ProFormText name="name1" label="名称" />
      </LightFilter>,
    );

    fireEvent.click(
      container.querySelector('.ant-pro-core-field-dropdown-label')!,
    );
    const input = await waitFor(() => {
      const element = baseElement.querySelector<HTMLInputElement>(
        '.ant-pro-core-field-dropdown-overlay input',
      );
      expect(element).toBeTruthy();
      return element!;
    });

    fireEvent.change(input, { target: { value: 'changed value' } });
    const resetButton = await waitFor(() => {
      const element = baseElement.querySelector<HTMLButtonElement>(
        '.ant-pro-core-dropdown-footer button',
      );
      expect(element).toBeTruthy();
      return element!;
    });
    fireEvent.click(resetButton);

    await waitFor(() => {
      expect(baseElement.textContent).toContain('重置');
      expect(input.value).toBe('initial value');
      expect(onValuesChange).toHaveBeenLastCalledWith(
        { name1: 'initial value' },
        { name1: 'initial value' },
      );
    });
  });

  it('🐛 #9649 keeps the collapse popover open while typing', async () => {
    const { container, baseElement } = render(
      <LightFilter
        collapse
        popoverProps={{ classNames: { root: 'collapse-input-popover' } }}
      >
        <ProFormText label="Code" name="code" />
      </LightFilter>,
    );

    fireEvent.click(
      container.querySelector('.ant-pro-core-field-dropdown-label')!,
    );
    const input = await waitFor(() => {
      const element = baseElement.querySelector<HTMLInputElement>(
        '.collapse-input-popover input',
      );
      expect(element).toBeTruthy();
      return element;
    });

    fireEvent.change(input!, { target: { value: 'group-code' } });

    await waitFor(() => {
      const popover = baseElement.querySelector('.collapse-input-popover');
      expect(popover).toBeTruthy();
      expect(popover?.classList.contains('ant-popover-hidden')).toBe(false);
      expect(
        baseElement.querySelector<HTMLInputElement>(
          '.collapse-input-popover input',
        )?.value,
      ).toBe('group-code');
    });
  });

  it(' 🪕 should support collapse mode with collapseLabel', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter
        onValuesChange={onValuesChange}
        collapse
        collapseLabel="更多筛选"
      >
        <LightFilter.input name="name1" label="名称" />
        <LightFilter.input name="name2" label="名称2" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // In collapse mode with custom label, there should be the custom label text
    const dropdownLabel = container.querySelector(
      '.ant-pro-core-field-dropdown-label',
    );
    expect(dropdownLabel).toBeTruthy();
    expect(dropdownLabel?.textContent).toBe('更多筛选');
  });

  it(' 🪕 should support secondary field', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.input name="name1" label="名称" />
        <LightFilter.input name="name2" label="名称2" secondary />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field labels are rendered
    const fieldLabels = container.querySelectorAll('.ant-pro-core-field-label');
    expect(fieldLabels.length).toBeGreaterThan(0);
  });

  it(' 🪕 should support onValuesChange callback', async () => {
    const onValuesChange = vi.fn();

    const { container } = render(
      <LightFilter onValuesChange={onValuesChange}>
        <LightFilter.input name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
  });

  it(' 🪕 should format date range labels by default', async () => {
    const prevDayjsLocale = dayjs.locale();
    dayjs.locale('zh-cn', zhCn);
    const d = (s: string) => dayjs(s).locale('zh-cn');
    try {
      const { container } = render(
        <ConfigProvider locale={zhCN}>
          <LightFilter
            initialValues={{
              dateRange: [d('2023-01-01'), d('2023-01-03')],
              dateTimeRange: [
                d('2023-01-01 08:00:00'),
                d('2023-01-01 10:30:00'),
              ],
              weekRange: [d('2023-01-02'), d('2023-01-08')],
              quarterRange: [d('2023-01-01'), d('2023-03-31')],
              yearRange: [d('2022-01-01'), d('2023-01-01')],
            }}
          >
            <LightFilter.dateRange name="dateRange" label="日期" />
            <LightFilter.dateTimeRange name="dateTimeRange" label="日期时间" />
            <LightFilter.weekRange name="weekRange" label="周" />
            <LightFilter.quarterRange name="quarterRange" label="季度" />
            <LightFilter.yearRange name="yearRange" label="年份" />
          </LightFilter>
        </ConfigProvider>,
      );

      await waitFor(() => {
        const values = Array.from(
          container.querySelectorAll<HTMLInputElement>(
            '.ant-picker-input input',
          ),
        ).map((node) => node.value);
        expect(values).toEqual([
          '2023-01-01',
          '2023-01-03',
          '2023-01-01 08:00:00',
          '2023-01-01 10:30:00',
          '2023-1周',
          '2023-1周',
          '2023-Q1',
          '2023-Q1',
          '2022',
          '2023',
        ]);
      });

      // render 会拉取依赖里的 dayjs 插件，偶发影响全局 locale；断言前再固定一次
      dayjs.locale('zh-cn', zhCn);

      const weekLabel = dateArrayFormatter(
        [d('2023-01-02'), d('2023-01-08')],
        'gggg-wo',
      );
      const quarterLabel = dateArrayFormatter(
        [d('2023-01-01'), d('2023-03-31')],
        'YYYY-[Q]Q',
      );
      const yearLabel = dateArrayFormatter(
        [d('2022-01-01'), d('2023-01-01')],
        'YYYY',
      );
      expect(weekLabel).toBe('2023-1周 ~ 2023-1周');
      expect(quarterLabel).toBe('2023-Q1 ~ 2023-Q1');
      expect(yearLabel).toBe('2022 ~ 2023');
    } finally {
      dayjs.locale(prevDayjsLocale || 'en');
    }
  });

  it(' 🪕 should not format digitRange label as date range', async () => {
    const { container } = render(
      <LightFilter
        initialValues={{
          digitRange: [12, 34],
        }}
      >
        <LightFilter.digitRange name="digitRange" label="数字范围" />
      </LightFilter>,
    );

    await waitFor(() => {
      const fieldLabel = container.querySelector('.ant-pro-core-field-label');
      expect(fieldLabel).toBeTruthy();
      expect(fieldLabel?.textContent).toContain('数字范围');
    });

    const fieldLabelText =
      container.querySelector('.ant-pro-core-field-label')?.textContent || '';

    // If digitRange is mistakenly treated as dateRange, 12/34 would be formatted as timestamps (1970-...)
    expect(fieldLabelText).not.toContain('1970-');
    expect(fieldLabelText).toContain('12');
    expect(fieldLabelText).toContain('34');
  });

  it(' 🪕 should support onFinish callback', async () => {
    const onFinish = vi.fn();

    const { container } = render(
      <LightFilter onFinish={onFinish}>
        <LightFilter.input name="name1" label="名称" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Check that the field label is rendered
    const fieldLabel = await waitFor(() => {
      return container.querySelector('.ant-pro-core-field-label');
    });
    expect(fieldLabel).toBeTruthy();
  });

  it(' 🪕 should support footerRender', async () => {
    const onValuesChange = vi.fn();
    const footerRender = vi.fn(() => (
      <div data-testid="custom-footer">Custom Footer</div>
    ));

    const { container } = render(
      <LightFilter
        onValuesChange={onValuesChange}
        footerRender={footerRender}
        collapse
      >
        <LightFilter.input name="name1" label="名称" />
        <LightFilter.input name="name2" label="名称2" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // In collapse mode, there should be a filter icon instead of field labels
    const filterIcon = container.querySelector('.anticon-filter');
    expect(filterIcon).toBeTruthy();

    // Check that there's a dropdown label
    const dropdownLabel = container.querySelector(
      '.ant-pro-core-field-dropdown-label',
    );
    expect(dropdownLabel).toBeTruthy();
  });

  it(' 🪕 should support popoverProps.overlayClassName in collapse mode', async () => {
    const { container, baseElement } = render(
      <LightFilter
        collapse
        popoverProps={{
          classNames: { root: 'my-lightfilter-popover' },
        }}
      >
        <LightFilter.input name="name1" label="名称" />
        <LightFilter.input name="name2" label="名称2" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // Before open, overlay shouldn't exist in body
    expect(baseElement.querySelector('.my-lightfilter-popover')).toBeFalsy();

    const dropdownLabel = container.querySelector(
      '.ant-pro-core-field-dropdown-label',
    ) as HTMLElement | null;
    expect(dropdownLabel).toBeTruthy();

    fireEvent.click(dropdownLabel!);

    await waitFor(() => {
      expect(baseElement.querySelector('.my-lightfilter-popover')).toBeTruthy();
    });
  });

  it(' 🪕 should default to borderless variant', async () => {
    const { container } = render(
      <LightFilter>
        <LightFilter.input name="name" label="Name" />
      </LightFilter>,
    );

    // 等待渲染完成
    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    // LightFilter 默认应该是 borderless，所以不应该有 ant-pro-core-field-label-bordered
    // 但是这里有点棘手，因为 ProFormText 渲染的结构可能很复杂。
    // 如果我们能找到 FieldLabel 并检查它的 class 就好了。

    // 我们检查是否包含 bordered class
    const borderedLabel = container.querySelector(
      '.ant-pro-core-field-label-bordered',
    );
    expect(borderedLabel).toBeFalsy();
  });

  it(' 🪕 should support outlined variant', async () => {
    const { container } = render(
      <LightFilter variant="outlined">
        <LightFilter.input name="name" label="Name" />
      </LightFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy();
    });

    const borderedLabel = await waitFor(() =>
      container.querySelector('.ant-pro-core-field-label-outlined'),
    );
    expect(borderedLabel).toBeTruthy();
  });

  it(' 🪕 LightFilter.fieldSet renders inline editable LightFilter children inside popover without nested light wrappers', async () => {
    const onFinish = vi.fn();
    const { container, baseElement } = render(
      <LightFilter initialValues={{ person: ['张', '三'] }} onFinish={onFinish}>
        <LightFilter.fieldSet name="person" label="姓名">
          <LightFilter.input placeholder="姓" />
          <LightFilter.input placeholder="名" />
        </LightFilter.fieldSet>
      </LightFilter>,
    );

    const fieldLabel = await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-label');
      expect(el?.textContent).toContain('张,三');
      return el as HTMLElement;
    });

    fireEvent.click(fieldLabel);

    const popoverContent = await waitFor(() => {
      const content = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(content).toBeTruthy();
      return content as HTMLElement;
    });

    // 弹层内应直接渲染真实输入框，不能嵌套第二层 FieldLabel（∨ 箭头）
    expect(
      popoverContent.querySelectorAll('.ant-pro-core-field-label'),
    ).toHaveLength(0);
    const inputs = Array.from(
      popoverContent.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(inputs).toHaveLength(2);
    expect(inputs[0].value).toBe('张');
    expect(inputs[1].value).toBe('三');

    // 编辑并确认
    fireEvent.change(inputs[0], { target: { value: '李' } });
    fireEvent.change(inputs[1], { target: { value: '四' } });
    const confirmBtn = baseElement.querySelector(
      '[data-type="confirm"]',
    ) as HTMLElement;
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(onFinish).toHaveBeenLastCalledWith({ person: ['李', '四'] });
    });

    // 再次打开后点击清除，再输入不应因 null 迭代报错
    fireEvent.click(fieldLabel);
    const clearBtn = await waitFor(() => {
      const btn = baseElement.querySelector(
        '.ant-pro-core-dropdown-footer button:not([data-type="confirm"])',
      ) as HTMLElement;
      expect(btn).toBeTruthy();
      return btn;
    });
    fireEvent.click(clearBtn);
    await waitFor(() => {
      const refreshedInputs = Array.from(
        popoverContent.querySelectorAll<HTMLInputElement>('input'),
      );
      expect(refreshedInputs[0].value).toBe('');
      expect(refreshedInputs[1].value).toBe('');
    });
    const refreshedInputs = Array.from(
      popoverContent.querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.change(refreshedInputs[0], { target: { value: '王' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenLastCalledWith({ person: ['王'] });
    });
  });

  it(' 🪕 LightFilter embedded date/time pickers stay borderless without outer FieldLabel focus outline', async () => {
    const { container } = render(
      <LightFilter
        variant="outlined"
        initialValues={{
          time: '14:30:00',
          timeRange: [
            dayjs('2024-01-15 13:30:00'),
            dayjs('2024-01-15 14:30:00'),
          ],
          date: '2024-01-15',
          dateRange: ['2024-01-15', '2024-01-22'],
        }}
      >
        <LightFilter.time name="time" label="时间" />
        <LightFilter.timePickerRange name="timeRange" label="时间范围" />
        <LightFilter.date name="date" label="日期" />
        <LightFilter.dateRange name="dateRange" label="日期范围" />
      </LightFilter>,
    );

    await waitFor(() => {
      const labels = container.querySelectorAll(
        '.ant-pro-core-field-label-outlined',
      );
      expect(labels).toHaveLength(4);
    });

    const pickers = Array.from(
      container.querySelectorAll('.ant-pro-core-field-label .ant-picker'),
    );
    expect(pickers).toHaveLength(4);
    pickers.forEach((picker) => {
      expect(picker.className).toContain('ant-picker-borderless');
      expect(picker.className).not.toContain('ant-picker-outlined');
    });

    // 外层 FieldLabel 不通过 :focus-visible / :has(:focus-visible) 添加外框（避免鼠标点击出蓝框），
    // 改为仅键盘 Tab 导航时通过 -keyboard-focused 类提供内缩焦点指示；内嵌 picker 焦点环继续抑制。
    const injectedCss = Array.from(document.head.querySelectorAll('style'))
      .map((node) => node.textContent || '')
      .join('\n');
    const fieldLabelFocusOutlineRules = Array.from(
      injectedCss.matchAll(/([^{}]+)\{([^}]*)\}/g),
    ).filter(([, selector, body]) => {
      const normalizedSelector = selector.trim();
      const targetsFieldLabelRoot =
        normalizedSelector.includes('.ant-pro-core-field-label') &&
        !normalizedSelector.includes('.ant-picker') &&
        !normalizedSelector.includes('.ant-select');
      return (
        targetsFieldLabelRoot &&
        normalizedSelector.includes('focus-visible') &&
        /(?:^|;)\s*outline(?:-width|-style|-color)?\s*:(?!\s*(?:none|0)\b)/i.test(
          body,
        )
      );
    });
    expect(fieldLabelFocusOutlineRules).toHaveLength(0);
    expect(injectedCss).toMatch(
      /\.ant-pro-core-field-label\.ant-pro-core-field-label-keyboard-focused:not\(\.ant-pro-core-field-label-disabled\)\{[^}]*outline:[^;]*solid[^}]*outline-offset:\s*-/,
    );
    const pickerFocusMatch = injectedCss.match(
      /\.ant-pro-core-field-label\s+\.ant-picker\.ant-picker:not\(\.ant-picker-disabled\):has\(input:focus-visible\)[^{]*\{([^}]*)\}/,
    );
    expect(pickerFocusMatch?.[1]).toMatch(/border:\s*none/);
    expect(pickerFocusMatch?.[1]).toMatch(/box-shadow:\s*none/);
    expect(pickerFocusMatch?.[1]).toMatch(/outline:\s*none/);
  });

  it(' 🪕 secondary LightFilter.input renders directly in more-filters popover, clears cleanly, and does not clobber outside fields', async () => {
    const onFinish = vi.fn();
    const { container, baseElement } = render(
      <LightFilter
        initialValues={{ status: 'open', owner: '张三' }}
        onFinish={onFinish}
      >
        <LightFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
        <LightFilter.input name="owner" label="负责人" secondary />
      </LightFilter>,
    );

    // 1. 点开「更多筛选」：弹层内直接展示常规输入框，不再嵌套第二层 FieldLabel
    const moreTrigger = (await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-dropdown-label');
      expect(el).toBeTruthy();
      return el;
    })) as HTMLElement;
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });

    expect(overlay.querySelectorAll('.ant-pro-core-field-label')).toHaveLength(
      0,
    );
    const ownerInput = overlay.querySelector<HTMLInputElement>('input')!;
    expect(ownerInput).toBeTruthy();
    expect(ownerInput.value).toBe('张三');

    // 2. 清除负责人并点「确认」：当前筛选应变为仅剩 { status: 'open' }，不再复活「张三」
    fireEvent.change(ownerInput, { target: { value: '' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenLastCalledWith({ status: 'open' });
    });

    // 3. 在外部清除 status，再打开并确认「更多筛选」，不应把外部已清空的 status 写回 'open'
    const clearOutside = container.querySelector(
      '.ant-pro-core-field-label-close',
    ) as HTMLElement;
    fireEvent.click(clearOutside);
    await waitFor(() => {
      expect(onFinish).toHaveBeenLastCalledWith({});
    });
    fireEvent.click(moreTrigger);
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenLastCalledWith({});
    });

    // 4. 再次打开后点「重置」，仅将折叠字段恢复为初始值「张三」，不影响外部已清空的 status
    fireEvent.click(moreTrigger);
    const resetBtn = await waitFor(() => {
      const btn = baseElement.querySelector(
        '.ant-pro-core-dropdown-footer button:not([data-type="confirm"])',
      ) as HTMLElement;
      expect(btn).toBeTruthy();
      return btn;
    });
    fireEvent.click(resetBtn);
    await waitFor(() => {
      expect(ownerInput.value).toBe('张三');
      expect(onFinish).toHaveBeenLastCalledWith({ owner: '张三' });
    });
  });

  it(' 🪕 secondary collapsed edits stay isolated until confirm and discarding restores committed values', async () => {
    const onFinish = vi.fn();
    const onValuesChange = vi.fn();
    const formRef = React.createRef<ProFormInstance>();
    const { container, baseElement } = render(
      <LightFilter
        formRef={formRef}
        variant="outlined"
        initialValues={{ status: 'open', owner: '张三', meta: { tag: 'v1' } }}
        onValuesChange={onValuesChange}
        onFinish={onFinish}
      >
        <LightFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
        <LightFilter.input name="owner" label="负责人" secondary />
        <LightFilter.input name={['meta', 'tag']} label="标签" secondary />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-dropdown-label');
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const inputs = Array.from(
      overlay.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(inputs).toHaveLength(2);
    expect(inputs[0].value).toBe('张三');
    expect(inputs[1].value).toBe('v1');

    // 输入草稿时不应写入主表单，也不应触发 onValuesChange / onFinish
    fireEvent.change(inputs[0], { target: { value: '李四' } });
    fireEvent.change(inputs[1], { target: { value: 'v2' } });
    expect(inputs[0].value).toBe('李四');
    expect(inputs[1].value).toBe('v2');
    expect(onFinish).not.toHaveBeenCalled();
    expect(onValuesChange).not.toHaveBeenCalled();
    expect(formRef.current?.getFieldValue('owner')).toBe('张三');
    expect(formRef.current?.getFieldValue(['meta', 'tag'])).toBe('v1');

    // 不点确认直接点击外部关闭弹层再重新打开：草稿应被丢弃，恢复主表单已提交值
    expect(moreTrigger.className).toContain('ant-popover-open');
    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(moreTrigger.className).not.toContain('ant-popover-open');
    });
    expect(onFinish).not.toHaveBeenCalled();
    expect(onValuesChange).not.toHaveBeenCalled();

    fireEvent.click(moreTrigger);
    await waitFor(() => {
      expect(moreTrigger.className).toContain('ant-popover-open');
      expect(inputs[0].value).toBe('张三');
      expect(inputs[1].value).toBe('v1');
    });

    // 修改后点击确认，才一次性写入并提交主表单
    fireEvent.change(inputs[0], { target: { value: '王五' } });
    fireEvent.change(inputs[1], { target: { value: 'v3' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish).toHaveBeenLastCalledWith({
        status: 'open',
        owner: '王五',
        meta: { tag: 'v3' },
      });
    });
    expect(onValuesChange).toHaveBeenCalledTimes(1);
  });

  it(' 🪕 collapsed Select and DatePicker preserve full fieldProps.onChange arguments without premature submit', async () => {
    const onFinish = vi.fn();
    const selectOnChange = vi.fn();
    const dateOnChange = vi.fn();
    const { container, baseElement } = render(
      <LightFilter collapse variant="filled" onFinish={onFinish}>
        <LightFilter.select
          name="status"
          label="状态"
          options={[
            { label: '待处理', value: 'open' },
            { label: '已完成', value: 'closed' },
          ]}
          fieldProps={{ onChange: selectOnChange }}
        />
        <LightFilter.date
          name="createdAt"
          label="创建日期"
          fieldProps={{ onChange: dateOnChange }}
        />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-dropdown-label');
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });

    // 1. Select：fieldProps.onChange 应保留 (value, option) 完整参数，且确认前不提交
    const selectBox = overlay.querySelector('.ant-select') as HTMLElement;
    expect(selectBox.className).toContain('ant-select-filled');
    fireEvent.mouseDown(
      selectBox.querySelector('.ant-select-selector') || selectBox,
    );
    const closedOption = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-select-item-option[title="已完成"]',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(closedOption);

    await waitFor(() => {
      expect(selectOnChange).toHaveBeenCalledTimes(1);
    });
    expect(selectOnChange.mock.calls[0][0]).toBe('closed');
    expect(selectOnChange.mock.calls[0][1]).toMatchObject({
      label: '已完成',
      value: 'closed',
    });
    expect(onFinish).not.toHaveBeenCalled();

    // 2. DatePicker：fieldProps.onChange 应保留 (date, dateString) 完整参数，且确认前不提交
    const dateInput = overlay.querySelector(
      '.ant-picker input',
    ) as HTMLInputElement;
    fireEvent.mouseDown(dateInput);
    fireEvent.click(dateInput);
    const dateCell = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-picker-cell-in-view .ant-picker-cell-inner',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.mouseDown(dateCell);
    fireEvent.click(dateCell);

    await waitFor(() => {
      expect(dateOnChange).toHaveBeenCalledTimes(1);
    });
    expect(dayjs.isDayjs(dateOnChange.mock.calls[0][0])).toBe(true);
    const pickedDateString = dateOnChange.mock.calls[0][1];
    expect(typeof pickedDateString).toBe('string');
    expect(pickedDateString).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(onFinish).not.toHaveBeenCalled();

    // 3. 点击确认：外层提交包含转换后的日期字符串与所选状态
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish).toHaveBeenLastCalledWith({
        status: 'closed',
        createdAt: pickedDateString,
      });
    });
  });

  it(' 🪕 collapsed field-level initialValue resets cleanly alongside unnamed secondary items', async () => {
    const onFinish = vi.fn();
    const { container, baseElement } = render(
      <LightFilter collapse onFinish={onFinish}>
        <LightFilter.input name="remark" label="备注" initialValue="默认备注" />
        <ProFormText label="无名项" />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-dropdown-label');
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const remarkInput = overlay.querySelector<HTMLInputElement>('input')!;
    expect(remarkInput.value).toBe('默认备注');

    // 修改后点重置，应恢复字段自身的 initialValue
    fireEvent.change(remarkInput, { target: { value: '临时内容' } });
    const resetBtn = baseElement.querySelector(
      '.ant-pro-core-dropdown-footer button:not([data-type="confirm"])',
    ) as HTMLElement;
    fireEvent.click(resetBtn);
    await waitFor(() => {
      expect(remarkInput.value).toBe('默认备注');
      expect(onFinish).toHaveBeenLastCalledWith({ remark: '默认备注' });
    });
  });

  it(' 🪕 collapsed required rules block confirm until valid while ignoreRules allows confirm', async () => {
    const onFinish = vi.fn();
    const { container, baseElement, unmount } = render(
      <LightFilter collapse onFinish={onFinish}>
        <LightFilter.input
          name="code"
          label="编码"
          rules={[{ required: true, message: '请输入编码' }]}
        />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });

    // 空值点击确认应被必填校验拦截，弹层保持打开且不提交
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(overlay.textContent).toContain('请输入编码');
    });
    expect(onFinish).not.toHaveBeenCalled();
    expect(moreTrigger.className).toContain('ant-popover-open');

    // 填入合法值后确认，应关闭弹层并提交
    const codeInput = overlay.querySelector<HTMLInputElement>('input')!;
    fireEvent.change(codeInput, { target: { value: 'A-01' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish).toHaveBeenLastCalledWith({ code: 'A-01' });
      expect(moreTrigger.className).not.toContain('ant-popover-open');
    });

    unmount();

    // 开启 ignoreRules 时应忽略必填校验，允许空值确认
    const onFinishIgnore = vi.fn();
    const ignored = render(
      <LightFilter collapse ignoreRules onFinish={onFinishIgnore}>
        <LightFilter.input
          name="code"
          label="编码"
          rules={[{ required: true, message: '请输入编码' }]}
        />
      </LightFilter>,
    );
    const ignoreTrigger = await waitFor(() => {
      const el = ignored.container.querySelector(
        '.ant-pro-core-field-dropdown-label',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(ignoreTrigger);
    await waitFor(() => {
      expect(
        ignored.baseElement.querySelector('[data-type="confirm"]'),
      ).toBeTruthy();
    });
    fireEvent.click(
      ignored.baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinishIgnore).toHaveBeenCalledTimes(1);
      expect(onFinishIgnore).toHaveBeenLastCalledWith({});
    });
  });

  it(' 🪕 collapsed ProFormDependency does not treat dependency list as nested path and syncs inner fields', async () => {
    const SecondaryDependency =
      ProFormDependency as unknown as React.ComponentType<{
        name: string[];
        secondary?: boolean;
        children: (values: Record<string, unknown>) => React.ReactNode;
      }>;
    // 场景 A：外部字段 a 为字符串 + 折叠区 ProFormDependency name={['a', 'b']}
    const onFinishOutside = vi.fn();
    const outsideRender = render(
      <LightFilter initialValues={{ a: 'x' }} onFinish={onFinishOutside}>
        <LightFilter.input name="a" label="字段A" />
        <SecondaryDependency name={['a', 'b']} secondary>
          {({ a }) => <span data-testid="dep-outside">{String(a ?? '')}</span>}
        </SecondaryDependency>
      </LightFilter>,
    );

    const outsideMoreTrigger = await waitFor(() => {
      const triggers = outsideRender.container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(outsideMoreTrigger);
    await waitFor(() => {
      expect(
        outsideRender.baseElement.querySelector('[data-testid="dep-outside"]')
          ?.textContent,
      ).toBe('x');
    });
    fireEvent.click(
      outsideRender.baseElement.querySelector(
        '[data-type="confirm"]',
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinishOutside).toHaveBeenCalledTimes(1);
      expect(onFinishOutside).toHaveBeenLastCalledWith({ a: 'x' });
    });
    outsideRender.unmount();

    // 场景 B：折叠区字段 a + ProFormDependency name={['a', 'b']} 渲染动态子字段 extra
    const onFinishCollapse = vi.fn();
    const { container, baseElement } = render(
      <LightFilter collapse onFinish={onFinishCollapse}>
        <LightFilter.input name="a" label="字段A" />
        <ProFormDependency name={['a', 'b']}>
          {({ a }) =>
            a === 'x' ? <ProFormText name="extra" label="动态字段" /> : null
          }
        </ProFormDependency>
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const inputA = overlay.querySelector<HTMLInputElement>('input')!;

    // 输入草稿并触发展示动态字段，然后直接关闭丢弃草稿
    fireEvent.change(inputA, { target: { value: 'x' } });
    const extraInputDraft = await waitFor(() => {
      const inputs = overlay.querySelectorAll<HTMLInputElement>('input');
      expect(inputs).toHaveLength(2);
      return inputs[1];
    });
    fireEvent.change(extraInputDraft, { target: { value: 'draft-extra' } });
    expect(onFinishCollapse).not.toHaveBeenCalled();

    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(moreTrigger.className).not.toContain('ant-popover-open');
    });
    fireEvent.click(moreTrigger);
    await waitFor(() => {
      expect(inputA.value).toBe('');
      expect(overlay.querySelectorAll('input')).toHaveLength(1);
    });

    // 重新输入并确认，应保留字符串 a 并提交动态字段 extra
    fireEvent.change(inputA, { target: { value: 'x' } });
    const extraInput = await waitFor(() => {
      const inputs = overlay.querySelectorAll<HTMLInputElement>('input');
      expect(inputs).toHaveLength(2);
      return inputs[1];
    });
    expect(extraInput.value).toBe('');
    fireEvent.change(extraInput, { target: { value: 'hello' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinishCollapse).toHaveBeenCalledTimes(1);
      expect(onFinishCollapse).toHaveBeenLastCalledWith({
        a: 'x',
        extra: 'hello',
      });
    });

    // 再次打开修改 a 让 extra 卸载并确认，onFinish 不应残留已卸载的 extra
    fireEvent.click(moreTrigger);
    await waitFor(() => {
      expect(overlay.querySelectorAll('input')).toHaveLength(2);
    });
    fireEvent.change(inputA, { target: { value: 'y' } });
    await waitFor(() => {
      expect(overlay.querySelectorAll('input')).toHaveLength(1);
    });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinishCollapse).toHaveBeenLastCalledWith({ a: 'y' });
    });
  });

  it(' 🪕 unnamed wrapper fields inside collapse submit on confirm, discard on dismiss, and reset cleanly', async () => {
    const UnnamedWrapper: React.FC = () => (
      <ProFormText name="wrapped" label="包装字段" initialValue="初始包装" />
    );
    const onFinish = vi.fn();
    const { container, baseElement } = render(
      <LightFilter collapse onFinish={onFinish}>
        <UnnamedWrapper />
        <div>
          <ProFormText name="divNested" label="容器字段" />
        </div>
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const inputs = overlay.querySelectorAll<HTMLInputElement>('input');
    expect(inputs).toHaveLength(2);
    expect(inputs[0].value).toBe('初始包装');
    expect(inputs[1].value).toBe('');

    // 输入草稿并点外部关闭再重开：草稿应被丢弃
    fireEvent.change(inputs[0], { target: { value: '未提交包装' } });
    fireEvent.change(inputs[1], { target: { value: '未提交容器' } });
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(moreTrigger.className).not.toContain('ant-popover-open');
    });
    fireEvent.click(moreTrigger);
    await waitFor(() => {
      expect(inputs[0].value).toBe('初始包装');
      expect(inputs[1].value).toBe('');
    });

    // 修改后确认：外层 onFinish 应收到未命名子组件内的所有字段
    fireEvent.change(inputs[0], { target: { value: '已确认包装' } });
    fireEvent.change(inputs[1], { target: { value: '已确认容器' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish).toHaveBeenLastCalledWith({
        wrapped: '已确认包装',
        divNested: '已确认容器',
      });
    });

    // 重开后点重置：恢复包装字段自身 initialValue 并清空无初始值字段
    fireEvent.click(moreTrigger);
    const resetBtn = await waitFor(() => {
      const btn = baseElement.querySelector(
        '.ant-pro-core-dropdown-footer button:not([data-type="confirm"])',
      );
      expect(btn).toBeTruthy();
      return btn as HTMLElement;
    });
    fireEvent.click(resetBtn);
    await waitFor(() => {
      expect(inputs[0].value).toBe('初始包装');
      expect(inputs[1].value).toBe('');
      expect(onFinish).toHaveBeenLastCalledWith({ wrapped: '初始包装' });
    });
  });

  it(' 🪕 array-index collapsed path preserves sibling outside fields on confirm and reset', async () => {
    const onFinish = vi.fn();
    const { container, baseElement } = render(
      <LightFilter
        initialValues={{ rows: [{ primary: 'keep', secondary: 'old' }] }}
        onFinish={onFinish}
      >
        <LightFilter.input name={['rows', 0, 'primary']} label="主列" />
        <LightFilter.input
          name={['rows', 0, 'secondary']}
          label="次列"
          secondary
        />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const secondaryInput = overlay.querySelector<HTMLInputElement>('input')!;
    expect(secondaryInput.value).toBe('old');

    // 确认更新数组叶子字段，不能覆盖同数组中的外部兄弟字段 primary
    fireEvent.change(secondaryInput, { target: { value: 'updated' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenLastCalledWith({
        rows: [{ primary: 'keep', secondary: 'updated' }],
      });
    });

    // 重置折叠数组叶子字段，同样必须保留外部兄弟字段 primary
    fireEvent.click(moreTrigger);
    const resetBtn = await waitFor(() => {
      const btn = baseElement.querySelector(
        '.ant-pro-core-dropdown-footer button:not([data-type="confirm"])',
      );
      expect(btn).toBeTruthy();
      return btn as HTMLElement;
    });
    fireEvent.click(resetBtn);
    await waitFor(() => {
      expect(secondaryInput.value).toBe('old');
      expect(onFinish).toHaveBeenLastCalledWith({
        rows: [{ primary: 'keep', secondary: 'old' }],
      });
    });
  });

  it(' 🪕 collapsed ProFormList copies live draft values and does not recreate rows on reopen or reset', async () => {
    // 1. 行复制应读取草稿表单的实时值（而非外层旧值）
    const onFinishCopy = vi.fn();
    const copyRender = render(
      <LightFilter
        collapse
        initialValues={{ users: [{ name: 'old' }] }}
        onFinish={onFinishCopy}
      >
        <ProFormList name="users">
          <ProFormText name="name" />
        </ProFormList>
      </LightFilter>,
    );

    const copyTrigger = await waitFor(() => {
      const el = copyRender.container.querySelector(
        '.ant-pro-core-field-dropdown-label',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(copyTrigger);

    const copyOverlay = await waitFor(() => {
      const el = copyRender.baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const firstInput = copyOverlay.querySelector<HTMLInputElement>('input')!;
    expect(firstInput.value).toBe('old');
    fireEvent.change(firstInput, { target: { value: 'new' } });

    const copyBtn = copyOverlay.querySelector('.action-copy') as HTMLElement;
    expect(copyBtn).toBeTruthy();
    fireEvent.click(copyBtn);

    await waitFor(() => {
      const inputs = Array.from(
        copyOverlay.querySelectorAll<HTMLInputElement>('input'),
      );
      expect(inputs).toHaveLength(2);
      expect(inputs.map((i) => i.value)).toEqual(['new', 'new']);
    });

    fireEvent.click(
      copyRender.baseElement.querySelector(
        '[data-type="confirm"]',
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinishCopy).toHaveBeenLastCalledWith({
        users: [{ name: 'new' }, { name: 'new' }],
      });
    });
    copyRender.unmount();

    // 2. 新增行后直接关闭重开或重置，均不能用后代路径把空行复活
    const onFinishReset = vi.fn();
    const { container, baseElement } = render(
      <LightFilter collapse onFinish={onFinishReset}>
        <ProFormList name="users">
          <ProFormText name="name" />
        </ProFormList>
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-dropdown-label');
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });

    const addBtn = overlay.querySelector(
      '.ant-pro-form-list-creator-button-bottom',
    ) as HTMLElement;
    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(overlay.querySelectorAll('input')).toHaveLength(1);
    });

    // 关闭不确认再重开：未确认的新行应被移除
    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(moreTrigger.className).not.toContain('ant-popover-open');
    });
    fireEvent.click(moreTrigger);
    await waitFor(() => {
      expect(overlay.querySelectorAll('input')).toHaveLength(0);
    });

    // 再次新增行后点击重置：不能残留空行，提交也不应包含 { users: [{}] }
    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(overlay.querySelectorAll('input')).toHaveLength(1);
    });
    const resetBtn = baseElement.querySelector(
      '.ant-pro-core-dropdown-footer button:not([data-type="confirm"])',
    ) as HTMLElement;
    fireEvent.click(resetBtn);
    await waitFor(() => {
      expect(overlay.querySelectorAll('input')).toHaveLength(0);
      expect(onFinishReset).toHaveBeenLastCalledWith({});
    });
  });

  it(' 🪕 collapsed ProFormDependency preserves transform, late-mounted initialValues, post-reset unmount, and live outer updates', async () => {
    const SecondaryDependency =
      ProFormDependency as unknown as React.ComponentType<{
        name: string[];
        secondary?: boolean;
        children: (values: Record<string, unknown>) => React.ReactNode;
      }>;

    // 1. 折叠字段配置 transform 时，依赖回调应收到转换后的值；晚挂载动态字段保留外层 initialValues
    const onFinishLate = vi.fn();
    const lateRender = render(
      <LightFilter
        collapse
        initialValues={{ a: '', extra: 'server' }}
        onFinish={onFinishLate}
      >
        <LightFilter.input
          name="a"
          label="字段A"
          convertValue={(value: string) =>
            typeof value === 'string' ? value.trim() : value
          }
          transform={(value: string) => ({ a: `T${value}` })}
        />
        <ProFormDependency name={['a']}>
          {({ a }) => (
            <>
              <span data-testid="dep-transformed">{String(a ?? '')}</span>
              {a === 'Tx' ? <ProFormText name="extra" label="额外" /> : null}
            </>
          )}
        </ProFormDependency>
      </LightFilter>,
    );

    const lateTrigger = await waitFor(() => {
      const el = lateRender.container.querySelector(
        '.ant-pro-core-field-dropdown-label',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(lateTrigger);

    const lateOverlay = await waitFor(() => {
      const el = lateRender.baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const inputA = lateOverlay.querySelector<HTMLInputElement>('input')!;
    fireEvent.change(inputA, { target: { value: 'x' } });

    await waitFor(() => {
      expect(
        lateOverlay.querySelector('[data-testid="dep-transformed"]')
          ?.textContent,
      ).toBe('Tx');
      const inputs = lateOverlay.querySelectorAll<HTMLInputElement>('input');
      expect(inputs).toHaveLength(2);
      expect(inputs[1].value).toBe('server');
    });

    fireEvent.click(
      lateRender.baseElement.querySelector(
        '[data-type="confirm"]',
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinishLate).toHaveBeenLastCalledWith({
        a: 'Tx',
        extra: 'server',
      });
    });
    lateRender.unmount();

    // 2. 重置导致条件字段卸载时，必须等卸载完成后再收集活动路径，避免提交已卸载字段
    const onFinishReset = vi.fn();
    const resetRender = render(
      <LightFilter collapse initialValues={{ t: '' }} onFinish={onFinishReset}>
        <LightFilter.input name="t" label="触发" />
        <ProFormDependency name={['t']}>
          {({ t }) =>
            t === 'a' ? (
              <ProFormText name="d" label="条件字段" initialValue="dv" />
            ) : null
          }
        </ProFormDependency>
      </LightFilter>,
    );

    const resetTrigger = await waitFor(() => {
      const el = resetRender.container.querySelector(
        '.ant-pro-core-field-dropdown-label',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(resetTrigger);
    const resetOverlay = await waitFor(() => {
      const el = resetRender.baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const tInput = resetOverlay.querySelector<HTMLInputElement>('input')!;
    fireEvent.change(tInput, { target: { value: 'a' } });
    await waitFor(() => {
      expect(resetOverlay.querySelectorAll('input')).toHaveLength(2);
    });
    fireEvent.click(
      resetRender.baseElement.querySelector(
        '[data-type="confirm"]',
      ) as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinishReset).toHaveBeenLastCalledWith({ t: 'a', d: 'dv' });
    });

    fireEvent.click(resetTrigger);
    await waitFor(() => {
      expect(resetOverlay.querySelectorAll('input')).toHaveLength(2);
    });
    const resetBtn = resetRender.baseElement.querySelector(
      '.ant-pro-core-dropdown-footer button:not([data-type="confirm"])',
    ) as HTMLElement;
    fireEvent.click(resetBtn);
    await waitFor(() => {
      expect(resetOverlay.querySelectorAll('input')).toHaveLength(1);
      expect(onFinishReset).toHaveBeenLastCalledWith({});
    });
    resetRender.unmount();

    // 3. 弹层展开期间外层通过 formRef 更新外部依赖字段时，依赖内容立即更新且不覆盖未确认草稿
    const formRef = React.createRef<ProFormInstance>();
    const liveRender = render(
      <LightFilter
        formRef={formRef}
        initialValues={{ ext: 'one', draft: 'init' }}
      >
        <LightFilter.input name="ext" label="外部" />
        <LightFilter.input name="draft" label="草稿" secondary />
        <SecondaryDependency name={['ext']} secondary>
          {({ ext }) => (
            <span data-testid="dep-ext-live">{String(ext ?? '')}</span>
          )}
        </SecondaryDependency>
      </LightFilter>,
    );

    const liveTrigger = await waitFor(() => {
      const triggers = liveRender.container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(liveTrigger);

    const liveOverlay = await waitFor(() => {
      const el = liveRender.baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const draftInput = liveOverlay.querySelector<HTMLInputElement>('input')!;
    fireEvent.change(draftInput, { target: { value: 'editing' } });
    expect(
      liveOverlay.querySelector('[data-testid="dep-ext-live"]')?.textContent,
    ).toBe('one');

    act(() => {
      formRef.current?.setFieldValue('ext', 'two');
    });
    await waitFor(() => {
      expect(
        liveOverlay.querySelector('[data-testid="dep-ext-live"]')?.textContent,
      ).toBe('two');
    });
    expect(draftInput.value).toBe('editing');
  });

  it(' 🪕 stale async confirm validation does not commit or close a reopened popover session', async () => {
    let resolveValidator: (() => void) | undefined;
    const onFinish = vi.fn();
    const { container, baseElement } = render(
      <LightFilter collapse onFinish={onFinish}>
        <LightFilter.input
          name="a"
          label="异步字段"
          validateTrigger={[]}
          rules={[
            {
              validator: () =>
                new Promise<void>((resolve) => {
                  resolveValidator = resolve;
                }),
            },
          ]}
        />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-dropdown-label');
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const input = overlay.querySelector<HTMLInputElement>('input')!;
    fireEvent.change(input, { target: { value: 'first' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(resolveValidator).toBeDefined();
    });

    // 校验尚未完成前关闭并重新打开弹层，输入新草稿但不确认
    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(moreTrigger.className).not.toContain('ant-popover-open');
    });
    fireEvent.click(moreTrigger);
    await waitFor(() => {
      expect(moreTrigger.className).toContain('ant-popover-open');
    });
    fireEvent.change(input, { target: { value: 'unconfirmed' } });

    // 旧校验此时完成：不得提交新会话的草稿，也不得关闭当前弹层
    await act(async () => {
      resolveValidator?.();
      await Promise.resolve();
    });

    expect(onFinish).not.toHaveBeenCalled();
    expect(moreTrigger.className).toContain('ant-popover-open');
  });

  it(' 🪕 parent-path dependency, convertValue entity, and format getters merge outer siblings with live drafts', async () => {
    const SecondaryDependency =
      ProFormDependency as unknown as React.ComponentType<{
        name: string[];
        secondary?: boolean;
        children: (
          values: Record<string, unknown>,
          form: ProFormInstance,
        ) => React.ReactNode;
      }>;

    const { container, baseElement } = render(
      <LightFilter
        initialValues={{
          user: { primary: 'keep', secondary: 'old' },
          outsideTag: 'extVal',
          aliasSource: 'oldAlias',
        }}
      >
        <LightFilter.input name={['user', 'primary']} label="主名" />
        <LightFilter.input name="outsideTag" label="外部标签" />
        <LightFilter.input
          name={['user', 'secondary']}
          label="次名"
          secondary
          convertValue={(val: string, _name: unknown, entity: unknown) => {
            const user = (entity as { user?: { primary?: string } })?.user;
            return `${user?.primary ?? 'missing'}:${val ?? ''}`;
          }}
        />
        <LightFilter.input
          name="aliasSource"
          label="别名源"
          secondary
          transform={(val: string) => (val ? { renamedAlias: val } : {})}
        />
        <SecondaryDependency name={['user']} secondary>
          {(values, form) => {
            const user = values.user as
              { primary?: string; secondary?: string } | undefined;
            const allFormatted = form.getFieldsFormatValue?.() as {
              user?: { primary?: string; secondary?: string };
              outsideTag?: string;
              renamedAlias?: string;
            };
            const secondaryFormatted = form.getFieldFormatValue?.([
              'user',
              'secondary',
            ]);
            const outsideFormatted = form.getFieldFormatValue?.(['outsideTag']);
            const rawOutside = form.getFieldValue?.('outsideTag');
            const rawPicked = form.getFieldsValue?.([
              'outsideTag',
              ['user', 'secondary'],
            ]) as {
              outsideTag?: string;
              user?: { secondary?: string };
            };
            const touchedOnly = form.getFieldsValue?.(
              ['outsideTag', ['user', 'secondary']],
              (meta) => Boolean(meta?.touched),
            ) as {
              outsideTag?: string;
              user?: { secondary?: string };
            };
            return (
              <div data-testid="merged-dep">
                <span data-testid="dep-user">
                  {`${user?.primary ?? ''}|${user?.secondary ?? ''}`}
                </span>
                <span data-testid="dep-all">
                  {`${allFormatted?.user?.primary ?? ''}|${allFormatted?.user?.secondary ?? ''}|${allFormatted?.outsideTag ?? ''}|${allFormatted?.renamedAlias ?? ''}`}
                </span>
                <span data-testid="dep-single">
                  {`${String(secondaryFormatted ?? '')}|${String(outsideFormatted ?? '')}`}
                </span>
                <span data-testid="dep-raw">
                  {`${String(rawOutside ?? '')}|${rawPicked?.outsideTag ?? ''}|${rawPicked?.user?.secondary ?? ''}`}
                </span>
                <span data-testid="dep-touched">
                  {`${touchedOnly?.outsideTag ?? ''}|${touchedOnly?.user?.secondary ?? ''}`}
                </span>
              </div>
            );
          }}
        </SecondaryDependency>
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });

    // convertValue 收到的 entity 应同时包含外显 user.primary 和折叠 user.secondary
    const inputs = overlay.querySelectorAll<HTMLInputElement>('input');
    const secondaryInput = inputs[0];
    const aliasInput = inputs[1];
    expect(secondaryInput.value).toBe('keep:old');
    expect(overlay.querySelector('[data-testid="dep-user"]')?.textContent).toBe(
      'keep|old',
    );
    expect(overlay.querySelector('[data-testid="dep-all"]')?.textContent).toBe(
      'keep|old|extVal|oldAlias',
    );
    expect(
      overlay.querySelector('[data-testid="dep-single"]')?.textContent,
    ).toBe('old|extVal');
    expect(overlay.querySelector('[data-testid="dep-raw"]')?.textContent).toBe(
      'extVal|extVal|old',
    );
    expect(
      overlay.querySelector('[data-testid="dep-touched"]')?.textContent,
    ).toBe('|');

    // 编辑折叠子字段并清空重命名 transform 字段后，不应残留外层旧 renamedAlias，
    // 且 ProFormDependency 回调中的 raw getFieldValue / getFieldsValue(nameList) 同步反映外显+草稿值
    fireEvent.change(aliasInput, { target: { value: '' } });
    fireEvent.change(secondaryInput, { target: { value: 'new' } });
    await waitFor(() => {
      expect(
        overlay.querySelector('[data-testid="dep-user"]')?.textContent,
      ).toBe('keep|new');
      expect(
        overlay.querySelector('[data-testid="dep-all"]')?.textContent,
      ).toBe('keep|new|extVal|');
      expect(
        overlay.querySelector('[data-testid="dep-single"]')?.textContent,
      ).toBe('new|extVal');
      expect(
        overlay.querySelector('[data-testid="dep-raw"]')?.textContent,
      ).toBe('extVal|extVal|new');
      expect(
        overlay.querySelector('[data-testid="dep-touched"]')?.textContent,
      ).toBe('|new');
    });
  });

  it(' 🪕 editing a validateTrigger=[] field during pending async validation cancels stale confirm', async () => {
    let resolveGood: (() => void) | undefined;
    const onFinish = vi.fn();
    const { container, baseElement } = render(
      <LightFilter collapse onFinish={onFinish}>
        <LightFilter.input
          name="a"
          label="异步规则"
          validateTrigger={[]}
          rules={[
            {
              validator: (_rule: unknown, value: unknown) => {
                if (value === 'bad') {
                  return Promise.reject(new Error('非法值'));
                }
                return new Promise<void>((resolve) => {
                  resolveGood = resolve;
                });
              },
            },
          ]}
        />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const el = container.querySelector('.ant-pro-core-field-dropdown-label');
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const input = overlay.querySelector<HTMLInputElement>('input')!;

    // 输入 good 点击确认，异步校验等待期间把值改成 bad（validateTrigger=[] 不会重跑校验）
    fireEvent.change(input, { target: { value: 'good' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(resolveGood).toBeDefined();
    });

    fireEvent.change(input, { target: { value: 'bad' } });
    await act(async () => {
      resolveGood?.();
      await Promise.resolve();
    });

    // 旧校验虽然通过，但草稿版本已变化：不能写回未校验的 bad，也不能关闭弹层
    expect(onFinish).not.toHaveBeenCalled();
    expect(moreTrigger.className).toContain('ant-popover-open');

    // 再次点击确认，应触发新校验并拒绝 bad
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(overlay.textContent).toContain('非法值');
    });
    expect(onFinish).not.toHaveBeenCalled();
  });

  it(' 🪕 outer dependency mounting a new required field during pending async validation aborts stale confirm', async () => {
    let resolveAsync: (() => void) | undefined;
    const onFinish = vi.fn();
    const formRef = React.createRef<ProFormInstance>();
    const SecondaryDependency =
      ProFormDependency as unknown as React.ComponentType<{
        name: string[];
        secondary?: boolean;
        children: (values: Record<string, unknown>) => React.ReactNode;
      }>;

    const { container, baseElement } = render(
      <LightFilter
        formRef={formRef}
        initialValues={{ mode: 'basic' }}
        onFinish={onFinish}
      >
        <LightFilter.input name="mode" label="模式" />
        <LightFilter.input
          name="asyncField"
          label="异步项"
          secondary
          rules={[
            {
              validator: () =>
                new Promise<void>((resolve) => {
                  resolveAsync = resolve;
                }),
            },
          ]}
        />
        <SecondaryDependency name={['mode']} secondary>
          {({ mode }) =>
            mode === 'strict' ? (
              <ProFormText
                name="requiredExtra"
                label="新增必填"
                rules={[{ required: true, message: '新增项必填' }]}
              />
            ) : null
          }
        </SecondaryDependency>
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });

    // 点击确认启动 asyncField 的异步校验
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(resolveAsync).toBeDefined();
    });

    // 校验等待期间外层依赖变更，在折叠区新挂载一个空的必填字段 requiredExtra
    act(() => {
      formRef.current?.setFieldValue('mode', 'strict');
    });
    await waitFor(() => {
      expect(overlay.querySelectorAll('input').length).toBe(2);
    });

    // 旧异步校验通过时，因外层依赖和已注册字段集合均已变化，必须放弃本次确认
    await act(async () => {
      resolveAsync?.();
      await Promise.resolve();
    });

    expect(onFinish).not.toHaveBeenCalled();
    expect(moreTrigger.className).toContain('ant-popover-open');

    // 再次点击确认，会校验新挂载的 requiredExtra 并展示必填错误
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(overlay.textContent).toContain('新增项必填');
    });
    expect(onFinish).not.toHaveBeenCalled();
  });

  it(' 🪕 functional rules on collapsed fields read committed outer fields while keeping draft isolated', async () => {
    const onFinish = vi.fn();
    const onValuesChange = vi.fn();
    const formRef = React.createRef<ProFormInstance>();

    const { container, baseElement } = render(
      <LightFilter
        formRef={formRef}
        initialValues={{ start: '10', end: '5', note: 'draftNote' }}
        onFinish={onFinish}
        onValuesChange={onValuesChange}
      >
        <LightFilter.input name="start" label="开始值" />
        <LightFilter.input name="note" label="备注" secondary />
        <LightFilter.input
          name="end"
          label="结束值"
          secondary
          rules={[
            ({
              getFieldValue,
              getFieldsValue,
            }: Pick<ProFormInstance, 'getFieldValue' | 'getFieldsValue'>) => ({
              validator: (_rule: unknown, value: unknown) => {
                const startVal = Number(getFieldValue('start'));
                const picked = getFieldsValue(['start', 'note']) as {
                  start?: string;
                  note?: string;
                };
                if (picked.start !== getFieldValue('start') || !picked.note) {
                  return Promise.reject(new Error('上下文取值异常'));
                }
                if (Number(value) < startVal) {
                  return Promise.reject(new Error('结束值不能小于开始值'));
                }
                return Promise.resolve();
              },
            }),
          ]}
        />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    const inputs = overlay.querySelectorAll<HTMLInputElement>('input');
    const noteInput = inputs[0];
    const endInput = inputs[1];

    // 初始 start=10、end=5：函数式规则应读到外显 start=10 并拒绝确认
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(overlay.textContent).toContain('结束值不能小于开始值');
    });
    expect(onFinish).not.toHaveBeenCalled();
    expect(moreTrigger.className).toContain('ant-popover-open');

    // 修改草稿 note 和 end=15：确认前草稿必须保持隔离
    fireEvent.change(noteInput, { target: { value: 'updatedNote' } });
    fireEvent.change(endInput, { target: { value: '15' } });
    expect(onFinish).not.toHaveBeenCalled();

    // 弹层打开期间外层 start 更新为 20：函数式规则应立即读到最新外显 start=20 并拒绝 end=15
    act(() => {
      formRef.current?.setFieldValue('start', '20');
    });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(overlay.textContent).toContain('结束值不能小于开始值');
    });
    expect(onFinish).not.toHaveBeenCalled();

    // 修改 end=25 并确认：校验通过，且仅写回折叠字段，外显 start 不进入 onValuesChange 的 changedValues
    fireEvent.change(endInput, { target: { value: '25' } });
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish).toHaveBeenLastCalledWith({
        start: '20',
        note: 'updatedNote',
        end: '25',
      });
    });
    const lastChanged = onValuesChange.mock.calls.at(-1)?.[0] as Record<
      string,
      unknown
    >;
    expect(lastChanged).toEqual({ note: 'updatedNote', end: '25' });
    expect(Object.prototype.hasOwnProperty.call(lastChanged, 'start')).toBe(
      false,
    );
  });

  it(' 🪕 Form.useWatch inside collapsed popover preserves outer fields across draft edits and outer updates', async () => {
    const onFinish = vi.fn();
    const onValuesChange = vi.fn();
    const formRef = React.createRef<ProFormInstance>();

    const WatchBridgeProbe: React.FC<{ secondary?: boolean }> = () => {
      const form = Form.useFormInstance();
      const watchedStart = Form.useWatch('start', form);
      const watchedNote = Form.useWatch('note', form);
      return (
        <div data-testid="watch-probe">
          {`${String(watchedStart ?? '')}|${String(watchedNote ?? '')}`}
        </div>
      );
    };

    const { container, baseElement } = render(
      <LightFilter
        formRef={formRef}
        initialValues={{ start: '10', note: '' }}
        onFinish={onFinish}
        onValuesChange={onValuesChange}
      >
        <LightFilter.input name="start" label="开始值" />
        <LightFilter.input name="note" label="备注" secondary />
        <WatchBridgeProbe secondary />
      </LightFilter>,
    );

    const moreTrigger = await waitFor(() => {
      const triggers = container.querySelectorAll(
        '.ant-pro-core-field-dropdown-label',
      );
      const el = triggers[triggers.length - 1];
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.click(moreTrigger);

    const overlay = await waitFor(() => {
      const el = baseElement.querySelector(
        '.ant-pro-core-field-dropdown-content',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });

    await waitFor(() => {
      expect(
        overlay.querySelector('[data-testid="watch-probe"]')?.textContent,
      ).toBe('10|');
    });

    // 编辑折叠字段 note：useWatch('start', form) 仍须保持 '10'（不能跌回 undefined），且不触发主表单提交
    const noteInput = overlay.querySelector<HTMLInputElement>('input')!;
    fireEvent.change(noteInput, { target: { value: 'draftNote' } });
    await waitFor(() => {
      expect(
        overlay.querySelector('[data-testid="watch-probe"]')?.textContent,
      ).toBe('10|draftNote');
    });
    expect(onFinish).not.toHaveBeenCalled();

    // 外层 start 更新为 '20'：useWatch('start', form) 应立即刷新为 '20'，且保留未确认草稿 draftNote
    act(() => {
      formRef.current?.setFieldValue('start', '20');
    });
    await waitFor(() => {
      expect(
        overlay.querySelector('[data-testid="watch-probe"]')?.textContent,
      ).toBe('20|draftNote');
    });
    expect(onFinish).not.toHaveBeenCalled();

    // 确认提交后仅写回折叠字段 note，不把外显 start 纳入 changedValues
    fireEvent.click(
      baseElement.querySelector('[data-type="confirm"]') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish).toHaveBeenLastCalledWith({
        start: '20',
        note: 'draftNote',
      });
    });
    const lastChanged = onValuesChange.mock.calls.at(-1)?.[0] as Record<
      string,
      unknown
    >;
    expect(lastChanged).toEqual({ note: 'draftNote' });
    expect(Object.prototype.hasOwnProperty.call(lastChanged, 'start')).toBe(
      false,
    );
  });

  it(' 🪕 keeps embedded Cascader/TreeSelect borderless, forwards variant, and preserves RangePicker active-bar', async () => {
    const { container } = render(
      <>
        <LightFilter
          variant="outlined"
          initialValues={{
            cascader: ['zhejiang', 'hangzhou'],
            tree: 'leaf1',
            status: 'open',
            enabled: true,
          }}
        >
          <LightFilter.cascader
            name="cascader"
            label="地区"
            fieldProps={{
              options: [
                {
                  value: 'zhejiang',
                  label: '浙江',
                  children: [{ value: 'hangzhou', label: '杭州' }],
                },
              ],
            }}
          />
          <LightFilter.treeSelect
            name="tree"
            label="部门"
            fieldProps={{
              treeData: [{ title: '研发一组', value: 'leaf1' }],
            }}
          />
          <LightFilter.cascader
            name="emptyCascader"
            label="空级联"
            fieldProps={{
              options: [{ value: 'bj', label: '北京' }],
            }}
          />
          <LightFilter.select
            name="status"
            label="状态"
            valueEnum={{ open: '待处理', closed: '已完成' }}
          />
          <LightFilter.switch name="enabled" label="启用" />
        </LightFilter>
        <ProField
          mode="edit"
          light
          valueType="switch"
          label="独立开关"
          text={true}
          fieldProps={{ variant: 'outlined' }}
        />
      </>,
    );

    await waitFor(() => {
      expect(
        container.querySelectorAll('.ant-pro-core-field-label-outlined'),
      ).toHaveLength(6);
    });

    // 有值的 Cascader / TreeSelect 内嵌控件均强制 borderless，避免嵌套双边框
    const embeddedSelects = Array.from(
      container.querySelectorAll('.ant-pro-core-field-label .ant-select'),
    );
    expect(embeddedSelects.length).toBeGreaterThanOrEqual(2);
    embeddedSelects.forEach((selectEl) => {
      expect(selectEl.className).toContain('ant-select-borderless');
      expect(selectEl.className).not.toContain('ant-select-outlined');
    });

    // 空 Cascader 点击展开时也应用 paddingInlineEnd: 0 并渲染 borderless 控件
    const emptyCascaderLabel = Array.from(
      container.querySelectorAll<HTMLElement>('.ant-pro-core-field-label'),
    ).find((el) => el.textContent?.includes('空级联'))!;
    fireEvent.click(emptyCascaderLabel);
    await waitFor(() => {
      expect(emptyCascaderLabel.style.paddingInlineEnd).toMatch(/^0(px)?$/);
      const innerSelect = emptyCascaderLabel.querySelector('.ant-select');
      expect(innerSelect?.className).toContain('ant-select-borderless');
    });

    // 抑制内嵌 select/picker 的焦点环且外层 FieldLabel 不因 :focus-visible 出外框，
    // 保留 RangePicker 底部激活条与仅键盘 Tab 聚焦时的外层焦点指示。
    const injectedCss = Array.from(document.head.querySelectorAll('style'))
      .map((node) => node.textContent || '')
      .join('\n');
    const selectFocusMatch = injectedCss.match(
      /\.ant-pro-core-field-label\s+\.ant-select\.ant-select:not\(\.ant-select-disabled\):has\(input:focus-visible\)[^{]*\{([^}]*)\}/,
    );
    expect(selectFocusMatch?.[1]).toMatch(/border:\s*none/);
    expect(selectFocusMatch?.[1]).toMatch(/box-shadow:\s*none/);
    expect(selectFocusMatch?.[1]).toMatch(/outline:\s*none/);
    const pickerFocusMatch = injectedCss.match(
      /\.ant-pro-core-field-label\s+\.ant-picker\.ant-picker:not\(\.ant-picker-disabled\):has\(input:focus-visible\)[^{]*\{([^}]*)\}/,
    );
    expect(pickerFocusMatch?.[1]).toMatch(/border:\s*none/);
    expect(pickerFocusMatch?.[1]).toMatch(/box-shadow:\s*none/);
    expect(pickerFocusMatch?.[1]).toMatch(/outline:\s*none/);
    expect(injectedCss).not.toMatch(
      /\.ant-picker-active-bar\{[^}]*display:\s*none/,
    );
    const fieldLabelFocusOutlineRules = Array.from(
      injectedCss.matchAll(/([^{}]+)\{([^}]*)\}/g),
    ).filter(([, selector, body]) => {
      const normalizedSelector = selector.trim();
      const targetsFieldLabelRoot =
        normalizedSelector.includes('.ant-pro-core-field-label') &&
        !normalizedSelector.includes('.ant-picker') &&
        !normalizedSelector.includes('.ant-select');
      return (
        targetsFieldLabelRoot &&
        normalizedSelector.includes('focus-visible') &&
        /(?:^|;)\s*outline(?:-width|-style|-color)?\s*:(?!\s*(?:none|0)\b)/i.test(
          body,
        )
      );
    });
    expect(fieldLabelFocusOutlineRules).toHaveLength(0);
    expect(injectedCss).toMatch(
      /\.ant-pro-core-field-label\.ant-pro-core-field-label-keyboard-focused:not\(\.ant-pro-core-field-label-disabled\)\{[^}]*outline:[^;]*solid[^}]*outline-offset:\s*-/,
    );
  });

  it(' 🪕 LightFilter embedded dateTime/time pickers close cleanly on OK (including custom getPopupContainer)', async () => {
    const dateTimeOpenChange = vi.fn();
    const timeOpenChange = vi.fn();
    const inContainerOpenChange = vi.fn();

    const { container, baseElement } = render(
      <LightFilter
        initialValues={{
          datetime: '2024-01-15 14:30:00',
          time: '14:30:00',
          inContainer: '2024-01-15 14:30:00',
        }}
      >
        <LightFilter.dateTime
          name="datetime"
          label="日期时间"
          fieldProps={{
            onOpenChange: dateTimeOpenChange,
            classNames: { popup: { root: 'lf-datetime-popup' } },
          }}
        />
        <LightFilter.time
          name="time"
          label="时间"
          fieldProps={{
            onOpenChange: timeOpenChange,
            classNames: { popup: { root: 'lf-time-popup' } },
          }}
        />
        <LightFilter.dateTime
          name="inContainer"
          label="容器内弹层"
          fieldProps={{
            onOpenChange: inContainerOpenChange,
            getPopupContainer: (trigger: HTMLElement) =>
              trigger.parentElement || trigger,
            classNames: { popup: { root: 'lf-in-container-popup' } },
          }}
        />
      </LightFilter>,
    );

    const labels = await waitFor(() => {
      const els = container.querySelectorAll<HTMLElement>(
        '.ant-pro-core-field-label',
      );
      expect(els).toHaveLength(3);
      return els;
    });

    // 1. LightFilter.dateTime：打开后点击「确定」，弹层应关闭且不被 FieldLabel onClick 重新打开
    fireEvent.click(labels[0].querySelector('.ant-pro-core-field-label-text')!);
    const dateTimeOk = await waitFor(() => {
      const btn = baseElement.querySelector<HTMLButtonElement>(
        '.lf-datetime-popup:not(.ant-picker-dropdown-hidden) .ant-picker-ok button',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    dateTimeOpenChange.mockClear();
    fireEvent.click(dateTimeOk);
    await waitFor(() => {
      expect(dateTimeOpenChange).toHaveBeenLastCalledWith(false);
      const popup = baseElement.querySelector('.lf-datetime-popup');
      expect(
        !popup ||
          popup.classList.contains('ant-picker-dropdown-hidden') ||
          popup.classList.contains('ant-slide-up-leave'),
      ).toBe(true);
    });
    expect(dateTimeOpenChange).toHaveBeenCalledTimes(1);

    // 2. LightFilter.time：打开后点击「确定」，弹层应关闭
    fireEvent.click(labels[1].querySelector('.ant-pro-core-field-label-text')!);
    const timeOk = await waitFor(() => {
      const btn = baseElement.querySelector<HTMLButtonElement>(
        '.lf-time-popup:not(.ant-picker-dropdown-hidden):not(.ant-slide-up-leave) .ant-picker-ok button',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    timeOpenChange.mockClear();
    fireEvent.click(timeOk);
    await waitFor(() => {
      expect(timeOpenChange).toHaveBeenLastCalledWith(false);
      const popup = baseElement.querySelector('.lf-time-popup');
      expect(
        !popup ||
          popup.classList.contains('ant-picker-dropdown-hidden') ||
          popup.classList.contains('ant-slide-up-leave'),
      ).toBe(true);
    });
    expect(timeOpenChange).toHaveBeenCalledTimes(1);

    // 3. getPopupContainer 挂载在 FieldLabel 内部 DOM 时，点击「确定」同样不能重新打开
    fireEvent.click(labels[2].querySelector('.ant-pro-core-field-label-text')!);
    const inContainerOk = await waitFor(() => {
      const btn = labels[2].querySelector<HTMLButtonElement>(
        '.lf-in-container-popup:not(.ant-picker-dropdown-hidden):not(.ant-slide-up-leave) .ant-picker-ok button',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    inContainerOpenChange.mockClear();
    fireEvent.click(inContainerOk);
    await waitFor(() => {
      expect(inContainerOpenChange).toHaveBeenLastCalledWith(false);
      const popup = labels[2].querySelector('.lf-in-container-popup');
      expect(
        !popup ||
          popup.classList.contains('ant-picker-dropdown-hidden') ||
          popup.classList.contains('ant-slide-up-leave'),
      ).toBe(true);
    });
    expect(inContainerOpenChange).toHaveBeenCalledTimes(1);
  });

  it(' 🪕 LightFilter embedded dateTimeRange and timePickerRange close cleanly on confirm and do not reopen on clear', async () => {
    const dateTimeRangeOpenChange = vi.fn();
    const timeRangeOpenChange = vi.fn();

    const { container, baseElement } = render(
      <LightFilter
        initialValues={{
          datetimeRange: [
            dayjs('2024-01-14 14:30:00'),
            dayjs('2024-01-15 14:30:00'),
          ],
          timeRange: [
            dayjs('2024-01-15 13:30:00'),
            dayjs('2024-01-15 14:30:00'),
          ],
        }}
      >
        <LightFilter.dateTimeRange
          name="datetimeRange"
          label="日期时间范围"
          fieldProps={{
            onOpenChange: dateTimeRangeOpenChange,
            classNames: { popup: { root: 'lf-dtr-popup' } },
          }}
        />
        <LightFilter.timePickerRange
          name="timeRange"
          label="时间范围"
          fieldProps={{
            onOpenChange: timeRangeOpenChange,
            classNames: { popup: { root: 'lf-tr-popup' } },
          }}
        />
      </LightFilter>,
    );

    const labels = await waitFor(() => {
      const els = container.querySelectorAll<HTMLElement>(
        '.ant-pro-core-field-label',
      );
      expect(els).toHaveLength(2);
      return els;
    });

    // 1. dateTimeRange：先确认开始，再确认结束，随后关闭
    fireEvent.click(labels[0].querySelector('.ant-picker-input input')!);
    const dtrOk1 = await waitFor(() => {
      const btn = baseElement.querySelector<HTMLButtonElement>(
        '.lf-dtr-popup:not(.ant-picker-dropdown-hidden) .ant-picker-ok button',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    fireEvent.click(dtrOk1);
    const dtrOk2 = await waitFor(() => {
      const btn = baseElement.querySelector<HTMLButtonElement>(
        '.lf-dtr-popup:not(.ant-picker-dropdown-hidden) .ant-picker-ok button',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    dateTimeRangeOpenChange.mockClear();
    fireEvent.click(dtrOk2);
    await waitFor(() => {
      expect(dateTimeRangeOpenChange).toHaveBeenLastCalledWith(false);
      const popup = baseElement.querySelector('.lf-dtr-popup');
      expect(
        !popup ||
          popup.classList.contains('ant-picker-dropdown-hidden') ||
          popup.classList.contains('ant-slide-up-leave'),
      ).toBe(true);
    });
    expect(dateTimeRangeOpenChange).toHaveBeenCalledTimes(1);

    // 2. timePickerRange：先确认开始，再确认结束，随后关闭
    fireEvent.click(labels[1].querySelector('.ant-picker-input input')!);
    const trOk1 = await waitFor(() => {
      const btn = baseElement.querySelector<HTMLButtonElement>(
        '.lf-tr-popup:not(.ant-picker-dropdown-hidden):not(.ant-slide-up-leave) .ant-picker-ok button',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    fireEvent.click(trOk1);
    const trOk2 = await waitFor(() => {
      const btn = baseElement.querySelector<HTMLButtonElement>(
        '.lf-tr-popup:not(.ant-picker-dropdown-hidden):not(.ant-slide-up-leave) .ant-picker-ok button',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    timeRangeOpenChange.mockClear();
    fireEvent.click(trOk2);
    await waitFor(() => {
      expect(timeRangeOpenChange).toHaveBeenLastCalledWith(false);
      const popup = baseElement.querySelector('.lf-tr-popup');
      expect(
        !popup ||
          popup.classList.contains('ant-picker-dropdown-hidden') ||
          popup.classList.contains('ant-slide-up-leave'),
      ).toBe(true);
    });
    expect(timeRangeOpenChange).toHaveBeenCalledTimes(1);

    // 3. 点击内嵌 TimePicker.RangePicker 的清除按钮，不应把弹层意外顶开
    timeRangeOpenChange.mockClear();
    const rangeClear =
      labels[1].querySelector<HTMLElement>('.ant-picker-clear')!;
    expect(rangeClear).toBeTruthy();
    fireEvent.mouseDown(rangeClear);
    fireEvent.click(rangeClear);
    expect(timeRangeOpenChange).not.toHaveBeenCalledWith(true);
  });

  it(' 🪕 LightFilter embedded cascader and treeSelect close on selection/toggle and do not reopen on clear', async () => {
    const cascaderOpenChange = vi.fn();
    const treeOpenChange = vi.fn();

    const { container, baseElement } = render(
      <LightFilter
        initialValues={{
          region: ['zhejiang', 'hangzhou'],
          team: 'frontend',
        }}
      >
        <LightFilter.cascader
          name="region"
          label="区域"
          fieldProps={{
            onOpenChange: cascaderOpenChange,
            classNames: { popup: { root: 'lf-cascader-popup' } },
            options: [
              {
                label: '浙江',
                value: 'zhejiang',
                children: [
                  { label: '杭州', value: 'hangzhou' },
                  { label: '宁波', value: 'ningbo' },
                ],
              },
            ],
          }}
        />
        <LightFilter.treeSelect
          name="team"
          label="团队"
          fieldProps={{
            onOpenChange: treeOpenChange,
            classNames: { popup: { root: 'lf-tree-popup' } },
            treeDefaultExpandAll: true,
            treeData: [
              {
                title: '研发部',
                value: 'dev',
                children: [
                  { title: '前端组', value: 'frontend' },
                  { title: '后端组', value: 'backend' },
                ],
              },
            ],
          }}
        />
      </LightFilter>,
    );

    const labels = await waitFor(() => {
      const els = container.querySelectorAll<HTMLElement>(
        '.ant-pro-core-field-label',
      );
      expect(els).toHaveLength(2);
      return els;
    });

    // 1. Cascader：打开后选择叶子节点应关闭，点击清除不应重新打开
    fireEvent.click(labels[0].querySelector('.ant-pro-core-field-label-text')!);
    const ningboOption = await waitFor(() => {
      const items = Array.from(
        baseElement.querySelectorAll<HTMLElement>(
          '.lf-cascader-popup .ant-cascader-menu-item',
        ),
      );
      const match = items.find((el) => el.textContent?.includes('宁波'));
      expect(match).toBeTruthy();
      return match!;
    });
    cascaderOpenChange.mockClear();
    fireEvent.click(ningboOption);
    await waitFor(() => {
      expect(cascaderOpenChange).toHaveBeenLastCalledWith(false);
    });
    expect(cascaderOpenChange).toHaveBeenCalledTimes(1);

    cascaderOpenChange.mockClear();
    const cascaderClear =
      labels[0].querySelector<HTMLElement>('.ant-select-clear')!;
    fireEvent.mouseDown(cascaderClear);
    fireEvent.click(cascaderClear);
    expect(cascaderOpenChange).not.toHaveBeenCalledWith(true);

    // 2. TreeSelect：打开后再次点击 selector 切换关闭，不应被 click 重新打开
    fireEvent.click(labels[1].querySelector('.ant-pro-core-field-label-text')!);
    await waitFor(() => {
      expect(treeOpenChange).toHaveBeenLastCalledWith(true);
    });
    const treeSelectEl = labels[1].querySelector<HTMLElement>('.ant-select')!;
    treeOpenChange.mockClear();
    fireEvent.mouseDown(treeSelectEl);
    fireEvent.click(treeSelectEl);
    await waitFor(() => {
      expect(treeOpenChange).toHaveBeenLastCalledWith(false);
    });
    expect(treeOpenChange).not.toHaveBeenCalledWith(true);

    // 重新打开后选择节点应关闭
    fireEvent.click(labels[1].querySelector('.ant-pro-core-field-label-text')!);
    const backendNode = await waitFor(() => {
      const items = Array.from(
        baseElement.querySelectorAll<HTMLElement>(
          '.lf-tree-popup .ant-select-tree-node-content-wrapper',
        ),
      );
      const match = items.find((el) => el.textContent?.includes('后端组'));
      expect(match).toBeTruthy();
      return match!;
    });
    treeOpenChange.mockClear();
    fireEvent.click(backendNode);
    await waitFor(() => {
      expect(treeOpenChange).toHaveBeenLastCalledWith(false);
    });
    expect(treeOpenChange).toHaveBeenCalledTimes(1);

    // 点击 TreeSelect 清除按钮不应重新打开
    treeOpenChange.mockClear();
    const treeClear =
      labels[1].querySelector<HTMLElement>('.ant-select-clear')!;
    fireEvent.mouseDown(treeClear);
    fireEvent.click(treeClear);
    expect(treeOpenChange).not.toHaveBeenCalledWith(true);
  });

  it(' 🪕 embedded Cascader and TreeSelect light edit keep custom formItemRender click opening popup', async () => {
    const cascaderOpenChange = vi.fn();
    const treeOpenChange = vi.fn();

    const { container } = render(
      <>
        <ProField
          mode="edit"
          light
          valueType="cascader"
          label="区域"
          text={['zhejiang']}
          formItemRender={(
            _text: unknown,
            _props: unknown,
            dom: React.ReactNode,
          ) => (
            <span className="custom-cascader-wrap">
              <span data-testid="custom-cascader-badge">前缀</span>
              {dom}
            </span>
          )}
          fieldProps={{
            value: ['zhejiang'],
            onOpenChange: cascaderOpenChange,
            options: [{ label: '浙江', value: 'zhejiang' }],
          }}
        />
        <ProField
          mode="edit"
          light
          valueType="treeSelect"
          label="团队"
          text="frontend"
          formItemRender={(
            _text: unknown,
            _props: unknown,
            dom: React.ReactNode,
          ) => (
            <span className="custom-tree-wrap">
              <span data-testid="custom-tree-badge">前缀</span>
              {dom}
            </span>
          )}
          fieldProps={{
            value: 'frontend',
            onOpenChange: treeOpenChange,
            treeData: [{ title: '前端组', value: 'frontend' }],
          }}
        />
      </>,
    );

    const cascaderBadge = await waitFor(() => {
      const el = container.querySelector<HTMLElement>(
        '[data-testid="custom-cascader-badge"]',
      );
      expect(el).toBeTruthy();
      return el!;
    });
    const treeBadge = container.querySelector<HTMLElement>(
      '[data-testid="custom-tree-badge"]',
    )!;

    // 确认自定义前缀位于 FieldLabel 内部，且点击它能正常打开弹层
    expect(cascaderBadge.closest('.ant-pro-core-field-label')).toBeTruthy();
    expect(treeBadge.closest('.ant-pro-core-field-label')).toBeTruthy();

    fireEvent.click(cascaderBadge);
    await waitFor(() => {
      expect(cascaderOpenChange).toHaveBeenLastCalledWith(true);
    });

    fireEvent.click(treeBadge);
    await waitFor(() => {
      expect(treeOpenChange).toHaveBeenLastCalledWith(true);
    });
  });

  it(' 🪕 FieldLabel shows focus indicator only on keyboard Tab navigation and never on mouse click', async () => {
    const renderFilter = (disabled = false) => (
      <LightFilter
        initialValues={{
          tree: 'leaf1',
          dateRange: [dayjs('2024-01-14'), dayjs('2024-01-15')],
        }}
      >
        <LightFilter.treeSelect
          name="tree"
          label="部门"
          disabled={disabled}
          fieldProps={{
            showSearch: false,
            treeData: [{ title: '研发一组', value: 'leaf1' }],
          }}
        />
        <LightFilter.dateRange name="dateRange" label="日期范围" />
      </LightFilter>
    );

    const { container, rerender } = render(renderFilter(false));

    const [treeLabel, rangeLabel] = await waitFor(() => {
      const labels = Array.from(
        container.querySelectorAll<HTMLElement>('.ant-pro-core-field-label'),
      );
      expect(labels).toHaveLength(2);
      return labels;
    });
    const treeInput = treeLabel.querySelector<HTMLInputElement>('input')!;
    const rangeInputs = Array.from(
      rangeLabel.querySelectorAll<HTMLInputElement>('input'),
    );

    // 1. 鼠标点击内嵌 RangePicker 与不可搜索 TreeSelect：均不添加 keyboard-focused 外框类
    fireEvent.pointerDown(rangeInputs[0]);
    fireEvent.mouseDown(rangeInputs[0]);
    fireEvent.focus(rangeInputs[0]);
    expect(rangeLabel.className).not.toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );

    fireEvent.mouseDown(treeInput);
    fireEvent.focus(treeInput);
    expect(treeLabel.className).not.toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );

    // 2. 键盘 Tab 聚焦不可搜索 TreeSelect：外层 FieldLabel 显示键盘焦点指示
    fireEvent.keyDown(window, { key: 'Tab' });
    fireEvent.focus(treeInput);
    expect(treeLabel.className).toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );

    // 切为 disabled 时立即清除键盘焦点指示，且禁用态键盘 Tab 不会再触发
    rerender(renderFilter(true));
    expect(treeLabel.className).not.toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );
    fireEvent.keyDown(window, { key: 'Tab' });
    fireEvent.focus(treeInput);
    expect(treeLabel.className).not.toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );
    rerender(renderFilter(false));

    // 3. 键盘 Tab 聚焦 RangePicker，同胶囊内起止输入切换不误清；鼠标点击或失焦外部后立即清除
    fireEvent.keyDown(window, { key: 'Tab' });
    fireEvent.focus(rangeInputs[0]);
    expect(rangeLabel.className).toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );
    fireEvent.blur(rangeInputs[0], { relatedTarget: rangeInputs[1] });
    expect(rangeLabel.className).toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );

    fireEvent.pointerDown(rangeInputs[1]);
    expect(rangeLabel.className).not.toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );

    fireEvent.keyDown(window, { key: 'Tab' });
    fireEvent.focus(rangeInputs[0]);
    expect(rangeLabel.className).toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );
    fireEvent.blur(rangeInputs[0], { relatedTarget: document.body });
    expect(rangeLabel.className).not.toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );

    // 4. Portal 弹层内部元素获得焦点不应误触发外层 FieldLabel 键盘焦点指示
    fireEvent.mouseDown(treeInput);
    fireEvent.click(treeInput);
    const treeDropdown = await waitFor(() => {
      const el = document.querySelector<HTMLElement>(
        '.ant-select-dropdown:not(.ant-select-dropdown-hidden)',
      );
      expect(el).toBeTruthy();
      return el!;
    });
    fireEvent.keyDown(window, { key: 'Tab' });
    fireEvent.focus(treeDropdown);
    expect(treeLabel.className).not.toContain(
      'ant-pro-core-field-label-keyboard-focused',
    );
  });
});
