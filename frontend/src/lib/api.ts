import type {
  ActionInbox,
  DemoScenario,
  DocChunkDetail,
  DocOperations,
  DocQueryExpansion,
  DocSearchResult,
  DocSource,
  DocSourceDetail,
  HealthStatus,
  PolicyRules,
  RunCleanupResult,
  RunState,
  RunSummaryRecord,
  ToolDefinition,
} from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {})
    },
    cache: 'no-store'
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${response.status} ${response.statusText}: ${body}`);
  }
  return response.json() as Promise<T>;
}

export function startRun(message: string): Promise<RunState> {
  return request<RunState>('/chat/run', { method: 'POST', body: JSON.stringify({ message }) });
}

export function getRun(runId: string): Promise<RunState> {
  return request<RunState>(`/runs/${runId}`);
}

export async function listRuns(limit = 20): Promise<RunSummaryRecord[]> {
  const response = await request<{ runs: RunSummaryRecord[] }>(`/runs?limit=${limit}`);
  return response.runs;
}

export function approveAction(actionId: string): Promise<RunState> {
  return request<RunState>(`/actions/${actionId}/approve`, { method: 'POST' });
}

export function rejectAction(actionId: string): Promise<RunState> {
  return request<RunState>(`/actions/${actionId}/reject`, { method: 'POST' });
}

export function cancelRun(runId: string): Promise<RunState> {
  return request<RunState>(`/runs/${runId}/cancel`, { method: 'POST' });
}

export function deleteRun(runId: string): Promise<RunCleanupResult> {
  return request<RunCleanupResult>(`/runs/${runId}`, { method: 'DELETE' });
}

export function deleteAllRuns(): Promise<RunCleanupResult> {
  return request<RunCleanupResult>('/runs?scope=all', { method: 'DELETE' });
}

export function getApprovalInbox(status = 'all', limit = 50): Promise<ActionInbox> {
  const params = new URLSearchParams({ status, limit: String(limit) });
  return request<ActionInbox>(`/actions/inbox?${params.toString()}`);
}

export function ingestDocs(): Promise<{ files_indexed: number; chunks_indexed: number }> {
  return request('/docs/ingest', { method: 'POST' });
}

export async function listDocSources(): Promise<DocSource[]> {
  const response = await request<{ sources: DocSource[] }>('/docs/sources');
  return response.sources;
}

export async function searchDocs(query: string, topK = 8, category?: string): Promise<DocSearchResult[]> {
  const params = new URLSearchParams({ q: query, top_k: String(topK) });
  if (category) params.set('category', category);
  const response = await request<{ results: DocSearchResult[] }>(`/docs/search?${params.toString()}`);
  return response.results;
}

export function getDocSource(sourceFile: string): Promise<DocSourceDetail> {
  const params = new URLSearchParams({ source_file: sourceFile });
  return request<DocSourceDetail>(`/docs/source?${params.toString()}`);
}

export function getDocChunk(chunkId: string): Promise<DocChunkDetail> {
  return request<DocChunkDetail>(`/docs/chunk/${encodeURIComponent(chunkId)}`);
}

export function expandDocQuery(query: string): Promise<DocQueryExpansion> {
  const params = new URLSearchParams({ q: query });
  return request<DocQueryExpansion>(`/docs/query-expand?${params.toString()}`);
}

export function getDocOperations(): Promise<DocOperations> {
  return request<DocOperations>('/docs/operations');
}

export async function uploadDoc(file: File): Promise<{ uploaded: { filename: string; source_file: string; bytes: number }; files_indexed: number; chunks_indexed: number }> {
  const content = await file.text();
  return request('/docs/upload', {
    method: 'POST',
    body: JSON.stringify({ filename: file.name, content }),
  });
}

export function getHealth(): Promise<HealthStatus> {
  return request<HealthStatus>('/health');
}

export function getPolicyRules(): Promise<PolicyRules> {
  return request<PolicyRules>('/policy/rules');
}

export async function getTools(): Promise<ToolDefinition[]> {
  const response = await request<{ tools: ToolDefinition[] }>('/tools');
  return response.tools;
}


export async function getScenarios(): Promise<DemoScenario[]> {
  const response = await request<{ scenarios: DemoScenario[] }>('/scenarios');
  return response.scenarios;
}
