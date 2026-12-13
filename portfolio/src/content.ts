import { useEffect, useState } from 'react';

/* ---------- Types: one per JSON file in public/content ---------- */

export type Link = { label: string; href: string };
/** Entries marked sample are placeholders: shown with a tag in dev, never in production. */
type Sampled = { sample?: boolean };

export type Profile = {
  name: string;
  wordmark: string[];
  shortMark: string;
  meta: string;
  heroLine: string;
  heroImage?: string;
  /** Optional srcset for a hero image served from public/, e.g. "/images/a-1200.webp 1200w, /images/a-2400.webp 2400w" */
  heroImageSet?: string;
  intro: string;
  status: string;
  resumeUrl: string;
  resumeLabel: string;
  siteUrl: string;
  nav: Link[];
  secondaryNav: Link[];
  facts: { label: string; value: string }[];
  quote?: { text: string; signature: string };
};

export type About = {
  portrait?: string;
  portraitAlt: string;
  headline: string;
  bio: string[];
  location?: string;
  languages: string[];
  education: ({ institution: string; degree: string; years: string; focus?: string } & Sampled)[];
  experience: ({ org: string; role: string; years: string; summary: string } & Sampled)[];
  interests: ({ name: string; why: string } & Sampled)[];
  achievements: ({ title: string; detail: string; year: string } & Sampled)[];
};

export type ArtKind = 'ridge' | 'grid' | 'waves' | 'orbit';

export type Project = {
  slug: string;
  title: string;
  category: string;
  year: string;
  featured?: boolean;
  summary: string;
  meta: string;
  role: string;
  stack: string[];
  art: ArtKind;
  image?: string;
  video?: string;
  /** Screenshots shown under the case study: a Cloudinary public ID or URL, with a caption. */
  gallery?: { src: string; caption: string }[];
  /** System design diagram: image (Cloudinary public ID or URL), a full text alternative, and a caption. */
  architecture?: { src: string; alt: string; caption: string };
  /** Heading for the gallery section, for projects whose images are not screenshots. Defaults to "Screens". */
  galleryTitle?: string;
  /** A YouTube video: watch, share, shorts or embed URL, or the bare video ID. Shown in its own section, never as the main media. */
  youtube?: string;
  links: Link[];
  body?: {
    problem?: string;
    built?: string;
    decisions?: { title: string; text: string }[];
    outcome?: string;
  };
} & Sampled;

export type Projects = { categories: string[]; items: Project[] };

export type Research = {
  title: string;
  question: string;
  statement: string;
  questions: { id: string; text: string }[];
  stages: { name: string; detail: string }[];
  currentStage: number;
  publications: ({ title: string; venue: string; year: string; href?: string } & Sampled)[];
  portalUrl: string;
  portalLabel: string;
};

export type EventItem = {
  title: string;
  type: string;
  role: string;
  place: string;
  date: string;
  summary: string;
  image?: string;
  href?: string;
} & Sampled;

export type Contact = {
  email: string;
  location?: string;
  timezone?: string;
  availability: { line: string; primaryLabel: string; secondaryLabel: string; note: string };
  topics: string[];
  links: Link[];
};

export type Files = {
  profile: Profile;
  about: About;
  projects: Projects;
  research: Research;
  events: { types: string[]; items: EventItem[] };
  writing: { intro: string; items: ({ title: string; date: string; summary: string; href?: string } & Sampled)[] };
  now: { updated: string; items: { label: string; text: string }[] };
  testimonials: { items: ({ quote: string; name: string; role: string } & Sampled)[] };
  skills: { label: string; items: { name: string; area: string; note?: string }[] };
  principles: { label: string; items: { title: string; body: string }[] };
  contact: Contact;
  companion: import('./companion/Companion').CompanionConf;
};

/* ---------- Loading ---------- */

const cache = new Map<string, Promise<unknown>>();

function load<K extends keyof Files>(name: K): Promise<Files[K]> {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(`/content/${name}.json`, { cache: 'no-cache' }).then((res) => {
        if (!res.ok) throw new Error(`${name}.json returned ${res.status}`);
        return res.json();
      }),
    );
  }
  return cache.get(name) as Promise<Files[K]>;
}

/** Loads several content files at once. `data` is undefined until all have arrived. */
export function useContent<K extends keyof Files>(...names: K[]) {
  const key = names.join(',');
  const [state, setState] = useState<{ data?: Pick<Files, K>; error?: string }>({});
  useEffect(() => {
    let live = true;
    Promise.all(names.map((n) => load(n).then((v) => [n, v] as const)))
      .then((entries) => live && setState({ data: Object.fromEntries(entries) as Pick<Files, K> }))
      .catch((err: unknown) => live && setState({ error: err instanceof Error ? err.message : String(err) }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

/* ---------- Helpers ---------- */

export const SHOW_SAMPLES = import.meta.env.DEV;

/** Drops sample entries in production. */
export const real = <T extends Sampled>(items: T[]) => items.filter((i) => SHOW_SAMPLES || !i.sample);

/** Drops links whose href was left empty in the JSON. */
export const filled = (links: Link[]) => links.filter((l) => l.href.trim() !== '');

export const isExternal = (href: string) => /^(https?:|mailto:)/.test(href);

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', opts);
}
