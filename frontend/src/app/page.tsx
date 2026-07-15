'use client';

import { useEffect, useMemo, useState } from 'react';
import { ActivityRail } from '@/components/ActivityRail';
import { AgentTimeline } from '@/components/AgentTimeline';
import { ApprovalModal } from '@/components/ApprovalModal';
import { ChatPanel } from '@/components/ChatPanel';
import { ControlPlaneStatus } from '@/components/ControlPlaneStatus';
import { EvidencePanel } from '@/components/EvidencePanel';
import { RecentRunsPanel } from '@/components/RecentRunsPanel';
import { RunRecordModal } from '@/components/RunRecordModal';
import { RunSummary } from '@/components/RunSummary';
import { ToolTracePanel } from '@/components/ToolTracePanel';
import { getHealth, getRun, getScenarios, listRuns } from '@/lib/api';
import { formatLabel } from '@/lib/formatters';
import { buildScenarioCatalog } from '@/lib/scenarios';
import type { DemoScenario, HealthStatus, RunState, RunSummaryRecord } from '@/lib/types';
import { Icon } from '@/components/icons';
import { PolicyBadge } from '@/components/PolicyBadge';

type WorkspaceTab = 'overview' | 'timeline' | 'tools' | 'evidence';

const detailTabs: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'timeline', label: 'Agent Timeline' },
  { id: 'tools', label: 'Tool Trace' },
  { id: 'evidence', label: 'Evidence' },
];

export default function Home() {
  const [run, setRun] = useState<RunState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [recentRuns, setRecentRuns] = useState<RunSummaryRecord[]>([]);
  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [historyRun, setHistoryRun] = useState<RunState | null>(null);
  const [historyRunId, setHistoryRunId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getHealth(), listRuns(8), getScenarios()])
      .then(([healthData, runsData, scenarioData]) => {
        if (!active) return;
        setHealth(healthData);
        setRecentRuns(runsData);
        setScenarios(scenarioData);
      })
      .catch((fetchError) => {
        if (active) {
          setError(fetchError instanceof Error ? fetchError.message : 'Failed to load TrustPlane workspace.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!run) return;
    listRuns(8).then(setRecentRuns).catch(() => {});
  }, [run]);

  useEffect(() => {
    if (run) {
      setActiveTab('overview');
    }
  }, [run]);

  async function openHistoryRun(runId: string) {
    setHistoryRunId(runId);
    setHistoryLoading(true);
    try {
      setHistoryRun(await getRun(runId));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Failed to load recorded run.');
      setHistoryRun(null);
    } finally {
      setHistoryLoading(false);
    }
  }

  function closeHistoryRun() {
    setHistoryRun(null);
    setHistoryRunId(null);
    setHistoryLoading(false);
  }

  const pendingAction = run?.pending_actions?.[0];
  const scenarioCatalog = useMemo(() => buildScenarioCatalog(scenarios), [scenarios]);

  return (
    <div className="space-y-6">
      <section className="panel px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="status-pill">
              <Icon name="orchestrator" className="h-3.5 w-3.5" />
              Workspace Ready
            </span>
            <PolicyBadge value={health?.mode?.toLowerCase() ?? 'loading'} fallbackLabel={health ? formatLabel(health.mode) : 'Loading'} />
            <PolicyBadge value={run?.status ?? 'idle'} fallbackLabel={run ? formatLabel(run.status) : 'Idle'} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.12em] text-[color:var(--text-subtle)]">
            <span>{scenarioCatalog.length} scenarios</span>
            <span>·</span>
            <span>{health ? formatLabel(health.github_mode) : 'Loading'} GitHub</span>
            <span>·</span>
            <span>{health ? formatLabel(health.youtrack_mode) : 'Loading'} YouTrack</span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <ChatPanel
            run={run}
            setRun={setRun}
            loading={loading}
            setLoading={setLoading}
            error={error}
            setError={setError}
            scenarios={scenarioCatalog}
          />

          <section className="panel p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Run details</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                  {run ? 'Active run workspace' : 'Run workspace'}
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {detailTabs.map((tab) => {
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
            </div>

            <div className="mt-5">
              {activeTab === 'overview' && <RunSummary run={run} compact />}
              {activeTab === 'timeline' && <AgentTimeline messages={run?.acp_messages ?? []} />}
              {activeTab === 'tools' && <ToolTracePanel traces={run?.tool_traces ?? []} policies={run?.policy_decisions ?? []} />}
              {activeTab === 'evidence' && <EvidencePanel evidence={run?.evidence ?? []} />}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <ControlPlaneStatus health={health} run={run} />
          <ActivityRail run={run} />
          <RecentRunsPanel
            runs={recentRuns}
            selectedRunId={historyRunId}
            title="Recent runs"
            onSelectRun={openHistoryRun}
          />
        </div>
      </div>

      <ApprovalModal action={pendingAction} setRun={setRun} setLoading={setLoading} setError={setError} />
      {(historyRunId || historyLoading) && (
        <RunRecordModal
          run={historyRun}
          loading={historyLoading}
          onClose={closeHistoryRun}
        />
      )}
    </div>
  );
}
