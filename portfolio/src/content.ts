import { useEffect, useState } from 'react';

export type Link = { label: string; href: string };

export type Profile = {
  name: string;
  wordmark: string[];
  shortMark: string;
  meta: string;
  heroLine: string;
  heroImage?: string;
  resumeUrl: string;
  resumeLabel: string;
  nav: Link[];
  research: {
    label: string;
    title: string;
    statement: string;
    meta: string;
    portalLabel: string;
    portalUrl: string;
  };
  quote?: { text: string; signature: string };
};

export type Contact = {
  email: string;
  location?: string;
  availability: { line: string; primaryLabel: string; secondaryLabel: string; note: string };
  links: Link[];
};

export type ArtKind = 'ridge' | 'grid' | 'waves' | 'orbit';

export type Project = {
  slug: string;
  title: string;
  summary: string;
  meta: string;
  art: ArtKind;
  image?: string;
  href?: string;
};

type List<T> = { label: string; items: T[] };

export type Content = {
  profile: Profile;
  contact: Contact;
  projects: List<Project>;
  skills: List<{ name: string; area: string; note?: string }>;
  principles: List<{ title: string; body: string }>;
  milestones: List<{ source: string; text: string; year: string }>;
};

const FILES = ['profile', 'contact', 'projects', 'skills', 'principles', 'milestones'] as const;

async function loadAll(): Promise<Content> {
  const entries = await Promise.all(
    FILES.map(async (name) => {
      const res = await fetch(`/content/${name}.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${name}.json returned ${res.status}`);
      return [name, await res.json()] as const;
    }),
  );
  return Object.fromEntries(entries) as Content;
}

export function useContent() {
  const [state, setState] = useState<{ data?: Content; error?: string }>({});
  useEffect(() => {
    loadAll()
      .then((data) => setState({ data }))
      .catch((err: unknown) => setState({ error: err instanceof Error ? err.message : String(err) }));
  }, []);
  return state;
}

/** Drop links whose href was left empty in the JSON. */
export const filled = (links: Link[]) => links.filter((l) => l.href.trim() !== '');
