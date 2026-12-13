import type { ButtonProps, InputProps } from 'antd';
import { Button, Form, Input } from 'antd';
import type { NamePath } from 'antd/lib/form/interface';
import React, { useEffect, useImperativeHandle, useState } from 'react';
import { useIntl } from '../../../provider';
import type { ProFormFieldItemProps } from '../../typing';
import { createProFormField } from '../FormItem/createProFormField';

export type ProFormCaptchaProps = ProFormFieldItemProps<InputProps> & {
  /** @name 倒计时的秒数 */
  countDown?: number;

  /** 手机号的 name */
  phoneName?: NamePath;

  /** @name 获取验证码的方法 */
  onGetCaptcha: (mobile: string) => Promise<void>;

  /** @name 计时回调 */
  onTiming?: (count: number) => void;

  /** @name 渲染按钮的文字 */
  captchaTextRender?: (timing: boolean, count: number) => React.ReactNode;

  /** @name 获取按钮验证码的props */
  captchaProps?: ButtonProps;

  value?: unknown;
  onChange?: unknown;
};

export type CaptFieldRef = {
  /** 原生 DOM 元素引用 */
  nativeElement: HTMLDivElement;
  /** 聚焦方法 */
  focus: () => void;
  /** 开始计时 */
  startTiming: () => void;
  /** 结束计时 */
  endTiming: () => void;
};

const BaseProFormCaptcha: React.FC<ProFormCaptchaProps> = React.forwardRef(
  (props, ref: React.ForwardedRef<import('./typing').CaptFieldRef>) => {
    const form = Form.useFormInstance();
    const intl = useIntl();
    const [count, setCount] = useState<number>(props.countDown || 60);
    const [timing, setTiming] = useState(false);
    const [loading, setLoading] = useState<boolean>();
    const containerRef = React.useRef<HTMLDivElement>(null);
    const inputRef = React.useRef<import('antd').InputRef>(null);
    // 这么写是为了防止restProps中 带入 onChange, defaultValue, rules props tabUtil
    const {
      rules: _rules,
      name: _name,
      phoneName,
      fieldProps,
      onTiming,
      // #8899: 默认文案走 i18n（captcha.getCaptcha / captcha.retryAfter），
      // 传入 captchaTextRender 时仍优先用户自定义
      captchaTextRender,
      captchaProps,
      ...restProps
    } = props;

    const defaultCaptchaText = (paramsTiming: boolean, paramsCount: number) => {
      return paramsTiming
        ? intl
            .getMessage('captcha.retryAfter', '{count} 秒后重新获取')
            ?.replace('{count}', String(paramsCount))
        : intl.getMessage('captcha.getCaptcha', '获取验证码');
    };

    const onGetCaptcha = async (mobile: string) => {
      try {
        setLoading(true);
        await restProps.onGetCaptcha(mobile);
        setLoading(false);
        setTiming(true);
      } catch (error) {
        setTiming(false);
        setLoading(false);
        console.log(error);
      }
    };
    /**
     * 暴露ref方法
     */
    useImperativeHandle(ref, () => ({
      nativeElement: containerRef.current!,
      focus: () => inputRef.current?.focus(),
      startTiming: () => setTiming(true),
      endTiming: () => setTiming(false),
    }));

    useEffect(() => {
      let interval: ReturnType<typeof setInterval> | undefined;
      const { countDown } = props;
      if (timing) {
        interval = setInterval(() => {
          setCount((preSecond) => {
            if (preSecond <= 1) {
              setTiming(false);
              clearInterval(interval);
              // 重置秒数
              return countDown || 60;
            }
            return preSecond - 1;
          });
        }, 1000);
      }
      return () => clearInterval(interval);
    }, [timing]);

    useEffect(() => {
      if (onTiming) {
        onTiming(count);
      }
    }, [count, onTiming]);

    return (
      <div
        ref={containerRef}
        style={{
          ...fieldProps?.style,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <Input
          {...fieldProps}
          ref={inputRef}
          style={{
            flex: 1,
            transition: 'width .3s',
            marginRight: 8,
            ...fieldProps?.style,
          }}
        />
        <Button
          style={{
            display: 'block',
          }}
          disabled={timing}
          loading={loading}
          {...captchaProps}
          onClick={async () => {
            try {
              if (phoneName) {
                await form.validateFields([phoneName].flat(1) as string[]);
                const mobile = form.getFieldValue(
                  [phoneName].flat(1) as string[],
                );
                await onGetCaptcha(mobile);
              } else {
                await onGetCaptcha('');
              }
            } catch (error) {
              console.log(error);
            }
          }}
        >
          {(captchaTextRender ?? defaultCaptchaText)(timing, count)}
        </Button>
      </div>
    );
  },
);

const ProFormCaptcha = createProFormField(
  BaseProFormCaptcha,
) as typeof BaseProFormCaptcha;

export default ProFormCaptcha;
