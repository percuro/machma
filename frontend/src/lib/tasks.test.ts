import { describe, expect, it } from 'vitest';
import { DEFAULT_RULE } from './recurrence';
import { task } from '../test/tasks';
import { byDue, currentTurn, effectiveAssignee, initials, listSection, matches, onDay, tickLocally } from './tasks';

// Tuesday, 1 December 2026
const TODAY = '2026-12-01';
const ALEX = 1;
const SAM = 2;
const EMMA = 3;

const everyone = new Set([ALEX, SAM, EMMA]);
const inTurns = task({ assign_mode: 'rotation', rotation: [ALEX, SAM, EMMA], assignee_id: ALEX });

describe('whose turn it is', () => {
  it('skips members who left', () => {
    const turn = currentTurn({ ...inTurns, rotation_pos: 1 }, new Set([ALEX, EMMA]));
    expect(turn).toEqual({ index: 2, userId: EMMA });
    expect(currentTurn(inTurns, new Set())).toBeNull();
  });

  it('is nobody in particular for a person who left', () => {
    expect(effectiveAssignee(task({ assign_mode: 'person', assignee_id: SAM }), new Set([ALEX]))).toBeNull();
  });
});

describe('ticking off on the device', () => {
  it('moves a fixed series on and counts up the version', () => {
    const after = tickLocally(task(), { kind: 'done', on: TODAY, doneBy: null }, everyone, ALEX, TODAY);
    expect([after.due_on, after.last_done_on, after.status, after.version]).toEqual(['2026-12-08', TODAY, 'later', 5]);
  });

  it('passes the turn on when whose turn it was gets the credit', () => {
    expect(tickLocally(inTurns, { kind: 'done', on: TODAY, doneBy: null }, everyone, SAM, TODAY).assignee_id).toBe(SAM);
  });

  it('leaves the turn when someone else does it for themselves', () => {
    expect(tickLocally(inTurns, { kind: 'done', on: TODAY, doneBy: SAM }, everyone, SAM, TODAY).assignee_id).toBe(ALEX);
  });

  it('passes the turn on when a parent ticks it off for the child whose turn it is', () => {
    const emmas = { ...inTurns, rotation_pos: 2, assignee_id: EMMA };
    expect(tickLocally(emmas, { kind: 'done', on: TODAY, doneBy: null }, everyone, ALEX, TODAY).assignee_id).toBe(ALEX);
  });

  it('skipping moves the date on, not the turn', () => {
    const after = tickLocally(inTurns, { kind: 'skip', on: TODAY, doneBy: null }, everyone, ALEX, TODAY);
    expect([after.due_on, after.assignee_id, after.last_done_on]).toEqual(['2026-12-08', ALEX, null]);
  });

  it('closes a one-off task', () => {
    const once = task({ rule: DEFAULT_RULE, series_due: null, due_on: null, status: 'someday' });
    expect(tickLocally(once, { kind: 'done', on: TODAY, doneBy: null }, everyone, ALEX, TODAY).status).toBe('closed');
  });
});

describe('where a task stands', () => {
  it('follows the day the device has', () => {
    const shown = onDay(task({ due_on: '2026-11-29', series_due: '2026-11-29' }), TODAY);
    expect([shown.status, shown.overdue_days]).toEqual(['overdue', 2]);
    const same = task();
    expect(onDay(same, TODAY)).toBe(same);
  });

  it('sorts overdue first, some day and done last', () => {
    const tasks = [
      task({ id: 1, status: 'closed', due_on: '2026-11-30' }),
      task({ id: 2, status: 'someday', due_on: null }),
      task({ id: 3, status: 'soon', due_on: '2026-12-03' }),
      task({ id: 4, status: 'overdue', due_on: '2026-11-20' }),
      task({ id: 5, status: 'today' }),
    ];
    expect(tasks.sort(byDue).map((t) => t.id)).toEqual([4, 5, 3, 2, 1]);
  });
});

it('makes two letters of a name', () => {
  expect([initials('Lena'), initials('Anna Berg'), initials(' émile '), initials('')]).toEqual(['LE', 'AB', 'ÉM', '?']);
});

describe('the parts of a list', () => {
  it('puts overdue, today and soon together as due', () => {
    for (const status of ['overdue', 'today', 'soon'] as const) expect(listSection(task({ status }))).toBe('due');
  });

  it('keeps later, some day and done apart', () => {
    for (const status of ['later', 'someday', 'closed'] as const) expect(listSection(task({ status }))).toBe(status);
  });
});

describe('searching', () => {
  const bins = task({ title: 'Restmüll rausstellen', note: 'Tonne steht im Hof' });

  it('finds words of the title and the note, in any order', () => {
    expect(matches(bins, 'hof rest')).toBe(true);
    expect(matches(bins, 'Tonne')).toBe(true);
    expect(matches(bins, 'Biomüll')).toBe(false);
  });

  it('ignores case and accents', () => {
    expect(matches(bins, 'RESTMULL')).toBe(true);
    expect(matches(task({ title: 'Pflanzen gießen' }), 'giessen')).toBe(true);
  });

  it('finds nothing for an empty search', () => {
    expect(matches(bins, '  ')).toBe(false);
  });
});
