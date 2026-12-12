import { ArrowUpRight } from 'lucide-react';
import { formatDate, real, useContent } from '../content';
import { LoadError, Loading, PageHeader, SampleTag, SmartLink, usePageTitle } from '../components/ui';

export default function Writing() {
  const { data, error } = useContent('writing', 'contact');
  usePageTitle('Writing');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;
  const posts = real(data.writing.items).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHeader title="Writing" line={data.writing.intro} />
      <section className="section">
        <div className="wrap">
          {posts.length ? (
            <ul style={{ borderBottom: '1px solid var(--line)' }}>
              {posts.map((p) => {
                const title = (
                  <>
                    {p.title}
                    {p.href && <ArrowUpRight className="ml-1 inline" size={20} aria-hidden="true" />}
                  </>
                );
                return (
                  <li key={p.title} className="hairline grid gap-3 py-8 md:grid-cols-[160px_minmax(0,1fr)] md:gap-10">
                    <p className="mono label pt-2">{formatDate(p.date)}</p>
                    <div className="max-w-[62ch]">
                      <h2 className="text-[26px] font-bold leading-tight md:text-[34px]" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.025em' }}>
                        {p.href ? (
                          <SmartLink href={p.href} className="transition-colors hover:text-[var(--accent)]">
                            {title}
                          </SmartLink>
                        ) : (
                          title
                        )}
                        {p.sample && <SampleTag />}
                      </h2>
                      <p className="soft mt-3">{p.summary}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="max-w-[560px]">
              <p className="text-[22px] leading-snug" style={{ fontWeight: 400 }}>
                The first notes are on their way.
              </p>
              <p className="soft mt-3">
                Want to know when they are out?{' '}
                <a href={`mailto:${data.contact.email}?subject=Tell me when you publish`} className="link-u" style={{ color: 'var(--accent)' }}>
                  Ask to be told by email
                </a>
                .
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
