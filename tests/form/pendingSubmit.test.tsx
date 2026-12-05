import { ProForm } from '@ant-design/pro-components';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

it('accepts one pending submission when loading is controlled', async () => {
  let finish!: () => void;
  const onFinish = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const { container } = render(<ProForm loading={false} onFinish={onFinish} />);
  const form = container.querySelector('form')!;
  fireEvent.submit(form);
  await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));
  await act(async () => {
    fireEvent.submit(form);
  });
  expect(onFinish).toHaveBeenCalledTimes(1);

  await act(async () => finish());
  fireEvent.submit(form);
  await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(2));
  await act(async () => finish());
});
