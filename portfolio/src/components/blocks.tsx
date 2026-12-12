import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion, useSpring } from 'motion/react';
import type { Contact, Files, Project } from '../content';
import { buddy } from '../companion/bus';
import { KeyArt } from './PixelArt';
import { ArrowPill, GhostPill, Label, SampleTag, TechList, useMedia } from './ui';

/** Work index swap: titles on the left, art and meta on the right. Thumbnails per row on phones. */
export function IndexSwap({ items, label }: { items: Project[]; label?: string }) {
  const [active, setActive] = useState(0);
  const desktop = useMedia('(min-width: 768px)');
  if (!items.length) return null;
  const current = items[Math.min(active, items.length - 1)];

  return (
    <div>
      {label && <Label>{label}</Label>}
      {desktop ? (
        <div className="mt-12 grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 lg:gap-16">
          <ul className="flex flex-col" style={{ borderBottom: '1px solid var(--line)' }}>
            {items.map((p, i) => {
              const on = p.slug === current.slug;
              return (
                <li key={p.slug} className="hairline">
                  <Link
                    to={`/work/${p.slug}`}
                    onMouseEnter={() => {
                      setActive(i);
                      buddy.emit({ type: 'hoverProject', title: p.title });
                    }}
                    onFocus={() => setActive(i)}
                    className="flex w-full items-baseline justify-between gap-4 py-5"
                  >
                    <span
                      className="display transition-colors duration-200"
                      style={{ fontSize: 'clamp(30px, 3.6vw, 56px)', color: on ? 'var(--paper)' : 'rgba(236,232,225,0.28)' }}
                    >
                      {p.title}
                    </span>
                    <span className="mono shrink-0" style={{ color: on ? 'var(--accent)' : 'transparent' }}>
                      {p.year}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link to={`/work/${current.slug}`} tabIndex={-1} aria-hidden="true" className="block">
            <div className="relative aspect-[4/3] overflow-hidden" style={{ borderRadius: 'var(--radius)', background: 'var(--surface)' }}>
              <AnimatePresence initial={false}>
                <motion.div key={current.slug} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <KeyArt image={current.image} kind={current.art} seed={current.slug} alt={current.title} cols={96} rows={72} sizes="(min-width: 1280px) 720px, 55vw" />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="mt-5 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
              <p className="max-w-[460px]">{current.summary}</p>
              <p className="mono shrink-0" style={{ color: 'var(--accent)' }}>
                {current.meta}
              </p>
            </div>
            <TechList items={current.stack} className="mt-4" />
          </Link>
        </div>
      ) : (
        <ul className="mt-8">
          {items.map((p) => (
            <li key={p.slug} className="hairline py-6">
              <Link to={`/work/${p.slug}`} className="flex gap-4">
                <div className="h-[72px] w-[96px] shrink-0 overflow-hidden" style={{ borderRadius: 'var(--radius)' }}>
                  <KeyArt image={p.image} kind={p.art} seed={p.slug} alt={p.title} cols={48} rows={36} sizes="96px" />
                </div>
                <div className="min-w-0">
                  <h3 className="display text-[28px]">{p.title}</h3>
                  <p className="mono mt-2" style={{ color: 'var(--accent)' }}>
                    {p.meta}
                  </p>
                </div>
              </Link>
              <p className="soft mt-3 text-[15px]">{p.summary}</p>
              <TechList items={p.stack} className="mt-3" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Bone panel of rows with a note that follows the cursor on desktop. */
export function Toolbox({ skills }: { skills: Files['skills'] }) {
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
    <section id="toolbox" className="px-2 py-2 md:px-4 md:py-4">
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
          <motion.div className="pointer-events-none absolute left-0 top-0 z-10" style={{ x, y }} animate={{ opacity: note ? 1 : 0, scale: note ? 1 : 0.9 }} transition={{ duration: 0.18 }}>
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

export function Principles({ principles }: { principles: Files['principles'] }) {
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
              <h3 className="text-[24px] font-bold leading-[1.1] md:text-[30px]" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
                {p.title}
              </h3>
              <p className="soft">{p.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function QuoteBlock({ text, signature, sample }: { text: string; signature: string; sample?: boolean }) {
  return (
    <figure className="wrap mx-auto max-w-[860px] text-center">
      <blockquote className="text-[22px] leading-[1.35] md:text-[26px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 500, letterSpacing: '-0.01em' }}>
        {text}
      </blockquote>
      <figcaption className="mono label mt-6">
        {signature}
        {sample && <SampleTag />}
      </figcaption>
    </figure>
  );
}

/** Green inset panel: availability and the two contact actions. */
export function Hire({ contact, resumeUrl, label = 'Work with me' }: { contact: Contact; resumeUrl: string; label?: string }) {
  const a = contact.availability;
  return (
    <section className="px-2 pb-2 md:px-4 md:pb-4">
      <div style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 'var(--panel-radius)' }}>
        <div className="wrap section">
          <p className="mono" style={{ color: 'rgba(19,20,23,0.65)' }}>
            {label}
          </p>
          <h2 className="display mt-6 max-w-[980px]" style={{ fontSize: 'clamp(34px, 5.2vw, 76px)', lineHeight: 0.95 }}>
            {a.line}
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <ArrowPill href="/contact" label={a.primaryLabel} tone="ink" />
            <GhostPill href={resumeUrl} label={a.secondaryLabel} onDark={false} />
          </div>
          <p className="mono mt-10">{[a.note, contact.location].filter(Boolean).join(' ')}</p>
        </div>
      </div>
    </section>
  );
}
