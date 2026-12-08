import 'server-only';
import { readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export type ResearchDoc = { path: string; title: string; category: string; summary: string; updatedAt: string };
const root = resolve(process.env.RESEARCH_DOCS_ROOT || join(process.cwd(), '../../..'));

// The Research page shows only this curated, current set from docs/, in reading order.
// Superseded material lives in archive/ and is deliberately not listed.
const library: Omit<ResearchDoc, 'title' | 'updatedAt'>[] = [
  { path: 'docs/README.md', category: 'Start here', summary: 'The study in one page and where to read next' },
  { path: 'docs/research-questions.md', category: 'Study design', summary: 'The four RQs and the evidence behind each' },
  { path: 'docs/study-procedure.md', category: 'Study design', summary: 'What a participant does and what is recorded' },
  { path: 'docs/task-materials.md', category: 'Study design', summary: 'Projects, planted weaknesses, security assessment' },
  { path: 'docs/measures-and-analysis.md', category: 'Study design', summary: 'Measures, scoring and planned models' },
  { path: 'docs/pilot-results-and-changes.md', category: 'Pilot', summary: 'October pilot results and the December changes' },
  { path: 'docs/running-a-session.md', category: 'Running the study', summary: 'Researcher checklist for each session' },
  { path: 'docs/portal-and-deployment.md', category: 'Running the study', summary: 'Updating the website and the VM' },
  { path: 'docs/references.md', category: 'Sources', summary: 'What each source supports, and its limits' }
];
export const defaultResearchDoc = library[0].path;

const indexTtlMs = 30_000;
let indexCache: { docs: ResearchDoc[]; expiresAt: number } | undefined;
let indexBuild: Promise<ResearchDoc[]> | undefined;

async function buildResearchDocIndex(): Promise<ResearchDoc[]> {
  const docs = await Promise.all(library.map(async (entry) => {
    const absolute = join(root, entry.path);
    try {
      const [source, info] = await Promise.all([readFile(absolute, 'utf8'), stat(absolute)]);
      const title = source.match(/^#\s+(.+)$/m)?.[1]?.trim() || entry.path;
      return { ...entry, title, updatedAt: info.mtime.toISOString() };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }));
  return docs.filter((doc): doc is ResearchDoc => doc !== null);
}
export function listResearchDocs(): Promise<ResearchDoc[]> {
  if (indexCache && Date.now() < indexCache.expiresAt) return Promise.resolve(indexCache.docs);
  if (indexBuild) return indexBuild;
  indexBuild = buildResearchDocIndex()
    .then((docs) => {
      indexCache = { docs, expiresAt: Date.now() + indexTtlMs };
      return docs;
    })
    .finally(() => { indexBuild = undefined; });
  return indexBuild;
}
export async function readResearchDoc(path: string, docs: ResearchDoc[]): Promise<string | null> {
  if (!docs.some((doc) => doc.path === path)) return null;
  return readFile(join(root, path), 'utf8');
}
