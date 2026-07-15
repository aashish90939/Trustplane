import { formatDate, formatLabel, summarizeObject } from '@/lib/formatters';
import type { EventRecord } from '@/lib/types';
import { IconBadge, type IconName } from './icons';

function eventTone(type: string): { icon: IconName; tone: 'neutral' | 'accent' | 'warning' | 'success' } {
  if (type === 'tool') return { icon: 'tool', tone: 'accent' };
  if (type === 'policy' || type === 'approval') return { icon: 'approval', tone: 'warning' };
  if (type === 'agent' || type === 'acp') return { icon: 'timeline', tone: 'neutral' };
  return { icon: 'runs', tone: 'success' };
}

export function EventFeed({ events }: { events: EventRecord[] }) {
  return (
    <section className="panel p-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Event log</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
            Execution ledger
          </h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
            Canonical event entries emitted by the runtime as the workflow progressed.
          </p>
        </div>
        <span className="status-pill">{events.length} events</span>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {events.length === 0 && (
          <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
            Event records will appear here after the runtime begins processing a request.
          </div>
        )}

        {events.map((event) => {
          const tone = eventTone(event.type);
          return (
            <article key={event.id} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
              <div className="flex items-start gap-3">
                <IconBadge name={tone.icon} tone={tone.tone} className="h-9 w-9 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[color:var(--text)]">{event.title}</h3>
                    <span className="rounded-full border border-[color:var(--border)] bg-[color:var(--surface-muted)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-muted)]">
                      {formatLabel(event.type)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">{event.detail}</p>
                  <p className="mt-3 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
                    {formatDate(event.created_at)} · {event.id}
                  </p>
                </div>
              </div>

              <details className="json-disclosure mt-4">
                <summary>Event data</summary>
                <pre>{JSON.stringify({ ...event.data, summary: summarizeObject(event.data) }, null, 2)}</pre>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
