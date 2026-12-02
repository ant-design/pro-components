import { ProForm, ProFormText } from '@ant-design/pro-components';
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

it('loads sibling forms independently when they have the same request params', async () => {
  const existing = render(<ProForm submitter={false} />);
  existing.unmount();

  const billing = vi.fn(async () => ({ name: 'Billing contact' }));
  const shipping = vi.fn(async () => ({ name: 'Shipping contact' }));
  const view = render(
    <>
      <ProForm request={billing} params={{ order: 1 }}>
        <ProFormText name="name" />
      </ProForm>
      <ProForm request={shipping} params={{ order: 1 }}>
        <ProFormText name="name" />
      </ProForm>
    </>,
  );

  expect(await view.findByDisplayValue('Shipping contact')).toBeInTheDocument();
  expect(view.getByDisplayValue('Billing contact')).toBeInTheDocument();
  expect(billing).toHaveBeenCalledTimes(1);
  expect(shipping).toHaveBeenCalledTimes(1);
});
