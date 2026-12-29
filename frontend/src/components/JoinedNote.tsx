import { Link, useSearchParams } from 'react-router-dom';
import { useMeta } from '../hooks/useMeta';
import { useT } from '../i18n';
import { isIos, isStandalone } from '../lib/push';

/** Once after an invitation: how the app gets onto the phone, the reminder, and what one could take on. */
export function JoinedNote({ open, onOpen }: { open: number; onOpen: () => void }) {
  const t = useT();
  const j = t.joined;
  const [params, setParams] = useSearchParams();
  const remind = Boolean(useMeta().data?.vapid_public_key);
  const phone = (isIos() || window.matchMedia?.('(pointer: coarse)').matches) && !isStandalone();
  const close = () => {
    params.delete('joined');
    setParams(params, { replace: true });
  };
  if (!phone && !remind && open === 0) return null;
  return (
    <section className="card start-card" aria-labelledby="joined-title">
      <h2 id="joined-title" className="mt-0">{j.title}</h2>
      {phone && <p>{isIos() ? j.homeScreenIos : j.homeScreenOther}</p>}
      <div className="button-row">
        {open > 0 && (
          <button type="button" className="button small" onClick={() => { onOpen(); close(); }}>
            {j.open(open)}
          </button>
        )}
        {remind && (
          <Link className="button small" to="/profile?open=notifications">
            {j.remind}
          </Link>
        )}
        <button type="button" className="button small quiet" onClick={close}>
          {t.common.close}
        </button>
      </div>
    </section>
  );
}
