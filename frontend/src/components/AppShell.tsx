'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, IconBadge, type IconName } from './icons';

const primaryNav: Array<{ href: string; label: string; icon: IconName }> = [
  { href: '/', label: 'Workspace', icon: 'home' },
  { href: '/how-it-works', label: 'How It Works', icon: 'docs' },
  { href: '/traceability', label: 'Traceability', icon: 'timeline' },
  { href: '/governance', label: 'Governance', icon: 'governance' },
];

const workspaceNav: Array<{ href: string; label: string; icon: IconName }> = [
  { href: '/#runs', label: 'Runs', icon: 'runs' },
  { href: '/#timeline', label: 'Agent Timeline', icon: 'timeline' },
  { href: '/#evidence', label: 'Evidence', icon: 'evidence' },
  { href: '/governance#tool-registry', label: 'Tool Registry', icon: 'registry' },
  { href: '/governance/rag-setup', label: 'RAG Setup', icon: 'rag' },
  { href: '/governance/source-operations', label: 'Source Ops', icon: 'filesystem' },
  { href: '/governance/approval-inbox', label: 'Approval Inbox', icon: 'approval' },
  { href: '/governance#policy', label: 'Policy', icon: 'policy' },
  { href: '/#approvals', label: 'Approvals', icon: 'approval' },
];

function SidebarLink({
  href,
  icon,
  label,
  active,
}: {
  href: string;
  icon: IconName;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm transition ${
        active
          ? 'bg-[color:var(--surface-strong)] text-[color:var(--text)] shadow-[0_8px_20px_rgba(67,57,43,0.08)]'
          : 'text-[color:var(--text-muted)] hover:bg-white/70 hover:text-[color:var(--text)]'
      }`}
    >
      <IconBadge name={icon} tone={active ? 'accent' : 'neutral'} className="h-8 w-8 rounded-xl" />
      <span className="font-medium">{label}</span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[color:var(--bg)]">
      <div className="absolute inset-x-0 top-0 h-36 bg-[linear-gradient(180deg,rgba(255,255,255,0.0),rgba(0,0,0,0.02))] pointer-events-none" />

      <div className="relative mx-auto max-w-[1400px] px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
        <header className="mb-6 px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-md bg-[color:var(--primary-soft)] text-[color:var(--primary-strong)]">
                <Icon name="orchestrator" className="h-7 w-7" />
              </div>
              <div>
                <p className="eyebrow">TrustPlane</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h1 className="text-[1.9rem] font-semibold tracking-[-0.05em] text-[color:var(--text)]">
                    Agent Control Plane
                  </h1>
                  <span className="text-sm text-[color:var(--text-subtle)]">
                    Govern, observe, and approve enterprise agent work
                  </span>
                </div>
              </div>
            </div>
            <nav className="flex flex-wrap gap-2 xl:justify-end">
              {primaryNav.map((item) => {
                const active = item.href === '/governance' ? pathname.startsWith('/governance') : pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold transition ${
                      active
                        ? 'border-transparent bg-[color:var(--primary)] text-white shadow-sm'
                        : 'border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text-muted)] hover:border-[color:var(--primary)] hover:text-[color:var(--text)]'
                    }`}
                  >
                    <Icon name={item.icon} className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>

        <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="panel h-fit p-4 sm:p-5">
            <div>
              <p className="eyebrow">Workspace</p>
              <h2 className="mt-3 text-xl font-semibold tracking-[-0.04em] text-[color:var(--text)]">
                Operator map
              </h2>
              <p className="mt-2 text-sm leading-6 text-[color:var(--text-muted)]">
                TrustPlane is not a chatbot. It is a governed workspace for agent evidence, policy, and controlled writes.
              </p>
            </div>

            <div className="mt-6 space-y-1.5">
              {workspaceNav.map((item) => (
                <SidebarLink
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  label={item.label}
                  active={
                    pathname === item.href
                    || (item.href === '/governance/rag-setup' && pathname.startsWith('/governance/rag-setup'))
                    || (item.href === '/governance/source-operations' && pathname.startsWith('/governance/source-operations'))
                    || (item.href === '/governance/approval-inbox' && pathname.startsWith('/governance/approval-inbox'))
                    || (item.href.startsWith('/#') && pathname === '/')
                  }
                />
              ))}
            </div>
          </aside>

          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
