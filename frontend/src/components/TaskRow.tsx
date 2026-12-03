import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { daysBetween } from '../lib/dates';
import { describeRule } from '../lib/rule-text';
import type { Member, Task } from '../lib/types';
import { Avatar } from './Avatar';
import { DueLeaf } from './DueLeaf';
import { CheckIcon, RepeatIcon } from './Icons';

interface Props {
  task: Task;
  gid: number;
  me: number;
  today: string;
  members: Member[];
  onTick: (task: Task) => void;
}

/** A task in a list: its leaf, what and who, and the round button that ticks it off. */
export function TaskRow({ task, gid, me, today, members, onTick }: Props) {
  const t = useT();
  const assignee = members.find((m) => m.user_id === task.assignee_id);
  const mine = task.assignee_id === me;
  const name = mine ? t.tasks.me : (assignee?.display_name ?? '');
  const closed = task.status === 'closed';
  const forOther = assignee && !mine ? assignee.display_name : null;
  return (
    <li className={`task${closed ? ' done' : ''}`}>
      <DueLeaf task={task} />
      <Link className="open-task" to={`/g/${gid}/tasks/${task.id}`}>
        <span className="title">{task.title}</span>
        <span className="meta">
          {task.status === 'overdue' && <span className="since">{t.tasks.since(task.overdue_days)}</span>}
          {task.missed > 0 && <span>{t.tasks.missed(task.missed)}</span>}
          {task.rule.freq !== 'once' ? (
            <span>
              <RepeatIcon /> {describeRule(task.rule, task.anchor_on, t)}
            </span>
          ) : (
            <span>{task.due_on ? t.rule.once : t.rule.someday}</span>
          )}
          {task.rule.base === 'floating' && task.last_done_on && (
            <span>{t.tasks.doneAgo(daysBetween(task.last_done_on, today))}</span>
          )}
          {assignee ? (
            <span className="who">
              <Avatar member={assignee} me={mine} />
              {task.assign_mode === 'rotation' && !mine ? t.tasks.turn(name) : name}
            </span>
          ) : (
            <span>{t.tasks.anyone}</span>
          )}
        </span>
      </Link>
      <span className="spacer" />
      <button
        type="button"
        className="tick-button"
        aria-pressed={closed}
        aria-label={closed ? t.tasks.reopen(task.title) : forOther ? t.tasks.tickFor(task.title, forOther) : t.tasks.tick(task.title)}
        onClick={() => onTick(task)}
      >
        <CheckIcon />
      </button>
    </li>
  );
}
