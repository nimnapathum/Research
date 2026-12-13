import { Link } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { formatDate, real, resumeHref, useContent } from '../content';
import { Hire, IndexSwap, QuoteBlock } from '../components/blocks';
import { KeyArt } from '../components/PixelArt';
import { CyclingWord, HeroSky, LocalTime } from '../components/HeroSky';
import { StageTrack } from '../components/StageTrack';
import { ArrowPill, EASE, FitLine, Rule, GhostPill, Label, LoadError, Loading, SampleTag, SmartLink, usePageTitle } from '../components/ui';

export default function Home() {
  const { data, error } = useContent('profile', 'contact', 'projects', 'research', 'events', 'testimonials');
  const reduce = useReducedMotion();
  usePageTitle(undefined);
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;

  const { profile, contact, projects, research, events, testimonials } = data;
  const featured = real(projects.items).filter((p) => p.featured);
  const latest = real(events.items)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const testimonial = real(testimonials.items)[0];

  return (
    <>
      {/* Hero: key art, line top left, name across the bottom */}
      <section className="relative flex flex-col overflow-hidden" style={{ minHeight: 'clamp(560px, 80vh, 860px)' }}>
        <motion.div className="absolute inset-0" initial={reduce ? false : { scale: 1.04 }} animate={{ scale: 1 }} transition={{ duration: 1.3, ease: EASE }}>
          {profile.heroImageSet ? (
            <img
              src={profile.heroImage}
              srcSet={profile.heroImageSet}
              sizes="100vw"
              alt=""
              fetchPriority="high"
              decoding="async"
              className="block h-full w-full object-cover"
              style={{ objectPosition: '50% 42%' }}
            />
          ) : (
            <>
              <KeyArt image={profile.heroImage} kind="ridge" seed={profile.name} alt="" cols={160} rows={90} eager />
              <div className="absolute inset-x-0 bottom-0 h-[45%]" style={{ background: 'var(--ink)', opacity: 0.55 }} />
            </>
          )}
          <HeroSky reduce={!!reduce} />
          {/* Fade into the page below so the hero has no hard edge */}
          <div className="absolute inset-x-0 bottom-0 h-24" style={{ background: 'linear-gradient(to bottom, transparent, var(--ink))' }} />
        </motion.div>
        <div className="wrap relative flex flex-1 flex-col pt-[110px]">
          <motion.div initial={reduce ? false : { y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.9, ease: EASE, delay: 0.35 }}>
            <p className="max-w-[380px] text-[17px] leading-snug md:text-[19px]" style={{ fontWeight: 400 }}>
              {profile.heroLine}
            </p>
            {profile.heroCurious ? (
              <p className="mono mt-4 text-[13px] uppercase tracking-[0.08em]" style={{ color: 'var(--muted)' }}>
                {profile.heroCurious.lead} <CyclingWord words={profile.heroCurious.words} reduce={!!reduce} />
              </p>
            ) : (
              <p className="mono label mt-4">{profile.meta}</p>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <ArrowPill href="/work" label="See my work" />
              <GhostPill href={resumeHref(profile)} label={`Download ${profile.resumeLabel.toLowerCase()}`} />
            </div>
          </motion.div>
          {profile.heroCoords && contact.timezone && (
            <p className="mono label mt-auto hidden pb-3 md:block">
              {profile.heroCoords}
              <br />
              {contact.location?.split(',')[0]} <LocalTime zone={contact.timezone} />
            </p>
          )}
        </div>
        <motion.h1
          className="display relative px-[var(--gutter)] pb-6 md:pb-4"
          initial={reduce ? false : { y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 1, ease: EASE, delay: 0.15 }}
        >
          <span className="sr-only">{profile.name}</span>
          <FitLine text={profile.wordmark.join(' ')} className="hero-name hidden md:block" />
          <span aria-hidden="true" className="hero-name block md:hidden" style={{ fontSize: 'max(34px, 12vw)' }}>
            {profile.wordmark.map((w) => (
              <span key={w} className="block">
                {w}
              </span>
            ))}
          </span>
        </motion.h1>
      </section>
      <Rule />

      {/* Introduction and facts */}
      <section className="section">
        <div className="wrap grid gap-10 md:grid-cols-3">
          <div>
            <Link to="/now" className="group inline-flex items-start gap-3">
              <span className="mt-[7px] h-[7px] w-[7px] shrink-0 animate-pulse motion-reduce:animate-none" style={{ background: 'var(--accent)' }} />
              <span>
                <span className="mono label block">Now</span>
                <span className="link-u text-[15px]" style={{ fontWeight: 400 }}>
                  {profile.status}
                </span>
              </span>
            </Link>
          </div>
          <div className="md:col-span-2">
            <p className="text-[24px] leading-[1.4] md:text-[32px]" style={{ fontWeight: 300, letterSpacing: '-0.01em' }}>
              {profile.intro}
            </p>
            <dl className={`mt-12 grid gap-6 ${profile.facts.length === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`} style={{ borderTop: '1px solid var(--line)' }}>
              {profile.facts.map((f) => (
                <div key={f.label} className="pt-4">
                  <dt className="mono label">{f.label}</dt>
                  <dd className="mt-1" style={{ fontWeight: 400 }}>
                    {f.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-10">
              <GhostPill href="/about" label="More about me" />
            </div>
          </div>
        </div>
      </section>

      {/* Selected work */}
      {featured.length > 0 && (
        <section className="pb-[var(--section)]">
          <div className="wrap">
            <IndexSwap items={featured} label="000/ Selected work" />
            <div className="mt-10">
              <GhostPill href="/work" label={`All work (${real(projects.items).length})`} />
            </div>
          </div>
        </section>
      )}

      {/* Research teaser */}
      <section className="section" style={{ background: 'var(--surface)' }}>
        <div className="wrap">
          <div className="grid gap-8 md:grid-cols-3">
            <Label>001/ Final year project</Label>
            <div className="md:col-span-2">
              <h2 className="text-[30px] leading-[1.1] md:text-[44px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.03em' }}>
                {research.question}
              </h2>
            </div>
          </div>
          <div className="mt-14">
            <StageTrack stages={research.stages} current={research.currentStage} compact />
          </div>
          <div className="mt-10 flex flex-wrap gap-3 md:justify-end">
            <GhostPill href="/research" label="Read about the study" />
          </div>
        </div>
      </section>

      {/* Latest events */}
      {latest.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="flex items-end justify-between gap-4">
              <Label>002/ Lately</Label>
              <Link to="/events" className="mono link-u">
                All events
              </Link>
            </div>
            <ul className="mt-8" style={{ borderBottom: '1px solid var(--line)' }}>
              {latest.map((e) => (
                <li key={e.title + e.date} className="hairline grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 py-5 md:grid-cols-[140px_minmax(0,5fr)_minmax(0,6fr)_auto] md:items-baseline">
                  <span className="mono label">{formatDate(e.date, { month: 'short', year: 'numeric' })}</span>
                  <span className="col-span-2 font-bold md:col-span-1" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
                    {e.href ? (
                      <SmartLink href={e.href} className="link-u">
                        {e.title}
                      </SmartLink>
                    ) : (
                      e.title
                    )}
                    {e.sample && <SampleTag />}
                  </span>
                  <span className="soft col-span-2 md:col-span-1">{e.summary}</span>
                  <span className="mono row-start-1 text-right md:row-start-auto" style={{ color: 'var(--accent)' }}>
                    {e.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* One voice: a testimonial when there is one, otherwise the profile quote */}
      <section className="pb-[var(--section)]">
        {testimonial ? (
          <QuoteBlock text={testimonial.quote} signature={`${testimonial.name}, ${testimonial.role}`} sample={testimonial.sample} />
        ) : (
          profile.quote && <QuoteBlock text={profile.quote.text} signature={profile.quote.signature} />
        )}
      </section>

      <Hire contact={contact} resumeUrl={resumeHref(profile)} label="003/ Work with me" />
    </>
  );
}
