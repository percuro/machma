import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { boardKey, usePutResult } from '../hooks/useBoard';
import { useFormat } from '../hooks/useFormat';
import { useGroupId } from '../hooks/useGroupData';
import { useT } from '../i18n';
import { apiFetch, errorText } from '../lib/api';
import { spread } from '../lib/spread';
import type { SpreadResult, Task } from '../lib/types';
import { useFeedback } from './feedback-context';
import { Sheet } from './Sheet';

interface Props {
  overdue: Task[];
  all: Task[];
  today: string;
  onClose: () => void;
}

/** What was left undone, on the days it would move to: seen before anything changes. */
export function FreshStartSheet({ overdue, all, today, onClose }: Props) {
  const t = useT();
  const f = t.fresh;
  const gid = useGroupId();
  const format = useFormat();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();
  const put = usePutResult();
  // The plan that was looked at is the one that is carried out, also when the board changes meanwhile
  const [plan] = useState(() => spread(overdue, all, today));
  const days = [...new Set(plan.map((item) => item.day))];

  const move = useMutation({
    mutationFn: () =>
      apiFetch<SpreadResult>(`/v1/groups/${gid}/tasks/spread`, {
        method: 'POST',
        body: JSON.stringify({ items: plan.map(({ task, day }) => ({ task_id: task.id, version: task.version, due_on: day })) }),
      }),
    onSuccess: (result) => {
      for (const task of result.tasks) put(gid, { task, completion: null });
      void queryClient.invalidateQueries({ queryKey: boardKey(gid) });
      toast([f.done(result.tasks.length), ...(result.left.length ? [f.left(result.left.length)] : [])].join(' '));
      onClose();
    },
  });

  return (
    <Sheet name={f.title} onClose={onClose}>
      <p className="hint mt-0">{f.hint}</p>
      {days.map((day) => (
        <section key={day} aria-labelledby={`fresh-${day}`}>
          <h3 className="label" id={`fresh-${day}`}>{day === today ? t.today.today : format.long(day)}</h3>
          <ul className="list card">
            {plan.filter((item) => item.day === day).map(({ task }) => (
              <li key={task.id} className="row">
                <span className="main title">{task.title}</span>
                <span className="meta">{t.tasks.since(task.overdue_days)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {move.isError && <p className="error" role="alert">{errorText(move.error)}</p>}
      <div className="button-row sheet-foot stick">
        <button type="button" className="button primary" disabled={move.isPending} onClick={() => move.mutate()}>
          {f.move}
        </button>
        <button type="button" className="button" onClick={onClose}>
          {t.common.cancel}
        </button>
      </div>
    </Sheet>
  );
}
