'use client';

import Link from 'next/link';
import { useDeferredValue, useEffect, useState } from 'react';
import { approveAction, cancelRun, getApprovalInbox, getHealth, rejectAction } from '@/lib/api';
import { formatDate, formatLabel, targetSystem, truncate } from '@/lib/formatters';
import type { ActionInbox, ActionInboxItem, HealthStatus } from '@/lib/types';
import { ControlPlaneStatus } from './ControlPlaneStatus';
import { IconBadge } from './icons';
import { PolicyBadge } from './PolicyBadge';

const STATUS_FILTERS = ['all', 'pending_approval', 'executed', 'rejected', 'cancelled'] as const;

export function ApprovalInboxWorkspace() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [inbox, setInbox] = useState<ActionInbox | null>(null);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('all');
  const [loading, setLoading] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const deferredFilter = useDeferredValue(filter);
  const visibleActions = (inbox?.actions || []).filter((action) => {
    if (statusFilter !== 'all' && action.status !== statusFilter) return false;
    const needle = deferredFilter.trim().toLowerCase();
    if (!needle) return true;
    return (
      action.payload.title.toLowerCase().includes(needle)
      || action.user_request.toLowerCase().includes(needle)
      || action.tool_name.toLowerCase().includes(needle)
      || action.status.toLowerCase().includes(needle)
      || action.policy_decision.risk_level.toLowerCase().includes(needle)
    );
  });

  async function refresh(showMessage?: string) {
    setLoading(true);
    setError(null);
    try {
      const [healthData, inboxData] = await Promise.all([getHealth(), getApprovalInbox()]);
      setHealth(healthData);
      setInbox(inboxData);
      if (showMessage) setMessage(showMessage);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Failed to load approval inbox.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDecision(action: ActionInboxItem, decision: 'approve' | 'reject') {
    setBusyActionId(action.id);
    setError(null);
    setMessage(null);
    try {
      const run = decision === 'approve' ? await approveAction(action.id) : await rejectAction(action.id);
      const detail = decision === 'approve'
        ? `Approved ${formatLabel(action.tool_name)}.${run.final_issue_url ? ` External write recorded at ${run.final_issue_url}.` : ''}`
        : `Rejected ${formatLabel(action.tool_name)}. No external write was performed.`;
      await refresh(detail);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to update approval state.');
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleCancel(action: ActionInboxItem) {
    setBusyActionId(action.id);
    setError(null);
    setMessage(null);
    try {
      await cancelRun(action.run_id);
      await refresh(`Cancelled run ${action.run_id}. Pending write actions were closed.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to cancel run.');
    } finally {
      setBusyActionId(null);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-7">
        <p className="eyebrow">Governance / Approval Inbox</p>
        <h2 className="mt-3 text-4xl font-semibold tracking-[-0.055em] text-[color:var(--text)]">
          Review pending writes as an operator queue, not as hidden modal state.
        </h2>
        <p className="mt-4 max-w-4xl text-base leading-7 text-[color:var(--text-muted)]">
          This inbox is the real approval ledger backed by the runtime action store. Pending GitHub and YouTrack writes stay here until an operator explicitly approves or rejects them.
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
              <p className="eyebrow">Queue posture</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                Operator decision queue
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[color:var(--text-muted)]">
                Every action here was already policy-evaluated. TrustPlane prepared the write payload, linked evidence, and stopped before execution.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/traceability"
                className="rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[color:var(--primary-strong)]"
              >
                Open Traceability
              </Link>
              <button
                type="button"
                onClick={() => refresh('Approval inbox refreshed.')}
                disabled={loading}
                className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)] disabled:opacity-60"
              >
                {loading ? 'Refreshing…' : 'Refresh inbox'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-5">
            <article className="metric-card">
              <p className="eyebrow">Pending</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{inbox?.summary.pending_approval ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Actions blocked pending operator approval.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Executed</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{inbox?.summary.executed ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Actions completed after explicit approval.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Rejected</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{inbox?.summary.rejected ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Actions closed with no external write.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Cancelled</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{inbox?.summary.cancelled ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Runs closed before the pending write was executed.</p>
            </article>
            <article className="metric-card">
              <p className="eyebrow">Total</p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">{inbox?.summary.total_actions ?? 0}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">Recorded write-intent ledger entries.</p>
            </article>
          </div>
        </section>
      </div>

      <section className="panel p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">Queue</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">Approval records</h3>
            <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
              Filter by lifecycle state or search by request, title, tool, or risk level.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setStatusFilter(item)}
                className={`rounded-full border px-3 py-2 text-xs font-bold uppercase tracking-[0.16em] transition ${
                  statusFilter === item
                    ? 'border-[color:var(--primary)] bg-[color:var(--primary-soft)] text-[color:var(--primary-strong)]'
                    : 'border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text-muted)] hover:bg-[color:var(--surface-muted)]'
                }`}
              >
                {formatLabel(item)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Search request, issue title, tool, status, or risk level"
            className="w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-3 text-sm text-[color:var(--text)] outline-none focus:border-[color:var(--primary)]"
          />
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {visibleActions.map((action) => {
            const busy = busyActionId === action.id;
            return (
              <article key={action.id} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">{action.payload.title}</h4>
                    <p className="mt-1 text-sm text-[color:var(--text-muted)]">{targetSystem(action.tool_name)} via {formatLabel(action.tool_name)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <PolicyBadge value={action.status} />
                    <PolicyBadge value={action.policy_decision.risk_level} />
                  </div>
                </div>

                <div className="mt-4 rounded-sm bg-[color:var(--surface-muted)] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Operator reason</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{action.policy_decision.reason}</p>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">User request</p>
                    <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{truncate(action.user_request, 180)}</p>
                  </div>
                  <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Issue draft</p>
                    <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{truncate(action.payload.body, 180)}</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Run status</p>
                    <p className="mt-2 text-sm text-[color:var(--text)]">{formatLabel(action.run_status)}</p>
                  </div>
                  <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Evidence</p>
                    <p className="mt-2 text-sm text-[color:var(--text)]">{action.evidence_count} linked items</p>
                  </div>
                  <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Created</p>
                    <p className="mt-2 text-sm text-[color:var(--text)]">{formatDate(action.created_at)}</p>
                  </div>
                  <div className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Updated</p>
                    <p className="mt-2 text-sm text-[color:var(--text)]">{formatDate(action.updated_at)}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <IconBadge name="approval" tone={action.status === 'pending_approval' ? 'warning' : action.status === 'executed' ? 'success' : 'neutral'} />
                    <span className="font-mono text-xs text-[color:var(--text-subtle)]">{action.id}</span>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href={`/traceability?run=${action.run_id}`}
                      className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
                    >
                      Open trace
                    </Link>
                    {action.status === 'pending_approval' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDecision(action, 'reject')}
                          disabled={busy}
                          className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)] disabled:opacity-60"
                        >
                          {busy ? 'Working…' : 'Reject'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancel(action)}
                          disabled={busy}
                          className="rounded-md border border-[color:var(--danger)] bg-[color:var(--danger-soft)] px-4 py-2 text-sm font-semibold text-[color:var(--danger)] transition hover:opacity-90 disabled:opacity-60"
                        >
                          {busy ? 'Working…' : 'Cancel run'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(action, 'approve')}
                          disabled={busy}
                          className="rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[color:var(--primary-strong)] disabled:opacity-60"
                        >
                          {busy ? 'Working…' : 'Approve and execute'}
                        </button>
                      </>
                    )}
                    {action.status === 'executed' && action.final_issue_url && (
                      <a
                        href={action.final_issue_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md border border-[color:var(--success)] bg-[color:var(--success-soft)] px-4 py-2 text-sm font-semibold text-[color:var(--success)] transition hover:opacity-90"
                      >
                        Open result
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {visibleActions.length === 0 && (
            <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
              No approval records match the current filter.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
