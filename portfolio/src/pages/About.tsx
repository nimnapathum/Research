import type { About as AboutData } from '../content';
import { formatDate, real, resumeHref, useContent } from '../content';
import { Hire, Principles, Toolbox } from '../components/blocks';
import { ArrowUpRight } from 'lucide-react';
import { ArrowPill, Label, LoadError, Loading, PageHeader, SampleTag, SmartLink, usePageTitle } from '../components/ui';
import { imageSrcSet, imageUrl } from '../media';
import { InterestArt } from '../components/InterestArt';

function Portrait({ about, name }: { about: AboutData; name: string }) {
  const src = imageUrl(about.portrait, 900);
  // Viewfinder corners: position, and the direction each moves on hover
  const corners = [
    { pos: { top: -10, left: -10 }, b: 'border-l-2 border-t-2', d: ['-4px', '-4px'] },
    { pos: { top: -10, right: -10 }, b: 'border-r-2 border-t-2', d: ['4px', '-4px'] },
    { pos: { bottom: 26, left: -10 }, b: 'border-b-2 border-l-2', d: ['-4px', '4px'] },
    { pos: { bottom: 26, right: -10 }, b: 'border-b-2 border-r-2', d: ['4px', '4px'] },
  ];
  return (
    <figure className="pf relative self-start md:sticky md:top-28">
      <div className="relative aspect-[4/5] overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)' }}>
        {src ? (
          <img
            src={src}
            srcSet={imageSrcSet(about.portrait)}
            sizes="(min-width: 768px) 33vw, 100vw"
            alt={about.portraitAlt}
            className="h-full w-full object-cover transition-transform duration-700 ease-out hover:scale-[1.03]"
            style={{ objectPosition: '50% 30%' }}
          />
        ) : (
          <div className="grid h-full w-full place-items-center">
            <span className="hero-name text-[56px]" style={{ color: 'var(--line-strong)' }} aria-hidden="true">
              NP
            </span>
          </div>
        )}
        {/* A soft green wash at the foot, the same glow as the home page planet */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3" style={{ background: 'linear-gradient(to top, rgba(121,192,67,0.28), transparent)', mixBlendMode: 'soft-light' }} />
      </div>
      {corners.map((c, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`pf-corner absolute h-6 w-6 ${c.b}`}
          style={{ ...c.pos, borderColor: 'var(--accent)', ['--dx' as string]: c.d[0], ['--dy' as string]: c.d[1] }}
        />
      ))}
      <figcaption className="mono label mt-4">
        <span className="sr-only">{name}, </span>
        {about.location}
      </figcaption>
    </figure>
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

/** Interests as small illustrated cards: an animated pixel scene, why it matters, and related work. */
function Interests({ items }: { items: AboutData['interests'] }) {
  if (!items.length) return null;
  return (
    <section className="section">
      <div className="wrap">
        <div className="grid gap-6 md:grid-cols-3 md:gap-10">
          <Label>003/ Interests</Label>
          <p className="md:col-span-2 text-[30px] leading-[1.1] md:text-[46px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.03em' }}>
            What I think about when nobody has asked me to.
          </p>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <li
              key={it.name}
              className="group flex flex-col p-3 transition-colors hover:border-[var(--accent)]"
              style={{ border: '1px solid var(--line)', borderRadius: 'var(--radius)' }}
            >
              <div className="aspect-[16/10] overflow-hidden" style={{ background: '#0e0f12', borderRadius: 'calc(var(--radius) - 3px)' }}>
                <InterestArt kind={it.art} />
              </div>
              <div className="flex flex-1 flex-col px-2 pb-2 pt-5">
                <h3 className="text-[21px] font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
                  {it.name}
                  {it.sample && <SampleTag />}
                </h3>
                <p className="soft mt-2 text-[15px] leading-relaxed">{it.why}</p>
                {it.href && (
                  <SmartLink href={it.href} className="mono mt-auto inline-flex items-center gap-1 pt-5 text-[12px] transition-colors hover:text-[var(--accent)]" style={{ color: 'var(--muted)' }}>
                    {it.linkLabel ?? 'See related work'} <ArrowUpRight size={13} aria-hidden="true" />
                  </SmartLink>
                )}
              </div>
            </li>
          ))}
        </ul>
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
          <Portrait about={about} name={profile.name} />
          <div className="flex flex-col justify-between gap-10 md:col-span-2">
            <div className="space-y-6">
              {about.bio.map((p, i) => (
                <p key={i} className={i === 0 ? 'text-[22px] leading-[1.45] md:text-[28px]' : 'soft max-w-[640px] text-[17px] md:text-[19px]'} style={{ fontWeight: 300 }}>
                  {p}
                </p>
              ))}
            </div>
            <div>
              <ArrowPill href={resumeHref(profile)} label={`Download ${profile.resumeLabel.toLowerCase()}`} />
              {profile.resumeUpdated && <p className="mono label mt-3">Updated {formatDate(profile.resumeUpdated.length === 7 ? `${profile.resumeUpdated}-01` : profile.resumeUpdated, { month: 'short', year: 'numeric' })}</p>}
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
                <li key={a.title + a.year} className="hairline grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 py-5 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_auto] md:items-baseline">
                  <span className="font-bold" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
                    {a.href ? (
                      <SmartLink href={a.href} className="inline-flex items-center gap-1 transition-colors hover:text-[var(--accent)]">
                        {a.title} <ArrowUpRight size={15} aria-hidden="true" />
                      </SmartLink>
                    ) : (
                      a.title
                    )}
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

      <Hire contact={contact} resumeUrl={resumeHref(profile)} label="007/ Work with me" />
    </>
  );
}
