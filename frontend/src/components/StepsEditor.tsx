import { useRef } from 'react';
import { useT } from '../i18n';
import type { Draft } from '../lib/task-draft';
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from './Icons';

/** As many as the server takes */
const MOST = 20;

/** What belongs to a task, one line each: added with Enter, moved with buttons. */
export function StepsEditor({ draft, set }: { draft: Draft; set: (change: Partial<Draft>) => void }) {
  const t = useT();
  const f = t.task;
  const field = useRef<HTMLInputElement>(null);
  // Not added yet when the task is saved: it is taken along
  const { steps, newStep: text } = draft;

  const add = () => {
    const title = text.trim();
    if (!title) return;
    set({ steps: [...steps, { title }], newStep: '' });
    field.current?.focus();
  };
  const swap = (index: number, by: 1 | -1) => {
    const next = [...steps];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    set({ steps: next });
  };

  return (
    <fieldset className="plain">
      <legend>{f.steps}</legend>
      {steps.length > 0 && (
        <ol className="list card turns">
          {steps.map((step, index) => (
            <li key={index} className="row">
              <input
                className="grow"
                aria-label={f.stepNumber(index + 1)}
                value={step.title}
                maxLength={120}
                onChange={(e) => set({ steps: steps.map((other, i) => (i === index ? { ...other, title: e.target.value } : other)) })}
              />
              <button type="button" className="icon-button" aria-label={f.moveUp(step.title)} disabled={index === 0} onClick={() => swap(index, -1)}>
                <ArrowUpIcon />
              </button>
              <button type="button" className="icon-button" aria-label={f.moveDown(step.title)} disabled={index === steps.length - 1} onClick={() => swap(index, 1)}>
                <ArrowDownIcon />
              </button>
              <button type="button" className="icon-button" aria-label={f.removeStep(step.title)} onClick={() => set({ steps: steps.filter((_, i) => i !== index) })}>
                <MinusIcon />
              </button>
            </li>
          ))}
        </ol>
      )}
      {steps.length < MOST && (
        <div className="quick-add">
          <input
            ref={field}
            aria-label={f.newStep}
            placeholder={f.stepPlaceholder}
            value={text}
            maxLength={120}
            enterKeyHint="done"
            onChange={(e) => set({ newStep: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              // Enter adds the step, it does not save the task
              e.preventDefault();
              add();
            }}
          />
          <button type="button" className="button" disabled={!text.trim()} onClick={add}>
            {t.lists.add}
          </button>
        </div>
      )}
      <p className="hint">{f.stepsHint}</p>
    </fieldset>
  );
}
