import {
  ProForm,
  ProFormSelect,
  ProFormText,
} from '@ant-design/pro-components';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

it('keeps failed fields isolated and restores live requests on retry', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const request = vi.fn(async ({ source }: Record<string, unknown>) => [
    { value: String(source ?? ''), label: 'value' },
  ]);
  const view = (
    <ProForm submitter={false}>
      <ProFormText name="source" fieldProps={{ id: 'source' }} />
      <ProFormSelect
        request={request}
        name="target"
        dependencies={['source']}
        fieldProps={{ id: 'target' }}
      />
    </ProForm>
  );
  vi.doMock(
    '../../src/form/components/FormItem/proFormFieldDependencyBranch',
    () => {
      throw new Error('chunk unavailable');
    },
  );
  try {
    const { container, getByRole } = render(view);
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        'Failed to load ProForm field dependencies',
        expect.anything(),
      ),
    );
    const source = container.querySelector('#source');
    expect(source).toBeTruthy();
    await waitFor(() =>
      expect(container.querySelector('#target')).toBeTruthy(),
    );
    vi.doUnmock(
      '../../src/form/components/FormItem/proFormFieldDependencyBranch',
    );
    expect(request).not.toHaveBeenCalled();
    fireEvent.change(source!, { target: { value: 'fresh' } });
    fireEvent.click(getByRole('button', { name: '刷新' }));
    await waitFor(() =>
      expect(
        request.mock.calls.some(([params]) => params.source === 'fresh'),
      ).toBe(true),
    );
    fireEvent.change(source!, { target: { value: 'updated' } });
    await waitFor(() =>
      expect(
        request.mock.calls.some(([params]) => params.source === 'updated'),
      ).toBe(true),
    );
    await waitFor(() =>
      expect(container.querySelector('#target')).toBeTruthy(),
    );
    expect(container.querySelector('#source')).toBe(source);
    expect(
      error.mock.calls.filter(
        ([message]) => message === 'Failed to load ProForm field dependencies',
      ),
    ).toHaveLength(1);
  } finally {
    vi.doUnmock(
      '../../src/form/components/FormItem/proFormFieldDependencyBranch',
    );
    error.mockRestore();
  }
});
