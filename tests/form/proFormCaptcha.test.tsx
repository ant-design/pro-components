import { ProForm, ProFormCaptcha } from '@ant-design/pro-components';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { Button, message } from 'antd';
import React, { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

describe('ProFormCaptcha', () => {
  it('😊 ProFormCaptcha Manual open', async () => {
    const captchaRef =
      React.createRef<
        import('../../src/form/components/Captcha/typing').CaptFieldRef
      >();
    const fn = vi.fn();

    const TimingText = '获取验证码';

    const html = render(
      <ProForm
        title="新建表单"
        submitter={{
          render: () => {
            return [
              <Button
                htmlType="button"
                type="primary"
                onClick={() => {
                  captchaRef.current?.startTiming();
                }}
                key="edit"
                id="start"
              >
                手动开始计数
              </Button>,
              <Button
                htmlType="button"
                id="end"
                onClick={() => {
                  captchaRef.current?.endTiming();
                }}
                key="end"
              >
                手动结束计数
              </Button>,
            ];
          },
        }}
        onFinish={async () => {
          message.success('提交成功');
          return true;
        }}
      >
        <ProFormCaptcha
          onGetCaptcha={() => {
            return new Promise((resolve, reject) => {
              fn(TimingText);
              reject(new Error('模拟报错'));
            });
          }}
          captchaProps={{
            id: 'captchaButton',
          }}
          fieldRef={captchaRef}
          name="code"
        />
      </ProForm>,
    );

    await act(async () => {
      const dom = await html.findByText('获取验证码');
      fireEvent.click(dom);
    });

    expect(fn).toHaveBeenCalledWith(TimingText);

    await act(async () => {
      const dom = await html.findByText('手动开始计数');
      fireEvent.click(dom);
    });

    expect(
      html.container.querySelectorAll('#captchaButton')[0],
    ).toHaveTextContent('60 秒后重新获取');

    await act(async () => {
      const dom = await html.findByText('手动结束计数');
      fireEvent.click(dom);
    });

    expect(
      html.container.querySelectorAll('#captchaButton')[0],
    ).toHaveTextContent('获取验证码');

    expect(captchaRef.current).toBeTruthy();

    expect(
      html.container.querySelectorAll('#captchaButton')[0],
    ).toHaveTextContent('获取验证码');
  });
});
