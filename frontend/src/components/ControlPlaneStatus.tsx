import type { HealthStatus, RunState } from '@/lib/types';

export function ControlPlaneStatus({
  health: _health,
  run: _run,
}: {
  health: HealthStatus | null;
  run: RunState | null;
}) {
  return null;
}
