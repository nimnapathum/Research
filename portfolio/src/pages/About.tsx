import { Fragment, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { About as AboutData } from '../content';
import { real, useContent } from '../content';
import { Hire, Principles, Toolbox } from '../components/blocks';
import { ArrowPill, Label, LoadError, Loading, PageHeader, SampleTag, usePageTitle } from '../components/ui';
import { imageSrcSet, imageUrl } from '../media';

function Portrait({ about }: { about: AboutData }) {
  const src = imageUrl(about.portrait, 900);
  return (
    <div className="relative aspect-[4/5] overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)' }}>
      {src ? (
        <img src={src} srcSet={imageSrcSet(about.portrait)} sizes="(min-width: 768px) 33vw, 100vw" alt={about.portraitAlt} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center">
          <span className="hero-name text-[56px]" style={{ color: 'var(--line-strong)' }} aria-hidden="true">
            NP
          </span>
        </div>
      )}
    </div>
  );
}

type Entry = { key: string; when: string; title: string; sub: string; text?: string; sample?: boolean };

/** A vertical path: years on the left, square nodes on a hairline, details on the right. */
function Path({ label, entries }: { label: string; entries: Entry[] }) {
  if (!entries.length) return null;
  return (
    <div>
      <Label>{label}</Label>
      <ol className="relative mt-8">
        <span className="absolute bottom-2 top-2 w-px left-[104px] md:left-[124px]" style={{ background: 'var(--line)' }} aria-hidden="true" />
        {entries.map((e, i) => (
          <li key={e.key} className="relative grid grid-cols-[92px_minmax(0,1fr)] gap-6 pb-10 last:pb-0 md:grid-cols-[112px_minmax(0,1fr)]">
            <span className="mono label pt-1 text-right">{e.when}</span>
            <span
              className="absolute top-[7px] h-[9px] w-[9px] -translate-x-1/2 left-[104px] md:left-[124px]"
              style={{ background: i === 0 ? 'var(--accent)' : 'var(--ink)', border: i === 0 ? 'none' : '1.5px solid var(--line-strong)' }}
              aria-hidden="true"
            />
            <div className="pl-4">
              <h3 className="text-[20px] font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
                {e.title}
                {e.sample && <SampleTag />}
              </h3>
              <p className="mt-1" style={{ fontWeight: 400 }}>
                {e.sub}
              </p>
              {e.text && <p className="soft mt-2 text-[15px]">{e.text}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Interests written as one sentence; each one is a button that shows why. */
function Interests({ items }: { items: AboutData['interests'] }) {
  const [active, setActive] = useState(0);
  if (!items.length) return null;
  const current = items[Math.min(active, items.length - 1)];
  return (
    <section className="section">
      <div className="wrap grid gap-10 md:grid-cols-3">
        <Label>003/ Interests</Label>
        <div className="md:col-span-2">
          <p className="text-[30px] leading-[1.25] md:text-[46px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.03em' }}>
            Outside the brief I spend my time on{' '}
            {items.map((it, i) => (
              <Fragment key={it.name}>
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  onMouseEnter={() => setActive(i)}
                  aria-pressed={i === active}
                  className="cursor-pointer text-left transition-colors"
                  style={{
                    color: i === active ? 'var(--accent)' : 'var(--paper)',
                    textDecoration: 'underline',
                    textDecorationThickness: 2,
                    textUnderlineOffset: 6,
                    textDecorationColor: i === active ? 'var(--accent)' : 'var(--line-strong)',
                  }}
                >
                  {it.name.toLowerCase()}
                </button>
                {i < items.length - 2 ? ', ' : i === items.length - 2 ? ' and ' : '.'}
              </Fragment>
            ))}
          </p>
          <div className="mt-8 min-h-[56px]" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.p key={current.name} className="soft max-w-[560px] text-[18px]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                {current.why}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function About() {
  const { data, error } = useContent('profile', 'about', 'skills', 'principles', 'contact');
  usePageTitle('About');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;
  const { profile, about, skills, principles, contact } = data;
  const achievements = real(about.achievements);

  return (
    <>
      <PageHeader
        title="About"
        line={about.headline}
        aside={
          <p className="mono label md:text-right">
            {[about.location, about.languages.length ? `Speaks ${about.languages.join(' and ')}` : ''].filter(Boolean).join('. ')}
          </p>
        }
      />

      <section className="section">
        <div className="wrap grid gap-10 md:grid-cols-3 md:gap-12">
          <Portrait about={about} />
          <div className="flex flex-col justify-between gap-10 md:col-span-2">
            <div className="space-y-6">
              {about.bio.map((p, i) => (
                <p key={i} className={i === 0 ? 'text-[22px] leading-[1.45] md:text-[28px]' : 'soft max-w-[640px] text-[17px] md:text-[19px]'} style={{ fontWeight: 300 }}>
                  {p}
                </p>
              ))}
            </div>
            <div>
              <ArrowPill href={profile.resumeUrl} label={`Download ${profile.resumeLabel.toLowerCase()}`} />
            </div>
          </div>
        </div>
      </section>

      <section className="pb-[var(--section)]">
        <div className="wrap grid gap-16 md:grid-cols-2 md:gap-12">
          <Path
            label="001/ Education"
            entries={real(about.education).map((e) => ({ key: e.institution + e.years, when: e.years, title: e.institution, sub: e.degree, text: e.focus, sample: e.sample }))}
          />
          <Path
            label="002/ Experience"
            entries={real(about.experience).map((e) => ({ key: e.org + e.years, when: e.years, title: e.org, sub: e.role, text: e.summary, sample: e.sample }))}
          />
        </div>
      </section>

      <Interests items={real(about.interests)} />
      <Toolbox skills={{ ...skills, label: '004/ Toolbox' }} />
      <Principles principles={{ ...principles, label: '005/ How I work' }} />

      {achievements.length > 0 && (
        <section className="pb-[var(--section)]">
          <div className="wrap">
            <Label>006/ Achievements</Label>
            <ul className="mt-10" style={{ borderBottom: '1px solid var(--line)' }}>
              {achievements.map((a) => (
                <li key={a.title} className="hairline grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 py-5 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_auto] md:items-baseline">
                  <span className="font-bold" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
                    {a.title}
                    {a.sample && <SampleTag />}
                  </span>
                  <span className="soft col-span-2 row-start-2 md:col-span-1 md:row-start-auto">{a.detail}</span>
                  <span className="mono label col-start-2 row-start-1 md:col-start-auto md:row-start-auto">{a.year}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <Hire contact={contact} resumeUrl={profile.resumeUrl} label="007/ Work with me" />
    </>
  );
}
