import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { filled, useContent } from '../content';
import { Sprite, WALKER_SIZE } from '../components/PixelWalker';
import { FitLine, Label, LoadError, Loading, PageHeader, SmartLink, usePageTitle } from '../components/ui';

function useClock(timezone?: string) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!timezone) return null;
  try {
    return now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timezone });
  } catch {
    return null;
  }
}

type Field = 'name' | 'email' | 'message';

/**
 * The form needs no server: it writes the email for you and opens it in your mail app.
 * When it opens, the walker carries the message across the line.
 */
function MessageForm({ to, topics }: { to: string; topics: string[] }) {
  const [values, setValues] = useState({ name: '', email: '', message: '' });
  const [topic, setTopic] = useState(topics[0] ?? '');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sent, setSent] = useState(0);

  const check = (f: Field, v: string) => {
    if (f === 'name' && !v.trim()) return 'Enter your name';
    if (f === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) return 'Enter an email address like name@example.com';
    if (f === 'message' && v.trim().length < 10) return 'Write a few words so I know what it is about';
    return undefined;
  };
  const set = (f: Field, v: string) => {
    setValues((s) => ({ ...s, [f]: v }));
    if (errors[f]) setErrors((e) => ({ ...e, [f]: undefined }));
  };
  const blur = (f: Field) => setErrors((e) => ({ ...e, [f]: check(f, values[f]) }));

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const next = { name: check('name', values.name), email: check('email', values.email), message: check('message', values.message) };
    setErrors(next);
    const firstBad = (Object.keys(next) as Field[]).find((k) => next[k]);
    if (firstBad) {
      document.getElementById(`f-${firstBad}`)?.focus();
      return;
    }
    const subject = `${topic ? `${topic}: ` : ''}message from ${values.name.trim()}`;
    const body = `${values.message.trim()}\n\n${values.name.trim()}\n${values.email.trim()}`;
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent((n) => n + 1);
  };

  const input = 'mt-2 w-full rounded-[var(--radius)] border bg-transparent px-4 py-3 text-[16px] outline-none transition-colors focus:border-[var(--accent)]';
  const border = (f: Field) => ({ borderColor: errors[f] ? 'var(--warn)' : 'var(--line-strong)', fontWeight: 400 });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {topics.length > 0 && (
        <fieldset>
          <legend className="mono label">What is it about</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {topics.map((t) => {
              const on = t === topic;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTopic(t)}
                  className="h-9 rounded-full px-4 text-[14px] transition-colors"
                  style={{ fontWeight: 400, background: on ? 'var(--accent)' : 'transparent', color: on ? 'var(--on-accent)' : 'var(--paper)', border: `1px solid ${on ? 'var(--accent)' : 'var(--line-strong)'}` }}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <div className="grid gap-6 sm:grid-cols-2">
        {(['name', 'email'] as const).map((f) => (
          <div key={f}>
            <label htmlFor={`f-${f}`} className="mono label">
              {f === 'name' ? 'Your name' : 'Your email'}
            </label>
            <input
              id={`f-${f}`}
              type={f === 'email' ? 'email' : 'text'}
              autoComplete={f}
              value={values[f]}
              onChange={(e) => set(f, e.target.value)}
              onBlur={() => blur(f)}
              aria-invalid={!!errors[f]}
              aria-describedby={errors[f] ? `e-${f}` : undefined}
              className={input}
              style={border(f)}
            />
            {errors[f] && (
              <p id={`e-${f}`} className="mt-2 text-[14px]" style={{ color: 'var(--warn)' }}>
                {errors[f]}
              </p>
            )}
          </div>
        ))}
      </div>
      <div>
        <label htmlFor="f-message" className="mono label">
          Message
        </label>
        <textarea
          id="f-message"
          rows={6}
          value={values.message}
          onChange={(e) => set('message', e.target.value)}
          onBlur={() => blur('message')}
          aria-invalid={!!errors.message}
          aria-describedby={errors.message ? 'e-message' : undefined}
          className={`${input} resize-y`}
          style={border('message')}
        />
        {errors.message && (
          <p id="e-message" className="mt-2 text-[14px]" style={{ color: 'var(--warn)' }}>
            {errors.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button
          type="submit"
          className="h-12 shrink-0 rounded-full px-7 text-[15px] font-bold transition-transform active:scale-[0.98]"
          style={{ fontFamily: 'var(--font-display)', background: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          Write the email
        </button>
        <p className="soft text-[14px]" aria-live="polite">
          {sent ? 'Your mail app should be open with the message ready to send.' : 'Opens your mail app with the message filled in.'}
        </p>
      </div>

      {/* The walker carries the message once per send */}
      <div className="relative overflow-hidden" style={{ height: WALKER_SIZE + 1 }} aria-hidden="true">
        {sent > 0 && (
          <div key={sent} className="absolute bottom-[1px] left-0 w-full" style={{ animation: 'walk-once 3.2s steps(48) forwards' }}>
            <Sprite />
          </div>
        )}
        <div className="hairline absolute inset-x-0 bottom-0" />
      </div>
    </form>
  );
}

export default function Contact() {
  const { data, error } = useContent('profile', 'contact');
  const [copied, setCopied] = useState(false);
  const clock = useClock(data?.contact.timezone);
  usePageTitle('Contact');
  if (error) return <LoadError message={error} />;
  if (!data) return <Loading />;
  const { profile, contact } = data;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(contact.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${contact.email}`;
    }
  };

  return (
    <>
      <PageHeader title="Contact" line={contact.availability.line} aside={<p className="mono label md:text-right">{contact.availability.note}</p>} />

      <section className="section">
        <div className="wrap">
          <Label>Email</Label>
          <button type="button" onClick={copy} className="group mt-4 block w-full text-left" aria-label={`Copy ${contact.email}`}>
            <span className="display block transition-colors group-hover:text-[var(--accent)]" style={{ letterSpacing: '-0.05em', textTransform: 'none' }}>
              <FitLine text={contact.email} />
            </span>
            <span className="mono mt-3 inline-flex items-center gap-2" style={{ color: copied ? 'var(--accent)' : 'var(--muted)' }} aria-live="polite">
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copied ? 'Copied to clipboard' : 'Click to copy'}
            </span>
          </button>
        </div>
      </section>

      <section className="pb-[var(--section)]">
        <div className="wrap grid gap-16 md:grid-cols-3 md:gap-12">
          <div className="md:col-span-2">
            <Label>Or write here</Label>
            <div className="mt-6">
              <MessageForm to={contact.email} topics={contact.topics} />
            </div>
          </div>
          <aside className="space-y-10">
            {clock && (
              <div>
                <Label>My time</Label>
                <p className="mt-2 text-[40px] leading-none" style={{ fontFamily: 'var(--font-display)', fontWeight: 900, letterSpacing: '-0.03em' }}>
                  {clock}
                </p>
                <p className="soft mt-2 text-[14px]">{contact.location || contact.timezone?.replace('_', ' ')}</p>
              </div>
            )}
            <div>
              <Label>Elsewhere</Label>
              <ul className="mt-3" style={{ borderBottom: '1px solid var(--line)' }}>
                {filled(contact.links).map((l) => (
                  <li key={l.href} className="hairline">
                    <SmartLink href={l.href} className="flex items-center justify-between py-3 transition-colors hover:text-[var(--accent)]" style={{ fontWeight: 400 }}>
                      {l.label} <ArrowUpRight size={16} aria-hidden="true" />
                    </SmartLink>
                  </li>
                ))}
                <li className="hairline">
                  <SmartLink href={profile.resumeUrl} className="flex items-center justify-between py-3 transition-colors hover:text-[var(--accent)]" style={{ fontWeight: 400 }}>
                    {profile.resumeLabel} <ArrowUpRight size={16} aria-hidden="true" />
                  </SmartLink>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
