import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import clsx from 'clsx';
import { isExternal, SHOW_SAMPLES } from '../content';

export const EASE = [0.22, 1, 0.36, 1] as const;

export function useMedia(query: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

export function usePageTitle(title: string | undefined, name = 'Nimna Pathum') {
  useEffect(() => {
    document.title = title ? `${title}, ${name}` : name;
  }, [title, name]);
}

/** Router link for site paths and hashes, plain anchor (new tab) for external and mailto. */
export function SmartLink({ href, className, children, ...rest }: { href: string; className?: string; children: ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const file = /\.(pdf|zip)(\?|#|$)/i.test(href);
  if (isExternal(href) || href.startsWith('#') || file) {
    // Files on this site download under their own name; links elsewhere open in a new tab
    const local = file && !/^https?:/.test(href);
    const blank = /^https?:/.test(href);
    return (
      <a href={href} className={className} {...(local ? { download: '' } : {})} {...(blank ? { target: '_blank', rel: 'noreferrer' } : {})} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link to={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

export function ArrowPill({ href, label, tone = 'accent', className }: { href: string; label: string; tone?: 'accent' | 'ink'; className?: string }) {
  const ink = tone === 'ink';
  return (
    <SmartLink
      href={href}
      className={clsx('group inline-flex h-10 shrink-0 items-center gap-3 rounded-full pl-5 pr-1 text-sm font-bold', className)}
      style={{ fontFamily: 'var(--font-display)', background: ink ? 'var(--ink)' : 'var(--accent)', color: ink ? 'var(--paper)' : 'var(--on-accent)' }}
    >
      {label}
      <span
        className="grid h-8 w-8 place-items-center rounded-full transition-transform duration-300 group-hover:rotate-45"
        style={{ background: ink ? 'var(--accent)' : 'var(--ink)', color: ink ? 'var(--on-accent)' : 'var(--accent)' }}
      >
        <ArrowUpRight size={16} strokeWidth={2.25} aria-hidden="true" />
      </span>
    </SmartLink>
  );
}

export function GhostPill({ href, label, onDark = true }: { href: string; label: string; onDark?: boolean }) {
  return (
    <SmartLink
      href={href}
      className="inline-flex h-10 shrink-0 items-center rounded-full px-5 text-sm font-bold transition-colors"
      style={{ fontFamily: 'var(--font-display)', border: `1.5px solid ${onDark ? 'var(--line-strong)' : 'var(--ink)'}` }}
    >
      {label}
    </SmartLink>
  );
}

export function Label({ children, dark = false, className }: { children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <p className={clsx('mono', className)} style={{ color: dark ? 'rgba(19,20,23,0.6)' : 'var(--muted)' }}>
      {children}
    </p>
  );
}

/** The technologies a project used, as small outlined chips. */
export function TechList({ items, label = 'Technologies used', className, size = 'sm' }: { items: string[]; label?: string; className?: string; size?: 'sm' | 'md' }) {
  if (!items.length) return null;
  return (
    <ul className={clsx('flex flex-wrap gap-1.5', className)} aria-label={label}>
      {items.map((t) => (
        <li
          key={t}
          className={clsx('rounded-full', size === 'md' ? 'px-3.5 py-1.5 text-[14px]' : 'px-2.5 py-0.5 text-[12px]')}
          style={{ border: '1px solid var(--line-strong)', fontWeight: 400, lineHeight: 1.5 }}
        >
          {t}
        </li>
      ))}
    </ul>
  );
}

/** Marks placeholder JSON entries while developing. Never rendered in production. */
export function SampleTag() {
  if (!SHOW_SAMPLES) return null;
  return (
    <span className="mono ml-2 inline-block rounded-sm px-1.5 align-middle" style={{ background: 'var(--warn)', color: 'var(--ink)', fontSize: 10 }}>
      Sample
    </span>
  );
}

/** One line of display type scaled so it spans its container exactly. */
export function FitLine({ text, className, max = Infinity }: { text: string; className?: string; max?: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState(100);
  useEffect(() => {
    const fit = () => {
      if (!box.current || !inner.current) return;
      const current = parseFloat(getComputedStyle(inner.current).fontSize);
      const w = inner.current.getBoundingClientRect().width;
      if (w) setSize(Math.min(max, (current * box.current.clientWidth) / w));
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [text, max]);
  return (
    <span ref={box} aria-hidden="true" className={clsx('block w-full overflow-hidden', className)}>
      <span ref={inner} className="inline-block whitespace-nowrap" style={{ fontSize: size }}>
        {text}
      </span>
    </span>
  );
}

/**
 * The header every inner page shares: the page name set full width, a short line,
 * then a hairline. `aside` sits to the right of the line on desktop.
 */
export function PageHeader({ title, line, aside }: { title: string; line?: ReactNode; aside?: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <header className="pt-[110px] md:pt-[130px]">
      <div className="wrap">
        <div className="flex flex-col gap-6 pb-8 md:flex-row md:items-end md:justify-between md:pb-10">
          {line && <div className="max-w-[560px] text-[18px] leading-snug md:text-[20px]" style={{ fontWeight: 400 }}>{line}</div>}
          {aside}
        </div>
        <motion.h1
          className="display"
          initial={reduce ? false : { y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <span className="sr-only">{title}</span>
          <FitLine text={title.toUpperCase()} max={200} />
        </motion.h1>
      </div>
      <div className="mt-6 md:mt-8">
        <Rule />
      </div>
    </header>
  );
}

export function Loading() {
  return <div className="min-h-[70vh]" aria-busy="true" />;
}

export function LoadError({ message }: { message: string }) {
  return (
    <div className="wrap section pt-[140px]">
      <Label>Content failed to load</Label>
      <p className="mt-3">{message}. Check that the JSON file exists in public/content and is valid.</p>
    </div>
  );
}

/** A full width hairline between page sections. */
export function Rule() {
  return <div className="hairline" aria-hidden="true" />;
}
