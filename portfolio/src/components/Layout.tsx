import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { Contact, Profile } from '../content';
import { filled, resumeHref, useContent } from '../content';
import { Rule } from './ui';
import { ArrowPill, EASE, Label, SmartLink } from './ui';

const Companion = lazy(() => import('../companion/Companion'));

/** Loads the 3D companion only after the page has settled, so it never slows the first paint. */
function LazyCompanion() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(() => setReady(true), { timeout: 2500 });
    else window.setTimeout(() => setReady(true), 1200);
  }, []);
  if (!ready) return null;
  return (
    <Suspense fallback={null}>
      <Companion />
    </Suspense>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function MobileMenu({ profile, contact, open, onClose }: { profile: Profile; contact?: Contact; open: boolean; onClose: () => void }) {
  const first = useRef<HTMLAnchorElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-40 flex flex-col pt-[90px] md:hidden"
          style={{ background: 'var(--ink)' }}
          initial={reduce ? { opacity: 0 } : { clipPath: 'inset(0 0 100% 0)' }}
          animate={reduce ? { opacity: 1 } : { clipPath: 'inset(0 0 0% 0)' }}
          exit={reduce ? { opacity: 0 } : { clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <nav className="wrap flex flex-1 flex-col" aria-label="Mobile">
            <ul>
              {[{ label: 'Home', href: '/' }, ...profile.nav].map((l, i) => (
                <li key={l.href} className="hairline">
                  <NavLink
                    ref={i === 0 ? first : undefined}
                    to={l.href}
                    end
                    onClick={onClose}
                    className="display block py-3 text-[44px]"
                    style={({ isActive }) => ({ color: isActive ? 'var(--accent)' : 'var(--paper)' })}
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-col gap-3 pb-8">
              <div className="mb-3" onClick={onClose}>
                <ArrowPill href={resumeHref(profile)} label={`Download ${profile.resumeLabel.toLowerCase()}`} />
              </div>
              <div className="flex gap-5">
                {profile.secondaryNav.map((l) => (
                  <Link key={l.href} to={l.href} onClick={onClose} className="mono">
                    {l.label}
                  </Link>
                ))}
              </div>
              {contact && (
                <a href={`mailto:${contact.email}`} className="text-[18px]" style={{ fontWeight: 400 }}>
                  {contact.email}
                </a>
              )}
            </div>
          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Navbar({ profile, contact }: { profile: Profile; contact?: Contact }) {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 80);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const filledBar = solid || open;

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-50 transition-colors duration-300"
        style={{ background: filledBar ? 'var(--ink)' : 'transparent', borderBottom: `1px solid ${solid && !open ? 'var(--line)' : 'transparent'}` }}
      >
        <div className="wrap flex h-[70px] items-center justify-between">
          <Link to="/" className="display text-[22px] tracking-[-0.03em]" aria-label={`${profile.name}, home`}>
            {profile.shortMark}
            <span style={{ color: 'var(--accent)' }}>/</span>
          </Link>
          <nav className="flex items-center gap-6 md:gap-8" aria-label="Main">
            <ul className="hidden items-center gap-7 md:flex">
              {profile.nav.map((l) => (
                <li key={l.href}>
                  <NavLink
                    to={l.href}
                    className="mono relative py-1 transition-colors hover:text-[var(--accent)]"
                    style={({ isActive }) => ({ color: isActive ? 'var(--accent)' : undefined })}
                  >
                    {({ isActive }) => (
                      <>
                        {l.label}
                        {isActive && <span className="absolute -bottom-1 left-0 h-[3px] w-[3px]" style={{ background: 'var(--accent)' }} />}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
            <span className="hidden sm:block">
              <ArrowPill href={resumeHref(profile)} label={profile.resumeLabel} />
            </span>
            <button
              type="button"
              className="mono md:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? 'Close' : 'Menu'}
            </button>
          </nav>
        </div>
      </header>
      <MobileMenu profile={profile} contact={contact} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Footer({ profile, contact }: { profile: Profile; contact?: Contact }) {
  const links = contact ? filled(contact.links) : [];
  return (
    <footer className="overflow-hidden pt-[var(--section)]">
      <div className="wrap">
        <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-4">
          <div className="md:col-span-2">
            <Label>Say hello</Label>
            {contact && (
              <a href={`mailto:${contact.email}`} className="link-u mt-3 inline-block text-[22px] md:text-[28px]" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.02em' }}>
                {contact.email}
              </a>
            )}
            {contact?.location && <p className="soft mt-1">{contact.location}</p>}
          </div>
          <div>
            <Label>Pages</Label>
            <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1">
              {[...profile.nav, ...profile.secondaryNav].map((l) => (
                <li key={l.href}>
                  <Link to={l.href} className="link-u">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <Label>Elsewhere</Label>
            <ul className="mt-3 flex flex-col gap-1">
              {links.map((l) => (
                <li key={l.href}>
                  <SmartLink href={l.href} className="inline-flex items-center gap-1 transition-colors hover:text-[var(--accent)]">
                    {l.label}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </SmartLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-16 flex items-end justify-between gap-4">
          <p className="mono label pb-3">
            © {new Date().getFullYear()} {profile.name}
          </p>
        </div>
        <Rule />
      </div>
      <p
        aria-hidden="true"
        className="display select-none whitespace-nowrap text-center"
        style={{ fontSize: `${Math.min(30, 100 / profile.shortMark.length)}vw`, lineHeight: 0.78, marginBottom: '-0.12em', color: 'var(--surface)' }}
      >
        {profile.shortMark}
      </p>
    </footer>
  );
}

export default function Layout() {
  const { data } = useContent('profile', 'contact');
  const { pathname } = useLocation();
  if (!data) return <div className="min-h-screen" aria-busy="true" />;
  return (
    <>
      <a href="#main" className="mono sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:px-3 focus:py-2" style={{ background: 'var(--accent)', color: 'var(--ink)' }}>
        Skip to content
      </a>
      <ScrollToTop />
      <Navbar profile={data.profile} contact={data.contact} />
      <main id="main" key={pathname} className="page-in">
        <Outlet />
      </main>
      <Footer profile={data.profile} contact={data.contact} />
      <LazyCompanion />
    </>
  );
}
