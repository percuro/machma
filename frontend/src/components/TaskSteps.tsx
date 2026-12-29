import { useSteps } from '../hooks/useSteps';
import { useT } from '../i18n';
import type { Task } from '../lib/types';

/** The steps of a task, ticked one by one; the last one does not tick off the task itself. */
export function TaskSteps({ task }: { task: Task }) {
  const t = useT();
  const tick = useSteps(task);
  return (
    <fieldset className="plain steps">
      <legend>{t.task.steps}</legend>
      {task.steps.map((step) => (
        <label key={step.id} className="check">
          <input type="checkbox" checked={step.done} onChange={(event) => void tick(step.id, event.target.checked)} />
          <span>{step.title}</span>
        </label>
      ))}
    </fieldset>
  );
}
