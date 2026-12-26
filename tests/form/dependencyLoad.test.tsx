import { ProForm, ProFormText } from '@ant-design/pro-components';
import { render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

it('isolates a failed dependency chunk and retries on remount', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const view = (key: string) => (
    <ProForm submitter={false}>
      <ProFormText name="source" fieldProps={{ id: 'source' }} />
      <ProFormText
        key={key}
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
    const { container, rerender } = render(view('offline'));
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
    rerender(view('online'));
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
