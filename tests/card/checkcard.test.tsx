import { CheckCard, ProConfigProvider } from '@ant-design/pro-components';
import { cleanup, render, waitFor } from '@testing-library/react';
import { act, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

describe('CheckCard', () => {
  it('uses ProConfigProvider colorPrimary for the selected border (#9125)', () => {
    const html = render(
      <ProConfigProvider token={{ colorPrimary: '#ff4d4f' }}>
        <CheckCard defaultChecked title="Card" />
      </ProConfigProvider>,
    );
    const checked = html.container.querySelector(
      '.ant-pro-checkcard-checked',
    ) as HTMLElement;
    const borderColor = getComputedStyle(checked).borderColor.toLowerCase();

    expect(['#ff4d4f', 'rgb(255, 77, 79)']).toContain(borderColor);
  });

  it('should invoke onChange and onClick function when click option', async () => {
    const onChange = vi.fn();
    const onClick = vi.fn();
    const wrapper = render(
      <CheckCard
        title="示例一"
        onChange={(e) => {
          onChange(e);
        }}
        onClick={onClick}
      />,
    );
    /**
     * 执行 React Testing Library 中的 act 方法。
     */
    act(() => {
      // 从组件渲染后生成的容器中选择 `.ant-pro-checkcard` 元素，并模拟点击事件。
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });

    /**
     * 等待直到满足条件，然后执行一系列断言。
     */
    await waitFor(() => {
      // 断言 onChange 回调函数已被调用，并且传入参数为 true。
      expect(onChange).toHaveBeenCalledWith(true);
      // 断言 onClick 回调函数已被调用。
      expect(onClick).toHaveBeenCalled();
    });
  });

  it('should invoke onChange function when group click option', async () => {
    const onChange = vi.fn();
    const wrapper = render(
      <CheckCard.Group
        onChange={(e) => onChange(e)}
        options={[
          { title: '苹果', value: 'Apple' },
          { title: '梨', value: 'Pear' },
          { title: '橙子', value: 'Orange' },
        ]}
        size="large"
      />,
    );
    act(() => {
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith('Apple');
    });

    act(() => {
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(undefined);
    });
    act(() => {
      wrapper.baseElement
        .querySelectorAll<HTMLDivElement>('.ant-pro-checkcard')[1]
        ?.click();
    });
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith('Pear');
    });
  });

  it('should be controlled by value', () => {
    const wrapper = render(
      <CheckCard.Group
        options={[
          { title: '苹果', value: 'Apple' },
          { title: '梨', value: 'Pear' },
          { title: '橙子', value: 'Orange' },
        ]}
      />,
    );

    expect(
      wrapper.baseElement.querySelectorAll<HTMLDivElement>(
        '.ant-pro-checkcard-checked',
      ).length,
    ).toBe(0);
    act(() => {
      wrapper.rerender(
        <CheckCard.Group
          options={[
            { title: '苹果', value: 'Apple' },
            { title: '梨', value: 'Pear' },
            { title: '橙子', value: 'Orange' },
          ]}
          value={['Apple']}
        />,
      );
    });
    expect(
      wrapper.baseElement.querySelectorAll<HTMLDivElement>(
        '.ant-pro-checkcard-checked',
      ).length,
    ).toBe(0);

    wrapper.unmount();
  });

  it('should invoke onChange function when group click option in multiple mode', async () => {
    const onChange = vi.fn();
    const wrapper = render(
      <CheckCard.Group
        onChange={(e) => onChange(e)}
        options={['Apple', 'Pear', 'Orange']}
        size="large"
        multiple
      />,
    );
    act(() => {
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(['Apple']);
    });
    act(() => {
      wrapper.baseElement
        .querySelectorAll<HTMLDivElement>('.ant-pro-checkcard')[1]
        ?.click();
    });
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(['Apple', 'Pear']);
    });

    act(() => {
      wrapper.baseElement
        .querySelectorAll<HTMLDivElement>('.ant-pro-checkcard')[1]
        ?.click();
    });

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(['Apple']);
    });
  });

  it('should support defaultValue', async () => {
    const onChange = vi.fn();
    const wrapper = render(
      <CheckCard.Group onChange={(e) => onChange(e)} defaultValue="A">
        <CheckCard title="Card A" description="选项一" value="A" />
        <CheckCard title="Card B" description="选项二" value="B" />
      </CheckCard.Group>,
    );

    expect(
      wrapper.baseElement
        .querySelector('.ant-pro-checkcard')
        ?.className.includes('ant-pro-checkcard-checked'),
    ).toBeTruthy();

    act(() => {
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(undefined);
    });
    act(() => {
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith('A');
    });
  });

  it('should support defaultValue in multiple mode', async () => {
    const onChange = vi.fn();
    const wrapper = render(
      <CheckCard.Group
        onChange={(e) => onChange(e)}
        defaultValue={['A']}
        multiple
      >
        <CheckCard title="Card A" description="选项一" value="A" />
        <CheckCard title="Card B" description="选项二" value="B" />
      </CheckCard.Group>,
    );
    expect(
      wrapper.baseElement
        .querySelector('.ant-pro-checkcard')
        ?.className.includes('ant-pro-checkcard-checked'),
    ).toBeTruthy();

    act(() => {
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([]);
    });
    act(() => {
      wrapper.baseElement
        .querySelectorAll<HTMLDivElement>('.ant-pro-checkcard')[1]
        ?.click();
    });
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(['B']);
    });
  });

  it('should disabled onChange when group disabled', async () => {
    const onChange = vi.fn();
    const wrapper = render(
      <CheckCard.Group onChange={(e) => onChange(e)} disabled defaultValue="A">
        <CheckCard title="Card A" description="选项一" value="A" />
        <CheckCard title="Card B" description="选项二" value="B" />
      </CheckCard.Group>,
    );
    act(() => {
      wrapper.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-checkcard')
        ?.click();
    });

    await waitFor(() => {
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  it('should display when title is number zero', async () => {
    const wrapper = render(<CheckCard title={0} />);

    expect(
      wrapper.baseElement.querySelector<HTMLDivElement>(
        '.ant-pro-checkcard-title',
      )?.innerHTML,
    ).toBe('0');
  });

  it('should apply styles.cover to the cover element (#9773)', () => {
    const wrapper = render(
      <CheckCard
        cover="https://example.com/demo.png"
        styles={{ cover: { padding: 0 } }}
      />,
    );

    const cover = wrapper.baseElement.querySelector<HTMLDivElement>(
      '.ant-pro-checkcard-cover',
    );
    expect(cover).toBeTruthy();
    // 内联样式覆盖默认的 4px padding，issue 场景即去掉 cover 默认内边距
    expect(cover!.style.padding).toBe('0px');
  });

  it('should keep default cover rendering without styles.cover', () => {
    const wrapper = render(<CheckCard cover="https://example.com/demo.png" />);

    const cover = wrapper.baseElement.querySelector<HTMLDivElement>(
      '.ant-pro-checkcard-cover',
    );
    expect(cover).toBeTruthy();
    // 不传 styles.cover 时不应产生内联 padding，默认 padding 由类名样式提供
    expect(cover!.style.padding).toBe('');
  });

  it('should apply styles.body to the body element (#9773)', () => {
    const wrapper = render(
      <CheckCard title="Card" styles={{ body: { padding: 12 } }}>
        content
      </CheckCard>,
    );

    const body = wrapper.baseElement.querySelector<HTMLDivElement>(
      '.ant-pro-checkcard-body',
    );
    expect(body).toBeTruthy();
    expect(body!.style.padding).toBe('12px');
  });

  it('should distinguish option keys by value type in CheckCard.Group', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const { container, rerender } = render(
        <CheckCard.Group
          options={[
            { title: 'Number 1', value: 1 },
            { title: 'String 1', value: '1' },
            { title: 'Boolean true', value: true },
            { title: 'String true', value: 'true' },
          ]}
        />,
      );

      rerender(<CheckCard.Group options={[{ title: 'Number 2', value: 2 }]} />);

      const titles = Array.from(
        container.querySelectorAll('.ant-pro-checkcard-title'),
      ).map((el) => el.textContent);
      expect(titles).toEqual(['Number 2']);

      const keyWarnings = errorSpy.mock.calls.filter((args) =>
        String(args[0]).includes('same key'),
      );
      expect(keyWarnings).toHaveLength(0);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('should distinguish nested group option keys by value type in CheckCard.Group', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const { container, rerender } = render(
        <CheckCard.Group
          options={[
            {
              title: 'Group Number 1',
              value: 1,
              children: [{ title: 'Child A', value: 'a' }],
            },
            {
              title: 'Group String 1',
              value: '1',
              children: [{ title: 'Child B', value: 'b' }],
            },
          ]}
        />,
      );

      rerender(
        <CheckCard.Group
          options={[
            {
              title: 'Group 2',
              value: 2,
              children: [{ title: 'Child C', value: 'c' }],
            },
          ]}
        />,
      );

      const groupTitles = Array.from(
        container.querySelectorAll(
          '.ant-pro-checkcard-group-sub-check-card-title',
        ),
      ).map((el) => el.textContent);
      expect(groupTitles).toEqual(['Group 2']);

      const keyWarnings = errorSpy.mock.calls.filter((args) =>
        String(args[0]).includes('same key'),
      );
      expect(keyWarnings).toHaveLength(0);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('should not collide a title fallback key with a value key in CheckCard.Group', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      // `value` is required by the type, but a group without one is accepted at runtime
      const options = [
        {
          title: 'Group with value',
          value: 1,
          children: [{ title: 'Child A', value: 'a' }],
        },
        {
          title: 'number-1',
          children: [{ title: 'Child B', value: 'b' }],
        },
        {
          children: [{ title: 'Child C', value: 'c' }],
        },
        {
          title: 'undefined',
          children: [{ title: 'Child D', value: 'd' }],
        },
      ] as unknown as ComponentProps<typeof CheckCard.Group>['options'];

      render(<CheckCard.Group options={options} />);

      const keyWarnings = errorSpy.mock.calls.filter((args) =>
        String(args[0]).includes('same key'),
      );
      expect(keyWarnings).toHaveLength(0);
    } finally {
      errorSpy.mockRestore();
    }
  });

  // `value` is required by the type, but a group without one is accepted at runtime
  it.each([
    [
      'without a value or title',
      { children: [{ title: 'Child A', value: 'a' }] },
    ],
    [
      'with a React node title',
      {
        title: <span>Group</span>,
        children: [{ title: 'Child A', value: 'a' }],
      },
    ],
  ])(
    'should not share a key between sibling sub-groups %s',
    (_, withoutStableKey) => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      try {
        const options = [
          withoutStableKey,
          {
            ...withoutStableKey,
            children: [{ title: 'Child B', value: 'b' }],
          },
        ] as unknown as ComponentProps<typeof CheckCard.Group>['options'];

        const { container, rerender } = render(
          <CheckCard.Group options={options} />,
        );

        rerender(
          <CheckCard.Group
            options={[
              {
                title: 'Group with value',
                value: 1,
                children: [{ title: 'Child C', value: 'c' }],
              },
            ]}
          />,
        );

        // the replaced groups must leave the screen instead of lingering
        const groupTitles = Array.from(
          container.querySelectorAll(
            '.ant-pro-checkcard-group-sub-check-card-title',
          ),
        ).map((el) => el.textContent);
        expect(groupTitles).toEqual(['Group with value']);

        const keyWarnings = errorSpy.mock.calls.filter((args) =>
          String(args[0]).includes('same key'),
        );
        expect(keyWarnings).toHaveLength(0);
      } finally {
        errorSpy.mockRestore();
      }
    },
  );

  it('should keep sub-groups keyed by position collapsed when an option is inserted before them', () => {
    // `value` is required by the type, but a group without one is accepted at runtime
    type GroupOption = NonNullable<
      ComponentProps<typeof CheckCard.Group>['options']
    >[number];
    const groupA = {
      title: <span>Group A</span>,
      children: [{ title: 'Child A', value: 'a' }],
    } as unknown as GroupOption;
    const groupB = {
      title: <span>Group B</span>,
      children: [{ title: 'Child B', value: 'b' }],
    } as unknown as GroupOption;
    const valuedGroup = {
      title: 'Group with value',
      value: 'valued',
      children: [{ title: 'Child C', value: 'c' }],
    };
    const groupTitle = '.ant-pro-checkcard-group-sub-check-card-title';
    const groupPanel = '.ant-pro-checkcard-group-sub-check-card-panel';

    const { container, rerender } = render(
      <CheckCard.Group options={[groupA, groupB]} />,
    );
    const isCollapsed = () =>
      Array.from(container.querySelectorAll(groupPanel)).map((el) =>
        el.classList.contains(`${groupPanel.slice(1)}-collapse`),
      );

    act(() => {
      container.querySelectorAll<HTMLDivElement>(groupTitle)[1]?.click();
    });
    expect(isCollapsed()).toEqual([false, true]);

    rerender(<CheckCard.Group options={[valuedGroup, groupA, groupB]} />);

    // each group keeps its own state: the inserted option has a key of its own
    const groupTitles = Array.from(container.querySelectorAll(groupTitle)).map(
      (el) => el.textContent,
    );
    expect(groupTitles).toEqual(['Group with value', 'Group A', 'Group B']);
    expect(isCollapsed()).toEqual([false, false, true]);
  });
});
