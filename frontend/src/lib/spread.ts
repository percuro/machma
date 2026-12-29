/**
 * Starting afresh: what was left undone, spread over the next days so that no day gets more than
 * a few tasks. It only moves the date shown, as postponing does: nothing counts as done, and a
 * fixed task keeps its rhythm.
 */
import { addDays } from './dates';
import { addInterval, nextSlotAfter } from './recurrence';
import type { Task } from './types';

/** From this many overdue tasks on, starting afresh is offered. */
export const MANY_OVERDUE = 5;
/** As many tasks as a person gets on one day, what is due there anyway included */
const PER_DAY = 3;
const DAYS = 14;

export interface Planned {
  task: Task;
  day: string;
}

/** The last day a task can move to: the day before it comes again by itself. */
function latest(task: Task, today: string): string {
  const end = addDays(today, DAYS - 1);
  if (task.rule.freq === 'once') return end;
  const again = task.rule.base === 'floating' ? addInterval(task.rule, today) : nextSlotAfter(task.rule, task.anchor_on, today);
  const before = addDays(again, -1);
  return before < end ? before : end;
}

/** The plan, by day: whatever waits longest comes first. ``all``: what is due on the days anyway. */
export function spread(overdue: readonly Task[], all: readonly Task[], today: string): Planned[] {
  const load = new Map<string, number>();
  // Everyone has their own days; what is open to anyone is nobody's
  const slot = (task: Task, day: string) => `${task.assignee_id ?? 0} ${day}`;
  const add = (task: Task, day: string) => load.set(slot(task, day), (load.get(slot(task, day)) ?? 0) + 1);
  for (const task of all) if (task.due_on !== null && task.due_on >= today && task.status !== 'closed') add(task, task.due_on);
  const waiting = [...overdue].sort((a, b) => b.overdue_days - a.overdue_days || a.title.localeCompare(b.title));
  const planned = waiting.map((task) => {
    const last = latest(task, today);
    let best = today;
    for (let day = today; day <= last; day = addDays(day, 1)) {
      const here = load.get(slot(task, day)) ?? 0;
      if (here < (load.get(slot(task, best)) ?? 0)) best = day;
      if (here < PER_DAY) {
        best = day;
        break;
      }
    }
    add(task, best);
    return { task, day: best };
  });
  return planned.sort((a, b) => a.day.localeCompare(b.day));
}
