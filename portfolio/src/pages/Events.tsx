import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { EventItem } from '../content';
import { formatDate, real, useContent } from '../content';
import { imageUrl } from '../media';
import { LoadError, Loading, PageHeader, SampleTag, SmartLink, usePageTitle } from '../components/ui';

function Entry({ e }: { e: EventItem }) {
  const img = imageUrl(e.image, 640);
  return (
    <li className="hairline grid gap-4 py-7 md:grid-cols-[110px_minmax(0,1fr)_200px] md:gap-8">
      <p className="mono label">{e.date.length > 4 ? formatDate(e.date, { day: 'numeric', month: 'short' }) : ''}</p>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="text-[22px] font-bold leading-tight md:text-[26px]" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
            {e.href ? (
              <SmartLink href={e.href} className="inline-flex items-center gap-1 transition-colors hover:text-[var(--accent)]">
                {e.title} <ArrowUpRight size={18} aria-hidden="true" />
              </SmartLink>
            ) : (
              e.title
            )}
          </h3>
          {e.sample && <SampleTag />}
        </div>
        <p className="mono mt-2">
          <span style={{ color: 'var(--accent)' }}>{e.role}</span>
          <span className="label">
            {' '}
            at {e.place}. {e.type}.
          </span>
        </p>
        <p className="soft mt-3 max-w-[60ch]">{e.summary}</p>
      </div>
      {img ? (
        <img src={img} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover md:w-[200px]" style={{ borderRadius: 'var(--radius)' }} />
      ) : (
        <span className="hidden md:block" />
      )}
    </li>
  );
}

export default function Events() {
  const { data, error } = useContent('events');
  const [type, setType] = useState('All');
  usePageTitle('Events');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;

  const all = real(data.events.items).sort((a, b) => b.date.localeCompare(a.date));
  const used = data.events.types.filter((t) => all.some((e) => e.type === t));
  const shown = type === 'All' ? all : all.filter((e) => e.type === type);
  const years = [...new Set(shown.map((e) => e.date.slice(0, 4)))];

  return (
    <>
      <PageHeader
        title="Events"
        line="Hackathons I have helped run, contests I have entered and the places I have volunteered."
        aside={<p className="mono label">{all.length} entries</p>}
      />
      <section className="section">
        <div className="wrap">
          {used.length > 1 && (
            <div className="mb-10 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
              {['All', ...used].map((t) => {
                const on = t === type;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setType(t)}
                    className="mono h-8 rounded-full px-4 transition-colors"
                    style={{ background: on ? 'var(--paper)' : 'transparent', color: on ? 'var(--ink)' : 'var(--paper)', border: `1px solid ${on ? 'var(--paper)' : 'var(--line-strong)'}` }}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          )}

          {years.length === 0 && <p className="soft text-[18px]">Nothing in this category yet. Choose another filter to see the rest.</p>}

          {years.map((y) => (
            <div key={y} className="grid gap-2 pb-12 md:grid-cols-[minmax(0,3fr)_minmax(0,9fr)] md:gap-10">
              <div>
                <p className="display md:sticky md:top-[96px]" style={{ fontSize: 'clamp(64px, 9vw, 140px)', color: 'var(--surface)', WebkitTextStroke: '1px var(--line-strong)' }}>
                  {y}
                </p>
              </div>
              <ul style={{ borderBottom: '1px solid var(--line)' }}>
                {shown
                  .filter((e) => e.date.startsWith(y))
                  .map((e) => (
                    <Entry key={e.title + e.date} e={e} />
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
