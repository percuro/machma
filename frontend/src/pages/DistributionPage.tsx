import { useT } from '../i18n';

/** Who did how much lately: an overview, not a ranking. */
export function DistributionPage() {
  const t = useT();
  return (
    <>
      <h1>{t.distribution.title}</h1>
      <p className="subtle">{t.distribution.notACompetition}</p>
    </>
  );
}
