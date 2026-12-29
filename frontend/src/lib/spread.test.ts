import { describe, expect, it } from 'vitest';
import { task } from '../test/tasks';
import { addDays } from './dates';
import { DEFAULT_RULE } from './recurrence';
import { spread } from './spread';

const TODAY = '2026-12-01';
let id = 100;
const overdue = (days: number, more: Parameters<typeof task>[0] = {}) =>
  task({ id: id++, title: `Task ${id}`, due_on: addDays(TODAY, -days), status: 'overdue', overdue_days: days, assignee_id: 1, ...more });

describe('starting afresh', () => {
  it('gives no day more than three, the longest overdue first', () => {
    const waiting = [2, 9, 4, 1, 7].map((days) => overdue(days));
    const plan = spread(waiting, waiting, TODAY);
    expect(plan.map((item) => [item.task.overdue_days, item.day])).toEqual([
      [9, TODAY], [7, TODAY], [4, TODAY], [2, '2026-12-02'], [1, '2026-12-02'],
    ]);
  });

  it('counts what is due anyway, for each person on their own', () => {
    const due = [1, 2, 3].map(() => task({ id: id++, due_on: TODAY, status: 'today', assignee_id: 1 }));
    const mine = overdue(3);
    const theirs = overdue(3, { assignee_id: 2 });
    const plan = spread([mine, theirs], [...due, mine, theirs], TODAY);
    expect(plan.find((item) => item.task === mine)!.day).toBe('2026-12-02');
    expect(plan.find((item) => item.task === theirs)!.day).toBe(TODAY);
  });

  it('keeps what comes every day today, and a fixed one before its next date', () => {
    const due = [1, 2, 3].map(() => task({ id: id++, due_on: TODAY, status: 'today', assignee_id: 1 }));
    const daily = overdue(3, { rule: { ...DEFAULT_RULE, freq: 'day' }, anchor_on: '2026-11-01' });
    // Every Thursday: 3 December is the next one
    const thursdays = overdue(5, { rule: { ...DEFAULT_RULE, freq: 'week', weekdays: 8 }, anchor_on: '2026-11-05' });
    const plan = spread([daily, thursdays], [...due, daily, thursdays], TODAY);
    expect(plan.find((item) => item.task === daily)!.day).toBe(TODAY);
    expect(plan.find((item) => item.task === thursdays)!.day).toBe('2026-12-02');
  });

  it('goes on two weeks and then takes the emptiest day', () => {
    const waiting = Array.from({ length: 50 }, () => overdue(3, { rule: { ...DEFAULT_RULE, freq: 'once' } }));
    const plan = spread(waiting, waiting, TODAY);
    const days = new Map<string, number>();
    for (const { day } of plan) days.set(day, (days.get(day) ?? 0) + 1);
    expect(days.size).toBe(14);
    expect(Math.max(...days.values())).toBe(4);
  });
});
