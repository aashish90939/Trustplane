'use client';

import Link from 'next/link';
import { useDeferredValue, useEffect, useState } from 'react';
import { ControlPlaneStatus } from '@/components/ControlPlaneStatus';
import { IconBadge } from '@/components/icons';
import { PolicyBadge } from '@/components/PolicyBadge';
import { getDocOperations, getHealth, ingestDocs } from '@/lib/api';
import { formatDate, formatLabel, truncate } from '@/lib/formatters';
import type { DocOperations, HealthStatus } from '@/lib/types';

export function SourceOperationsWorkspace() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [operations, setOperations] = useState<DocOperations | null>(null);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const deferredFilter = useDeferredValue(filter);
  const visibleSources = (operations?.sources || []).filter((source) => {
    const needle = deferredFilter.trim().toLowerCase();
    if (!needle) return true;
    return (
      source.title.toLowerCase().includes(needle)
      || source.source_file.toLowerCase().includes(needle)
      || source.category.toLowerCase().includes(needle)
      || source.sync_status.toLowerCase().includes(needle)
    );
  });

  async function refresh(showMessage?: string) {
    setLoading(true);
    setError(null);
    try {
      const [healthData, operationsData] = await Promise.all([getHealth(), getDocOperations()]);
      setHealth(healthData);
      setOperations(operationsData);
      if (showMessage) setMessage(showMessage);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Failed to load source operations.');
    } finally {
      setLoading(false);
    }
  }

  async function onReindex() {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await ingestDocs();
      await refresh(`Re-indexed ${result.files_indexed} files and ${result.chunks_indexed} chunks.`);
    } catch (ingestError) {
      setError(ingestError instanceof Error ? ingestError.message : 'Failed to re-index the knowledge base.');
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-7">
        <p className="eyebrow">Governance / Source Operations</p>
        <h2 className="mt-3 text-4xl font-semibold tracking-[-0.055em] text-[color:var(--text)]">
          Operate the knowledge filesystem like infrastructure, not like hidden app state.
        </h2>
        <p className="mt-4 max-w-4xl text-base leading-7 text-[color:var(--text-muted)]">
          Inspect the configured knowledge roots, see which indexed sources are present or drifting, and keep the retrieval layer grounded in readable filesystem evidence.
        </p>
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
              <p className="eyebrow">Filesystem posture</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                Indexed source inventory
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[color:var(--text-muted)]">
                This is the operator view of the local knowledge surface: configured roots, uploaded material, file drift, and the subset of filesystem content that is actually visible to TrustPlane retrieval.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onReindex}
                disabled={loading}
                className="rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[color:var(--primary-strong)] disabled:opacity-60"
              >
                {loading ? 'Refreshing…' : 'Re-index sources'}
              </button>
              <Link
                href="/governance/rag-setup"
                className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
              >
                Open RAG Setup
              </Link>
            </div>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-4">
            <article className="metric-card">
              <p className="eyebrow">Sources</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{operations?.source_summary.total_sources ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Indexed source files currently visible to the retriever.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Built-in</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{operations?.source_summary.built_in_sources ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Repo-managed documents under the configured knowledge root.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Uploads</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{operations?.source_summary.uploaded_sources ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Operator-added text or markdown files.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Drift</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{(operations?.source_summary.modified_since_index ?? 0) + (operations?.source_summary.missing_files ?? 0)}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Missing files or files changed since the last index.</p>
            </article>
          </div>
        </section>
      </div>

      <section className="panel p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Configured roots</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Filesystem scope</h3>
          </div>
          <span className="status-pill">{formatLabel(operations?.filesystem_mode ?? 'loading')}</span>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          <article className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
            <div className="flex items-center gap-3">
              <IconBadge name="filesystem" tone="accent" />
              <div>
                <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">Knowledge root</h4>
                <p className="mt-2 break-all text-sm leading-6 text-[color:var(--text-muted)]">{operations?.docs_root || 'Loading…'}</p>
              </div>
            </div>
          </article>
          <article className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
            <div className="flex items-center gap-3">
              <IconBadge name="docs" tone="warning" />
              <div>
                <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">Upload root</h4>
                <p className="mt-2 break-all text-sm leading-6 text-[color:var(--text-muted)]">{operations?.upload_root || 'Loading…'}</p>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="panel p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Inventory</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Source status by file</h3>
            <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
              Filter by title, path, category, or sync state. Open a source in the RAG setup page to inspect its chunks and full stored content.
            </p>
          </div>
          <span className="status-pill">{visibleSources.length} visible</span>
        </div>

        <div className="mt-5">
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter source title, path, category, or sync status"
            className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--text)] outline-none focus:border-[color:var(--primary)]"
          />
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {visibleSources.map((source) => (
            <article key={source.source_file} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">{source.title}</h4>
                  <p className="mt-1 break-all text-xs text-[color:var(--text-subtle)]">{source.source_file}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <PolicyBadge value={source.sync_status} fallbackLabel={formatLabel(source.sync_status)} />
                  <PolicyBadge value={source.origin} fallbackLabel={formatLabel(source.origin)} />
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Indexed</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{formatDate(source.updated_at)}</p>
                </div>
                <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Filesystem</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">
                    {source.exists_on_disk ? formatDate(source.file_last_modified_at) : 'File missing from disk'}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-sm bg-[color:var(--surface-muted)] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Resolved path</p>
                <p className="mt-2 break-all text-sm leading-6 text-[color:var(--text)]">{source.absolute_path}</p>
              </div>

              <p className="mt-4 text-sm leading-7 text-[color:var(--text-muted)]">{truncate(source.sample_snippet, 220)}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <PolicyBadge value={source.category} fallbackLabel={formatLabel(source.category)} />
                  <span className="text-xs uppercase tracking-[0.14em] text-[color:var(--text-subtle)]">{source.chunk_count} chunks</span>
                </div>
                <Link
                  href={`/governance/rag-setup?source=${encodeURIComponent(source.source_file)}`}
                  className="text-sm font-semibold text-[color:var(--primary)] transition hover:text-[color:var(--primary-strong)]"
                >
                  Inspect in RAG Setup
                </Link>
              </div>
            </article>
          ))}
          {visibleSources.length === 0 && (
            <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
              No indexed source matches the current filter.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
