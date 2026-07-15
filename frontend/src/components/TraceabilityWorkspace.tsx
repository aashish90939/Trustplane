'use client';

import { startTransition, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApprovalModal } from '@/components/ApprovalModal';
import { ControlPlaneStatus } from '@/components/ControlPlaneStatus';
import { RecentRunsPanel } from '@/components/RecentRunsPanel';
import { RunRecordModal } from '@/components/RunRecordModal';
import { cancelRun, deleteAllRuns, deleteRun, getHealth, getRun, listRuns } from '@/lib/api';
import type { HealthStatus, RunState, RunSummaryRecord } from '@/lib/types';

export function TraceabilityWorkspace({ initialRunId }: { initialRunId: string | null }) {
  const router = useRouter();
  const [runs, setRuns] = useState<RunSummaryRecord[]>([]);
  const [run, setRun] = useState<RunState | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function refreshRuns(): Promise<RunSummaryRecord[]> {
    const items = await listRuns(12);
    setRuns(items);
    return items;
  }

  useEffect(() => {
    Promise.all([refreshRuns(), getHealth()])
      .then(([items, healthData]) => {
        setHealth(healthData);
      })
      .catch((fetchError) => {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to load traceability workspace.');
      });
  }, [initialRunId]);

  useEffect(() => {
    if (!initialRunId) {
      setRun(null);
      return;
    }
    setLoading(true);
    getRun(initialRunId)
      .then((data) => {
        setRun(data);
        setError(null);
      })
      .catch((fetchError) => {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to load run detail.');
      })
      .finally(() => setLoading(false));
  }, [initialRunId]);

  useEffect(() => {
    if (!run) return;
    refreshRuns().catch(() => {});
  }, [run]);

  function openRun(runId: string) {
    startTransition(() => {
      router.replace(`/traceability?run=${runId}`);
    });
  }

  function closeRunModal() {
    setLoading(false);
    startTransition(() => {
      router.replace('/traceability');
    });
  }

  async function onCancelRun() {
    if (!run) return;
    if (!window.confirm('Cancel this run and close any pending write actions?')) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await cancelRun(run.run_id);
      setRun(updated);
      await refreshRuns();
      setMessage('Run cancelled. Pending write actions were closed.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to cancel run.');
    } finally {
      setLoading(false);
    }
  }

  async function onDeleteRun() {
    if (!run) return;
    if (!window.confirm('Delete this run and all linked records?')) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      await deleteRun(run.run_id);
      await refreshRuns();
      setMessage('Run and linked records deleted.');
      startTransition(() => {
        router.replace('/traceability');
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to delete run.');
    } finally {
      setLoading(false);
    }
  }

  async function onDeleteAllRuns() {
    if (!window.confirm('Delete all recorded runs, approvals, traces, and mock issue records?')) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      await deleteAllRuns();
      setRuns([]);
      setRun(null);
      setMessage('All run history was deleted.');
      startTransition(() => {
        router.replace('/traceability');
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to delete run history.');
    } finally {
      setLoading(false);
    }
  }

  const pendingAction = run?.pending_actions?.[0];

  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-7">
        <p className="eyebrow">Traceability workspace</p>
        <h2 className="mt-3 text-4xl font-semibold tracking-[-0.055em] text-[color:var(--text)]">
          Inspect the full operational record, not just the final answer.
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-7 text-[color:var(--text-muted)]">
          Open a prior run, walk the executive answer, inspect evidence and agent collaboration, then drop into tool payloads and event chronology only when you need them.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {run && (run.status === 'waiting_for_approval' || run.status === 'running') && (
            <button
              type="button"
              onClick={onCancelRun}
              disabled={loading}
              className="rounded-md border border-[color:var(--danger)] bg-[color:var(--danger-soft)] px-4 py-2 text-sm font-semibold text-[color:var(--danger)] transition hover:opacity-90 disabled:opacity-60"
            >
              Cancel run
            </button>
          )}
          {run && (
            <button
              type="button"
              onClick={onDeleteRun}
              disabled={loading}
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)] disabled:opacity-60"
            >
              Delete selected run
            </button>
          )}
          <button
            type="button"
            onClick={onDeleteAllRuns}
            disabled={loading || runs.length === 0}
            className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)] disabled:opacity-60"
          >
            Clear run history
          </button>
        </div>
      </section>

      {(error || message) && (
        <div className={`rounded-md border p-4 text-sm leading-6 ${error ? 'border-[color:var(--danger)] bg-[color:var(--danger-soft)] text-[color:var(--danger)]' : 'border-[color:var(--success)] bg-[color:var(--success-soft)] text-[color:var(--success)]'}`}>
          {error ?? message}
        </div>
      )}

      <div className="grid gap-6 2xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-6">
          <RecentRunsPanel
            runs={runs}
            selectedRunId={initialRunId}
            title="Recorded runs"
            onSelectRun={openRun}
          />
          <ControlPlaneStatus health={health} run={run} />
        </div>

        <div className="space-y-6">
          <div className="panel p-6 text-sm text-[color:var(--text-muted)]">
            Click any recorded run to open a compact, scrollable review window instead of navigating into a long same-page detail flow.
          </div>
        </div>
      </div>

      {pendingAction && (
        <ApprovalModal
          action={pendingAction}
          setRun={setRun}
          setLoading={setLoading}
          setError={setError}
        />
      )}
      {(initialRunId || loading) && (
        <RunRecordModal
          run={run}
          loading={loading}
          onClose={closeRunModal}
          onCancelRun={run ? onCancelRun : undefined}
          onDeleteRun={run ? onDeleteRun : undefined}
        />
      )}
    </div>
  );
}
