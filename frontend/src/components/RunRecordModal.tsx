'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AgentTimeline } from '@/components/AgentTimeline';
import { EvidencePanel } from '@/components/EvidencePanel';
import { EventFeed } from '@/components/EventFeed';
import { RunSummary } from '@/components/RunSummary';
import { ToolTracePanel } from '@/components/ToolTracePanel';
import { PolicyBadge } from '@/components/PolicyBadge';
import type { RunState } from '@/lib/types';

type ModalTab = 'overview' | 'timeline' | 'tools' | 'evidence';

const tabs: Array<{ id: ModalTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'tools', label: 'Tools' },
  { id: 'evidence', label: 'Evidence' },
];

export function RunRecordModal({
  run,
  loading,
  onClose,
  onCancelRun,
  onDeleteRun,
}: {
  run: RunState | null;
  loading: boolean;
  onClose: () => void;
  onCancelRun?: () => void;
  onDeleteRun?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<ModalTab>('overview');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2f261e]/30 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-md border border-[color:var(--border)] bg-[color:var(--bg)] shadow-[0_30px_120px_rgba(15,23,36,0.14)]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[color:var(--border)] px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">Recorded run</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
              Compact run review
            </h2>
            <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
              Open the run in-place, review the key trace, and close when finished.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {run && <PolicyBadge value={run.status} />}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--border)] px-5 py-3 sm:px-6">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-full border px-3 py-2 text-sm font-medium transition ${
                    active
                      ? 'border-[color:var(--primary)] bg-[color:var(--primary)] text-white'
                      : 'border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text-muted)] hover:border-[color:var(--primary)] hover:text-[color:var(--text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {run && (run.status === 'waiting_for_approval' || run.status === 'running') && onCancelRun && (
              <button
                type="button"
                onClick={onCancelRun}
                className="rounded-md border border-[color:var(--danger)] bg-[color:var(--danger-soft)] px-4 py-2 text-sm font-semibold text-[color:var(--danger)] transition hover:opacity-90"
              >
                Cancel run
              </button>
            )}
            {run && onDeleteRun && (
              <button
                type="button"
                onClick={onDeleteRun}
                className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
              >
                Delete run
              </button>
            )}
            {run && (
              <Link
                href={`/traceability?run=${run.run_id}`}
                className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
              >
                Open page
              </Link>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {loading && !run && (
            <div className="panel p-6 text-sm text-[color:var(--text-muted)]">Loading run detail…</div>
          )}

          {!loading && !run && (
            <div className="panel p-6 text-sm text-[color:var(--text-muted)]">
              Run detail could not be loaded.
            </div>
          )}

          {run && (
            <div className="space-y-6">
              {activeTab === 'overview' && (
                <>
                  <RunSummary run={run} compact />
                  <EventFeed events={run.events} />
                </>
              )}
              {activeTab === 'timeline' && <AgentTimeline messages={run.acp_messages} />}
              {activeTab === 'tools' && <ToolTracePanel traces={run.tool_traces} policies={run.policy_decisions} />}
              {activeTab === 'evidence' && <EvidencePanel evidence={run.evidence} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
