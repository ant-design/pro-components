import {
  LightFilter,
  ProForm,
  ProFormSelect,
  ProFormText,
  StepsForm,
} from '@ant-design/pro-components';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { ConfigProvider } from 'antd';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(cleanup);

it('preserves the previous step after a parent re-render (#8903)', async () => {
  function Demo() {
    const [count, setCount] = React.useState(0);
    return (
      <StepsForm>
        <StepsForm.StepForm name="base" title="基本信息">
          <ProFormText name="name" label="名称" />
        </StepsForm.StepForm>
        <StepsForm.StepForm name="detail" title="详细信息">
          <button type="button" onClick={() => setCount(count + 1)}>
            更新 {count}
          </button>
        </StepsForm.StepForm>
      </StepsForm>
    );
  }
  render(<Demo />);
  fireEvent.change(screen.getByLabelText('名称'), { target: { value: 'Ada' } });
  fireEvent.click(screen.getByText('下一步'));
  fireEvent.click(await screen.findByRole('button', { name: '更新 0' }));
  expect(await screen.findByText('更新 1')).toBeTruthy();
  fireEvent.click(screen.getByText('上一步'));
  await waitFor(() => expect(screen.getByLabelText('名称')).toBeVisible());
  expect(screen.getByLabelText('名称')).toHaveValue('Ada');
});

it('resolves a searchable Select label from request and submits the untouched value (#9621)', async () => {
  const finish = vi.fn(async () => true);
  const request = vi.fn(async () => [{ label: 'Shanghai', value: 'sh' }]);
  const { container } = render(
    <ProForm initialValues={{ city: 'sh' }} onFinish={finish}>
      <ProFormSelect
        name="city"
        request={request}
        fieldProps={{ showSearch: true }}
      />
    </ProForm>,
  );
  expect(await screen.findByTitle('Shanghai')).toBeVisible();
  expect(request).toHaveBeenCalled();
  fireEvent.submit(container.querySelector('form')!);
  await waitFor(() => expect(finish).toHaveBeenCalledWith({ city: 'sh' }));
});

it('inherits ConfigProvider allowClear and respects explicit field overrides (#8745)', () => {
  const options = [{ label: 'Shanghai', value: 'sh' }];
  render(
    <ConfigProvider
      input={{ allowClear: false }}
      select={{ allowClear: false }}
    >
      <ProForm
        submitter={false}
        initialValues={{
          name: 'Ada',
          city: 'sh',
          otherName: 'Bob',
          otherCity: 'sh',
        }}
      >
        <div data-testid="inherited">
          <ProFormText name="name" />
          <ProFormSelect name="city" options={options} />
        </div>
        <div data-testid="explicit">
          <ProFormText name="otherName" allowClear />
          <ProFormSelect
            name="otherCity"
            fieldProps={{ allowClear: true }}
            options={options}
          />
        </div>
      </ProForm>
    </ConfigProvider>,
  );
  const clear = '.ant-input-clear-icon, .ant-select-clear';
  expect(
    screen.getByTestId('explicit').querySelectorAll('.ant-input-clear-icon'),
  ).toHaveLength(1);
  expect(
    screen.getByTestId('explicit').querySelector('.ant-select-clear'),
  ).toBeTruthy();
  expect(screen.getByTestId('inherited').querySelectorAll(clear)).toHaveLength(
    0,
  );
});

it('updates the LightFilter Select clear action when the provider changes (#8745)', async () => {
  const field = (
    <LightFilter initialValues={{ city: 'sh' }}>
      <LightFilter.select
        name="city"
        label="City"
        valueEnum={{ sh: 'Shanghai' }}
      />
    </LightFilter>
  );
  const { rerender, container } = render(
    <ConfigProvider>{field}</ConfigProvider>,
  );
  const clear = () =>
    container.querySelector('.ant-pro-core-field-label-close');
  await waitFor(() => expect(clear()).toBeTruthy());
  rerender(
    <ConfigProvider select={{ allowClear: false }}>{field}</ConfigProvider>,
  );
  await waitFor(() => expect(clear()).toBeNull());
  expect(container).toHaveTextContent('Shanghai');
});
