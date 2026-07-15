'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ControlPlaneStatus } from '@/components/ControlPlaneStatus';
import { IconBadge } from '@/components/icons';
import { PolicyBadge } from '@/components/PolicyBadge';
import { getHealth, getPolicyRules, getTools } from '@/lib/api';
import { formatLabel } from '@/lib/formatters';
import type { HealthStatus, PolicyRules, ToolDefinition } from '@/lib/types';

export default function GovernancePage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [rules, setRules] = useState<PolicyRules>({});
  const [tools, setTools] = useState<ToolDefinition[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);

  useEffect(() => {
    Promise.all([getHealth(), getPolicyRules(), getTools()])
      .then(([healthData, policyData, toolData]) => {
        setHealth(healthData);
        setRules(policyData);
        setTools(toolData);
      })
      .catch((fetchError) => {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to load governance data.');
      });
  }, []);

  return (
    <div className="space-y-6">
      <section className="panel p-6 sm:p-7">
        <p className="eyebrow">Governance plane</p>
        <h2 className="mt-3 text-4xl font-semibold tracking-[-0.055em] text-[color:var(--text)]">
          Make trust boundaries explicit, inspectable, and operator-friendly.
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-7 text-[color:var(--text-muted)]">
          This surface keeps the policy model, tool registry, runtime mode, and approval semantics visible as the product evolves beyond a single demo.
        </p>
      </section>

      {error && (
        <div className="rounded-md border border-[color:var(--danger)] bg-[color:var(--danger-soft)] p-4 text-sm leading-6 text-[color:var(--danger)]">
          {error}
        </div>
      )}

      <div className="grid gap-6 2xl:grid-cols-[340px_minmax(0,1fr)]">
        <ControlPlaneStatus health={health} run={null} />

        <div className="space-y-6">
          <section id="policy" className="panel p-6">
            <button
              type="button"
              onClick={() => setPolicyOpen((current) => !current)}
              className="flex w-full items-end justify-between gap-4 text-left"
            >
              <div>
                <p className="eyebrow">Policy rules</p>
                <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                  Approval model
                </h3>
                <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                  Risk classes are translated into explicit decisions, required approvals, and operator-visible reasons.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="status-pill">{Object.keys(rules).length} rules</span>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--text-subtle)]">
                  {policyOpen ? 'Hide' : 'Open'}
                </span>
              </div>
            </button>

            {policyOpen && (
              <div className="mt-5 grid gap-4 xl:grid-cols-2">
                {Object.entries(rules).map(([ruleName, rule]) => (
                  <article key={ruleName} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
                    <div className="flex items-center gap-3">
                      <IconBadge name="policy" tone={rule.required_approval ? 'warning' : 'success'} />
                      <div>
                        <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">
                          {formatLabel(ruleName)}
                        </h4>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <PolicyBadge value={rule.decision} />
                          {rule.required_approval && <PolicyBadge value="requires_approval" />}
                        </div>
                      </div>
                    </div>
                    <p className="mt-4 text-sm leading-7 text-[color:var(--text-muted)]">{rule.reason}</p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section id="tool-registry" className="panel p-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Tool registry</p>
                <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                  MCP catalog
                </h3>
                <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                  Registered tools describe what they do, which risk level they carry, and whether approval is required.
                </p>
              </div>
              <span className="status-pill">{tools.length} tools</span>
            </div>

            <div className="mt-5 rounded-md border border-[color:var(--border)] bg-[color:var(--surface-muted)] p-5">
              <div className="grid gap-3 lg:grid-cols-3">
                <Link
                  href="/governance/rag-setup"
                  className="inline-flex items-center justify-center rounded-md border border-[color:var(--primary)] bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[color:var(--primary-strong)]"
                >
                  Open RAG Setup
                </Link>
                <Link
                  href="/governance/source-operations"
                  className="inline-flex items-center justify-center rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
                >
                  Open Source Operations
                </Link>
                <Link
                  href="/governance/approval-inbox"
                  className="inline-flex items-center justify-center rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-semibold text-[color:var(--text)] transition hover:bg-[color:var(--surface-muted)]"
                >
                  Open Approval Inbox
                </Link>
              </div>
            </div>

            <div className="mt-5 grid gap-4">
              {tools.map((tool) => (
                <article key={tool.name} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="max-w-3xl">
                      <div className="flex items-center gap-3">
                        <IconBadge name="registry" tone={tool.requires_approval ? 'warning' : 'accent'} />
                        <div>
                          <h4 className="text-lg font-semibold tracking-[-0.03em] text-[color:var(--text)]">
                            {formatLabel(tool.name)}
                          </h4>
                          <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">{tool.description}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <PolicyBadge value={tool.risk_level} />
                      {tool.requires_approval && <PolicyBadge value="requires_approval" />}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
