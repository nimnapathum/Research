import { ArrowPill, FitLine, usePageTitle } from '../components/ui';

/** The line breaks off: this page is past the end of the site. */
export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <section className="flex min-h-[80vh] flex-col justify-end pt-[120px]">
      <div className="wrap">
        <h1 className="sr-only">Page not found</h1>
        <p className="max-w-[480px] text-[20px] leading-snug" style={{ fontWeight: 400 }}>
          This page walked off somewhere. The link may be old, or the address has a typo.
        </p>
        <div className="mt-6">
          <ArrowPill href="/" label="Go to the home page" />
        </div>
        <div className="display mt-10" aria-hidden="true" style={{ color: 'var(--surface)', WebkitTextStroke: '1px var(--line-strong)' }}>
          <FitLine text="404" />
        </div>
      </div>
      <div className="relative mt-6 h-px" aria-hidden="true">
        <div className="hairline absolute bottom-0 left-0 w-[58%]" />
        <div className="absolute bottom-0 left-[61%] w-[4%]" style={{ borderTop: '1px solid var(--line)' }} />
      </div>
    </section>
  );
}
