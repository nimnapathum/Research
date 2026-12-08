'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { MouseEvent } from 'react';
import type { ResearchDoc } from '@/lib/research-docs';
import { linkedDoc } from '@/lib/research-links';
import { ResearchDocList } from './ResearchDocList';

export function ResearchLibrary({ docs, initialSelected, initialSource }: {
  docs: ResearchDoc[]; initialSelected: string; initialSource: string;
}) {
  const [selected, setSelected] = useState(initialSelected);
  const [source, setSource] = useState(initialSource);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const contents = useRef(new Map<string, string>([[initialSelected, initialSource]]));
  const requestId = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const defaultPath = docs[0]?.path;

  const load = useCallback(async (path: string) => {
    if (!docs.some((doc) => doc.path === path)) return;
    const id = ++requestId.current;
    abort.current?.abort();
    setSelected(path);
    setError('');
    const cached = contents.current.get(path);
    if (cached !== undefined) {
      setSource(cached);
      setPending(null);
      return;
    }
    setPending(path);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const response = await fetch(`/api/research/docs?doc=${encodeURIComponent(path)}`, {
        cache: 'no-store', signal: controller.signal
      });
      if (response.status === 401) {
        window.location.assign('/login');
        return;
      }
      if (!response.ok) throw new Error(`Could not open document (${response.status})`);
      const result = await response.json() as { source: string };
      if (id !== requestId.current) return;
      contents.current.set(path, result.source);
      if (contents.current.size > 8) contents.current.delete(contents.current.keys().next().value!);
      setSource(result.source);
    } catch (reason) {
      if (controller.signal.aborted || id !== requestId.current) return;
      setError(reason instanceof Error ? reason.message : 'Could not open document');
    } finally {
      if (id === requestId.current) setPending(null);
    }
  }, [docs]);

  const open = useCallback((path: string, hash = '') => {
    if (path === selected && !hash) return;
    window.history.pushState(null, '', `/researcher/research?doc=${encodeURIComponent(path)}${hash}`);
    void load(path);
  }, [load, selected]);

  useEffect(() => {
    const onBack = () => {
      const path = new URL(window.location.href).searchParams.get('doc') || defaultPath;
      if (path) void load(path);
    };
    window.addEventListener('popstate', onBack);
    return () => {
      window.removeEventListener('popstate', onBack);
      abort.current?.abort();
    };
  }, [defaultPath, load]);

  const handleLocalLink = (event: MouseEvent<HTMLAnchorElement>, target: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(target, window.location.href);
    const path = url.searchParams.get('doc');
    if (!path) return;
    event.preventDefault();
    open(path, url.hash);
  };
  const metadata = docs.find((doc) => doc.path === selected);

  return <>
    <section className="card research-summary"><h2>Research at a glance</h2>
      <p><strong>Aim:</strong> Find out whether the way developers work with a coding agent (acceleration or exploration) changes how well their security confidence matches the real security of the code they ship.</p>
      <p className="small">Each participant builds an SQL feature and a file-access feature in two small projects, once per working style. Task stimulus v2 (December 2026) has no security hints and two realistic weaknesses planted in existing helper code. The first pilot is done; the second waits for the agent-only baseline and approvals.</p>
      <ol className="study-flow" aria-label="Study method at a glance">
        <li><strong>1</strong><span>Consent and background</span></li>
        <li><strong>2</strong><span>Two balanced agent tasks</span></li>
        <li><strong>3</strong><span>Confidence rating per feature</span></li>
        <li><strong>4</strong><span>Blinded review and attack probes</span></li>
        <li><strong>5</strong><span>Paired RQ analysis</span></li>
      </ol>
      <div className="grid two"><div><strong>Research questions</strong><ol>
        <li>Does security confidence match assessed security differently in the two working styles?</li>
        <li>Does the working style change how many vulnerabilities remain in the final code?</li>
        <li>How do the developer&apos;s own security checks differ, and how do they relate to the outcome?</li>
        <li>Do these patterns differ for SQL injection and path traversal?</li>
      </ol></div><div><strong>Where to start</strong><p>Read the <a href="/researcher/research?doc=docs%2FREADME.md" onClick={(event) => handleLocalLink(event, '/researcher/research?doc=docs%2FREADME.md')}>study overview</a> first, then the pages in the sidebar from top to bottom.</p>
        <p className="small">For what changed after the pilot, open <a href="/researcher/research?doc=docs%2Fpilot-results-and-changes.md" onClick={(event) => handleLocalLink(event, '/researcher/research?doc=docs%2Fpilot-results-and-changes.md')}>pilot results and changes</a>. Older designs and audits are kept in the repository&apos;s <code>archive/</code> folder and are not listed here.</p></div></div>
    </section>
    <div className="document-layout"><ResearchDocList docs={docs} selected={selected} pending={pending} onOpen={open} />
      <article className="card document-content" aria-busy={pending !== null}>
        <div className="document-meta"><span>{metadata?.category}</span><span>{selected}</span>
          <span>Updated {metadata ? metadata.updatedAt.slice(0, 10) : '—'}</span></div>
        {pending && <p className="muted" role="status">Opening document…</p>}
        {error && <p role="alert">{error} <button type="button" onClick={() => void load(selected)}>Retry</button></p>}
        {!pending && !error && <div className="markdown-body"><ReactMarkdown remarkPlugins={[remarkGfm]}
          components={{ a: ({ href, children }) => {
            const target = linkedDoc(selected, href || '', docs);
            if (!target) return <span>{children}</span>;
            if (target.startsWith('http')) return <a href={target} target="_blank" rel="noopener noreferrer">{children}</a>;
            if (target.startsWith('#')) return <a href={target}>{children}</a>;
            return <a href={target} onClick={(event) => handleLocalLink(event, target)}>{children}</a>;
          }, img: ({ alt }) => <span className="muted">[Image: {alt || 'not available in the Markdown viewer'}]</span> }}>
          {source}</ReactMarkdown></div>}
      </article></div>
  </>;
}
