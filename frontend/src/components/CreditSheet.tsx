import { useState } from 'react';
import { useT } from '../i18n';
import type { CreditQuestion, useTicking } from '../hooks/useTicking';
import type { Member } from '../lib/types';
import { Avatar } from './Avatar';
import { Sheet } from './Sheet';

interface Props {
  ticking: ReturnType<typeof useTicking>;
  members: Member[];
  me: number;
}

/** For whom a tick counts: a child, when a parent ticks it off for them, or whoever really did it. */
export function CreditSheet(props: Props) {
  const question = props.ticking.question;
  return question && <Question key={question.queuedId ?? question.task.id} question={question} {...props} />;
}

function Question({ question, ticking, members, me }: Props & { question: CreditQuestion }) {
  const t = useT();
  const active = members.filter((m) => m.active);
  /** Several did it: null as long as one tap on a name is the whole answer */
  const [several, setSeveral] = useState<number[] | null>(null);
  const first = question.task.assignee_id ?? me;
  if (several) {
    const toggle = (id: number) => setSeveral(several.includes(id) ? several.filter((other) => other !== id) : [...several, id]);
    // The person it is for comes first: they are the one the entry is under
    const people = [...several].sort((a, b) => Number(b === first) - Number(a === first));
    return (
      <Sheet name={t.tasks.together} fields step="several" onClose={ticking.close}>
        <p className="hint mt-0">{question.task.title}</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            ticking.credit(question, people[0], people.slice(1));
          }}
        >
          <ul className="list card">
            {active.map((m) => (
              <li key={m.user_id}>
                <label className="check">
                  <input type="checkbox" checked={several.includes(m.user_id)} onChange={() => toggle(m.user_id)} />
                  <span className="who title">
                    <Avatar member={m} me={m.user_id === me} />
                    {m.display_name}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="hint">{t.tasks.togetherHint}</p>
          <div className="button-row">
            <button type="submit" className="button primary" disabled={several.length < 2}>
              {t.tasks.done}
            </button>
            <button type="button" className="button" onClick={ticking.close}>
              {t.common.cancel}
            </button>
          </div>
        </form>
      </Sheet>
    );
  }
  return (
    <Sheet name={t.tasks.whoCounts} fields onClose={ticking.close}>
      <p className="hint mt-0">{question.task.title}</p>
      <ul className="list card">
        {active.map((m) => (
          <li key={m.user_id}>
            <button type="button" className="list-link" onClick={() => ticking.credit(question, m.user_id)}>
              <span className="who title">
                <Avatar member={m} me={m.user_id === me} />
                {m.display_name}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">{t.tasks.whoCountsHint}</p>
      <div className="button-row">
        {active.length > 1 && (
          <button type="button" className="button" onClick={() => setSeveral([first])}>
            {t.tasks.together}
          </button>
        )}
        <button type="button" className="button" onClick={ticking.close}>
          {t.common.cancel}
        </button>
      </div>
    </Sheet>
  );
}
