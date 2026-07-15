import { formatDate, truncate } from '@/lib/formatters';
import type { RunSummaryRecord } from '@/lib/types';
import { IconBadge } from './icons';
import { PolicyBadge } from './PolicyBadge';

export function RecentRunsPanel({
  runs,
  selectedRunId,
  title = 'Recent runs',
  onSelectRun,
}: {
  runs: RunSummaryRecord[];
  selectedRunId?: string | null;
  title?: string;
  onSelectRun?: (runId: string) => void;
}) {
  return (
    <section className="panel p-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Runs</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
            Review the recent execution ledger, including evidence density, tool activity, and pending approvals.
          </p>
        </div>
        <span className="status-pill">{runs.length} records</span>
      </div>

      <div className="mt-5 grid gap-3 xl:grid-cols-2">
        {runs.length === 0 && (
          <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
            No runs have been recorded yet.
          </div>
        )}

        {runs.map((run) => {
          const active = selectedRunId === run.run_id;
          const cardClass = `rounded-md border p-4 text-left transition ${
            active
              ? 'border-[color:var(--primary)] bg-[color:var(--primary-soft)]'
              : 'border-[color:var(--border)] bg-[color:var(--surface)] hover:border-[color:var(--primary)] hover:bg-[color:var(--surface)]'
          }`;
          const content = (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <IconBadge name="runs" tone={active ? 'accent' : 'neutral'} className="h-8 w-8 rounded-xl" />
                    <PolicyBadge value={run.status} />
                    {run.pending_action_count > 0 && <PolicyBadge value="requires_approval" />}
                  </div>
                  <p className="mt-4 text-base font-semibold tracking-[-0.02em] text-[color:var(--text)]">
                    {truncate(run.user_request, 120)}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Evidence</p>
                  <p className="mt-2 text-xl font-semibold text-[color:var(--text)]">{run.evidence_count}</p>
                </div>
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Tools</p>
                  <p className="mt-2 text-xl font-semibold text-[color:var(--text)]">{run.tool_trace_count}</p>
                </div>
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">ACP</p>
                  <p className="mt-2 text-xl font-semibold text-[color:var(--text)]">{run.acp_count}</p>
                </div>
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Actions</p>
                  <p className="mt-2 text-xl font-semibold text-[color:var(--text)]">{run.action_count}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
                <span>{formatDate(run.updated_at)}</span>
                <span className="font-mono">{run.run_id}</span>
              </div>
            </>
          );

          if (onSelectRun) {
            return (
              <button
                key={run.run_id}
                type="button"
                onClick={() => onSelectRun(run.run_id)}
                className={cardClass}
              >
                {content}
              </button>
            );
          }

          return (
            <a
              key={run.run_id}
              href={`/traceability?run=${run.run_id}`}
              className={cardClass}
            >
              {content}
            </a>
          );
        })}
      </div>
    </section>
  );
}
