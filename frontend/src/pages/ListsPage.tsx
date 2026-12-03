import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRightIcon, PlusIcon } from '../components/Icons';
import { queryState } from '../components/queryState';
import { Sheet } from '../components/Sheet';
import { useBoard } from '../hooks/useBoard';
import { useGroupId } from '../hooks/useGroupData';
import { useListActions } from '../hooks/useListActions';
import { useT } from '../i18n';
import { errorText } from '../lib/api';
import { isOpen } from '../lib/tasks';
import type { Task, TaskList } from '../lib/types';

/** The lists of the household, with what is open and overdue in each. */
export function ListsPage() {
  const t = useT();
  const gid = useGroupId();
  const b = useBoard();
  const [adding, setAdding] = useState(false);
  const state = queryState([b.query], !!b.board);
  const lists = b.board?.lists ?? [];
  const current = lists.filter((list) => !list.archived);
  const archived = lists.filter((list) => list.archived);

  return (
    <>
      <div className="head-row">
        <h1>{t.lists.title}</h1>
        <button type="button" className="button small" onClick={() => setAdding(true)}>
          <PlusIcon />
          {t.lists.newList}
        </button>
      </div>
      {state ??
        (lists.length === 0 ? (
          <p className="empty">{t.lists.none}</p>
        ) : (
          <>
            <ul className="list card">
              {current.map((list) => (
                <ListLink key={list.id} gid={gid} list={list} tasks={b.board!.tasks} />
              ))}
            </ul>
            {archived.length > 0 && (
              <>
                <h2 className="label mt-1">{t.lists.archived}</h2>
                <ul className="list card">
                  {archived.map((list) => (
                    <ListLink key={list.id} gid={gid} list={list} tasks={[]} />
                  ))}
                </ul>
              </>
            )}
          </>
        ))}
      {adding && <NewList onClose={() => setAdding(false)} />}
    </>
  );
}

function ListLink({ gid, list, tasks }: { gid: number; list: TaskList; tasks: Task[] }) {
  const t = useT();
  const mine = tasks.filter((task) => task.list_id === list.id);
  const overdue = mine.filter((task) => task.status === 'overdue').length;
  const open = mine.filter(isOpen).length;
  return (
    <li>
      <Link className="list-link" to={`/g/${gid}/lists/${list.id}`}>
        <span className="title">{list.name}</span>
        {!list.archived && overdue > 0 && <span className="badge warn">{t.lists.overdue(overdue)}</span>}
        {!list.archived && (open > 0 ? <span className="badge">{t.lists.open(open)}</span> : <span className="badge ok">{t.lists.allDone}</span>)}
        <ChevronRightIcon />
      </Link>
    </li>
  );
}

function NewList({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { create } = useListActions();
  const [name, setName] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(name.trim(), { onSuccess: onClose });
  };
  return (
    <Sheet title={t.lists.newListTitle} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>{t.common.name}</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
        </label>
        {create.isError && <p className="error" role="alert">{errorText(create.error)}</p>}
        <div className="button-row">
          <button type="submit" className="button primary" disabled={!name.trim() || create.isPending}>
            {t.common.save}
          </button>
          <button type="button" className="button" onClick={onClose}>
            {t.common.cancel}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
