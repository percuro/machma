/**
 * The number on the app's icon: what is due for the person today, overdue included. Only an
 * installed app has one, on an iPhone only when notifications are allowed; elsewhere nothing happens.
 */
import type { Task } from './types';

export function dueFor(tasks: readonly Task[], me: number): number {
  return tasks.filter((task) => task.assignee_id === me && (task.status === 'overdue' || task.status === 'today')).length;
}

export function showBadge(count: number): void {
  // Not every browser has it, and one that has it may refuse
  const shown = count > 0 ? navigator.setAppBadge?.(count) : navigator.clearAppBadge?.();
  shown?.catch(() => undefined);
}
