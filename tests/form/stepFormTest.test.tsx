import type { StepsFormRef } from '@ant-design/pro-components';
import { ProFormText, StepsForm } from '@ant-design/pro-components';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from 'antd';
import React, { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

describe('StepsForm', () => {
  it('🐲 basic use', async () => {
    const { container, unmount } = render(
      <StepsForm>
        <StepsForm.StepForm title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
        <StepsForm.StepForm title="表单3">
          <ProFormText name="地址" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(container.querySelectorAll('.ant-steps-item-icon')).toHaveLength(3);
    expect(
      container.querySelectorAll('div.ant-steps-item-title')[0],
    ).toHaveTextContent('表单1');
    expect(
      container.querySelectorAll('div.ant-steps-item-title')[1],
    ).toHaveTextContent('表单2');
    expect(
      container.querySelectorAll('div.ant-steps-item-title')[2],
    ).toHaveTextContent('表单3');
    unmount();
  });

  it('🐲 stepsRender', async () => {
    const { container, rerender, unmount } = render(
      <StepsForm stepsRender={() => null}>
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="extraInfo" title="表单3">
          <ProFormText name="地址" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(!!container.querySelectorAll('.ant-steps').length).toBeFalsy();

    rerender(
      <StepsForm stepsRender={(_, dom) => <div id="test">{dom}</div>}>
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="extraInfo" title="表单3">
          <ProFormText name="地址" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(!!container.querySelectorAll('.ant-steps').length).toBeTruthy();
    expect(!!container.querySelectorAll('div#test').length).toBeTruthy();
    unmount();
  });

  it('🐲 pre button ', async () => {
    const onCurrentChange = vi.fn();
    const { unmount } = render(
      <StepsForm
        current={1}
        onCurrentChange={(current) => {
          onCurrentChange(current);
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="extraInfo" title="表单3">
          <ProFormText name="地址" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    userEvent.click(await screen.findByText('下一步'));

    expect(onCurrentChange).toHaveBeenCalledTimes(0);
    unmount();
  });

  it('waits for the final step to accept its values before submitting the wizard', async () => {
    let finishCheck!: (value: boolean) => void;
    const check = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finishCheck = resolve;
        }),
    );
    const save = vi.fn(async () => true);
    const view = render(
      <StepsForm onFinish={save}>
        <StepsForm.StepForm name="confirm" onFinish={check}>
          <ProFormText name="reference" initialValue="invoice-7" />
        </StepsForm.StepForm>
      </StepsForm>,
    );
    const submit = await view.findByText('提 交');
    fireEvent.click(submit);
    await waitFor(() => expect(check).toHaveBeenCalledTimes(1));
    expect(save).not.toHaveBeenCalled();
    await act(async () => finishCheck(false));
    expect(save).not.toHaveBeenCalled();

    fireEvent.click(submit);
    await waitFor(() => expect(check).toHaveBeenCalledTimes(2));
    await act(async () => finishCheck(true));
    expect(save).toHaveBeenCalledWith({ reference: 'invoice-7' });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('submits the final step when its callback resolves without a value', async () => {
    const save = vi.fn(async () => true);
    const view = render(
      <StepsForm onFinish={save}>
        <StepsForm.StepForm name="confirm" onFinish={async () => {}}>
          <ProFormText name="reference" initialValue="invoice-7" />
        </StepsForm.StepForm>
      </StepsForm>,
    );
    fireEvent.click(await view.findByText('提 交'));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({ reference: 'invoice-7' }),
    );
  });

  it('🐲 async onFinish', async () => {
    const fn = vi.fn();
    const currentFn = vi.fn();
    const onFinish = vi.fn();

    const html = render(
      <StepsForm onCurrentChange={currentFn} onFinish={onFinish}>
        <StepsForm.StepForm
          name="base"
          title="表单1"
          onFinish={async (values) => {
            fn(values);
            return true;
          }}
        >
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    await act(async () => {
      (await html.findByText('下一步')).click();
    });

    expect(fn).toHaveBeenCalled();
    expect(currentFn).toHaveBeenCalled();

    await act(async () => {
      (await html.findByText('提 交')).click();
    });

    await waitFor(() => {
      expect(onFinish).toHaveBeenCalled();
    });
    expect(fn).toHaveBeenCalled();
    expect(currentFn).toHaveBeenCalled();

    html.unmount();
  });

  it('🐲 submit when onFinish is null', async () => {
    const fn = vi.fn();
    const currentFn = vi.fn();

    const { unmount } = render(
      <StepsForm onCurrentChange={currentFn}>
        <StepsForm.StepForm
          name="base"
          title="表单1"
          onFinish={async (values) => {
            fn(values);
            return true;
          }}
        >
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText label="邮箱" name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    await act(async () => {
      userEvent.click(await screen.findByText('下一步'));
    });
    await waitFor(() => {
      screen.findAllByText('邮箱');
    });
    await waitFor(() => {
      expect(fn).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(currentFn).toHaveBeenCalled();
    });
    unmount();
  });

  it('🐲 onFinish return true', async () => {
    const fn = vi.fn();
    const currentFn = vi.fn();
    const { unmount } = render(
      <StepsForm
        current={1}
        onCurrentChange={(c) => {
          currentFn(c);
        }}
        onFinish={async (values) => {
          fn(values);
          return true;
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    userEvent.click(await screen.findByText('提 交'));

    await waitFor(() => {
      expect(fn).toHaveBeenCalled();
      expect(currentFn).toHaveBeenCalledWith(0);
    });
    unmount();
  });

  it('🐲 submitter render=false', () => {
    const { container } = render(
      <StepsForm
        submitter={{
          render: false,
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(
      !!container.querySelectorAll('button.ant-btn.ant-btn-primary').length,
    ).toBeFalsy();
  });

  it('🐲 submitter render props', async () => {
    const fn = vi.fn();
    const { unmount } = render(
      <StepsForm
        current={1}
        onCurrentChange={(current) => fn(current)}
        submitter={{
          render: (props) => {
            return (
              <button type="button" id="rest" onClick={() => props?.onPre?.()}>
                rest
              </button>
            );
          },
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(!!screen.findByText('rest')).toBeTruthy();

    fireEvent.click(await screen.getByText('rest'));

    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(0);
    });
    unmount();
  });

  it('🐲 current min=0', async () => {
    const fn = vi.fn();
    const { unmount } = render(
      <StepsForm
        current={0}
        onCurrentChange={(current) => {
          fn(current);
        }}
        submitter={{
          render: (props) => {
            return (
              <button
                type="button"
                data-testid="rest"
                onClick={() => props?.onReset?.()}
              >
                rest
              </button>
            );
          },
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    /** 因为上一步有限制，所以应该不触发 */
    fireEvent.click(await screen.getByTestId('rest'));
    await waitFor(() => {
      expect(fn).not.toHaveBeenCalled();
    });
    unmount();
  });

  it('🐲 current max=1', async () => {
    const fn = vi.fn();
    const { unmount } = render(
      <StepsForm
        current={1}
        onCurrentChange={(current) => {
          fn(current);
        }}
        submitter={{
          render: (props) => {
            return (
              <button
                type="button"
                data-testid="rest"
                onClick={() => props?.onSubmit?.()}
              >
                rest
              </button>
            );
          },
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    /** 因为上一步有限制，所以应该不触发 */
    fireEvent.click(await screen.getByTestId('rest'));
    await waitFor(() => {
      expect(fn).not.toHaveBeenCalled();
    });
    unmount();
  });

  it('🐲 submitter=false', async () => {
    const { container, unmount } = render(
      <StepsForm submitter={false}>
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(
      !!container.querySelector(
        '.ant-pro-steps-form-step-active button.ant-btn.ant-btn-primary',
      ),
    ).toBeFalsy();
    unmount();
  });

  it('🐲 submitter render function', async () => {
    const { container, unmount } = render(
      <StepsForm
        submitter={{
          render: () => {
            return (
              <Button id="next" key="next">
                下一步
              </Button>
            );
          },
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(!!container.querySelector('button#next')).toBeTruthy();
    unmount();
  });

  it('🐲 support stepsFormRender', async () => {
    const { container, unmount } = render(
      <StepsForm
        stepsFormRender={(dom, submitter) => {
          return (
            <div>
              <div id="content">{dom}</div>
              <div id="footer">{submitter} </div>
            </div>
          );
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(container.querySelectorAll('#content form')).toHaveLength(2);
    expect(!!container.querySelector('#content form')).toBeTruthy();
    expect(!!container.querySelector('#footer button')).toBeTruthy();
    unmount();
  });

  it('🐲 support stepsFormRender', async () => {
    const { container, unmount } = render(
      <StepsForm
        stepFormRender={(dom) => {
          return <div id="content">{dom}</div>;
        }}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name="姓名" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name="邮箱" />
        </StepsForm.StepForm>
      </StepsForm>,
    );

    expect(container.querySelectorAll('#content')).toHaveLength(1);
    expect(container.querySelectorAll('form #content')).toHaveLength(1);
    expect(container.querySelectorAll('form')).toHaveLength(2);
    expect(!!container.querySelectorAll('form #content').length).toBeTruthy();
    unmount();
  });

  it('🐲 support deepmerge form value', async () => {
    const submit = vi.fn(() => Promise.resolve());
    const html = render(
      <StepsForm
        stepFormRender={(dom) => {
          return <div id="content">{dom}</div>;
        }}
        onFinish={submit}
      >
        <StepsForm.StepForm name="base" title="表单1">
          <ProFormText name={['info', 'name']} initialValue={'chenshuai'} />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="moreInfo" title="表单2">
          <ProFormText name={['info', 'age']} initialValue={'22'} />
        </StepsForm.StepForm>
      </StepsForm>,
    );
    await act(async () => {
      (await html.findByText('下一步')).click();
    });

    await act(async () => {
      (await html.findByText('提 交')).click();
    });

    expect(submit).toHaveBeenCalledWith({
      info: {
        name: 'chenshuai',
        age: '22',
      },
    });
  });

  it('🐲 properly unregister form', async () => {
    const Forms = () => {
      const [show, setShow] = React.useState(true);
      return (
        <StepsForm>
          <StepsForm.StepForm name="step1" title="表单1">
            表单 1
            <button type="button" onClick={() => setShow(false)}>
              隐藏表单3
            </button>
          </StepsForm.StepForm>
          <StepsForm.StepForm name="step2" title="表单2">
            表单 2
          </StepsForm.StepForm>
          {show ? (
            <StepsForm.StepForm name="step3" title="表单3">
              表单 3
            </StepsForm.StepForm>
          ) : null}
        </StepsForm>
      );
    };
    const html = render(<Forms />);

    expect(html.container.querySelectorAll('.ant-steps-item')).toHaveLength(3);
    await act(async () => {
      (await html.findByText('隐藏表单3')).click();
    });
    expect(html.container.querySelectorAll('.ant-steps-item')).toHaveLength(2);
  });

  it('🐲 stepsFormRef merges values from all steps', async () => {
    const stepsFormRef = React.createRef<StepsFormRef | null>();
    const html = render(
      <StepsForm stepsFormRef={stepsFormRef} onFinish={vi.fn()}>
        <StepsForm.StepForm name="a" title="表单1">
          <ProFormText name="x" initialValue="1" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="b" title="表单2">
          <ProFormText name="y" initialValue="2" />
        </StepsForm.StepForm>
      </StepsForm>,
    );
    await act(async () => {});
    // 各 StepForm 均挂载，仅非当前步隐藏，故一开始即可合并到两步字段
    expect(stepsFormRef.current?.getAllFieldsValue()).toEqual({
      x: '1',
      y: '2',
    });
    await act(async () => {
      (await html.findByText('下一步')).click();
    });
    expect(stepsFormRef.current?.getAllFieldsValue()).toEqual({
      x: '1',
      y: '2',
    });
    expect(stepsFormRef.current?.getCurrentStep()).toBe(1);
    await act(async () => {
      stepsFormRef.current?.setCurrentStep(0);
    });
    expect(stepsFormRef.current?.getCurrentStep()).toBe(0);
  });

  it('🐛 #9583 observes one step and drives fields in another step', async () => {
    const Demo = () => {
      const stepsFormRef = React.useRef<StepsFormRef | null>(null);
      const [x, setX] = React.useState<string>();

      return (
        <>
          <span data-testid="watched-x">{x}</span>
          <StepsForm
            stepsFormRef={stepsFormRef}
            onFormChange={() => {
              setX(stepsFormRef.current?.getAllFieldsValue().x as string);
            }}
          >
            <StepsForm.StepForm name="x-set" title="XSet">
              <ProFormText name="x" fieldProps={{ 'aria-label': 'x' }} />
            </StepsForm.StepForm>
            <StepsForm.StepForm name="y-set" title="YSet">
              {x === 'show-z' ? <ProFormText name="z" /> : null}
            </StepsForm.StepForm>
          </StepsForm>
        </>
      );
    };

    const html = render(<Demo />);
    fireEvent.change(await html.findByLabelText('x'), {
      target: { value: 'show-z' },
    });

    await waitFor(() => {
      expect(html.getByTestId('watched-x')).toHaveTextContent('show-z');
      expect(html.container.querySelector('#y-set_z')).toBeInTheDocument();
    });
  });
});
