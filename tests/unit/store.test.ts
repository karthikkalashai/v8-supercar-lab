import { describe, it, expect, vi } from 'vitest';
import { Store } from '../../src/state/store';

describe('Store reactive pub/sub', () => {
  it('notifies subscribers only when values actually change', () => {
    const s = new Store();
    const listener = vi.fn();
    const unsub = s.subscribe(listener);

    s.setState({ shellMode: 'on' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(s.getState().shellMode).toBe('on');

    // Setting same value should not trigger another notification
    s.setState({ shellMode: 'on' });
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    s.setState({ shellMode: 'off' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('tracks removed and fitted parts cleanly', () => {
    const s = new Store();
    s.markRemoved('wheel_rl');
    s.markRemoved('wheel_rl');
    expect(s.getState().removedPartIds).toEqual(['wheel_rl']);
    expect(s.isRemoved('wheel_rl')).toBe(true);

    s.markFitted('wheel_rl');
    expect(s.getState().removedPartIds).toEqual([]);
    expect(s.isRemoved('wheel_rl')).toBe(false);
  });
});
