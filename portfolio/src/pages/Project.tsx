import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import type { Project as ProjectData } from '../content';
import { filled, real, useContent } from '../content';
import { KeyArt } from '../components/PixelArt';
import { Label, LoadError, Loading, PageHeader, SampleTag, SmartLink, TechList, usePageTitle } from '../components/ui';
import { imageSrcSet, imageUrl, videoPoster, videoUrl } from '../media';
import NotFound from './NotFound';

function Media({ p }: { p: ProjectData }) {
  const video = videoUrl(p.video);
  return (
    <div className="relative aspect-video overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)' }}>
      {video ? (
        <video src={video} poster={p.image ? imageUrl(p.image, 1280) : videoPoster(p.video)} controls playsInline preload="metadata" className="h-full w-full object-cover">
          <track kind="captions" />
        </video>
      ) : (
        <KeyArt image={p.image} kind={p.art} seed={p.slug} alt={p.title} cols={160} rows={90} sizes="(min-width: 1360px) 1280px, 100vw" eager />
      )}
    </div>
  );
}

type Shot = { src: string; caption: string };

/** Screenshots in a grid; a click opens them large in a dialog with arrow key navigation. */
function Gallery({ shots, title, heading = 'Screens' }: { shots: Shot[]; title: string; heading?: string }) {
  const noun = heading === 'Screens' ? 'screenshot' : 'image';
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open !== null && !d.open) d.showModal();
    if (open === null && d.open) d.close();
  }, [open]);

  const step = (dir: number) => setOpen((i) => (i === null ? i : (i + dir + shots.length) % shots.length));
  const current = open !== null ? shots[open] : undefined;

  return (
    <section className="hairline py-12 md:py-16" aria-labelledby="gallery">
      <div className="flex items-baseline justify-between gap-6">
        <h2 id="gallery" className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
          {heading}
        </h2>
        <p className="mono label">
          {shots.length} {noun}s
        </p>
      </div>
      <ul className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {shots.map((s, i) => (
          <li key={s.src}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="group block w-full text-left"
              aria-label={`Open ${noun}: ${s.caption}`}
            >
              <span className="relative block aspect-[16/10] overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)', border: '1px solid var(--line)' }}>
                <img
                  src={imageUrl(s.src, 800)}
                  srcSet={imageSrcSet(s.src, [480, 800, 1200])}
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                  alt={`${title}: ${s.caption}`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </span>
              <span className="soft mt-3 block text-[15px] leading-snug transition-colors group-hover:text-[var(--paper)]">{s.caption}</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === dialog.current && setOpen(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1);
          if (e.key === 'ArrowLeft') step(-1);
        }}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/95"
        aria-label={current ? current.caption : title}
      >
        {current && (
          <figure className="w-[min(92vw,1440px)]">
            <img src={imageUrl(current.src, 1800)} alt={`${title}: ${current.caption}`} className="block max-h-[80vh] w-full object-contain" style={{ borderRadius: 'var(--radius)' }} />
            <figcaption className="mt-4 flex items-center justify-between gap-4" style={{ color: 'var(--paper)' }}>
              <span>
                <span className="mono label mr-3">
                  {(open ?? 0) + 1} / {shots.length}
                </span>
                {current.caption}
              </span>
              <span className="flex gap-2">
                <button type="button" onClick={() => step(-1)} className="focus-ring grid h-10 w-10 place-items-center rounded-full border" style={{ borderColor: 'var(--line-strong)' }} aria-label={`Previous ${noun}`}>
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => step(1)} className="focus-ring grid h-10 w-10 place-items-center rounded-full border" style={{ borderColor: 'var(--line-strong)' }} aria-label={`Next ${noun}`}>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => setOpen(null)} className="focus-ring grid h-10 w-10 place-items-center rounded-full border" style={{ borderColor: 'var(--line-strong)' }} aria-label="Close">
                  <X size={18} aria-hidden="true" />
                </button>
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </section>
  );
}

/** Accepts a YouTube watch, share, shorts, live or embed URL, or a bare 11 character ID. */
function youtubeId(input?: string): string | undefined {
  if (!input) return undefined;
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live|v)\/)([\w-]{11})/);
  return m?.[1];
}

/** YouTube player that loads nothing from YouTube until the visitor presses play. */
function YouTube({ id, title, poster }: { id: string; title: string; poster?: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <section className="hairline py-12 md:py-16" aria-labelledby="demo-video">
      <h2 id="demo-video" className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
        Demo video
      </h2>
      <div className="relative mt-8 aspect-video overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)', border: '1px solid var(--line)' }}>
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
            title={`${title}: demo video`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="focus-ring group absolute inset-0 grid place-items-center" aria-label={`Play the ${title} demo video`}>
            {poster && <img src={imageUrl(poster, 1280)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35 transition-opacity duration-300 group-hover:opacity-50" />}
            <span className="relative grid h-20 w-20 place-items-center rounded-full transition-transform duration-300 group-hover:scale-105" style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}>
              <Play size={30} fill="currentColor" aria-hidden="true" />
            </span>
            <span className="mono label absolute bottom-5 left-6" style={{ color: 'var(--paper)' }}>Plays from YouTube</span>
          </button>
        )}
      </div>
    </section>
  );
}

/** A chapter of the case study: label in the margin, text in a reading column. */
/** The last card stretches over the empty cells of its row, at two and at three columns. */
const lastSpan = (n: number) => [n % 2 === 1 ? 'md:col-span-2' : '', ['xl:col-span-1', 'xl:col-span-3', 'xl:col-span-2'][n % 3]].join(' ');

/** A full width grid of feature cards: what I built, one main feature per card. */
function Contributions({ items }: { items: { title: string; text: string; area?: string }[] }) {
  return (
    <section className="hairline py-12 md:py-16" aria-labelledby="contributions">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="contributions" className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
          My contributions
        </h2>
        <p className="mono label">{items.length} areas</p>
      </div>
      <ul className="mt-8 grid gap-px md:grid-cols-2 xl:grid-cols-3" style={{ background: 'var(--line)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
        {items.map((c, i) => (
          <li key={c.title} className={`flex flex-col gap-3 p-6 md:p-7 ${i === items.length - 1 ? lastSpan(items.length) : ''}`} style={{ background: 'var(--ink)' }}>
            {c.area && (
              <p className="mono label" style={{ color: 'var(--accent)' }}>
                {c.area}
              </p>
            )}
            <h3 className="font-bold leading-snug" style={{ fontFamily: 'var(--font-display)', fontSize: 20, letterSpacing: '-0.015em' }}>
              {c.title}
            </h3>
            <p className="soft text-[15px] leading-[1.6]">{c.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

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
  const yt = youtubeId(p.youtube);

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
          {yt && <YouTube id={yt} title={p.title} poster={p.image} />}
          {b.contributions && b.contributions.length > 0 && <Contributions items={b.contributions} />}
          {p.architecture && (
            <section className="hairline py-12 md:py-16" aria-labelledby="system-design">
              <h2 id="system-design" className="text-[22px] font-bold" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
                System design
              </h2>
              <figure className="mt-8">
                <a href={imageUrl(p.architecture.src, 3840)} target="_blank" rel="noreferrer" className="group block overflow-hidden" style={{ borderRadius: 'var(--radius)', border: '1px solid var(--line)' }} aria-label="Open the system design diagram at full size">
                  <img
                    src={imageUrl(p.architecture.src, 1600)}
                    srcSet={imageSrcSet(p.architecture.src, [960, 1600, 2400, 3200])}
                    sizes="(min-width: 1360px) 1280px, 100vw"
                    alt={p.architecture.alt}
                    loading="lazy"
                    decoding="async"
                    className="block w-full"
                  />
                </a>
                <figcaption className="soft mt-4 max-w-[66ch] text-[15px]">{p.architecture.caption}</figcaption>
              </figure>
            </section>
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
          {p.gallery && p.gallery.length > 0 && <Gallery shots={p.gallery} title={p.title} heading={p.galleryTitle} />}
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
              <span className="display min-w-0 break-words text-[clamp(30px,10vw,44px)] md:text-[clamp(44px,8vw,120px)]">
                {next.title}
              </span>
            </div>
          </div>
        </Link>
      )}
    </>
  );
}
