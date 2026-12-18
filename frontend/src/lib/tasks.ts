/**
 * Tasks as the person sees them: whose turn it is, where a task stands today, and what ticking
 * it off does, at once and without a connection. The server decides the same way
 * (backend/app/services/task_service.py, completion_service.py); its answer replaces this.
 */
import { advance, dueStatus, missedCount, type RecurrenceState } from './recurrence';
import type { Task } from './types';

export interface Turn {
  index: number;
  userId: number;
}

export function stateOf(task: Task): RecurrenceState {
  return {
    series_due: task.series_due,
    due_on: task.due_on,
    last_done_on: task.last_done_on,
    rotation_pos: task.rotation_pos,
    closed: task.closed,
  };
}

/** Whose turn it is: from rotation_pos on, the first member still in the household. */
export function currentTurn(task: Pick<Task, 'assign_mode' | 'rotation' | 'rotation_pos'>, active: ReadonlySet<number>): Turn | null {
  const order = task.rotation;
  if (task.assign_mode !== 'rotation' || order.length === 0) return null;
  for (let step = 0; step < order.length; step++) {
    const index = (task.rotation_pos + step) % order.length;
    if (active.has(order[index])) return { index, userId: order[index] };
  }
  return null;
}

/** Who the task is for now: the person (while a member), whose turn it is, or nobody in particular. */
export function effectiveAssignee(task: Task, active: ReadonlySet<number>): number | null {
  if (task.assign_mode === 'person') return task.assignee_id !== null && active.has(task.assignee_id) ? task.assignee_id : null;
  return currentTurn(task, active)?.userId ?? null;
}

/** The task as it stands on ``today`` (the server's answer may be from before midnight). */
export function onDay(task: Task, today: string): Task {
  const [status, overdue] = dueStatus(task, today);
  const missed = task.rule.freq === 'once' ? 0 : missedCount(task.rule, task.anchor_on, stateOf(task), today);
  if (status === task.status && overdue === task.overdue_days && missed === task.missed) return task;
  return { ...task, status, overdue_days: overdue, missed };
}

export interface Tick {
  kind: 'done' | 'skip';
  /** The household's day it was done on */
  on: string;
  /** Whom it counts for; null: the person it is for, or whoever taps */
  doneBy: number | null;
}

/** Whom a tick counts for when nobody says otherwise. */
export function creditFor(task: Task, active: ReadonlySet<number>, me: number): number {
  return effectiveAssignee(task, active) ?? me;
}

/** The task after a tick, the way the server will see it. */
export function tickLocally(task: Task, tick: Tick, active: ReadonlySet<number>, me: number, today: string): Task {
  let state = stateOf(task);
  let rotate = false;
  if (tick.kind === 'done') {
    const turn = currentTurn(task, active);
    // The turn passes on only when the person whose turn it was gets the credit
    rotate = turn !== null && (tick.doneBy ?? creditFor(task, active, me)) === turn.userId;
    if (rotate && turn) state = { ...state, rotation_pos: turn.index };
  }
  const after = advance(state, task.rule, task.anchor_on, { kind: tick.kind, on: tick.on, rotate });
  const next: Task = {
    ...task,
    series_due: after.series_due,
    due_on: after.due_on,
    last_done_on: after.last_done_on,
    rotation_pos: after.rotation_pos,
    closed: after.closed,
    version: task.version + 1,
  };
  if (next.assign_mode === 'rotation') next.assignee_id = currentTurn(next, active)?.userId ?? null;
  return onDay(next, today);
}

const RANK: Record<Task['status'], number> = { overdue: 0, today: 1, soon: 2, later: 3, someday: 4, closed: 5 };

/** Overdue first, then by date; some day and done at the end. */
export function byDue(a: Task, b: Task): number {
  return RANK[a.status] - RANK[b.status] || (a.due_on ?? '').localeCompare(b.due_on ?? '') || a.title.localeCompare(b.title);
}

export type Filter = 'mine' | 'all' | 'open';

export function shown(task: Task, filter: Filter, me: number): boolean {
  if (filter === 'mine') return task.assignee_id === me;
  if (filter === 'open') return task.assignee_id === null;
  return true;
}

/** What a list still holds: due now or soon, and one-off tasks for some day. */
export const isOpen = (task: Task) => task.status !== 'closed' && task.status !== 'later';

/** The parts of a list, in the order they are shown. */
export const LIST_SECTIONS = ['due', 'later', 'someday', 'closed'] as const;
export type ListSection = (typeof LIST_SECTIONS)[number];

/** Where a task stands in its list: due now or within days, later, for some day, or done. */
export function listSection(task: Task): ListSection {
  if (task.status === 'closed' || task.status === 'later' || task.status === 'someday') return task.status;
  return 'due';
}

/** Lower case without accents, so "gieß" finds "Gießen" and "mull" finds "Müll". */
const plain = (text: string) =>
  text
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss');

/** Whether every word of the search is in the title or the note of the task. */
export function matches(task: Pick<Task, 'title' | 'note'>, query: string): boolean {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const text = plain(`${task.title} ${task.note ?? ''}`);
  return words.every((word) => text.includes(word));
}

/** Two letters for the circle next to a name: "Lena" → "LE", "Anna Berg" → "AB". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length > 1 ? [...words[0]][0] + [...words[1]][0] : [...words[0]].slice(0, 2).join('');
  return letters.toLocaleUpperCase();
}
