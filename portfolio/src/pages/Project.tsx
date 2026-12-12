import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import type { Project as ProjectData } from '../content';
import { filled, real, useContent } from '../content';
import { KeyArt } from '../components/PixelArt';
import { Label, LoadError, Loading, PageHeader, SampleTag, SmartLink, TechList, usePageTitle } from '../components/ui';
import { videoPoster, videoUrl } from '../media';
import NotFound from './NotFound';

function Media({ p }: { p: ProjectData }) {
  const video = videoUrl(p.video);
  return (
    <div className="relative aspect-video overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)' }}>
      {video ? (
        <video src={video} poster={videoPoster(p.video)} controls playsInline preload="metadata" className="h-full w-full object-cover">
          <track kind="captions" />
        </video>
      ) : (
        <KeyArt image={p.image} kind={p.art} seed={p.slug} alt={p.title} cols={160} rows={90} sizes="(min-width: 1360px) 1280px, 100vw" eager />
      )}
    </div>
  );
}

/** A chapter of the case study: label in the margin, text in a reading column. */
function Chapter({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="hairline grid gap-4 py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10 md:py-16">
      <div>
        <h2 className="text-[22px] font-bold md:sticky md:top-[100px]" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
          {label}
        </h2>
      </div>
      <div className="max-w-[66ch]">{children}</div>
    </section>
  );
}

export default function Project() {
  const { slug } = useParams();
  const { data, error } = useContent('projects');
  const p = data ? real(data.projects.items).find((x) => x.slug === slug) : undefined;
  usePageTitle(p?.title ?? 'Work');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;
  if (!p) return <NotFound />;

  const items = real(data.projects.items);
  const next = items[(items.indexOf(p) + 1) % items.length];
  const links = filled(p.links);
  const b = p.body ?? {};

  return (
    <>
      <PageHeader
        title={p.title}
        line={
          <>
            <Link to="/work" className="mono label mb-4 inline-flex items-center gap-2 transition-colors hover:text-[var(--accent)]">
              <ArrowLeft size={14} aria-hidden="true" /> All work
            </Link>
            <p>
              {p.summary}
              {p.sample && <SampleTag />}
            </p>
          </>
        }
        aside={<p className="mono md:text-right" style={{ color: 'var(--accent)' }}>{p.meta}</p>}
      />

      <div className="wrap pt-12 md:pt-16">
        <Media p={p} />

        <dl className="mt-10 grid gap-6 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <dt className="mono label">Role</dt>
            <dd className="mt-1" style={{ fontWeight: 400 }}>{p.role}</dd>
          </div>
          <div>
            <dt className="mono label">Year</dt>
            <dd className="mt-1" style={{ fontWeight: 400 }}>{p.year}</dd>
          </div>
          <div>
            <dt className="mono label">Technologies</dt>
            <dd className="mt-2">
              <TechList items={p.stack} />
            </dd>
          </div>
          {links.length > 0 && (
            <div>
              <dt className="mono label">Links</dt>
              <dd className="mt-1 flex flex-col">
                {links.map((l) => (
                  <SmartLink key={l.href} href={l.href} className="inline-flex items-center gap-1 transition-colors hover:text-[var(--accent)]" style={{ fontWeight: 400 }}>
                    {l.label} <ArrowUpRight size={14} aria-hidden="true" />
                  </SmartLink>
                ))}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-16">
          {b.problem && (
            <Chapter label="The problem">
              <p className="text-[20px] leading-[1.55] md:text-[22px]">{b.problem}</p>
            </Chapter>
          )}
          {b.built && (
            <Chapter label="What I built">
              <p className="text-[18px] leading-[1.65]">{b.built}</p>
            </Chapter>
          )}
          {b.decisions && b.decisions.length > 0 && (
            <Chapter label="Decisions">
              <ul className="space-y-8">
                {b.decisions.map((d) => (
                  <li key={d.title} className="grid grid-cols-[12px_minmax(0,1fr)] gap-4">
                    <span className="mt-[9px] h-[7px] w-[7px]" style={{ background: 'var(--accent)' }} aria-hidden="true" />
                    <div>
                      <h3 className="font-bold" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
                        {d.title}
                      </h3>
                      <p className="soft mt-1">{d.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Chapter>
          )}
          {b.outcome && (
            <Chapter label="Outcome">
              <p className="text-[22px] leading-[1.45] md:text-[26px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 500, letterSpacing: '-0.01em', color: 'var(--accent)' }}>
                {b.outcome}
              </p>
            </Chapter>
          )}
        </div>
      </div>

      {next && next.slug !== p.slug && (
        <Link to={`/work/${next.slug}`} className="group mt-8 block" aria-label={`Next project: ${next.title}`}>
          <div className="wrap">
            <Label>Next project</Label>
          </div>
          <div className="relative mt-4 h-[200px] overflow-hidden md:h-[280px]">
            <div className="absolute inset-0 opacity-50 transition-opacity duration-300 group-hover:opacity-80">
              <KeyArt image={next.image} kind={next.art} seed={next.slug} alt="" cols={160} rows={40} />
            </div>
            <div className="wrap relative flex h-full items-end pb-6">
              <span className="display" style={{ fontSize: 'clamp(44px, 8vw, 120px)' }}>
                {next.title}
              </span>
            </div>
          </div>
        </Link>
      )}
    </>
  );
}
