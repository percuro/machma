import { useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar } from '../components/Avatar';
import { CompletionRows } from '../components/CompletionRows';
import { queryState } from '../components/queryState';
import { useBoard } from '../hooks/useBoard';
import { groupKey, useGroup, useGroupId } from '../hooks/useGroupData';
import { useSession } from '../hooks/useSession';
import { useT } from '../i18n';
import { apiFetch } from '../lib/api';
import type { Distribution } from '../lib/types';

const PERIODS = [
  ['weeks4', 28],
  ['months3', 91],
] as const;

/**
 * Who did what lately: a bar per member in the order of the household, never ranked, and the
 * entries themselves. For an overview, not for comparing.
 */
export function DistributionPage() {
  const t = useT();
  const d = t.distribution;
  const gid = useGroupId();
  const me = useSession();
  const group = useGroup();
  const { board } = useBoard();
  const [days, setDays] = useState<number>(28);
  const [listId, setListId] = useState<number | null>(null);
  const query = useQuery({
    queryKey: [...groupKey(gid), '/distribution', days, listId],
    queryFn: () => apiFetch<Distribution>(`/v1/groups/${gid}/distribution?days=${days}${listId ? `&list_id=${listId}` : ''}`),
  });
  const state = queryState([query, group], !!query.data && !!group.data);
  const members = new Map(group.data?.members.map((m) => [m.user_id, m]) ?? []);
  const most = Math.max(1, ...(query.data?.shares.map((s) => s.done) ?? []));

  return (
    <>
      <h1>{d.title}</h1>
      <div className="chips" role="group" aria-label={d.period}>
        {PERIODS.map(([key, value]) => (
          <button key={key} type="button" className="chip" aria-pressed={days === value} onClick={() => setDays(value)}>
            {d[key]}
          </button>
        ))}
      </div>
      {board && board.lists.length > 1 && (
        <label className="field mt-1">
          <span>{d.list}</span>
          <select value={listId ?? ''} onChange={(e) => setListId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{d.allLists}</option>
            {board.lists.map((list) => (
              <option key={list.id} value={list.id}>{list.name}</option>
            ))}
          </select>
        </label>
      )}
      {state ?? (
        <>
          <section className="card mt-1">
            <ul className="shares">
              {query.data!.shares.map((share) => {
                const member = members.get(share.user_id);
                const name = member?.display_name ?? '?';
                return (
                  <li key={share.user_id} className="share" aria-label={d.count(name, share.done)}>
                    <span className="name" aria-hidden="true">
                      <Avatar member={member} me={share.user_id === me.id} />
                      {name}
                    </span>
                    <span className="bar" aria-hidden="true">
                      <i style={{ '--share': `${Math.round((share.done / most) * 100)}%` } as CSSProperties} />
                    </span>
                    <span className="n" aria-hidden="true">{share.done}</span>
                  </li>
                );
              })}
            </ul>
            <p className="hint mt-1">
              {d.notACompetition} {d.forOthers}
            </p>
          </section>
          <h2 className="label mt-1">{d.recent}</h2>
          {query.data!.completions.length === 0 ? <p className="empty">{d.none}</p> : <CompletionRows completions={query.data!.completions} />}
        </>
      )}
    </>
  );
}
