import { formatDate, formatDuration, formatLabel, summarizeObject, targetSystem } from '@/lib/formatters';
import type { PolicyDecision, ToolTrace } from '@/lib/types';
import { IconBadge } from './icons';
import { PolicyBadge } from './PolicyBadge';

function traceSummary(trace: ToolTrace): { input: string; output: string } {
  return {
    input: summarizeObject(trace.inputs, { maxEntries: 3, maxValueLength: 56 }),
    output: trace.output ? summarizeObject(trace.output, { maxEntries: 3, maxValueLength: 56 }) : 'Not executed yet',
  };
}

function matchingPolicy(trace: ToolTrace, policies: PolicyDecision[]): PolicyDecision | undefined {
  return policies.find((policy) => policy.tool_name === trace.tool_name);
}

export function ToolTracePanel({
  traces,
  policies,
}: {
  traces: ToolTrace[];
  policies: PolicyDecision[];
}) {
  return (
    <section className="panel p-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Tool trace</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
            MCP operations and policy gates
          </h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
            Tool activity stays human-readable: what was called, why it was safe or risky, and what the tool returned.
          </p>
        </div>
        <span className="status-pill">{traces.length} calls</span>
      </div>

      <div className="mt-5 space-y-4">
        {traces.length === 0 && (
          <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
            Tool execution cards will appear here once the run starts using RAG, website inspection, GitHub, or YouTrack operations.
          </div>
        )}

        {traces.map((trace) => {
          const policy = matchingPolicy(trace, policies);
          const summary = traceSummary(trace);

          return (
            <article key={trace.id} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <IconBadge name="tool" tone={trace.risk_level === 'write_action' ? 'warning' : 'accent'} />
                    <div>
                      <p className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">
                        {formatLabel(trace.tool_name)}
                      </p>
                      <p className="mt-1 text-sm text-[color:var(--text-muted)]">{targetSystem(trace.tool_name)}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <PolicyBadge value={trace.risk_level} />
                  <PolicyBadge value={trace.status} />
                  {policy?.required_approval && <PolicyBadge value="requires_approval" />}
                </div>
              </div>

              <div className="mt-5 grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Input</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{summary.input}</p>
                </div>
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Output</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{summary.output}</p>
                </div>
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Duration</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{formatDuration(trace.duration_ms)}</p>
                </div>
                <div className="metric-card">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Created</p>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{formatDate(trace.created_at)}</p>
                </div>
              </div>

              {policy && (
                <div className="mt-4 rounded-md border border-[color:var(--warning)] bg-[color:var(--warning-soft)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <PolicyBadge value={policy.decision} />
                    <span className="text-sm font-semibold text-[color:var(--warning)]">{formatLabel(policy.tool_name)}</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--warning)]">{policy.reason}</p>
                </div>
              )}

              <details className="json-disclosure mt-4">
                <summary>Full payload</summary>
                <pre>{JSON.stringify({ inputs: trace.inputs, output: trace.output ?? null }, null, 2)}</pre>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
