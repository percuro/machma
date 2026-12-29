import { afterEach, describe, expect, it, vi } from 'vitest';
import { task } from '../test/tasks';
import { dueFor, showBadge } from './badge';

describe('the number on the icon', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is what is due for the person, not for others and not what comes', () => {
    const tasks = [
      task({ assignee_id: 1, status: 'overdue' }),
      task({ assignee_id: 1, status: 'today' }),
      task({ assignee_id: 1, status: 'soon' }),
      task({ assignee_id: 2, status: 'today' }),
      task({ assignee_id: null, status: 'today' }),
    ];
    expect(dueFor(tasks, 1)).toBe(2);
  });

  it('goes away with the last one, and a browser without it does nothing', () => {
    const setAppBadge = vi.fn(() => Promise.resolve());
    const clearAppBadge = vi.fn(() => Promise.reject(new Error('refused')));
    vi.stubGlobal('navigator', { setAppBadge, clearAppBadge });
    showBadge(3);
    expect(setAppBadge).toHaveBeenCalledWith(3);
    showBadge(0);
    expect(clearAppBadge).toHaveBeenCalled();
    vi.stubGlobal('navigator', {});
    expect(() => showBadge(2)).not.toThrow();
  });
});
