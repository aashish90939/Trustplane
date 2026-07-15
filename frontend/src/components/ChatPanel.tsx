'use client';

import { useEffect, useState } from 'react';
import { startRun } from '@/lib/api';
import type { ScenarioPresentation } from '@/lib/scenarios';
import type { RunState } from '@/lib/types';
import { IconBadge } from './icons';
import { PolicyBadge } from './PolicyBadge';

export function ChatPanel({
  run,
  setRun,
  loading,
  setLoading,
  error,
  setError,
  scenarios,
}: {
  run: RunState | null;
  setRun: (run: RunState) => void;
  loading: boolean;
  setLoading: (loading: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;
  scenarios: ScenarioPresentation[];
}) {
  const [selectedScenarioId, setSelectedScenarioId] = useState(scenarios[0]?.id ?? '');
  const [message, setMessage] = useState(scenarios[0]?.prompt ?? '');

  useEffect(() => {
    if (!scenarios.length) return;
    const selected = scenarios.find((scenario) => scenario.id === selectedScenarioId);
    if (selected) return;
    setSelectedScenarioId(scenarios[0].id);
    setMessage(scenarios[0].prompt);
  }, [scenarios, selectedScenarioId]);

  const selectedScenario = scenarios.find((scenario) => scenario.id === selectedScenarioId) ?? scenarios[0];

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = message.trim() || selectedScenario?.prompt || '';
    if (!prompt) return;

    setLoading(true);
    try {
      setError(null);
      setRun(await startRun(prompt));
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to start TrustPlane run.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel p-5 sm:p-6" id="runs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Request composer</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
            Chat with the control plane
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {loading && (
            <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm text-[color:var(--text-muted)]">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[color:var(--primary)] border-t-transparent" />
              Running analysis
            </span>
          )}
          {run && <PolicyBadge value={run.status} />}
        </div>
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {scenarios.map((scenario) => {
          const active = scenario.id === selectedScenario?.id;
          return (
            <button
              key={scenario.id}
              type="button"
              onClick={() => {
                setSelectedScenarioId(scenario.id);
                setMessage(scenario.prompt);
              }}
                className={`min-w-fit rounded-full border px-4 py-2.5 text-left text-sm font-medium whitespace-nowrap transition ${
                active
                  ? 'border-[color:var(--primary)] bg-[color:var(--primary)] text-white'
                  : 'border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text-muted)] hover:border-[color:var(--primary)] hover:text-[color:var(--text)]'
              }`}
            >
              {scenario.title}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <form onSubmit={onSubmit} className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-4 sm:p-5">
          <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-4">
            <div className="flex items-start gap-3">
              <IconBadge
                name={selectedScenario?.icon === 'policy' ? 'policy' : selectedScenario?.icon ?? 'orchestrator'}
                tone="accent"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[color:var(--text)]">TrustPlane Agent</p>
                  <PolicyBadge value={selectedScenario?.target?.toLowerCase() ?? 'mock'} fallbackLabel={selectedScenario?.target ?? 'Scenario'} />
                </div>
                <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                  {selectedScenario?.description}
                </p>
                <p className="mt-3 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
                  {selectedScenario?.headline} · {selectedScenario?.outcome}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-md bg-[color:var(--surface)]">
            <div className="flex items-start justify-end">
              <div className="w-full rounded-md border border-[color:var(--border)] bg-white p-3">
                <textarea
                  name="message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  className="min-h-28 w-full resize-none bg-transparent text-sm leading-6 text-[color:var(--text)] outline-none placeholder:text-[color:var(--text-subtle)]"
                  placeholder="Describe the governed workflow you want to run."
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm leading-6 text-[color:var(--text-muted)]">
              Evidence, approvals, timeline, and tool trace are attached to the same run.
            </p>
            <button
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-md border border-transparent bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              {loading ? 'Running…' : 'Send to TrustPlane'}
            </button>
          </div>
        </form>

        <div className="soft-card p-5">
          <p className="eyebrow">Scenario context</p>
          <h3 className="mt-2 text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">
            {selectedScenario?.title}
          </h3>
          <div className="mt-4 space-y-3">
            <div className="rounded-md bg-[color:var(--surface-muted)] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Focus</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{selectedScenario?.emphasis}</p>
            </div>
            <div className="rounded-md bg-[color:var(--surface-muted)] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--text-subtle)]">Expected outcome</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text)]">{selectedScenario?.outcome}</p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-[24px] border border-[color:var(--danger)] bg-[color:var(--danger-soft)] p-4 text-sm leading-6 text-[color:var(--danger)]">
          {error}
        </div>
      )}
    </section>
  );
}
