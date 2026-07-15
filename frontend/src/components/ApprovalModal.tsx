'use client';

import { approveAction, cancelRun, rejectAction } from '@/lib/api';
import { formatLabel, targetSystem } from '@/lib/formatters';
import type { ActionRecord, RunState } from '@/lib/types';
import { IconBadge } from './icons';
import { PolicyBadge } from './PolicyBadge';

export function ApprovalModal({
  action,
  setRun,
  setLoading,
  setError,
}: {
  action?: ActionRecord;
  setRun: (run: RunState) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}) {
  if (!action) return null;
  const pendingAction = action;

  async function approve() {
    setLoading(true);
    try {
      setError(null);
      setRun(await approveAction(pendingAction.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Approval request failed.');
    } finally {
      setLoading(false);
    }
  }

  async function reject() {
    setLoading(true);
    try {
      setError(null);
      setRun(await rejectAction(pendingAction.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Reject request failed.');
    } finally {
      setLoading(false);
    }
  }

  async function cancel() {
    setLoading(true);
    try {
      setError(null);
      setRun(await cancelRun(pendingAction.run_id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Cancel request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2f261e]/28 p-4 backdrop-blur-md">
      <div className="max-h-[92vh] w-full max-w-5xl overflow-auto rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-6 shadow-[0_30px_120px_rgba(15,23,36,0.06)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-3">
              <IconBadge name="approval" tone="warning" className="h-10 w-10" />
              <div>
                <p className="eyebrow">Approval required</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--text)]">
                  Authorize external write action
                </h2>
              </div>
            </div>
            <p className="mt-4 text-sm leading-7 text-[color:var(--text-muted)]">{action.policy_decision.reason}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <PolicyBadge value="waiting_for_approval" />
            <PolicyBadge value={action.policy_decision.risk_level} />
            <PolicyBadge value={action.policy_decision.decision} />
          </div>
        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_340px]">
          <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Proposed issue draft</p>
                <h3 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-[color:var(--text)]">{pendingAction.payload.title}</h3>
              </div>
              <span className="rounded-full border border-[color:var(--border)] bg-[color:var(--surface-muted)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-muted)]">
                {targetSystem(pendingAction.tool_name)}
              </span>
            </div>

            <div className="mt-5 rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Issue body</p>
              <pre className="mt-3 max-h-[420px] overflow-auto text-sm leading-7 text-[color:var(--text)]">{pendingAction.payload.body}</pre>
            </div>
          </div>

          <div className="space-y-4">
            <div className="soft-card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Decision details</p>
              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <p className="font-semibold text-[color:var(--text)]">Action</p>
                  <p className="mt-1 text-[color:var(--text-muted)]">{formatLabel(pendingAction.tool_name)}</p>
                </div>
                <div>
                  <p className="font-semibold text-[color:var(--text)]">Target system</p>
                  <p className="mt-1 text-[color:var(--text-muted)]">{targetSystem(pendingAction.tool_name)}</p>
                </div>
                <div>
                  <p className="font-semibold text-[color:var(--text)]">Status before approval</p>
                  <p className="mt-1 text-[color:var(--text-muted)]">Waiting for approval. No external write has been executed.</p>
                </div>
                <div>
                  <p className="font-semibold text-[color:var(--text)]">Evidence attached</p>
                  <p className="mt-1 text-[color:var(--text-muted)]">{pendingAction.payload.evidence?.length ?? 0} sources linked</p>
                </div>
              </div>
            </div>

            <div className="soft-card p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Operator choices</p>
              <div className="mt-4 space-y-3 text-sm leading-6 text-[color:var(--text-muted)]">
                <p>
                  <span className="font-semibold text-[color:var(--text)]">Approve:</span> TrustPlane executes the pending write and records the resulting issue URL.
                </p>
                <p>
                  <span className="font-semibold text-[color:var(--text)]">Reject:</span> TrustPlane closes the action as rejected and confirms that no external write occurred.
                </p>
              </div>
            </div>

            <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Action ID</p>
              <p className="mt-2 break-all font-mono text-sm text-[color:var(--text)]">{pendingAction.id}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={approve}
            className="rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] hover:bg-[color:var(--primary-strong)]"
          >
            Approve and execute
          </button>
          <button
            onClick={reject}
            className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-5 py-3 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
          >
            Reject action
          </button>
          <button
            onClick={cancel}
            className="rounded-md border border-[color:var(--danger)] bg-[color:var(--danger-soft)] px-5 py-3 text-sm font-semibold text-[color:var(--danger)] transition hover:translate-y-[-1px]"
          >
            Cancel run
          </button>
        </div>
      </div>
    </div>
  );
}
