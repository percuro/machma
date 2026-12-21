import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSheet } from '../hooks/useSheet';
import { useT } from '../i18n';
import { PlusIcon } from './Icons';

/**
 * A modal dialog; on a phone a sheet from the bottom that a finger pulls down again by its head.
 * Escape, the cross and a tap beside it call ``onClose``. It is placed at the end of the page, so that
 * a sheet opened from inside a form has forms of its own.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useT();
  const id = useId();
  const { dialog, panel, head, heading, close } = useSheet(onClose, { fields: true });
  return createPortal(
    <dialog {...dialog} className="sheet" aria-labelledby={id}>
      <div className="panel" ref={panel}>
        <div className="grab" {...head}>
          <div className="sheet-head">
            <h2 id={id} ref={heading} tabIndex={-1}>{title}</h2>
            <button type="button" className="icon-button close" aria-label={t.common.close} onClick={close}><PlusIcon /></button>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
