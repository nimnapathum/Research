import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useSpring } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import clsx from 'clsx';
import type { Content, Contact, Profile } from '../content';
import { filled } from '../content';
import { KeyArt } from './PixelArt';
import { PixelLine, RestingLine } from './PixelWalker';

const EASE = [0.22, 1, 0.36, 1] as const;

function useMedia(query: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

const external = (href: string) => /^https?:\/\//.test(href);
const linkProps = (href: string) => (external(href) ? { target: '_blank', rel: 'noreferrer' } : {});

function ArrowPill({ href, label, tone = 'accent' }: { href: string; label: string; tone?: 'accent' | 'ink' }) {
  const ink = tone === 'ink';
  return (
    <a
      href={href}
      {...linkProps(href)}
      className="group inline-flex h-10 items-center gap-3 rounded-full pl-5 pr-1 font-[var(--font-display)] text-sm font-bold transition-colors"
      style={{ background: ink ? 'var(--ink)' : 'var(--accent)', color: ink ? 'var(--paper)' : 'var(--on-accent)' }}
    >
      {label}
      <span
        className="grid h-8 w-8 place-items-center rounded-full transition-transform duration-300 group-hover:rotate-45"
        style={{ background: ink ? 'var(--accent)' : 'var(--ink)', color: ink ? 'var(--on-accent)' : 'var(--accent)' }}
      >
        <ArrowUpRight size={16} strokeWidth={2.25} aria-hidden="true" />
      </span>
    </a>
  );
}

/* 1. Navbar */
export function Navbar({ profile }: { profile: Profile }) {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 80);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header
      className="fixed inset-x-0 top-0 z-50 transition-colors duration-300"
      style={{ background: solid ? 'var(--ink)' : 'transparent', borderBottom: `1px solid ${solid ? 'var(--line)' : 'transparent'}` }}
    >
      <div className="wrap flex h-[70px] items-center justify-between">
        <a href="#top" className="display text-[22px] tracking-[-0.03em]" aria-label={`${profile.name}, home`}>
          {profile.shortMark}
          <span style={{ color: 'var(--accent)' }}>/</span>
        </a>
        <nav className="flex items-center gap-8" aria-label="Main">
          <ul className="hidden items-center gap-7 md:flex">
            {profile.nav.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="mono transition-colors hover:text-[var(--accent)]">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <ArrowPill href={profile.resumeUrl} label={profile.resumeLabel} />
        </nav>
      </div>
    </header>
  );
}

/** One line of display type scaled so it spans its container exactly. */
function FitLine({ text, className }: { text: string; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState(100);
  useEffect(() => {
    const fit = () => {
      if (!box.current || !inner.current) return;
      const current = parseFloat(getComputedStyle(inner.current).fontSize);
      const w = inner.current.getBoundingClientRect().width;
      if (w) setSize((current * box.current.clientWidth) / w);
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [text]);
  return (
    <span ref={box} aria-hidden="true" className={clsx('w-full overflow-hidden', className)}>
      <span ref={inner} className="inline-block whitespace-nowrap" style={{ fontSize: size }}>
        {text}
      </span>
    </span>
  );
}

/* 2. Hero with the name set across the bottom */
export function Hero({ profile }: { profile: Profile }) {
  const reduce = useReducedMotion();
  return (
    <section id="top" className="relative flex flex-col overflow-hidden" style={{ minHeight: 'clamp(560px, 80vh, 860px)' }}>
      <motion.div
        className="absolute inset-0"
        initial={reduce ? false : { scale: 1.04 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.3, ease: EASE }}
      >
        <KeyArt image={profile.heroImage} kind="ridge" seed={profile.name} alt="" cols={160} rows={90} />
        <div className="absolute inset-x-0 bottom-0 h-[45%]" style={{ background: 'var(--ink)', opacity: 0.55 }} />
      </motion.div>

      <div className="wrap relative flex flex-1 flex-col pt-[110px]">
        <p className="max-w-[340px] text-[17px] leading-snug" style={{ fontWeight: 400 }}>
          {profile.heroLine}
        </p>
        <p className="mono label mt-4">{profile.meta}</p>
      </div>

      <motion.h1
        className="display relative px-[var(--gutter)] pb-6 md:pb-4"
        initial={reduce ? false : { y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1, ease: EASE, delay: 0.15 }}
      >
        <span className="sr-only">{profile.name}</span>
        <FitLine text={profile.wordmark.join(' ')} className="hidden md:block" />
        <span aria-hidden="true" className="block md:hidden" style={{ fontSize: 'max(52px, 19vw)' }}>
          {profile.wordmark.map((w) => (
            <span key={w} className="block">
              {w}
            </span>
          ))}
        </span>
      </motion.h1>
    </section>
  );
}

/* 3. The pixel line */
export { PixelLine };

function Label({ children, dark = false }: { children: string; dark?: boolean }) {
  return (
    <p className="mono" style={{ color: dark ? 'rgba(19,20,23,0.6)' : 'var(--muted)' }}>
      {children}
    </p>
  );
}

/* 4. Work, index swap */
export function Work({ projects }: { projects: Content['projects'] }) {
  const [active, setActive] = useState(0);
  const desktop = useMedia('(min-width: 768px)');
  const current = projects.items[active];
  if (!projects.items.length) return null;

  return (
    <section id="work" className="section">
      <div className="wrap">
        <Label>{projects.label}</Label>
        {desktop ? (
          <div className="mt-12 grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 lg:gap-16">
            <ul className="flex flex-col">
              {projects.items.map((p, i) => {
                const on = i === active;
                const Tag = p.href ? 'a' : 'button';
                return (
                  <li key={p.slug} className="hairline last:border-b" style={{ borderColor: 'var(--line)' }}>
                    <Tag
                      {...(p.href ? { href: p.href, ...linkProps(p.href) } : { type: 'button' as const })}
                      onMouseEnter={() => setActive(i)}
                      onFocus={() => setActive(i)}
                      onClick={p.href ? undefined : () => setActive(i)}
                      className="flex w-full items-baseline justify-between gap-4 py-5 text-left"
                    >
                      <span
                        className="display transition-colors duration-200"
                        style={{ fontSize: 'clamp(30px, 3.6vw, 56px)', color: on ? 'var(--paper)' : 'rgba(236,232,225,0.28)' }}
                      >
                        {p.title}
                      </span>
                      <span className="mono shrink-0" style={{ color: on ? 'var(--accent)' : 'transparent' }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                    </Tag>
                  </li>
                );
              })}
            </ul>
            <div>
              <div className="relative aspect-[4/3] overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)' }}>
                <AnimatePresence initial={false}>
                  <motion.div
                    key={current.slug}
                    className="absolute inset-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <KeyArt image={current.image} kind={current.art} seed={current.slug} alt={current.title} cols={96} rows={72} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="mt-5 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
                <p className="max-w-[460px]">{current.summary}</p>
                <p className="mono shrink-0" style={{ color: 'var(--accent)' }}>
                  {current.meta}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <ul className="mt-8">
            {projects.items.map((p) => (
              <li key={p.slug} className="hairline py-6">
                <div className="flex gap-4">
                  <div className="h-[72px] w-[96px] shrink-0 overflow-hidden" style={{ borderRadius: 'var(--radius)' }}>
                    <KeyArt image={p.image} kind={p.art} seed={p.slug} alt={p.title} cols={48} rows={36} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="display text-[28px]">{p.title}</h3>
                    <p className="mono mt-2" style={{ color: 'var(--accent)' }}>
                      {p.meta}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[15px]">{p.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* 5. Currently researching, statement */
export function Research({ profile }: { profile: Profile }) {
  const r = profile.research;
  return (
    <section id="research" className="section" style={{ background: 'var(--surface)' }}>
      <div className="wrap grid gap-8 md:grid-cols-3 md:gap-10">
        <div>
          <Label>{r.label}</Label>
          <p className="mt-3 font-[var(--font-display)] text-[15px] font-bold" style={{ fontFamily: 'var(--font-display)' }}>
            {r.title}
          </p>
        </div>
        <div className="md:col-span-2">
          <p className="text-[20px] leading-[1.5] md:text-[24px]" style={{ fontWeight: 300 }}>
            {r.statement}
          </p>
          <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="mono" style={{ color: 'var(--accent)' }}>
              {r.meta}
            </p>
            {r.portalUrl && <ArrowPill href={r.portalUrl} label={r.portalLabel} />}
          </div>
        </div>
      </div>
    </section>
  );
}

/* 6. Toolbox, credits list on bone */
export function Toolbox({ skills }: { skills: Content['skills'] }) {
  const fine = useMedia('(min-width: 768px) and (pointer: fine)');
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const x = useSpring(0, { stiffness: 260, damping: 26, mass: 0.6 });
  const y = useSpring(0, { stiffness: 260, damping: 26, mass: 0.6 });

  const move = (e: React.MouseEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const nx = e.clientX - r.left + 18;
    const ny = e.clientY - r.top + 18;
    if (reduce) {
      x.jump(nx);
      y.jump(ny);
    } else {
      x.set(nx);
      y.set(ny);
    }
  };

  if (!skills.items.length) return null;
  return (
    <section id="toolbox" className="px-4 py-4">
      <div
        ref={box}
        className="relative overflow-hidden"
        style={{ background: 'var(--paper)', color: 'var(--ink)', borderRadius: 'var(--panel-radius)' }}
        onMouseMove={fine ? move : undefined}
        onMouseLeave={() => setNote(null)}
      >
        <div className="wrap section">
          <Label dark>{skills.label}</Label>
          <ul className="mt-10">
            {skills.items.map((s) => (
              <li
                key={s.name}
                onMouseEnter={() => setNote(s.note ?? null)}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 py-4 transition-colors hover:text-[#3d6b1c] md:py-5"
                style={{ borderTop: '1px solid var(--line-dark)' }}
              >
                <span className="display text-[24px] md:text-[40px]" style={{ letterSpacing: '-0.035em' }}>
                  {s.name}
                </span>
                <span className="mono text-right" style={{ color: 'rgba(19,20,23,0.65)' }}>
                  {s.area}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {fine && (
          <motion.div
            className="pointer-events-none absolute left-0 top-0 z-10"
            style={{ x, y }}
            animate={{ opacity: note ? 1 : 0, scale: note ? 1 : 0.9 }}
            transition={{ duration: 0.18 }}
          >
            <div className="mono whitespace-nowrap px-3 py-2" style={{ background: 'var(--ink)', color: 'var(--paper)', borderRadius: 'var(--radius)' }}>
              <span style={{ color: 'var(--accent)' }}>■ </span>
              {note}
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}

/* 7. How I work, numbered rows */
export function Principles({ principles }: { principles: Content['principles'] }) {
  if (!principles.items.length) return null;
  return (
    <section className="section">
      <div className="wrap">
        <Label>{principles.label}</Label>
        <ol className="mt-10">
          {principles.items.map((p, i) => (
            <li key={p.title} className="hairline grid gap-3 py-8 md:grid-cols-[120px_minmax(0,6fr)_minmax(0,5fr)] md:gap-10">
              <span className="mono" style={{ color: 'var(--accent)' }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="font-[var(--font-display)] text-[24px] font-bold leading-[1.1] md:text-[30px]" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
                {p.title}
              </h3>
              <p style={{ color: 'rgba(236,232,225,0.72)' }}>{p.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* 8. Milestones, ruled list */
export function Milestones({ milestones }: { milestones: Content['milestones'] }) {
  if (!milestones.items.length) return null;
  return (
    <section className="pb-[var(--section)]">
      <div className="wrap">
        <Label>{milestones.label}</Label>
        <ul className="mt-10" style={{ borderBottom: '1px solid var(--line)' }}>
          {milestones.items.map((m) => (
            <li key={m.source + m.text} className="hairline grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 py-5 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_auto] md:items-baseline">
              <span className="font-bold" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
                {m.source}
              </span>
              <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto" style={{ color: 'rgba(236,232,225,0.72)' }}>
                {m.text}
              </span>
              <span className="mono label col-start-2 row-start-1 md:col-start-auto md:row-start-auto">{m.year}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* 9. One quote */
export function Quote({ profile }: { profile: Profile }) {
  if (!profile.quote) return null;
  return (
    <section className="pb-[var(--section)]">
      <figure className="wrap mx-auto max-w-[860px] text-center">
        <blockquote className="text-[22px] leading-[1.35] md:text-[26px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 500, letterSpacing: '-0.01em' }}>
          {profile.quote.text}
        </blockquote>
        <figcaption className="mono label mt-6">{profile.quote.signature}</figcaption>
      </figure>
    </section>
  );
}

/* 10. Work with me, accent panel */
export function Hire({ contact, resumeUrl }: { contact: Contact; resumeUrl: string }) {
  const a = contact.availability;
  return (
    <section id="contact" className="px-4 pb-4">
      <div style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 'var(--panel-radius)' }}>
        <div className="wrap section">
          <p className="mono" style={{ color: 'rgba(19,20,23,0.65)' }}>
            005/ Work with me
          </p>
          <h2 className="display mt-6 max-w-[980px]" style={{ fontSize: 'clamp(34px, 5.2vw, 76px)', lineHeight: 0.95 }}>
            {a.line}
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <ArrowPill href={`mailto:${contact.email}`} label={a.primaryLabel} tone="ink" />
            <a
              href={resumeUrl}
              {...linkProps(resumeUrl)}
              className="inline-flex h-10 items-center rounded-full px-5 text-sm font-bold transition-colors hover:bg-[rgba(19,20,23,0.08)]"
              style={{ fontFamily: 'var(--font-display)', border: '1.5px solid var(--ink)' }}
            >
              {a.secondaryLabel}
            </a>
          </div>
          <p className="mono mt-10">{[a.note, contact.location].filter(Boolean).join(' ')}</p>
        </div>
      </div>
    </section>
  );
}

/* 11. Footer */
export function Footer({ profile, contact }: { profile: Profile; contact: Contact }) {
  const links = filled(contact.links);
  return (
    <footer className="overflow-hidden pt-[var(--section)]">
      <div className="wrap">
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <p className="mono label">Contact</p>
            <a href={`mailto:${contact.email}`} className="mt-3 block text-[18px] transition-colors hover:text-[var(--accent)]" style={{ fontWeight: 400 }}>
              {contact.email}
            </a>
            {contact.location && <p className="mt-1" style={{ color: 'var(--muted)' }}>{contact.location}</p>}
          </div>
          <div>
            <p className="mono label">Elsewhere</p>
            <ul className="mt-3 flex flex-col gap-1">
              {links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} {...linkProps(l.href)} className="inline-flex items-center gap-1 transition-colors hover:text-[var(--accent)]">
                    {l.label}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="md:text-right">
            <p className="mono label">© {new Date().getFullYear()} {profile.name}</p>
          </div>
        </div>
        <div className="mt-16">
          <RestingLine />
        </div>
      </div>
      <p
        aria-hidden="true"
        className={clsx('display select-none whitespace-nowrap text-center')}
        style={{ fontSize: `${Math.min(30, 100 / profile.shortMark.length)}vw`, lineHeight: 0.78, marginBottom: '-0.12em', color: 'var(--surface)' }}
      >
        {profile.shortMark}
      </p>
    </footer>
  );
}
