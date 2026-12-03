import { DEFAULT_RULE } from '../lib/recurrence';
import type { Task } from '../lib/types';

/** A weekly task due on Tuesday, 1 December 2026, for tests. */
export function task(change: Partial<Task> = {}): Task {
  return {
    id: 10,
    list_id: 1,
    title: 'Bad putzen',
    note: null,
    rule: { ...DEFAULT_RULE, freq: 'week' },
    anchor_on: '2026-11-03',
    series_due: '2026-12-01',
    due_on: '2026-12-01',
    last_done_on: null,
    closed: false,
    assign_mode: 'open',
    assignee_id: null,
    rotation: [],
    rotation_pos: 0,
    status: 'today',
    overdue_days: 0,
    missed: 0,
    version: 4,
    ...change,
  };
}
