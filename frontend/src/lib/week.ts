/**
 * The days ahead as a plan: what is due on each day, and for tasks that repeat also the dates
 * that follow, with whose turn it will be. The dates that follow are worked out as if every
 * task were done on its day, by the person whose turn it is; they are a preview, not a promise.
 */
import { addDays } from './dates';
import { byDue, tickLocally } from './tasks';
import type { Task } from './types';

export interface PlanDay {
  day: string;
  /** Due on this day now: these can be ticked off */
  due: Task[];
  /** A later date of a task that repeats, as it will stand then */
  coming: Task[];
}

export interface WeekPlan {
  overdue: Task[];
  days: PlanDay[];
}

/** Dates of one task never run away: a daily task has seven in a week */
const MAX_PER_TASK = 14;

/**
 * What comes every single day would fill every day of the plan and say nothing: it stands on
 * its next day only. In turns it does say something, namely whose day each one is.
 */
const everyDay = (task: Task) => task.rule.freq === 'day' && task.rule.interval === 1 && task.assign_mode !== 'rotation';

/** The task as it will stand on its further dates up to ``until``, each done on its day. */
export function comingDates(task: Task, today: string, until: string, active: ReadonlySet<number>, me: number): Task[] {
  if (task.rule.freq === 'once' || task.closed || !task.due_on) return [];
  const coming: Task[] = [];
  let state = task;
  for (let round = 0; round < MAX_PER_TASK; round++) {
    const due = state.due_on!;
    let next: Task;
    try {
      // Overdue cannot be done in the past: it is done today, and the series goes on from there
      next = tickLocally(state, { kind: 'done', on: due < today ? today : due, doneBy: null }, active, me, today);
    } catch {
      break;
    }
    if (!next.due_on || next.due_on <= due || next.due_on > until) break;
    coming.push(next);
    state = next;
  }
  return coming;
}

export function weekPlan(tasks: Task[], today: string, active: ReadonlySet<number>, me: number, length = 7): WeekPlan {
  const until = addDays(today, length - 1);
  const open = tasks.filter((task) => !task.closed && task.due_on);
  const days: PlanDay[] = Array.from({ length }, (_, index) => ({ day: addDays(today, index), due: [], coming: [] }));
  const byDay = new Map(days.map((entry) => [entry.day, entry]));
  for (const task of open) {
    byDay.get(task.due_on!)?.due.push(task);
    if (everyDay(task)) continue;
    for (const later of comingDates(task, today, until, active, me)) byDay.get(later.due_on!)?.coming.push(later);
  }
  for (const entry of days) {
    entry.due.sort(byDue);
    entry.coming.sort(byDue);
  }
  return { overdue: open.filter((task) => task.due_on! < today).sort(byDue), days };
}
