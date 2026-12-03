import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditSheet } from '../components/CreditSheet';
import { PlusIcon } from '../components/Icons';
import { queryState } from '../components/queryState';
import { TaskRow } from '../components/TaskRow';
import { WaitingTicks } from '../components/WaitingTicks';
import { useBoard } from '../hooks/useBoard';
import { useGroupId } from '../hooks/useGroupData';
import { useSession } from '../hooks/useSession';
import { useTicking } from '../hooks/useTicking';
import { useT } from '../i18n';
import { readTodayFilter, writeTodayFilter } from '../lib/storage';
import { byDue, shown, type Filter } from '../lib/tasks';
import type { Task } from '../lib/types';

const SECTIONS = ['overdue', 'today', 'soon'] as const;

/** What is overdue, due today and soon: the place a household opens with. */
export function TodayPage() {
  const t = useT();
  const gid = useGroupId();
  const me = useSession();
  const b = useBoard();
  const ticking = useTicking(b);
  const [filter, setFilter] = useState<Filter>(readTodayFilter);
  const state = queryState([b.query], !!b.board);

  const choose = (value: Filter) => {
    setFilter(value);
    writeTodayFilter(value);
  };
  const tasks = (b.board?.tasks ?? []).filter((task) => shown(task, filter, me.id)).sort(byDue);
  const sections = SECTIONS.map((status) => [status, tasks.filter((task) => task.status === status)] as const);
  const noList = b.board && b.board.lists.filter((list) => !list.archived).length === 0;
  const empty = filter === 'mine' ? t.today.nothingMine : filter === 'open' ? t.today.nothingOpen : t.today.nothingDue;

  return (
    <>
      <div className="head-row">
        <h1>{t.today.title}</h1>
        {!noList && (
          <Link className="button primary small" to={`/g/${gid}/tasks/new`}>
            <PlusIcon />
            {t.today.newTask}
          </Link>
        )}
      </div>
      {state ?? (
        <>
          <WaitingTicks b={b} />
          {noList ? (
            <p className="empty">
              <Link to={`/g/${gid}/lists`}>{t.today.firstList}</Link>
            </p>
          ) : (
            <>
              <div className="chips" role="group" aria-label={t.today.show}>
                {(['mine', 'all', 'open'] as const).map((value) => (
                  <button key={value} type="button" className="chip" aria-pressed={filter === value} onClick={() => choose(value)}>
                    {t.today[value]}
                  </button>
                ))}
              </div>
              {sections.every(([, items]) => items.length === 0) && <p className="empty">{empty}</p>}
              {sections.map(([status, items]) =>
                items.length === 0 ? null : (
                  <section key={status} aria-labelledby={`today-${status}`}>
                    <h2 className="label mt-1" id={`today-${status}`}>
                      {t.today[status]} <span className="count">{items.length}</span>
                    </h2>
                    <ul className="list card">
                      {items.map((task: Task) => (
                        <TaskRow key={task.id} task={task} gid={gid} me={me.id} today={b.today} members={b.members} onTick={ticking.toggle} />
                      ))}
                    </ul>
                  </section>
                ),
              )}
            </>
          )}
        </>
      )}
      <CreditSheet ticking={ticking} members={b.members} me={me.id} />
    </>
  );
}
