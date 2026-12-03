import { useT } from '../i18n';

/** The household's lists of tasks. */
export function ListsPage() {
  const t = useT();
  return (
    <>
      <h1>{t.lists.title}</h1>
      <p className="empty">{t.lists.none}</p>
    </>
  );
}
