import { formatLabel, sourceType, whyEvidenceMatters } from '@/lib/formatters';
import type { Evidence } from '@/lib/types';
import { IconBadge } from './icons';

export function EvidencePanel({ evidence }: { evidence: Evidence[] }) {
  return (
    <section className="panel p-5" id="evidence">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Evidence rail</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
            Retrieved evidence
          </h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
            Grounding is rendered as reviewable source cards instead of raw arrays or JSON blobs.
          </p>
        </div>
        <span className="status-pill">{evidence.length} sources</span>
      </div>

      <div className="mt-5 space-y-3">
        {evidence.length === 0 && (
          <div className="ghost-outline rounded-md p-5 text-sm leading-6 text-[color:var(--text-muted)]">
            TrustPlane will list runbooks, incident notes, repository material, and website evidence here after retrieval completes.
          </div>
        )}

        {evidence.map((item) => (
          <article key={item.id} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <IconBadge name={sourceType(item.source_file) === 'Public Website' ? 'website' : 'evidence'} tone="accent" className="h-8 w-8 rounded-xl" />
                  <div>
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[color:var(--text)]">{item.title}</h3>
                    <p className="mt-1 break-all text-xs text-[color:var(--text-subtle)]">{item.source_file}</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className="rounded-full border border-[color:var(--border)] bg-white/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-muted)]">
                  {formatLabel(item.category)}
                </span>
                <span className="rounded-full border border-[color:var(--success)] bg-[color:var(--success-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--success)]">
                  Score {item.score.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-sm bg-[color:var(--surface)] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Evidence</p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--text)]">{item.snippet}</p>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-sm bg-[color:var(--surface)] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Source type</p>
                <p className="mt-2 text-sm font-medium text-[color:var(--text)]">{sourceType(item.source_file)}</p>
              </div>
              <div className="rounded-sm bg-[color:var(--surface)] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--text-subtle)]">Why it matters</p>
                <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                  {whyEvidenceMatters(item.category, item.snippet)}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
