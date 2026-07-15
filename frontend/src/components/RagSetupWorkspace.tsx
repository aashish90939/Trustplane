'use client';

import { useDeferredValue, useEffect, useState } from 'react';
import { ControlPlaneStatus } from '@/components/ControlPlaneStatus';
import { IconBadge } from '@/components/icons';
import { PolicyBadge } from '@/components/PolicyBadge';
import {
  expandDocQuery,
  getDocChunk,
  getDocSource,
  getHealth,
  ingestDocs,
  listDocSources,
  searchDocs,
  uploadDoc,
} from '@/lib/api';
import { formatDate, formatLabel, truncate } from '@/lib/formatters';
import type {
  DocChunkDetail,
  DocQueryExpansion,
  DocSearchResult,
  DocSource,
  DocSourceDetail,
  HealthStatus,
} from '@/lib/types';

const flowCards = [
  {
    title: 'Missing checklist step -> YouTrack issue',
    summary: 'Show one obvious checklist gap, point to the exact evidence, then prepare a simple YouTrack improvement ticket.',
    target: 'YouTrack',
  },
  {
    title: 'Website problem -> GitHub issue',
    summary: 'Inspect the public website, show the trust or content problem, then prepare a GitHub issue only after evidence is visible.',
    target: 'GitHub',
  },
  {
    title: 'Repo docs gap -> GitHub issue',
    summary: 'Compare repository evidence against internal docs and propose a simple documentation issue when release traceability is weak.',
    target: 'GitHub',
  },
  {
    title: 'Policy-only dry run',
    summary: 'Show why a write is gated, keep the evidence readable, and do not execute any external action.',
    target: 'Control',
  },
];

const demoIssueScenarios = [
  {
    title: 'Simple checklist fix',
    prompt: 'Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue.',
    shows: 'RAG evidence -> one finding -> one issue draft',
    target: 'YouTrack',
  },
  {
    title: 'Simple website issue',
    prompt: 'Inspect the public website and prepare a GitHub issue for the biggest trust or release gap.',
    shows: 'Website inspection -> evidence -> GitHub issue draft',
    target: 'GitHub',
  },
  {
    title: 'Simple documentation issue',
    prompt: 'Review repository and release docs, then prepare a GitHub issue for one missing checklist item.',
    shows: 'Repo context -> one governance gap -> issue draft',
    target: 'GitHub',
  },
  {
    title: 'Approval demo only',
    prompt: 'Show whether creating a project issue is safe, but do not execute anything.',
    shows: 'Policy reasoning without external write',
    target: 'Policy',
  },
];

type RagSetupWorkspaceProps = {
  initialChunkId?: string;
  initialSourceFile?: string;
};

export function RagSetupWorkspace({ initialChunkId, initialSourceFile }: RagSetupWorkspaceProps) {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [sources, setSources] = useState<DocSource[]>([]);
  const [selectedSourceFile, setSelectedSourceFile] = useState<string | null>(initialSourceFile ?? null);
  const [sourceDetail, setSourceDetail] = useState<DocSourceDetail | null>(null);
  const [selectedChunk, setSelectedChunk] = useState<DocChunkDetail | null>(null);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState('');
  const [query, setQuery] = useState('website github rollback');
  const [searchResults, setSearchResults] = useState<DocSearchResult[]>([]);
  const [queryExpansion, setQueryExpansion] = useState<DocQueryExpansion | null>(null);
  const [loadingSources, setLoadingSources] = useState(false);
  const [loadingSourceDetail, setLoadingSourceDetail] = useState(false);
  const [loadingChunk, setLoadingChunk] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingExpand, setLoadingExpand] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const deferredFilter = useDeferredValue(sourceFilter);
  const filteredSources = sources.filter((source) => {
    const needle = deferredFilter.trim().toLowerCase();
    if (!needle) return true;
    return (
      source.title.toLowerCase().includes(needle)
      || source.source_file.toLowerCase().includes(needle)
      || source.category.toLowerCase().includes(needle)
    );
  });

  const builtInSources = sources.filter((source) => !source.source_file.startsWith('uploads/')).length;
  const uploadedSources = sources.length - builtInSources;

  async function refreshSources(preferredSourceFile?: string, showMessage?: string) {
    setLoadingSources(true);
    setError(null);
    try {
      const [healthData, sourceData] = await Promise.all([getHealth(), listDocSources()]);
      setHealth(healthData);
      setSources(sourceData);

      const nextSource = preferredSourceFile
        ?? selectedSourceFile
        ?? initialSourceFile
        ?? sourceData[0]?.source_file
        ?? null;

      if (nextSource) {
        await openSource(nextSource);
      } else {
        setSourceDetail(null);
        setSelectedSourceFile(null);
      }

      if (showMessage) {
        setMessage(showMessage);
      }
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Failed to load RAG setup.');
    } finally {
      setLoadingSources(false);
    }
  }

  async function openSource(sourceFile: string, options?: { preserveChunk?: boolean }) {
    setSelectedSourceFile(sourceFile);
    setSourceModalOpen(true);
    setLoadingSourceDetail(true);
    setError(null);
    try {
      const detail = await getDocSource(sourceFile);
      setSourceDetail(detail);
      if (!options?.preserveChunk && (!selectedChunk || selectedChunk.source_file !== sourceFile)) {
        setSelectedChunk(null);
      }
    } catch (sourceError) {
      setError(sourceError instanceof Error ? sourceError.message : 'Failed to open source file.');
    } finally {
      setLoadingSourceDetail(false);
    }
  }

  async function openChunk(chunkId: string, sourceFile?: string) {
    setLoadingChunk(true);
    setError(null);
    try {
      const chunk = await getDocChunk(chunkId);
      setSelectedChunk(chunk);
      if ((sourceFile ?? chunk.source_file) !== selectedSourceFile) {
        await openSource(sourceFile ?? chunk.source_file, { preserveChunk: true });
      }
    } catch (chunkError) {
      setError(chunkError instanceof Error ? chunkError.message : 'Failed to open chunk.');
    } finally {
      setLoadingChunk(false);
    }
  }

  async function runSearch(nextQuery?: string) {
    const activeQuery = (nextQuery ?? query).trim();
    if (!activeQuery) return;
    setLoadingSearch(true);
    setError(null);
    try {
      const results = await searchDocs(activeQuery);
      setSearchResults(results);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : 'Failed to search the knowledge base.');
    } finally {
      setLoadingSearch(false);
    }
  }

  async function runExpansion() {
    if (!query.trim()) return;
    setLoadingExpand(true);
    setError(null);
    try {
      setQueryExpansion(await expandDocQuery(query));
    } catch (expandError) {
      setError(expandError instanceof Error ? expandError.message : 'Failed to expand query.');
    } finally {
      setLoadingExpand(false);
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
      await refreshSources(result.uploaded.source_file, `Uploaded ${result.uploaded.filename} and re-indexed ${result.files_indexed} files.`);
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
      await refreshSources(selectedSourceFile ?? initialSourceFile, `Re-indexed ${result.files_indexed} files and ${result.chunks_indexed} chunks.`);
    } catch (ingestError) {
      setError(ingestError instanceof Error ? ingestError.message : 'Failed to re-index docs.');
      setLoadingSources(false);
    }
  }

  useEffect(() => {
    refreshSources(initialSourceFile);
  }, [initialSourceFile]);

  useEffect(() => {
    if (initialChunkId) {
      openChunk(initialChunkId, initialSourceFile);
    }
  }, [initialChunkId, initialSourceFile]);

  return (
    <>
      <div className="space-y-6">
      <section className="panel p-6 sm:p-7">
        <p className="eyebrow">Governance / RAG Setup</p>
        <h2 className="mt-3 text-4xl font-semibold tracking-[-0.055em] text-[color:var(--text)]">
          Inspect the knowledge base like an operator, not like a black box.
        </h2>
        <p className="mt-4 max-w-4xl text-base leading-7 text-[color:var(--text-muted)]">
          Browse readable source files, inspect exact chunks, test retrieval, preview query expansion, and keep GitHub or YouTrack issue flows grounded in visible evidence.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <span className="status-pill">RAG = knowledge retrieval</span>
          <span className="status-pill">MCP = tool execution</span>
          <span className="status-pill">ACP = agent handoff</span>
        </div>
      </section>

      {(error || message) && (
        <div className={`rounded-md border p-4 text-sm leading-6 ${error ? 'border-[color:var(--danger)] bg-[color:var(--danger-soft)] text-[color:var(--danger)]' : 'border-[color:var(--success)] bg-[color:var(--success-soft)] text-[color:var(--success)]'}`}>
          {error ?? message}
        </div>
      )}

      <div className="grid gap-6 2xl:grid-cols-[340px_minmax(0,1fr)]">
        <ControlPlaneStatus health={health} run={null} />

        <section className="panel p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="eyebrow">Connector posture</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Source visibility first</h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[color:var(--text-muted)]">
                This page treats the knowledge base as an explicit operator surface: built-in docs and uploads are active now, filesystem reading is scoped to indexed sources, and broader Drive-style connectors remain a future extension.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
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

          <div className="mt-5 grid gap-4 lg:grid-cols-4">
            <article className="metric-card">
              <p className="eyebrow">Built-in</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{builtInSources}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Indexed demo or repo-managed sources.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Uploads</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{uploadedSources}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Operator-added markdown or text files.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Reader</p>
              <p className="mt-2 text-lg font-semibold text-[color:var(--text)]">Scoped filesystem</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Readable only through indexed source paths, not arbitrary disk access.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Expand</p>
              <p className="mt-2 text-lg font-semibold text-[color:var(--text)]">{formatLabel(queryExpansion?.mode ?? health?.llm_mode ?? 'Heuristic')}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Query expansion can stay heuristic or become LLM-assisted when runtime config is real.</p>
            </article>
          </div>
        </section>
      </div>

      <section className="panel p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Issue flows</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Simple RAG scenarios</h3>
          </div>
          <span className="status-pill">{flowCards.length} flows</span>
        </div>
        <div className="mt-5 grid gap-4 xl:grid-cols-4">
          {flowCards.map((card) => (
            <article key={card.title} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <div className="flex items-center gap-3">
                <IconBadge
                  name={card.target === 'YouTrack' ? 'youtrack' : card.target === 'GitHub' ? 'github' : 'policy'}
                  tone={card.target === 'Control' ? 'warning' : 'accent'}
                />
                <div>
                  <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">{card.title}</h4>
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[color:var(--text-subtle)]">{card.target}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-7 text-[color:var(--text-muted)]">{card.summary}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Demo prompts</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Simpler issue scenarios for live demos</h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[color:var(--text-muted)]">
              These are shorter, easier-to-explain prompts for showing how TrustPlane turns evidence into an approval-gated issue draft.
            </p>
          </div>
          <span className="status-pill">{demoIssueScenarios.length} demo prompts</span>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {demoIssueScenarios.map((scenario) => (
            <article key={scenario.title} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">{scenario.title}</h4>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">{scenario.shows}</p>
                </div>
                <PolicyBadge value={scenario.target.toLowerCase()} fallbackLabel={scenario.target} />
              </div>
              <div className="mt-4 rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Prompt</p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--text)]">{scenario.prompt}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Knowledge sources</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Clickable source browser</h3>
            <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
              Click a source to open a focused reader popup with full content, chunk map, and exact chunk inspection.
            </p>
          </div>
          <span className="status-pill">{filteredSources.length} visible</span>
        </div>

        <div className="mt-5">
          <input
          value={sourceFilter}
          onChange={(event) => setSourceFilter(event.target.value)}
          placeholder="Filter source title, path, or category"
          className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--text)] outline-none focus:border-[color:var(--primary)]"/>
          
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
          {filteredSources.map((source) => (
            <button
              key={source.source_file}
              type="button"
              onClick={() => openSource(source.source_file)}
              className={`w-full rounded-md border p-4 text-left transition ${selectedSourceFile === source.source_file ? 'border-[color:var(--primary)] bg-[color:var(--primary-soft)]' : 'border-[color:var(--border)] bg-[color:var(--surface)] hover:border-[color:var(--primary)] hover:bg-[color:var(--surface)]'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-base font-semibold text-[color:var(--text)]">{source.title}</h4>
                  <p className="mt-1 break-all text-xs text-[color:var(--text-subtle)]">{source.source_file}</p>
                </div>
                <PolicyBadge value={source.category} fallbackLabel={formatLabel(source.category)} />
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
                <span>{source.chunk_count} chunks</span>
                <span>{formatDate(source.updated_at)}</span>
                <span>{source.source_file.startsWith('uploads/') ? 'Uploaded' : 'Built in'}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-[color:var(--text-muted)]">{truncate(source.sample_snippet, 180)}</p>
            </button>
          ))}
          {filteredSources.length === 0 && (
            <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
              No indexed source matches the current filter.
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1.2fr)_420px]">
      </div>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1.2fr)_420px]">
        <section className="panel p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">Retrieval lab</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Search and query expansion</h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[color:var(--text-muted)]">
                Test the same knowledge surface the docs-agent uses. Search remains grounded in indexed chunks, while query expansion can suggest broader search phrases before you run retrieval.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => runSearch()}
                disabled={loadingSearch}
                className="rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[color:var(--primary-strong)] disabled:opacity-60"
              >
                {loadingSearch ? 'Searching…' : 'Search knowledge base'}
              </button>
              <button
                type="button"
                onClick={runExpansion}
                disabled={loadingExpand}
                className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)] disabled:opacity-60"
              >
                {loadingExpand ? 'Expanding…' : 'LLM / heuristic expand'}
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search docs, incidents, governance, rollback, repository"
              className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--text)] outline-none focus:border-[color:var(--primary)]"
            />

            {queryExpansion && (
              <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm font-semibold text-[color:var(--text)]">Expansion mode</p>
                  <PolicyBadge value={queryExpansion.mode} fallbackLabel={formatLabel(queryExpansion.mode)} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {queryExpansion.expanded_queries.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setQuery(item);
                        runSearch(item);
                      }}
                      className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] px-3 py-2 text-sm text-[color:var(--text)] transition hover:border-[color:var(--primary)] hover:bg-[color:var(--surface)]"
                    >
                      {item}
                    </button>
                  ))}
                </div>
                {queryExpansion.added_terms.length > 0 && (
                  <p className="mt-4 text-sm leading-6 text-[color:var(--text-muted)]">
                    Added terms: {queryExpansion.added_terms.join(', ')}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3">
              {searchResults.length === 0 && (
                <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
                  Run a search to inspect ranked evidence chunks and jump directly into the matching source file.
                </div>
              )}
              {searchResults.map((result) => (
                <button
                  key={result.chunk_id}
                  type="button"
                  onClick={() => openChunk(result.chunk_id, result.source_file)}
                  className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-4 text-left transition hover:border-[color:var(--primary)] hover:bg-[color:var(--surface)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-base font-semibold text-[color:var(--text)]">{result.title}</h4>
                      <p className="mt-1 text-xs text-[color:var(--text-subtle)]">{result.source_file}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <PolicyBadge value={result.category} fallbackLabel={formatLabel(result.category)} />
                      <span className="rounded-full border border-[color:var(--success)] bg-[color:var(--success-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--success)]">
                        Score {result.score.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--text)]">{result.snippet}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="panel p-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Chunk detail</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                {selectedChunk ? selectedChunk.title : 'Select a chunk'}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                {selectedChunk
                  ? `${selectedChunk.source_file} • ${selectedChunk.char_count} chars • updated ${formatDate(selectedChunk.updated_at)}`
                  : 'Click a chunk from the reader or retrieval results to inspect the exact stored text.'}
              </p>
            </div>
            {selectedChunk && <PolicyBadge value={selectedChunk.category} fallbackLabel={formatLabel(selectedChunk.category)} />}
          </div>

          <div className="mt-5 rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-4">
            {loadingChunk ? (
              <p className="text-sm text-[color:var(--text-muted)]">Loading chunk…</p>
            ) : (
              <pre className="max-h-[560px] overflow-auto rounded-md bg-[color:var(--surface)] p-4 text-sm leading-7 text-[color:var(--text)]">
                {selectedChunk?.content || 'No chunk selected.'}
              </pre>
            )}
          </div>
        </section>
      </div>
      </div>

      {sourceModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[rgba(20,24,28,0.46)] p-4 sm:p-6">
          <div className="flex min-h-full items-start justify-center py-2 sm:py-4">
              <div className="panel relative my-auto w-full max-w-[1220px] overflow-visible">
              <div className="flex items-start justify-between gap-4 border-b border-[color:var(--border)] px-6 py-5">
                <div className="min-w-0">
                  <p className="eyebrow">Source reader</p>
                  <h3 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                    {sourceDetail ? sourceDetail.title : 'Loading source'}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                    {sourceDetail
                      ? `${sourceDetail.source_file} • ${sourceDetail.chunk_count} chunks • ${formatLabel(sourceDetail.origin)} • ${formatLabel(sourceDetail.read_mode)}`
                      : 'Loading source detail…'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSourceModalOpen(false)}
                  className="rounded-full border border-[color:var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
                >
                  Close
                </button>
              </div>

              <div className="grid gap-0 xl:grid-cols-[320px_minmax(0,1fr)_320px]">
                <div className="border-b border-[color:var(--border)] p-5 xl:border-b-0 xl:border-r">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Chunks</p>
                    {sourceDetail && <PolicyBadge value={sourceDetail.category} fallbackLabel={formatLabel(sourceDetail.category)} />}
                  </div>
                  <div className="mt-4 space-y-3">
                    {loadingSourceDetail && (
                      <div className="ghost-outline rounded-md p-4 text-sm text-[color:var(--text-muted)]">Loading source…</div>
                    )}
                    {sourceDetail?.chunks.map((chunk) => (
                      <button
                        key={chunk.chunk_id}
                        type="button"
                        onClick={() => openChunk(chunk.chunk_id, sourceDetail.source_file)}
                        className={`w-full rounded-md border p-4 text-left transition ${selectedChunk?.chunk_id === chunk.chunk_id ? 'border-[color:var(--primary)] bg-[color:var(--primary-soft)]' : 'border-[color:var(--border)] bg-[color:var(--surface)] hover:border-[color:var(--primary)] hover:bg-[color:var(--surface)]'}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-[color:var(--text)]">{chunk.title}</p>
                          <span className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--text-subtle)]">{chunk.char_count} chars</span>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-[color:var(--text-muted)]">{chunk.snippet}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-b border-[color:var(--border)] bg-[color:var(--surface-muted)] p-5 xl:border-b-0 xl:border-r">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Full source file</p>
                  <pre className="mt-3 rounded-md bg-[color:var(--surface)] p-4 text-sm leading-7 text-[color:var(--text)]">
                    {sourceDetail?.content || 'No source selected.'}
                  </pre>
                </div>

                <div className="p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Focused chunk</p>
                  <p className="mt-3 text-sm leading-6 text-[color:var(--text-muted)]">
                    {selectedChunk
                      ? `${selectedChunk.source_file} • ${selectedChunk.char_count} chars • updated ${formatDate(selectedChunk.updated_at)}`
                      : 'Click a chunk to inspect the exact stored text.'}
                  </p>
                  <div className="mt-4 rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-4">
                    {loadingChunk ? (
                      <p className="text-sm text-[color:var(--text-muted)]">Loading chunk…</p>
                    ) : (
                      <pre className="rounded-md bg-[color:var(--surface)] p-4 text-sm leading-7 text-[color:var(--text)]">
                        {selectedChunk?.content || 'No chunk selected.'}
                      </pre>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
