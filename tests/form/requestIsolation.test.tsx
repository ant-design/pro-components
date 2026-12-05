import { ProForm, ProFormText } from '@ant-design/pro-components';
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

it('loads sibling forms independently when they have the same request params', async () => {
  // Mount and unmount a form first so the test keeps reproducing the
  // regression. With the old module-level default key, a value of 0 is
  // falsy and useFetchData falls back to a per-instance id, which hides the
  // shared key between siblings rendered in the same commit.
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
