import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { boardKey, useBoard } from '../hooks/useBoard';
import { useFormat } from '../hooks/useFormat';
import { useGroupId } from '../hooks/useGroupData';
import { useSession } from '../hooks/useSession';
import { useT } from '../i18n';
import { apiFetch, errorText } from '../lib/api';
import { addDays } from '../lib/dates';
import type { Absence } from '../lib/types';
import { useFeedback } from './feedback-context';

const EVERYONE = 'all';

/**
 * Who is away when, on the page of the household: one person or everyone, from a day to a day.
 * Tasks rest for it and turns pass over; nothing is changed in the tasks, so deleting an
 * absence brings everything back.
 */
export function AwaySection() {
  const t = useT();
  const a = t.group.away;
  const gid = useGroupId();
  const me = useSession();
  const b = useBoard();
  const format = useFormat();
  const queryClient = useQueryClient();
  const { toast } = useFeedback();
  const today = b.today;
  const [who, setWho] = useState(String(me.id));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const section = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  // A link from a resting task leads here
  useEffect(() => {
    if (hash === '#away') section.current?.scrollIntoView({ block: 'start' });
  }, [hash]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: boardKey(gid) });
  const base = `/v1/groups/${gid}/absences`;
  const add = useMutation({
    mutationFn: () =>
      apiFetch<Absence>(base, {
        method: 'POST',
        body: JSON.stringify({ user_id: who === EVERYONE ? null : Number(who), from_on: from || today, to_on: to || from || today }),
      }),
    onSuccess: () => {
      toast(a.added);
      setFrom('');
      setTo('');
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (absence: Absence) => apiFetch<void>(`${base}/${absence.id}`, { method: 'DELETE' }),
    onSuccess: () => toast(a.deleted),
    onSettled: refresh,
  });
  // Back earlier than planned: the absence ended yesterday; one that began today is taken away
  const back = useMutation({
    mutationFn: async (absence: Absence) => {
      if (absence.from_on < today) {
        await apiFetch<Absence>(`${base}/${absence.id}`, { method: 'PATCH', body: JSON.stringify({ to_on: addDays(today, -1) }) });
      } else {
        await apiFetch<void>(`${base}/${absence.id}`, { method: 'DELETE' });
      }
    },
    onSuccess: () => toast(a.ended),
    onSettled: refresh,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate();
  };

  const members = b.members.filter((m) => m.active);
  const name = (absence: Absence) =>
    absence.user_id === null ? a.everyoneShort : (b.members.find((m) => m.user_id === absence.user_id)?.display_name ?? '?');
  // What is over is of no use here; it stays in the export
  const entries = (b.board?.absences ?? []).filter((absence) => absence.to_on >= today);
  const failed = add.error ?? remove.error ?? back.error;
  const busy = add.isPending || remove.isPending || back.isPending;

  return (
    <section className="card" id="away" ref={section} aria-labelledby="away-title">
      <h2 className="mt-0" id="away-title">{a.title}</h2>
      <p className="subtle small">{a.intro}</p>
      {entries.length === 0 ? (
        <p className="subtle">{a.none}</p>
      ) : (
        <ul className="list">
          {entries.map((absence) => {
            const days = a.days(format.short(absence.from_on), format.short(absence.to_on));
            const running = absence.from_on <= today;
            return (
              <li key={absence.id} className="away-entry">
                <span className="main">
                  <span className="title">{name(absence)}</span>
                  <span className="meta">
                    <span>{days}</span>
                    {running && <span className="since">{a.now}</span>}
                  </span>
                </span>
                <span className="actions">
                  {running && (
                    <button type="button" className="button small" disabled={busy} aria-label={a.backLabel(name(absence))} onClick={() => back.mutate(absence)}>
                      {a.backToday}
                    </button>
                  )}
                  <button type="button" className="button small quiet" disabled={busy} aria-label={a.deleteLabel(name(absence), days)} onClick={() => remove.mutate(absence)}>
                    {a.delete}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <form className="form away-form" onSubmit={submit}>
        <label className="field">
          <span>{a.who}</span>
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.display_name}
              </option>
            ))}
            <option value={EVERYONE}>{a.everyone}</option>
          </select>
        </label>
        <div className="repeat-row">
          <label className="field grow">
            <span>{a.from}</span>
            <input type="date" value={from || today} onChange={(e) => setFrom(e.target.value)} required />
          </label>
          <label className="field grow">
            <span>{a.to}</span>
            <input type="date" value={to || from || today} min={from || today} onChange={(e) => setTo(e.target.value)} required />
          </label>
        </div>
        <div className="button-row mt-0">
          <button type="submit" className="button" disabled={busy || !b.board}>
            {a.add}
          </button>
        </div>
      </form>
      {failed && (
        <p className="error" role="alert">
          {errorText(failed)}
        </p>
      )}
    </section>
  );
}
