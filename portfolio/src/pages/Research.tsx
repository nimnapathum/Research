import { motion, useReducedMotion } from 'motion/react';
import { real, useContent } from '../content';
import { StageTrack } from '../components/StageTrack';
import { ArrowPill, EASE, Label, LoadError, Loading, PageHeader, SampleTag, SmartLink, usePageTitle } from '../components/ui';

export default function Research() {
  const { data, error } = useContent('research');
  const reduce = useReducedMotion();
  usePageTitle('Research');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;
  const r = data.research;
  const pubs = real(r.publications);

  return (
    <>
      <PageHeader title="Research" line={r.title} aside={r.portalUrl ? <ArrowPill href={r.portalUrl} label={r.portalLabel} /> : undefined} />

      {/* The question is the page's one big moment */}
      <section className="section">
        <div className="wrap">
          <Label>The question</Label>
          <motion.p
            className="mt-6 max-w-[1100px] text-[36px] leading-[1.02] md:text-[76px]"
            style={{ fontFamily: 'var(--font-display)', fontWeight: 900, letterSpacing: '-0.04em' }}
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: EASE }}
          >
            {r.question}
          </motion.p>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            <div />
            <p className="soft text-[18px] leading-[1.6] md:col-span-2 md:text-[21px]">{r.statement}</p>
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--surface)' }}>
        <div className="wrap">
          <div className="flex items-end justify-between gap-4">
            <Label>001/ Where the study is</Label>
            <p className="mono" style={{ color: 'var(--accent)' }}>
              Now: {r.stages[r.currentStage]?.name}
            </p>
          </div>
          <div className="mt-14">
            <StageTrack stages={r.stages} current={r.currentStage} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <Label>002/ Research questions</Label>
          <ol className="mt-10" style={{ borderBottom: '1px solid var(--line)' }}>
            {r.questions.map((q) => (
              <li key={q.id} className="hairline grid gap-3 py-7 md:grid-cols-[120px_minmax(0,1fr)] md:gap-10">
                <span className="mono" style={{ color: 'var(--accent)' }}>
                  {q.id}
                </span>
                <p className="max-w-[60ch] text-[20px] leading-[1.4] md:text-[24px]" style={{ fontWeight: 400 }}>
                  {q.text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="pb-[var(--section)]">
        <div className="wrap grid gap-8 md:grid-cols-3">
          <Label>003/ Publications</Label>
          <div className="md:col-span-2">
            {pubs.length ? (
              <ul style={{ borderBottom: '1px solid var(--line)' }}>
                {pubs.map((p) => (
                  <li key={p.title} className="hairline flex items-baseline justify-between gap-6 py-5">
                    <span>
                      <span className="font-bold" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
                        {p.href ? (
                          <SmartLink href={p.href} className="link-u">
                            {p.title}
                          </SmartLink>
                        ) : (
                          p.title
                        )}
                      </span>
                      {p.sample && <SampleTag />}
                      <span className="soft block">{p.venue}</span>
                    </span>
                    <span className="mono label">{p.year}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="soft text-[18px]">The first paper follows the main study. It will be listed here with a link to the full text.</p>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
