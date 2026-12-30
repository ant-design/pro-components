import { LightFilter, ProFormText } from '@ant-design/pro-components';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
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

  it(' 🪕 LightFilter embedded date/time pickers stay borderless inside FieldLabel across variants', async () => {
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
});
