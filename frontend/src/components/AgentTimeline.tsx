import { formatDate, formatLabel, summarizeObject, truncate } from '@/lib/formatters';
import type { ACPMessage } from '@/lib/types';
import { IconBadge, type IconName } from './icons';
import { PolicyBadge } from './PolicyBadge';

function messageIcon(message: ACPMessage): IconName {
  const agent = `${message.from_agent} ${message.to_agent}`.toLowerCase();
  if (agent.includes('security')) return 'security';
  if (agent.includes('docs')) return 'docs';
  if (agent.includes('devops')) return 'tool';
  return 'orchestrator';
}

function messageSummary(message: ACPMessage): string {
  const goal = typeof message.payload.goal === 'string' ? message.payload.goal : null;
  const summary = typeof message.payload.summary === 'string' ? message.payload.summary : null;
  const target = typeof message.payload.target === 'string' ? message.payload.target : null;
  return goal ?? summary ?? (target ? `Prepared work for ${target}.` : summarizeObject(message.payload, { maxEntries: 2, maxValueLength: 64 }));
}

export function AgentTimeline({ messages }: { messages: ACPMessage[] }) {
  return (
    <section className="panel p-6" id="timeline">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Agent timeline</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
            ACP collaboration trace
          </h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
            Each step shows which agent participated, what kind of event it emitted, and the payload summary that moved the workflow forward.
          </p>
        </div>
        <span className="status-pill">{messages.length} events</span>
      </div>

      <div className="mt-6 space-y-4">
        {messages.length === 0 && (
          <div className="ghost-outline rounded-[24px] p-5 text-sm leading-6 text-[color:var(--text-muted)]">
            The agent timeline will populate after the orchestrator delegates work to downstream agents.
          </div>
        )}

        {messages.map((message) => (
          <article key={message.id} className="relative rounded-[24px] border border-[color:var(--border)] bg-white/88 p-5 pl-7">
            <div className="absolute left-4 top-0 h-full w-px bg-[color:var(--border-strong)]" />
            <div className="absolute left-[9px] top-8 h-3 w-3 rounded-full bg-[color:var(--accent)] ring-4 ring-[color:var(--accent-soft)]" />

            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <IconBadge name={messageIcon(message)} tone="accent" className="h-8 w-8 rounded-xl" />
                  <div>
                    <p className="text-base font-semibold tracking-[-0.02em] text-[color:var(--text)]">
                      {formatLabel(message.from_agent)} → {formatLabel(message.to_agent)}
                    </p>
                    <p className="mt-1 text-sm text-[color:var(--text-muted)]">
                      {formatLabel(message.message_type)} · {formatLabel(message.task_type ?? message.result_type ?? 'event')}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-7 text-[color:var(--text)]">{truncate(messageSummary(message), 220)}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <PolicyBadge value={message.status} fallbackLabel={formatLabel(message.status)} />
                <PolicyBadge value={message.message_type} fallbackLabel={formatLabel(message.message_type)} />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
              <span>{formatDate(message.created_at)}</span>
              <span>{message.id}</span>
            </div>

            <details className="json-disclosure mt-4">
              <summary>Payload details</summary>
              <pre>{JSON.stringify(message.payload, null, 2)}</pre>
            </details>
          </article>
        ))}
      </div>
    </section>
  );
}
