import { formatLabel } from '@/lib/formatters';

const labels: Record<string, string> = {
  allowed: 'Allowed',
  allowed_logged: 'Allowed + Logged',
  approved: 'Approved',
  blocked: 'Blocked',
  cancelled: 'Cancelled',
  completed: 'Completed',
  connected: 'Connected',
  draft_write: 'Draft Write',
  executed: 'Executed',
  failed: 'Failed',
  high_risk: 'High Risk',
  loading: 'Loading',
  local: 'Local',
  mock: 'Mock',
  pending_approval: 'Pending Approval',
  real: 'Connected',
  rejected: 'Rejected',
  requires_approval: 'Approval Required',
  running: 'Running',
  safe_read: 'Safe Read',
  sensitive_read: 'Sensitive Read',
  waiting_for_approval: 'Waiting For Approval',
  write_action: 'Write Action',
};

export function PolicyBadge({
  value,
  fallbackLabel,
}: {
  value: string;
  fallbackLabel?: string;
}) {
  const normalized = value.toLowerCase();

  const tone =
    normalized === 'write_action' ||
    normalized === 'requires_approval' ||
    normalized === 'waiting_for_approval' ||
    normalized === 'pending_approval'
      ? 'border-[color:var(--warning)] bg-[color:var(--warning-soft)] text-[color:var(--warning)]'
      : normalized === 'blocked' || normalized === 'rejected' || normalized === 'failed' || normalized === 'high_risk' || normalized === 'cancelled'
        ? 'border-[color:var(--danger)] bg-[color:var(--danger-soft)] text-[color:var(--danger)]'
        : normalized === 'running' || normalized === 'loading'
          ? 'border-[color:var(--border)] bg-white/80 text-[color:var(--text-muted)]'
          : 'border-[color:var(--success)] bg-[color:var(--success-soft)] text-[color:var(--success)]';

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] ${tone}`}>
      {fallbackLabel ?? labels[normalized] ?? formatLabel(value)}
    </span>
  );
}
