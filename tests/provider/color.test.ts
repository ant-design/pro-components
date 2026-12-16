import { describe, expect, it } from 'vitest';
import { lighten, setAlpha } from '../../src/provider/useStyle';

describe('setAlpha', () => {
  it('replaces existing alpha and preserves RGB formatting', () => {
    expect(setAlpha('rgba(10, 20, 30, 0.5)', 0.1234)).toBe(
      'rgba(10, 20, 30, 0.12)',
    );
    expect(setAlpha('#abc', 0)).toBe('rgba(170, 187, 204, 0)');
    expect(setAlpha('#abc', 1)).toBe('rgb(170, 187, 204)');
    expect(setAlpha('#abc', -1)).toBe('rgb(170, 187, 204)');
  });
});

describe('lighten', () => {
  it('preserves HSL saturation and returns opaque hex colors', () => {
    expect(lighten('#1677ff', 10)).toBe('#4995ff');
    expect(lighten('rgba(255, 0, 0, 0.5)', 10)).toBe('#ff3333');
  });

  it('clamps lightness to the valid range', () => {
    expect(lighten('#000', 50)).toBe('#808080');
    expect(lighten('#eee', 50)).toBe('#ffffff');
    expect(lighten('#111', -50)).toBe('#000000');
  });
});
