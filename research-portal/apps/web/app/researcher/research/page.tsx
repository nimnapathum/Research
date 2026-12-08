import { notFound, redirect } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { ResearchLibrary } from '@/components/ResearchLibrary';
import { serverApi } from '@/lib/server-api';
import { defaultResearchDoc, listResearchDocs, readResearchDoc } from '@/lib/research-docs';
import type { StudyUser } from '@/lib/types';

export default async function ResearchPage({ searchParams }: {
  searchParams: Promise<{ doc?: string }>
}) {
  const user = await serverApi<StudyUser>('auth/me');
  if (user.role !== 'researcher') redirect('/dashboard');
  const docs = await listResearchDocs();
  const requested = (await searchParams).doc;
  const fallback = docs.some((doc) => doc.path === defaultResearchDoc) ? defaultResearchDoc : docs[0]?.path;
  if (!fallback) return <Shell user={user}><div className="empty">No research documents were found. Check RESEARCH_DOCS_ROOT.</div></Shell>;
  // Old links to archived documents land on the overview instead of a 404.
  if (requested && !docs.some((doc) => doc.path === requested)) redirect('/researcher/research');
  const selected = requested || fallback;
  const source = await readResearchDoc(selected, docs);
  if (source === null) notFound();
  return <Shell user={user}><div className="hero"><div><p className="eyebrow">Research library</p><h1>Study documents</h1>
    <p>The current study in nine short pages. Read them in order, starting with the overview.</p></div></div>
    <ResearchLibrary docs={docs} initialSelected={selected} initialSource={source} />
  </Shell>;
}
