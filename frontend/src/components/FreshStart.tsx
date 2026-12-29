import { lazy, Suspense, useEffect, useState } from 'react';
import { loadChunk } from '../app/lazy';
import { useGroupId } from '../hooks/useGroupData';
import { useT } from '../i18n';
import { MANY_OVERDUE } from '../lib/spread';
import { readNotNow, writeNotNow } from '../lib/storage';
import type { Task } from '../lib/types';

const FreshStartSheet = lazy(() => loadChunk(() => import('./FreshStartSheet')).then((m) => ({ default: m.FreshStartSheet })));

/** When much was left undone: an offer to spread it over the next days, until "Not now". */
export function FreshStart({ overdue, all, today }: { overdue: Task[]; all: Task[]; today: string }) {
  const t = useT();
  const gid = useGroupId();
  const [notNow, setNotNow] = useState(() => readNotNow(gid));
  const [open, setOpen] = useState(false);
  const many = overdue.length >= MANY_OVERDUE;

  // Caught up: the next time much is left undone, it is offered again
  if (!many && notNow) setNotNow(false);
  useEffect(() => {
    if (!many && readNotNow(gid)) writeNotNow(gid, false);
  }, [many, gid]);

  if (!many || notNow) return null;
  return (
    <div className="notice info" role="note">
      <p>{t.fresh.offer(overdue.length)}</p>
      <div className="button-row">
        <button type="button" className="button small" onClick={() => setOpen(true)}>
          {t.fresh.title}
        </button>
        <button
          type="button"
          className="button small quiet"
          onClick={() => {
            writeNotNow(gid, true);
            setNotNow(true);
          }}
        >
          {t.fresh.notNow}
        </button>
      </div>
      {open && (
        <Suspense fallback={null}>
          <FreshStartSheet overdue={overdue} all={all} today={today} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
