export type Evidence = {
  id: string;
  chunk_id: string;
  run_id?: string;
  source_file: string;
  title: string;
  category: string;
  snippet: string;
  score: number;
  created_at?: string;
};

export type ACPMessage = {
  id: string;
  run_id: string;
  from_agent: string;
  to_agent: string;
  message_type: string;
  task_type?: string;
  result_type?: string;
  status: string;
  payload: Record<string, unknown>;
  created_at: string;
};

export type ToolTrace = {
  id: string;
  tool_name: string;
  risk_level: string;
  server_name?: string;
  transport?: string;
  status: string;
  inputs: Record<string, unknown>;
  output?: Record<string, unknown>;
  duration_ms: number;
  created_at: string;
};

export type PolicyDecision = {
  action_id: string;
  tool_name: string;
  risk_level: string;
  decision: string;
  reason: string;
  required_approval: boolean;
};

export type ActionRecord = {
  id: string;
  run_id: string;
  tool_name: string;
  status: string;
  payload: {
    title: string;
    body: string;
    evidence?: Evidence[];
  };
  result?: Record<string, unknown>;
  policy_decision: PolicyDecision;
};

export type ActionInboxItem = ActionRecord & {
  run_status: string;
  user_request: string;
  final_issue_url?: string;
  run_created_at: string;
  run_updated_at: string;
  evidence_count: number;
  created_at: string;
  updated_at: string;
};

export type ActionInbox = {
  inbox_mode: string;
  summary: {
    total_actions: number;
    pending_approval: number;
    executed: number;
    rejected: number;
    cancelled: number;
  };
  actions: ActionInboxItem[];
};

export type RunCleanupResult = {
  deleted_run_id?: string;
  deleted_run_count?: number;
  deleted_records: Record<string, number>;
  deleted_record_count: number;
};

export type RunState = {
  run_id: string;
  status: string;
  user_request: string;
  answer: string;
  final_issue_url?: string;
  events: EventRecord[];
  acp_messages: ACPMessage[];
  evidence: Evidence[];
  tool_traces: ToolTrace[];
  policy_decisions: PolicyDecision[];
  pending_actions: ActionRecord[];
  actions: ActionRecord[];
};

export type EventRecord = {
  id: string;
  run_id: string;
  type: string;
  title: string;
  detail: string;
  data: Record<string, unknown>;
  created_at: string;
};

export type HealthStatus = {
  status: string;
  service: string;
  mode: string;
  llm_provider: string;
  llm_mode: string;
  mcp_mode: string;
  acp_mode: string;
  youtrack_mode: string;
  youtrack_project: string;
  github_mode: string;
  github_repo: string;
  default_website_url: string;
  mcp_servers: string[];
  acp_workers: string[];
};

export type RunSummaryRecord = {
  run_id: string;
  status: string;
  user_request: string;
  final_issue_url?: string;
  created_at: string;
  updated_at: string;
  evidence_count: number;
  tool_trace_count: number;
  acp_count: number;
  action_count: number;
  pending_action_count: number;
};

export type PolicyRules = Record<
  string,
  {
    decision: string;
    required_approval: boolean;
    reason: string;
  }
>;

export type ToolDefinition = {
  name: string;
  description: string;
  risk_level: string;
  requires_approval: boolean;
  server_name?: string | null;
  transport?: string | null;
  input_schema: Record<string, unknown>;
  output_schema: Record<string, unknown>;
};

export type DocSource = {
  source_file: string;
  title: string;
  category: string;
  chunk_count: number;
  updated_at: string;
  sample_snippet: string;
};

export type DocSearchResult = {
  chunk_id: string;
  source_file: string;
  title: string;
  category: string;
  snippet: string;
  score: number;
};

export type DocSourceDetail = {
  source_file: string;
  title: string;
  category: string;
  chunk_count: number;
  updated_at: string;
  content: string;
  read_mode: string;
  origin: 'built_in' | 'uploaded';
  chunks: Array<{
    chunk_id: string;
    title: string;
    category: string;
    snippet: string;
    char_count: number;
  }>;
};

export type DocChunkDetail = {
  chunk_id: string;
  source_file: string;
  title: string;
  category: string;
  content: string;
  snippet: string;
  char_count: number;
  updated_at: string;
};

export type DocQueryExpansion = {
  mode: string;
  query: string;
  expanded_queries: string[];
  added_terms: string[];
};

export type DocOperationSource = {
  source_file: string;
  title: string;
  category: string;
  chunk_count: number;
  updated_at: string;
  sample_snippet: string;
  origin: 'built_in' | 'uploaded';
  absolute_path: string;
  exists_on_disk: boolean;
  file_last_modified_at: string | null;
  sync_status: 'indexed' | 'modified_since_index' | 'missing' | 'indexed_only';
};

export type DocOperations = {
  filesystem_mode: string;
  docs_root: string;
  upload_root: string;
  source_summary: {
    total_sources: number;
    built_in_sources: number;
    uploaded_sources: number;
    missing_files: number;
    modified_since_index: number;
  };
  sources: DocOperationSource[];
};

export type DemoScenario = {
  id: string;
  title: string;
  target: string;
  description: string;
  prompt: string;
};
