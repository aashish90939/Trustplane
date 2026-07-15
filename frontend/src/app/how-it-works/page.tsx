'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getHealth, ingestDocs, listDocSources, searchDocs, uploadDoc } from '@/lib/api';
import { formatDate, formatLabel } from '@/lib/formatters';
import type { DocSearchResult, DocSource, HealthStatus } from '@/lib/types';
import { IconBadge } from '@/components/icons';
import { PolicyBadge } from '@/components/PolicyBadge';

const agentCards = [
  {
    name: 'orchestrator',
    title: 'Orchestrator Agent',
    icon: 'orchestrator' as const,
    responsibility: 'Routes the request into the right scenario, coordinates agent handoff, and manages approval-gated execution.',
    tools: ['No direct business tools', 'Routes to docs-agent', 'Routes to devops-agent', 'Triggers security-agent policy checks'],
  },
  {
    name: 'docs-agent',
    title: 'Docs Agent',
    icon: 'docs' as const,
    responsibility: 'Retrieves evidence, inspects public websites, queries GitHub context, and turns that evidence into findings.',
    tools: ['search_internal_docs', 'get_document_snippet', 'inspect_public_website', 'search_github_repository'],
  },
  {
    name: 'devops-agent',
    title: 'DevOps Agent',
    icon: 'tool' as const,
    responsibility: 'Prepares the issue draft payload that will be executed only after policy approval.',
    tools: ['Prepares create_youtrack_issue payload', 'Prepares create_github_issue payload'],
  },
  {
    name: 'security-agent',
    title: 'Security Agent',
    icon: 'policy' as const,
    responsibility: 'Evaluates risky write tools and decides whether approval is required.',
    tools: ['Policy evaluation for create_youtrack_issue', 'Policy evaluation for create_github_issue'],
  },
];

const scenarioCards = [
  {
    title: 'Simple checklist -> YouTrack',
    flow: 'Orchestrator routes to docs-agent, docs-agent reads the simple checklist and incident note, devops-agent prepares the YouTrack issue draft, security-agent requires approval, then runtime executes after approval.',
  },
  {
    title: 'Website / GitHub audit',
    flow: 'Docs-agent combines website inspection, GitHub repository search, and internal RAG evidence, then devops-agent prepares a GitHub issue and security-agent gates execution.',
  },
  {
    title: 'Policy-only dry run',
    flow: 'No external write is prepared. Security-agent only evaluates the risky issue-creation tools and returns approval reasoning.',
  },
];

export default function HowItWorksPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [sources, setSources] = useState<DocSource[]>([]);
  const [searchResults, setSearchResults] = useState<DocSearchResult[]>([]);
  const [query, setQuery] = useState('login checklist');
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingSources, setLoadingSources] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshSources(showMessage = false) {
    setLoadingSources(true);
    try {
      const [healthData, sourceData] = await Promise.all([getHealth(), listDocSources()]);
      setHealth(healthData);
      setSources(sourceData);
      if (showMessage) {
        setMessage('Knowledge base refreshed.');
      }
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Failed to load knowledge base.');
    } finally {
      setLoadingSources(false);
    }
  }

  useEffect(() => {
    refreshSources();
  }, []);

  async function runSearch() {
    if (!query.trim()) return;
    setLoadingSearch(true);
    setError(null);
    try {
      setSearchResults(await searchDocs(query));
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : 'Failed to search docs.');
    } finally {
      setLoadingSearch(false);
    }
  }

  async function onUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await uploadDoc(file);
      setMessage(`Uploaded ${result.uploaded.filename} and re-indexed ${result.files_indexed} files.`);
      await refreshSources();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Failed to upload document.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  }

  async function onReingest() {
    setLoadingSources(true);
    setError(null);
    try {
      const result = await ingestDocs();
      setMessage(`Re-indexed ${result.files_indexed} files and ${result.chunks_indexed} chunks.`);
      await refreshSources();
    } catch (ingestError) {
      setError(ingestError instanceof Error ? ingestError.message : 'Failed to re-index docs.');
    } finally {
      setLoadingSources(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-7">
        <p className="eyebrow">How It Works</p>
        
        <p className="mt-4 max-w-3xl text-base leading-7 text-[color:var(--text-muted)]">
          This page shows who does what, which tools are attached to each agent, how each scenario behaves, and what knowledge sources the docs-agent is using for RAG.
        </p>
      </section>

      {(error || message) && (
        <div className={`rounded-md border p-4 text-sm leading-6 ${error ? 'border-[color:var(--danger)] bg-[color:var(--danger-soft)] text-[color:var(--danger)]' : 'border-[color:var(--success)] bg-[color:var(--success-soft)] text-[color:var(--success)]'}`}>
          {error ?? message}
        </div>
      )}

      <section className="panel p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Agents</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Responsibilities and tool ownership</h3>
          </div>
          {health && <PolicyBadge value={health.status === 'ok' ? 'connected' : health.status} fallbackLabel={health.status === 'ok' ? 'Runtime ready' : formatLabel(health.status)} />}
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {agentCards.map((agent) => (
            <article key={agent.name} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <div className="flex items-center gap-3">
                <IconBadge name={agent.icon} tone="accent" />
                <div>
                  <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">{agent.title}</h4>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">{agent.responsibility}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {agent.tools.map((tool) => (
                  <span key={tool} className="rounded-full border border-[color:var(--border)] bg-[color:var(--surface-muted)] px-3 py-1.5 text-sm text-[color:var(--text)]">
                    {tool}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel p-6">
        <p className="eyebrow">Scenarios</p>
        <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">What each scenario actually does</h3>
        <div className="mt-5 grid gap-4 xl:grid-cols-3">
            {scenarioCards.map((scenario) => (
            <article key={scenario.title} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">{scenario.title}</h4>
              <p className="mt-3 text-sm leading-7 text-[color:var(--text-muted)]">{scenario.flow}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">Docs Agent Knowledge Base</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">RAG sources, refresh, and upload</h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[color:var(--text-muted)]">
              The docs-agent uses internal `.md` and `.txt` sources for `search_internal_docs` and `get_document_snippet`. You can inspect those sources here, re-index them, and upload additional knowledge files.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/governance/rag-setup"
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
            >
              Open RAG Setup
            </Link>
            <button
              type="button"
              onClick={onReingest}
              disabled={loadingSources}
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)] disabled:opacity-60"
            >
              {loadingSources ? 'Refreshing…' : 'Re-index docs'}
            </button>
            <label className="rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[color:var(--primary-strong)]">
              {uploading ? 'Uploading…' : 'Upload .md/.txt'}
              <input type="file" accept=".md,.txt,text/markdown,text/plain" className="hidden" onChange={onUpload} />
            </label>
          </div>
        </div>

        <div className="mt-5 grid gap-6 2xl:grid-cols-[minmax(0,1fr)_420px]">
          <div>
            <div className="flex items-center gap-3">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search docs-agent knowledge"
                className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--text)] outline-none focus:border-[color:var(--primary)]"
              />
              <button
                type="button"
                onClick={runSearch}
                disabled={loadingSearch}
                className="rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[color:var(--primary-strong)] disabled:opacity-60"
              >
                {loadingSearch ? 'Searching…' : 'Search'}
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {searchResults.length === 0 && (
                <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
                  Search the RAG knowledge base to inspect the exact chunks the docs-agent can use.
                </div>
              )}
              {searchResults.map((result) => (
                <article key={result.chunk_id} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-base font-semibold text-[color:var(--text)]">{result.title}</h4>
                      <Link href={`/governance/rag-setup?chunk=${encodeURIComponent(result.chunk_id)}&source=${encodeURIComponent(result.source_file)}`} className="mt-1 block text-xs text-[color:var(--accent)] hover:text-[color:var(--accent-strong)]">
                        {result.source_file}
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <PolicyBadge value={result.category} fallbackLabel={formatLabel(result.category)} />
                      <span className="rounded-full border border-[color:var(--success)] bg-[color:var(--success-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--success)]">
                        Score {result.score.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--text)]">{result.snippet}</p>
                </article>
              ))}
            </div>
          </div>

            <div className="space-y-3">
            {sources.map((source) => (
              <article key={source.source_file} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-base font-semibold text-[color:var(--text)]">{source.title}</h4>
                    <Link href={`/governance/rag-setup?source=${encodeURIComponent(source.source_file)}`} className="mt-1 block break-all text-xs text-[color:var(--accent)] hover:text-[color:var(--accent-strong)]">
                      {source.source_file}
                    </Link>
                  </div>
                  <PolicyBadge value={source.category} fallbackLabel={formatLabel(source.category)} />
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
                  <span>{source.chunk_count} chunks</span>
                  <span>{formatDate(source.updated_at)}</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-[color:var(--text-muted)]">{source.sample_snippet}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
