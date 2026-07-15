import { formatLabel, targetSystem, truncate } from '@/lib/formatters';
import type { ActionRecord, RunState } from '@/lib/types';
import { IconBadge } from './icons';
import { PolicyBadge } from './PolicyBadge';

function extractFindings(answer: string): string[] {
  return answer
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^\d+\./.test(line))
    .map((line) => line.replace(/^\d+\.\s*/, ''));
}

function nextStep(action: ActionRecord | undefined, run: RunState): string {
  if (run.status === 'cancelled') return 'The run was cancelled. Pending write actions were closed and no external system was modified.';
  if (run.pending_actions.length > 0) return 'Review the proposed write action and explicitly approve or reject it.';
  if (action?.status === 'executed') return 'The approved write was executed and the run is now complete.';
  if (action?.status === 'rejected') return 'The write was rejected. No external system was modified.';
  if (action?.status === 'cancelled') return 'The run was cancelled before the proposed write was executed.';
  return 'The run is complete. Inspect evidence and trace details for operator review.';
}

export function RunSummaryContent({
  run,
  compact = false,
}: {
  run: RunState | null;
  compact?: boolean;
}) {
  if (!run) {
    return (
      <section className={compact ? '' : 'panel p-6'}>
        <p className="eyebrow">Executive answer</p>
        <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
          Run summary appears here after the first governed workflow.
        </h2>
        <div className="ghost-outline mt-6 rounded-[26px] p-5 text-sm leading-6 text-[color:var(--text-muted)]">
          Start a run to populate the final answer, missing verification findings, action state, and execution metrics.
        </div>
      </section>
    );
  }

  const findings = extractFindings(run.answer);
  const activeAction = run.pending_actions[0] ?? run.actions[0];
  const metrics = [
    { label: 'Evidence', value: run.evidence.length },
    { label: 'Tool calls', value: run.tool_traces.length },
    { label: 'Agent messages', value: run.acp_messages.length },
    { label: 'Actions', value: run.actions.length },
  ];

  return (
    <section className={compact ? '' : 'panel p-6'}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="eyebrow">Executive answer</p>
          {!compact && (
            <>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.05em] text-[color:var(--primary)]">
                Governed run outcome
              </h2>
              <p className="mt-3 text-sm leading-6 text-[color:var(--text-muted)]">
                Operator-readable summary first. Deep trace and raw payloads remain available below.
              </p>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <PolicyBadge value={run.status} />
          {activeAction && <PolicyBadge value={activeAction.status} />}
        </div>
      </div>

      <div className={`mt-6 grid gap-5 ${compact ? 'xl:grid-cols-[minmax(0,1fr)_280px]' : 'xl:grid-cols-[minmax(0,1.1fr)_320px]'}`}>
        <div className="space-y-4">
          <div className="flex items-start justify-end">
            <div className="max-w-[92%] rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] px-4 py-3 text-sm leading-6 text-[color:var(--text)]">
              {run.user_request}
            </div>
          </div>

            <div className="flex items-start gap-3">
            <IconBadge name="orchestrator" tone="accent" />
            <div className="min-w-0 flex-1 rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">
                TrustPlane response
              </p>
              <div className="mt-4 space-y-3 text-sm leading-7 text-[color:var(--text)]">
                {run.answer
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, index) => (
                    <p key={`${line}-${index}`}>{line}</p>
                  ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="soft-card p-5">
            <div className="flex items-center gap-3">
              <IconBadge name="approval" tone={run.pending_actions.length > 0 ? 'warning' : 'success'} />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">
                  What happens next
                </p>
                <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{nextStep(activeAction, run)}</p>
              </div>
            </div>
          </div>

          <div className="soft-card p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Action state</p>
            {activeAction ? (
              <div className="mt-3 space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <PolicyBadge value={activeAction.status} />
                  <PolicyBadge value={activeAction.policy_decision.decision} />
                </div>
                <p className="font-semibold text-[color:var(--text)]">{formatLabel(activeAction.tool_name)}</p>
                <p className="text-[color:var(--text-muted)]">{targetSystem(activeAction.tool_name)}</p>
                <p className="text-[color:var(--text-muted)]">{truncate(activeAction.policy_decision.reason, 180)}</p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-[color:var(--text-muted)]">This run completed without preparing a write action.</p>
            )}
          </div>
        </div>
      </div>

      <div className={`mt-5 grid gap-4 ${compact ? 'lg:grid-cols-[1.2fr_0.8fr]' : 'lg:grid-cols-2'}`}>
      <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-5">
          <div className="flex items-center gap-3">
            <IconBadge name="search" tone="accent" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">
                Missing verification findings
              </p>
              <p className="mt-2 text-sm text-[color:var(--text-muted)]">
                The highest-signal gaps extracted from the final answer.
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {findings.length === 0 && (
              <p className="text-sm leading-6 text-[color:var(--text-muted)]">
                No numbered findings were emitted for this run.
              </p>
            )}
            {findings.map((finding, index) => (
              <div key={`${finding}-${index}`} className="rounded-sm bg-[color:var(--surface)] p-4 text-sm leading-6 text-[color:var(--text)]">
                <span className="mr-2 font-semibold text-[color:var(--primary-strong)]">{index + 1}.</span>
                {finding}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Run metrics</p>
          <div className={`mt-4 grid gap-3 ${compact ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
            {metrics.map((metric) => (
              <div key={metric.label} className="metric-card">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">{metric.label}</p>
                <p className={`${compact ? 'mt-2 text-2xl' : 'mt-3 text-3xl'} font-semibold tracking-[-0.04em] text-[color:var(--text)]`}>{metric.value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-sm bg-[color:var(--surface)] p-4 text-sm leading-6 text-[color:var(--text-muted)]">
            <p>
              <span className="font-semibold text-[color:var(--text)]">Request:</span> {truncate(run.user_request, 220)}
            </p>
            <p className="mt-2">
              <span className="font-semibold text-[color:var(--text)]">Run ID:</span> <code>{run.run_id}</code>
            </p>
            {run.final_issue_url && (
              <a
                className="mt-3 inline-flex items-center rounded-full border border-[color:var(--success)] bg-[color:var(--success-soft)] px-4 py-2 font-semibold text-[color:var(--success)]"
                href={run.final_issue_url}
                target="_blank"
              >
                Open executed issue
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function RunSummary({ run, compact = false }: { run: RunState | null; compact?: boolean }) {
  return <RunSummaryContent run={run} compact={compact} />;
}
