import { fireEvent, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SettingDrawer } from '../../src/layout/components/SettingDrawer';

vi.mock('../../src/layout/locales/messages', () => ({ locales: {} }));

it('keeps drawer controls readable when no selected locale has drawer translations', async () => {
  const onSettingChange = vi.fn();
  const view = render(
    <SettingDrawer
      collapse
      defaultSettings={{ layout: 'mix' }}
      onSettingChange={onSettingChange}
    />,
  );
  try {
    await view.findByText('Navigation Mode');
    expect(view.getByText('Split Menus')).toBeTruthy();
    expect(view.getByText('Menu Header')).toBeTruthy();
    expect(view.getByText('Copy Settings')).toBeTruthy();
    expect(view.baseElement.textContent).not.toContain('app.setting.');
    fireEvent.click(view.baseElement.querySelector('.regional-footer')!);
    await waitFor(() =>
      expect(onSettingChange).toHaveBeenCalledWith(
        expect.objectContaining({ footerRender: false }),
      ),
    );
  } finally {
    view.unmount();
  }
});
