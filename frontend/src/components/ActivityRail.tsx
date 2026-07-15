import Link from 'next/link';
import { formatDate, formatLabel, targetSystem, truncate } from '@/lib/formatters';
import type { EventRecord, RunState } from '@/lib/types';
import { IconBadge } from './icons';
import { PolicyBadge } from './PolicyBadge';

function recentEvents(run: RunState | null): EventRecord[] {
  return run ? [...run.events].slice(-4).reverse() : [];
}

function latestActionState(run: RunState) {
  return run.pending_actions[0] ?? run.actions[0];
}

function eventIcon(type: string) {
  if (type === 'approval') return 'approval';
  if (type === 'policy') return 'policy';
  if (type === 'tool') return 'tool';
  if (type === 'agent' || type === 'acp') return 'timeline';
  return 'runs';
}

export function ActivityRail({ run }: { run: RunState | null }) {
  const events = recentEvents(run);
  const activeAction = run ? latestActionState(run) : undefined;
  const policies = run?.policy_decisions ?? [];

  return (
    <section className="panel p-5" id="approvals">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Right rail</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
            Approval and risk
          </h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
            Keep the approval path, policy posture, and latest execution events visible while the operator reviews evidence.
          </p>
        </div>
        {run && <PolicyBadge value={run.status} />}
      </div>

      {!run && (
        <div className="ghost-outline mt-5 rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
          Launch a governed scenario to populate approval state, risk posture, and execution breadcrumbs.
        </div>
      )}

      {run && (
        <div className="mt-5 space-y-4">
          <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-4">
            <div className="flex items-start gap-3">
              <IconBadge
                name={activeAction?.status === 'rejected' ? 'policy' : 'approval'}
                tone={run.pending_actions.length > 0 ? 'warning' : activeAction?.status === 'executed' ? 'success' : 'neutral'}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[color:var(--text)]">
                    {activeAction ? formatLabel(activeAction.tool_name) : 'No write action prepared'}
                  </p>
                  {activeAction && <PolicyBadge value={activeAction.status} />}
                </div>
                <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                  {activeAction
                    ? `${targetSystem(activeAction.tool_name)} · ${truncate(activeAction.policy_decision.reason, 150)}`
                    : 'This run only produced read-side analysis and evidence.'}
                </p>
              </div>
            </div>

            {activeAction && (
              <div className="mt-4 rounded-sm bg-[color:var(--surface)] p-4 text-sm leading-6 text-[color:var(--text-muted)]">
                <p>
                  <span className="font-semibold text-[color:var(--text)]">Proposed title:</span> {activeAction.payload.title}
                </p>
                <p className="mt-2">
                  <span className="font-semibold text-[color:var(--text)]">External write state:</span>{' '}
                  {activeAction.status === 'executed'
                    ? 'Executed after approval.'
                    : activeAction.status === 'rejected'
                      ? 'Rejected. No external write performed.'
                      : 'Waiting for explicit approval.'}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">
                Policy decisions
              </p>
              <span className="text-xs text-[color:var(--text-subtle)]">{policies.length} recorded</span>
            </div>
            <div className="mt-4 space-y-3">
              {policies.length === 0 && (
                <p className="text-sm text-[color:var(--text-muted)]">No policy decisions recorded yet.</p>
              )}
              {policies.map((policy) => (
                <div key={policy.action_id} className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <PolicyBadge value={policy.decision} />
                    <PolicyBadge value={policy.risk_level} />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[color:var(--text)]">{formatLabel(policy.tool_name)}</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">{policy.reason}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">
                Latest events
              </p>
              <Link href={`/traceability?run=${run.run_id}`} className="text-sm font-semibold text-[color:var(--primary-strong)]">
                Open full trace
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {events.map((event) => (
                <div key={event.id} className="rounded-sm bg-[color:var(--surface-muted)] p-4">
                  <div className="flex items-start gap-3">
                    <IconBadge name={eventIcon(event.type)} tone="neutral" className="h-8 w-8 rounded-xl" />
                    <div>
                      <p className="text-sm font-semibold text-[color:var(--text)]">{event.title}</p>
                      <p className="mt-1 text-sm leading-6 text-[color:var(--text-muted)]">{event.detail}</p>
                      <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
                        {formatLabel(event.type)} · {formatDate(event.created_at)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
