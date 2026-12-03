import { useT } from '../i18n';

/** What is due today, overdue or soon: the place a household opens with. */
export function TodayPage() {
  const t = useT();
  return (
    <>
      <h1>{t.today.title}</h1>
      <p className="empty">{t.today.nothingDue}</p>
    </>
  );
}
