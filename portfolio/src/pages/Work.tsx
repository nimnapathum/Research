import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion, useSpring } from 'motion/react';
import type { Project } from '../content';
import { real, resumeHref, useContent } from '../content';
import { buddy } from '../companion/bus';
import { Hire } from '../components/blocks';
import { KeyArt } from '../components/PixelArt';
import { LoadError, Loading, PageHeader, SampleTag, TechList, useMedia, usePageTitle } from '../components/ui';

/** Every project as a catalogue row; on desktop a preview of the art follows the cursor. */
function Catalogue({ items }: { items: Project[] }) {
  const fine = useMedia('(min-width: 768px) and (pointer: fine)');
  const reduce = useReducedMotion();
  const box = useRef<HTMLUListElement>(null);
  const [hover, setHover] = useState<Project | null>(null);
  const x = useSpring(0, { stiffness: 220, damping: 24, mass: 0.7 });
  const y = useSpring(0, { stiffness: 220, damping: 24, mass: 0.7 });

  const move = (e: React.MouseEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const nx = e.clientX - r.left + 24;
    const ny = e.clientY - r.top - 90;
    if (reduce) {
      x.jump(nx);
      y.jump(ny);
    } else {
      x.set(nx);
      y.set(ny);
    }
  };

  return (
    <ul ref={box} className="relative" style={{ borderBottom: '1px solid var(--line)' }} onMouseMove={fine ? move : undefined} onMouseLeave={() => setHover(null)}>
      {items.map((p) => (
        <li
          key={p.slug}
          className="hairline"
          onMouseEnter={() => {
            setHover(p);
            buddy.emit({ type: 'hoverProject', title: p.title });
          }}
        >
          <Link to={`/work/${p.slug}`} className="group grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4 py-5 md:grid-cols-[minmax(0,5fr)_minmax(0,2fr)_minmax(0,4fr)_64px] md:gap-8 md:py-7">
            <div className="relative h-[72px] w-[96px] overflow-hidden md:hidden" style={{ borderRadius: 'var(--radius)' }}>
              <KeyArt image={p.image} kind={p.art} seed={p.slug} alt="" cols={48} rows={36} sizes="96px" />
            </div>
            <div className="min-w-0">
              <h2 className="display break-words text-[clamp(22px,6.4vw,30px)] transition-colors group-hover:text-[var(--accent)] md:text-[52px]">{p.title}</h2>
              <p className="soft mt-2 max-w-[520px] text-[15px] md:hidden">{p.summary}</p>
              <TechList items={p.stack} className="mt-3 md:hidden" />
              {p.sample && <SampleTag />}
            </div>
            <p className="mono label hidden md:block">{p.category}</p>
            <TechList items={p.stack} className="hidden md:flex" />
            <p className="mono hidden text-right md:block" style={{ color: 'var(--accent)' }}>
              {p.year}
            </p>
          </Link>
        </li>
      ))}
      {fine && (
        <motion.div
          className="pointer-events-none absolute left-0 top-0 z-10 h-[180px] w-[240px] overflow-hidden"
          style={{ x, y, borderRadius: 'var(--radius)' }}
          animate={{ opacity: hover ? 1 : 0, scale: hover ? 1 : 0.92 }}
          transition={{ duration: 0.18 }}
          aria-hidden="true"
        >
          {hover && <KeyArt image={hover.image} kind={hover.art} seed={hover.slug} alt="" cols={64} rows={48} sizes="240px" />}
        </motion.div>
      )}
    </ul>
  );
}

export default function Work() {
  const { data, error } = useContent('profile', 'contact', 'projects');
  const [filter, setFilter] = useState<string>('All');
  usePageTitle('Work');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;
  const { profile, contact, projects } = data;
  const all = real(projects.items);
  const used = projects.categories.filter((c) => all.some((p) => p.category === c));
  const shown = filter === 'All' ? all : all.filter((p) => p.category === filter);

  return (
    <>
      <PageHeader title="Work" line="Things I have designed and built, from research studies to the tools that run them." aside={<p className="mono label">{all.length} projects</p>} />
      <section className="section">
        <div className="wrap">
          {used.length > 1 && (
            <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
              {['All', ...used].map((c) => {
                const on = c === filter;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setFilter(c)}
                    className="mono h-8 rounded-full px-4 transition-colors"
                    style={{ background: on ? 'var(--paper)' : 'transparent', color: on ? 'var(--ink)' : 'var(--paper)', border: `1px solid ${on ? 'var(--paper)' : 'var(--line-strong)'}` }}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          )}
          <Catalogue items={shown} />
        </div>
      </section>
      <Hire contact={contact} resumeUrl={resumeHref(profile)} />
    </>
  );
}
