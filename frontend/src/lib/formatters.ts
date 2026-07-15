export function formatLabel(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Pending';
  return new Date(value).toLocaleString();
}

export function formatDuration(durationMs: number | null | undefined): string {
  if (durationMs == null) return 'Not recorded';
  if (durationMs < 1000) return `${durationMs} ms`;
  return `${(durationMs / 1000).toFixed(1)} s`;
}

export function truncate(value: string | null | undefined, max = 180): string {
  if (!value) return '';
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function summarizeObject(
  value: Record<string, unknown> | null | undefined,
  options: { maxEntries?: number; maxValueLength?: number } = {},
): string {
  if (!value || Object.keys(value).length === 0) return 'No payload';
  const { maxEntries = 3, maxValueLength = 72 } = options;
  return Object.entries(value)
    .slice(0, maxEntries)
    .map(([key, item]) => `${formatLabel(key)}=${summarizeValue(item, maxValueLength)}`)
    .join(' • ');
}

export function summarizeValue(value: unknown, maxValueLength = 72): string {
  if (value == null) return 'null';
  if (typeof value === 'string') return `"${truncate(value, maxValueLength)}"`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? '' : 's'}`;
  if (typeof value === 'object') return `${Object.keys(value as Record<string, unknown>).length} field${Object.keys(value as Record<string, unknown>).length === 1 ? '' : 's'}`;
  return String(value);
}

export function sourceType(sourceFile: string): string {
  if (/^https?:\/\//i.test(sourceFile)) return 'Public Website';
  if (sourceFile.includes('github') || sourceFile.includes('repo')) return 'Repository';
  if (sourceFile.includes('incident')) return 'Incident Note';
  if (sourceFile.includes('runbook')) return 'Runbook';
  return 'Internal Document';
}

export function targetSystem(toolName: string): string {
  if (toolName.includes('github')) return 'GitHub';
  if (toolName.includes('youtrack')) return 'YouTrack';
  if (toolName.includes('website')) return 'Public Website';
  if (toolName.includes('docs') || toolName.includes('rag')) return 'RAG Knowledge Base';
  return 'TrustPlane Runtime';
}

export function whyEvidenceMatters(category: string, snippet: string): string {
  const normalized = category.toLowerCase();
  if (normalized === 'incident') return 'This captures operational failure context that the agent should reconcile against the runbook.';
  if (normalized === 'runbook') return 'This is the canonical execution guide that the workflow is auditing for missing safeguards.';
  if (normalized === 'website') return 'This is direct public-surface evidence gathered from the inspected site.';
  if (normalized === 'repository') return 'This ties findings back to repository ownership, release process, or issue workflow.';
  if (normalized === 'security') return 'This frames the risk model and the minimum controls needed before a write action.';
  if (snippet.toLowerCase().includes('approval')) return 'This explains why TrustPlane must stop before executing a risky action.';
  return 'This supports the final recommendation with a source the operator can inspect directly.';
}
