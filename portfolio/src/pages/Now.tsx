import { formatDate, useContent } from '../content';
import { LoadError, Loading, PageHeader, usePageTitle } from '../components/ui';

export default function Now() {
  const { data, error } = useContent('now');
  usePageTitle('Now');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;
  const { now } = data;
  const days = Math.max(0, Math.round((Date.now() - new Date(`${now.updated}T00:00:00`).getTime()) / 86400000));

  return (
    <>
      <PageHeader
        title="Now"
        line="What I am focused on at the moment. If it is on this list, I have time for it."
        aside={
          <p className="mono label md:text-right">
            Updated {formatDate(now.updated)}
            <br />
            {days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}
          </p>
        }
      />
      <section className="section">
        <div className="wrap">
          <dl style={{ borderBottom: '1px solid var(--line)' }}>
            {now.items.map((it) => (
              <div key={it.label} className="hairline grid gap-2 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-10 md:py-10">
                <dt className="mono pt-2" style={{ color: 'var(--accent)' }}>
                  {it.label}
                </dt>
                <dd className="max-w-[30ch] text-[26px] leading-[1.2] md:text-[40px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.03em' }}>
                  {it.text}
                </dd>
              </div>
            ))}
          </dl>
          <p className="soft mt-10 max-w-[560px] text-[15px]">
            A now page is a snapshot rather than a list of everything. The idea comes from Derek Sivers and the nownownow community.
          </p>
        </div>
      </section>
    </>
  );
}
